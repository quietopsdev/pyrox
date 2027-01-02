// Local development server: serves ../frontend and runs its /api functions,
// storing content and uploads in ../.data instead of Vercel Blob.
// Usage:  node dev/server.mjs      (reads admin login from dev/.env.local)
import http from "node:http";
import { promises as fs, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "frontend");
const envFile = path.join(here, ".env.local");
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
// Without GITHUB_TOKEN, everything is stored in ../.data (local mode).
if (!process.env.GITHUB_TOKEN) process.env.LOCAL_STORE_DIR ||= path.resolve(here, "..", ".data");
const LOCAL = process.env.LOCAL_STORE_DIR || "";
const PORT = Number(process.env.PORT || 5178);

const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".pdf": "application/pdf" };

const api = {};
for (const name of ["auth", "content", "admin"]) {
  api[name] = (await import(pathToFileURL(path.join(root, "api", `${name}.js`)).href)).default;
}

async function serveFile(res, file) {
  try {
    const data = await fs.readFile(file);
    res.writeHead(200, { "Content-Type": types[path.extname(file).toLowerCase()] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
  }
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const p = decodeURIComponent(url.pathname);
  const apiName = p.match(/^\/api\/(auth|content|admin)$/)?.[1];
  if (apiName) return api[apiName](req, res);
  // Local mode: what "Publish" produced stands in for the deployed files.
  if (LOCAL && p === "/content/published.json" && existsSync(path.join(LOCAL, "published.json"))) {
    return serveFile(res, path.join(LOCAL, "published.json"));
  }
  if (LOCAL && /^\/assets\/uploads\/[\w.-]+$/.test(p)) {
    return serveFile(res, path.join(LOCAL, "uploads", path.basename(p)));
  }
  let file = path.resolve(root, "." + p);
  if (!file.startsWith(root) || file.includes(`${path.sep}api${path.sep}`)) return res.writeHead(403).end();
  if (p.endsWith("/")) file = path.join(file, "index.html");
  else if (!path.extname(file)) file = path.join(file, "index.html");
  return serveFile(res, file);
}).listen(PORT, () => console.log(`Pyrox dev server: http://localhost:${PORT}  (admin: /admin/)`));
