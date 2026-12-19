// /api/auth?action=session | login | logout
import { send, query, readJson, fromAdminPage, fail } from "./_lib/http.js";
import { loginConfigured, checkLogin, isAdmin, signInCookie, signOutCookie } from "./_lib/auth.js";
import { storageProblem } from "./_lib/store.js";

const wait = ms => new Promise(r => setTimeout(r, ms));

export default async function handler(req, res) {
  try {
    const action = query(req).get("action");

    if (req.method === "GET" && action === "session") {
      return send(res, 200, { configured: loginConfigured(), loggedIn: isAdmin(req), storageProblem: storageProblem() });
    }

    if (req.method !== "POST" || !fromAdminPage(req)) return send(res, 405, { error: "Not allowed." });

    if (action === "login") {
      if (!loginConfigured()) {
        return send(res, 503, { error: "Admin login is not set up yet. Add ADMIN_EMAIL and ADMIN_PASSWORD in Vercel, then redeploy." });
      }
      const { email, password } = await readJson(req, 10 * 1024);
      if (!checkLogin(email, password)) {
        await wait(900); // slows down password guessing
        return send(res, 401, { error: "Wrong email or password." });
      }
      return send(res, 200, { ok: true }, { "Set-Cookie": signInCookie(req) });
    }

    if (action === "logout") {
      return send(res, 200, { ok: true }, { "Set-Cookie": signOutCookie(req) });
    }

    return send(res, 404, { error: "Unknown action." });
  } catch (e) {
    fail(res, e);
  }
}
