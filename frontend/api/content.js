// /api/content            → the published content (null if nothing was published yet)
// /api/content?preview=1  → the unpublished draft, for a signed-in admin only
import { send, query, fail } from "./_lib/http.js";
import { isAdmin } from "./_lib/auth.js";
import { storageReady, readDoc } from "./_lib/store.js";

export default async function handler(req, res) {
  try {
    if (req.method !== "GET") return send(res, 405, { error: "Not allowed." });
    if (!storageReady()) return send(res, 200, { content: null, preview: false });

    if (query(req).get("preview") === "1") {
      if (!isAdmin(req)) return send(res, 401, { error: "Sign in to the admin panel to see the preview." });
      const draft = await readDoc("draft");
      const content = draft || (await readDoc("published"));
      return send(res, 200, { content, preview: true, hasDraft: Boolean(draft) });
    }

    const content = await readDoc("published");
    // Shared cache for 20 seconds, so published changes show up within about half a minute.
    return send(res, 200, { content, preview: false }, { "Cache-Control": "public, max-age=0, s-maxage=20" });
  } catch (e) {
    fail(res, e);
  }
}
