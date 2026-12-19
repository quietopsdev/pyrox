// Where the admin's work is kept. Built to stay inside free plans:
//
// On Vercel (GitHub mode):
//   - Published content and uploaded images are committed to the production branch (main)
//     of the GitHub repository. Vercel redeploys, and visitors get plain static files:
//     a visit costs no function calls and no storage operations.
//   - The draft lives on a separate branch (cms-draft). Vercel does not deploy it
//     (see vercel.json). Only the signed-in admin reads it, for the preview.
//
// Locally (LOCAL_STORE_DIR set by dev/server.mjs): the same thing in a folder on disk.
import { promises as fs } from "node:fs";
import path from "node:path";

const LOCAL = process.env.LOCAL_STORE_DIR || "";
const API = (process.env.GITHUB_API_URL || "https://api.github.com").replace(/\/$/, "");
const TOKEN = process.env.GITHUB_TOKEN || "";
const REPO = process.env.GITHUB_REPO ||
  (process.env.VERCEL_GIT_REPO_OWNER && process.env.VERCEL_GIT_REPO_SLUG
    ? `${process.env.VERCEL_GIT_REPO_OWNER}/${process.env.VERCEL_GIT_REPO_SLUG}` : "");
const MAIN = process.env.GITHUB_BRANCH || "main";
const DRAFT = process.env.DRAFT_BRANCH || "cms-draft";
const ROOT = (process.env.CONTENT_ROOT ?? "frontend").replace(/^\/+|\/+$/g, ""); // Vercel Root Directory

const PUBLISHED = "content/published.json";
const DRAFT_DOC = "content/draft.json";
const UPLOADS = "assets/uploads";
const inRepo = rel => (ROOT ? `${ROOT}/${rel}` : rel);

export function storageProblem() {
  if (LOCAL) return "";
  if (!TOKEN) return "GITHUB_TOKEN is not set. In Vercel → Settings → Environment Variables, add a GitHub token with Contents: Read and write access to the repository, then redeploy.";
  if (!REPO) return "GITHUB_REPO is not set. Add it in Vercel → Settings → Environment Variables as owner/repository (for example hitengupta44-oss/pyrox), then redeploy.";
  return "";
}
export const storageReady = () => !storageProblem();

/* ---------------- GitHub API ---------------- */

const wait = ms => new Promise(r => setTimeout(r, ms));

async function gh(method, url, body, { raw = false, allow = [] } = {}) {
  const res = await fetch(`${API}/repos/${REPO}${url}`, {
    method,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "pyrox-admin",
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  if (res.ok) {
    if (raw) return Buffer.from(await res.arrayBuffer());
    return res.status === 204 ? {} : await res.json();
  }
  if (allow.includes(res.status)) return { status: res.status };
  let msg = "";
  try { msg = (await res.json()).message || ""; } catch { /* no body */ }
  if (res.status === 401 || res.status === 403) {
    throw new Error(`GitHub refused access (${res.status}${msg ? `: ${msg}` : ""}). Check that GITHUB_TOKEN is valid, not expired, and has Contents: Read and write on ${REPO}.`);
  }
  throw new Error(`GitHub ${method} ${url.split("?")[0]} failed (${res.status}${msg ? `: ${msg}` : ""})`);
}

const enc = p => p.split("/").map(encodeURIComponent).join("/");

async function branchHead(branch) {
  const r = await gh("GET", `/git/ref/heads/${enc(branch)}`, null, { allow: [404] });
  return r.status ? null : r.object.sha;
}

async function readFile(branch, rel) {
  const r = await gh("GET", `/contents/${enc(inRepo(rel))}?ref=${encodeURIComponent(branch)}`, null, { allow: [404] });
  if (r.status) return null;
  return { text: Buffer.from(r.content || "", "base64").toString("utf8"), sha: r.sha };
}

async function readRaw(branch, rel) {
  const r = await gh("GET", `/contents/${enc(inRepo(rel))}?ref=${encodeURIComponent(branch)}`, null, { raw: true, allow: [404] });
  return Buffer.isBuffer(r) ? r : null;
}

async function ensureDraftBranch() {
  if (await branchHead(DRAFT)) return;
  const main = await branchHead(MAIN);
  if (!main) throw new Error(`The branch "${MAIN}" was not found in ${REPO}.`);
  await gh("POST", "/git/refs", { ref: `refs/heads/${DRAFT}`, sha: main }, { allow: [422] }); // 422: created meanwhile
}

// Creates or updates one file on a branch, retrying if another write landed first.
async function writeFile(branch, rel, buffer, message, isNew = false) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const existing = isNew ? null : await readFile(branch, rel);
    const r = await gh("PUT", `/contents/${enc(inRepo(rel))}`, {
      message, branch, content: buffer.toString("base64"), ...(existing ? { sha: existing.sha } : {})
    }, { allow: [409, 422] });
    if (!r.status) return;
    await wait(300 * (attempt + 1));
  }
  throw new Error("Could not save to GitHub because it changed at the same time. Please try again.");
}

async function uploadsOn(commitSha) {
  const commit = await gh("GET", `/git/commits/${commitSha}`);
  const tree = await gh("GET", `/git/trees/${commit.tree.sha}?recursive=1`);
  if (tree.truncated) throw new Error("The repository is too large to read in one go.");
  const prefix = `${inRepo(UPLOADS)}/`;
  const files = {};
  for (const t of tree.tree) if (t.type === "blob" && t.path.startsWith(prefix)) files[t.path.slice(prefix.length)] = t.sha;
  return { treeSha: commit.tree.sha, files };
}

/* ---------------- local folder ---------------- */

const L = (...p) => path.join(LOCAL, ...p);
async function localRead(file) {
  try { return await fs.readFile(file); } catch (e) { if (e.code === "ENOENT") return null; throw e; }
}
async function localWrite(file, buffer) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file + ".tmp", buffer);
  await fs.rename(file + ".tmp", file);
}

/* ---------------- what the API uses ---------------- */

export async function readDraft() {
  if (LOCAL) { const b = await localRead(L("draft.json")); return b ? JSON.parse(b) : null; }
  const f = await readFile(DRAFT, DRAFT_DOC);
  return f ? JSON.parse(f.text) : null;
}

export async function readPublished() {
  if (LOCAL) { const b = await localRead(L("published.json")); return b ? JSON.parse(b) : null; }
  const f = await readFile(MAIN, PUBLISHED);
  return f ? JSON.parse(f.text) : null;
}

export async function saveDraft(doc) {
  const buf = Buffer.from(JSON.stringify(doc, null, 1));
  if (LOCAL) return localWrite(L("draft.json"), buf);
  await ensureDraftBranch();
  await writeFile(DRAFT, DRAFT_DOC, buf, "Admin: save draft");
}

export async function saveDraftImage(name, buffer) {
  if (LOCAL) return localWrite(L("draft-uploads", name), buffer);
  await ensureDraftBranch();
  await writeFile(DRAFT, `${UPLOADS}/${name}`, buffer, "Admin: upload image", true);
}

// An uploaded image: from the draft first, then from the published site.
export async function readImage(name) {
  if (LOCAL) return (await localRead(L("draft-uploads", name))) || (await localRead(L("uploads", name)));
  return (await readRaw(DRAFT, `${UPLOADS}/${name}`)) || (await readRaw(MAIN, `${UPLOADS}/${name}`));
}

export async function discardDraft() {
  if (LOCAL) {
    await fs.rm(L("draft.json"), { force: true });
    await fs.rm(L("draft-uploads"), { recursive: true, force: true });
    return;
  }
  await gh("DELETE", `/git/refs/heads/${enc(DRAFT)}`, null, { allow: [404, 422] });
}

// Makes `doc` the live content. `used` lists the uploaded image names it refers to.
// Uploads no longer used are deleted; the draft is removed afterwards.
export async function publishContent(doc, used) {
  const json = JSON.stringify(doc, null, 2) + "\n";
  if (LOCAL) {
    for (const name of used) {
      if (await localRead(L("uploads", name))) continue;
      const b = await localRead(L("draft-uploads", name));
      if (!b) throw new Error(`Uploaded image ${name} was not found.`);
      await localWrite(L("uploads", name), b);
    }
    let live = [];
    try { live = await fs.readdir(L("uploads")); } catch { /* none yet */ }
    await Promise.all(live.filter(f => !used.includes(f)).map(f => fs.rm(L("uploads", f), { force: true })));
    await localWrite(L("published.json"), Buffer.from(json));
    await discardDraft();
    return;
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    const mainSha = await branchHead(MAIN);
    if (!mainSha) throw new Error(`The branch "${MAIN}" was not found in ${REPO}.`);
    const main = await uploadsOn(mainSha);
    const draftSha = await branchHead(DRAFT);
    const draft = draftSha ? await uploadsOn(draftSha) : { files: {} };

    const entries = [{ path: inRepo(PUBLISHED), mode: "100644", type: "blob", content: json }];
    for (const name of used) {
      if (main.files[name]) continue;
      if (!draft.files[name]) throw new Error(`Uploaded image ${name} was not found. Upload it again.`);
      entries.push({ path: inRepo(`${UPLOADS}/${name}`), mode: "100644", type: "blob", sha: draft.files[name] });
    }
    for (const name of Object.keys(main.files)) {
      if (!used.includes(name)) entries.push({ path: inRepo(`${UPLOADS}/${name}`), mode: "100644", type: "blob", sha: null });
    }
    const tree = await gh("POST", "/git/trees", { base_tree: main.treeSha, tree: entries });
    const commit = await gh("POST", "/git/commits", { message: "Admin: publish website changes", tree: tree.sha, parents: [mainSha] });
    const moved = await gh("PATCH", `/git/refs/heads/${enc(MAIN)}`, { sha: commit.sha, force: false }, { allow: [422] });
    if (moved.status) { await wait(500); continue; } // main moved meanwhile: rebuild on top of it
    await discardDraft();
    return;
  }
  throw new Error("Could not publish because the repository changed at the same time. Please try again.");
}
