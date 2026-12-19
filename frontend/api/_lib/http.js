// Small helpers that work the same on Vercel and in the local dev server.

export function send(res, status, data, headers = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (!headers["Cache-Control"]) res.setHeader("Cache-Control", "no-store");
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(data));
}

export function query(req) {
  return new URL(req.url, "http://localhost").searchParams;
}

// Reads a JSON body. Vercel may already have parsed it into req.body.
export async function readJson(req, limit = 4 * 1024 * 1024) {
  const pre = req.body;
  if (pre && typeof pre === "object" && !Buffer.isBuffer(pre)) return pre;
  if (typeof pre === "string") return JSON.parse(pre);
  if (Buffer.isBuffer(pre)) return JSON.parse(pre.toString("utf8"));
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw Object.assign(new Error("Request is too large."), { status: 413 });
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? JSON.parse(text) : {};
}

// Write requests must carry this header. Browsers cannot add it from another
// site without permission, so it blocks cross-site form attacks.
export function fromAdminPage(req) {
  return req.headers["x-pyrox-admin"] === "1";
}

export function fail(res, e) {
  const status = e.status || 500;
  console.error(e);
  send(res, status, { error: status === 500 ? `Server error: ${e.message}` : e.message });
}
