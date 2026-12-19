// Storage for site content and uploaded images.
// On Vercel: Vercel Blob (needs a Blob store connected to the project).
// Locally: a folder on disk, when LOCAL_STORE_DIR is set (see dev/server.mjs).
import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const LOCAL = process.env.LOCAL_STORE_DIR || "";
const KEEP_VERSIONS = 3; // older content files are removed after each save

export function storageReady() {
  return Boolean(LOCAL || process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

let blobModule;
async function blob() {
  if (!blobModule) blobModule = await import("@vercel/blob");
  return blobModule;
}

// Sortable, unique file name part: zero-padded time + random hex.
const stamp = () => `${String(Date.now()).padStart(15, "0")}-${crypto.randomBytes(8).toString("hex")}`;

async function listAll(prefix) {
  const { list } = await blob();
  const out = [];
  let cursor;
  do {
    const page = await list({ prefix, cursor, limit: 1000 });
    out.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return out;
}

const newestFirst = (a, b) => (a.pathname < b.pathname ? 1 : a.pathname > b.pathname ? -1 : 0);

/* ---------- content documents: kind is "draft" or "published" ---------- */

export async function readDoc(kind) {
  if (LOCAL) {
    try {
      return JSON.parse(await fs.readFile(path.join(LOCAL, `${kind}.json`), "utf8"));
    } catch (e) {
      if (e.code === "ENOENT") return null;
      throw e;
    }
  }
  const files = (await listAll(`content/${kind}-`)).sort(newestFirst);
  for (const f of files) {
    const r = await fetch(f.url, { cache: "no-store" });
    if (r.ok) return await r.json();
  }
  return null;
}

export async function writeDoc(kind, doc) {
  const body = JSON.stringify(doc);
  if (LOCAL) {
    await fs.mkdir(LOCAL, { recursive: true });
    const file = path.join(LOCAL, `${kind}.json`);
    await fs.writeFile(file + ".tmp", body);
    await fs.rename(file + ".tmp", file);
    return;
  }
  const { put, del } = await blob();
  await put(`content/${kind}-${stamp()}.json`, body, {
    access: "public",
    contentType: "application/json",
    addRandomSuffix: false,
    cacheControlMaxAge: 60
  });
  const old = (await listAll(`content/${kind}-`)).sort(newestFirst).slice(KEEP_VERSIONS);
  if (old.length) await del(old.map(b => b.url));
}

export async function deleteDoc(kind) {
  if (LOCAL) {
    await fs.rm(path.join(LOCAL, `${kind}.json`), { force: true });
    return;
  }
  const { del } = await blob();
  const all = await listAll(`content/${kind}-`);
  if (all.length) await del(all.map(b => b.url));
}

/* ---------- uploaded images ---------- */

export async function saveImage(buffer, ext, contentType) {
  const name = `images/${stamp()}.${ext}`;
  if (LOCAL) {
    const file = path.join(LOCAL, name);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, buffer);
    return `/__local/${name}`;
  }
  const { put } = await blob();
  const res = await put(name, buffer, { access: "public", contentType, addRandomSuffix: false });
  return res.url;
}

// Deletes uploaded images that no text in `keep` refers to.
// Built-in images under /assets are never touched.
export async function removeUnusedImages(keep) {
  const text = keep.join("\n");
  if (LOCAL) {
    const dir = path.join(LOCAL, "images");
    let files = [];
    try { files = await fs.readdir(dir); } catch { return 0; }
    const dead = files.filter(f => !text.includes(`/__local/images/${f}`));
    await Promise.all(dead.map(f => fs.rm(path.join(dir, f), { force: true })));
    return dead.length;
  }
  const { del } = await blob();
  const dead = (await listAll("images/")).filter(b => !text.includes(b.url));
  if (dead.length) await del(dead.map(b => b.url));
  return dead.length;
}
