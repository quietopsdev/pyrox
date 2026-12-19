// /api/admin?action=load | save | publish | discard | upload | image   (signed-in admin only)
import crypto from "node:crypto";
import { send, query, readJson, fromAdminPage, fail } from "./_lib/http.js";
import { isAdmin } from "./_lib/auth.js";
import { storageProblem, readDraft, readPublished, saveDraft, saveDraftImage, readImage, discardDraft, publishContent } from "./_lib/store.js";
import { validateContent, toPublished, UPLOAD_NAME, DRAFT_IMAGE_PREFIX } from "./_lib/content.js";

const TYPES = {
  "image/jpeg": { ext: "jpg", ok: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/png": { ext: "png", ok: b => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  "image/webp": { ext: "webp", ok: b => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" }
};
const EXT_TYPE = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };
const MAX_IMAGE = 3 * 1024 * 1024;

export default async function handler(req, res) {
  try {
    if (!isAdmin(req)) return send(res, 401, { error: "Your session has ended. Please sign in again." });
    const problem = storageProblem();
    if (problem) return send(res, 503, { error: problem });
    const action = query(req).get("action");

    if (req.method === "GET" && action === "load") {
      const [draft, published] = await Promise.all([readDraft(), readPublished()]);
      return send(res, 200, { draft, published });
    }

    // Uploaded images that are not on the live site yet (used by the admin and the preview).
    if (req.method === "GET" && action === "image") {
      const name = query(req).get("f") || "";
      if (!UPLOAD_NAME.test(name)) return send(res, 400, { error: "Bad image name." });
      const buf = await readImage(name);
      if (!buf) return send(res, 404, { error: "Image not found." });
      res.statusCode = 200;
      res.setHeader("Content-Type", EXT_TYPE[name.split(".").pop()]);
      res.setHeader("Cache-Control", "private, max-age=86400, immutable");
      return res.end(buf);
    }

    if (req.method !== "POST" || !fromAdminPage(req)) return send(res, 405, { error: "Not allowed." });

    if (action === "save") {
      const { content } = await readJson(req);
      await saveDraft(validateContent(content));
      return send(res, 200, { ok: true, savedAt: new Date().toISOString() });
    }

    if (action === "publish") {
      const { content } = await readJson(req);
      validateContent(content);
      const { doc, used } = toPublished(content);
      doc.publishedAt = new Date().toISOString();
      validateContent(doc);
      if (JSON.stringify(doc).includes(DRAFT_IMAGE_PREFIX)) throw Object.assign(new Error("Draft image addresses left in content."), { status: 400 });
      await publishContent(doc, used);
      return send(res, 200, { ok: true, published: doc });
    }

    if (action === "discard") {
      await discardDraft();
      return send(res, 200, { ok: true, published: await readPublished() });
    }

    if (action === "upload") {
      const { data, type } = await readJson(req, 5 * 1024 * 1024);
      const kind = TYPES[type];
      if (!kind || typeof data !== "string") return send(res, 400, { error: "Please choose a JPG, PNG or WebP image." });
      const buf = Buffer.from(data, "base64");
      if (!buf.length || buf.length > MAX_IMAGE) return send(res, 400, { error: "The image must be smaller than 3 MB." });
      if (!kind.ok(buf)) return send(res, 400, { error: "That file is not a valid image." });
      const name = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}.${kind.ext}`;
      await saveDraftImage(name, buf);
      return send(res, 200, { url: DRAFT_IMAGE_PREFIX + name });
    }

    return send(res, 404, { error: "Unknown action." });
  } catch (e) {
    fail(res, e);
  }
}
