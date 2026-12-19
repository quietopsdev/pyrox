// /api/content?preview=1 → the unpublished draft, for the signed-in admin only.
// Visitors never call this: the live site reads the static file /content/published.json.
import { send, query, fail } from "./_lib/http.js";
import { isAdmin } from "./_lib/auth.js";
import { storageProblem, readDraft, readPublished } from "./_lib/store.js";

export default async function handler(req, res) {
  try {
    if (req.method !== "GET" || query(req).get("preview") !== "1") return send(res, 404, { error: "Not found." });
    if (!isAdmin(req)) return send(res, 401, { error: "Sign in to the admin panel to see the preview." });
    if (storageProblem()) return send(res, 200, { content: null, preview: true });
    const draft = await readDraft();
    const content = draft || (await readPublished());
    return send(res, 200, { content, preview: true, hasDraft: Boolean(draft) });
  } catch (e) {
    fail(res, e);
  }
}
