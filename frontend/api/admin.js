// /api/admin?action=load | save | publish | discard | upload   (signed-in admin only)
import { send, query, readJson, fromAdminPage, fail } from "./_lib/http.js";
import { isAdmin } from "./_lib/auth.js";
import { storageReady, readDoc, writeDoc, deleteDoc, saveImage, removeUnusedImages } from "./_lib/store.js";
import { validateContent, contentText } from "./_lib/content.js";

const TYPES = {
  "image/jpeg": { ext: "jpg", ok: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/png": { ext: "png", ok: b => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  "image/webp": { ext: "webp", ok: b => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" }
};
const MAX_IMAGE = 3 * 1024 * 1024;

export default async function handler(req, res) {
  try {
    if (!isAdmin(req)) return send(res, 401, { error: "Your session has ended. Please sign in again." });
    if (!storageReady()) {
      return send(res, 503, { error: "Image storage is not connected. In Vercel, open the project → Storage → create a Blob store (public) and connect it, then redeploy." });
    }
    const action = query(req).get("action");

    if (req.method === "GET" && action === "load") {
      const [draft, published] = await Promise.all([readDoc("draft"), readDoc("published")]);
      return send(res, 200, { draft, published });
    }

    if (req.method !== "POST" || !fromAdminPage(req)) return send(res, 405, { error: "Not allowed." });

    if (action === "save") {
      const { content } = await readJson(req);
      await writeDoc("draft", validateContent(content));
      return send(res, 200, { ok: true, savedAt: new Date().toISOString() });
    }

    if (action === "publish") {
      const { content } = await readJson(req);
      const doc = { ...validateContent(content), publishedAt: new Date().toISOString() };
      await writeDoc("published", doc);
      await deleteDoc("draft");
      const removed = await removeUnusedImages([contentText(doc)]);
      return send(res, 200, { ok: true, published: doc, removedImages: removed });
    }

    if (action === "discard") {
      await deleteDoc("draft");
      const published = await readDoc("published");
      const removed = await removeUnusedImages([contentText(published)]);
      return send(res, 200, { ok: true, published, removedImages: removed });
    }

    if (action === "upload") {
      const { data, type } = await readJson(req, 5 * 1024 * 1024);
      const kind = TYPES[type];
      if (!kind || typeof data !== "string") return send(res, 400, { error: "Please choose a JPG, PNG or WebP image." });
      const buf = Buffer.from(data, "base64");
      if (!buf.length || buf.length > MAX_IMAGE) return send(res, 400, { error: "The image must be smaller than 3 MB." });
      if (!kind.ok(buf)) return send(res, 400, { error: "That file is not a valid image." });
      const url = await saveImage(buf, kind.ext, type);
      return send(res, 200, { url });
    }

    return send(res, 404, { error: "Unknown action." });
  } catch (e) {
    fail(res, e);
  }
}
