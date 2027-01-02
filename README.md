# Pyrox website

Website for Pyrox (fire glass & panic exit systems), a Carl Fitch enterprise, with an
admin panel at `/admin/` for replacing and deleting images and products.

## Structure

```
frontend/                 ← Vercel "Root Directory"
  index.html              website page shell
  css/style.css           website styles
  js/app.js               website logic (loads content, routing, enquiry list, preview mode)
  content/default.json    the original content: products, specs, slides, section images
  content/published.json  the live content, rewritten by the admin's Publish
  assets/uploads/         images uploaded in the admin (added on Publish)
  assets/catalogues/      catalogue PDFs and covers, listed under "catalogues" in the content files
  vercel.json             tells Vercel not to deploy the admin's draft branch
  assets/                 logos and built-in photos
  admin/                  admin panel (index.html, admin.css, admin.js)
  api/
    auth.js               /api/auth     sign in / sign out
    admin.js              /api/admin    load, save draft, publish, discard, upload image
    content.js            /api/content  the draft, for the admin preview only
    _lib/                 shared server code (not public)
dev/
  server.mjs              local test server (stores data in .data/ instead of GitHub)
  .env.example            local admin login template
```

## How the admin panel works

1. Sign in at `https://<your-site>/admin/` with the email and password set in Vercel.
2. Every image on the site is listed, each with **Edit** and **Delete**:
   - **Edit** replaces the image (it is resized to max 2000 px and saved as JPEG).
   - **Delete** on a product's main image removes the whole product: description, technical
     data, models, gallery, plus its home page slide or banner. Delete on any other image removes
     just that image (a slide, a gallery photo, a hardware item, or a section is hidden).
3. Changes are saved as a private draft. **Preview changes** shows the website with the draft;
   only the signed-in admin can see it. **Undo** reverses a single change; **Discard all
   changes** reverses everything.
4. **Publish** commits the changes to GitHub (`main`), and Vercel redeploys the site
   automatically. Visitors see the changes in about a minute.

The draft is kept on a separate branch, `cms-draft`, which Vercel does not deploy.

## Why this stays free

Visitors only download static files, so a visit uses no serverless functions and no storage.
Only the admin's own actions call the server (a few calls per edit), and each Publish is one
deployment. This fits comfortably within the free GitHub and Vercel Hobby limits.
Note: Vercel's Hobby plan is meant for non-commercial use. A business site should move to Pro
when it can; nothing in this setup needs to change for that.

## One-time setup

**1. Create a GitHub token** (lets the admin panel save to the repository):
GitHub → your photo → **Settings** → **Developer settings** → **Personal access tokens** →
**Fine-grained tokens** → **Generate new token**:
- Name: `pyrox-admin`; Expiration: the longest offered (set a reminder to renew it)
- Repository access: **Only select repositories** → `pyrox`
- Permissions → Repository permissions → **Contents: Read and write**
- Generate, and copy the token (it is shown only once)

**2. Add environment variables** in Vercel → project → **Settings** → **Environment Variables**
(environment: Production):
- `GITHUB_TOKEN`: the token from step 1
- `GITHUB_REPO`: `quietopsdev/pyrox`
- `ADMIN_EMAIL`: the admin's email
- `ADMIN_PASSWORD`: a strong password (12+ characters)
- `SESSION_SECRET`: any long random text, 32+ characters

**3. Redeploy** (Deployments → ⋯ → Redeploy) so the variables take effect.

No Vercel Blob or other storage is needed. Changing `ADMIN_PASSWORD` or `SESSION_SECRET` later
signs out every open admin session. If the token expires, the admin panel shows an error until
you create a new one and update `GITHUB_TOKEN`.

Vercel project settings stay as they are: Root Directory `frontend`, Framework Preset **Other**,
no build command.

**After the admin publishes**, run `git pull` before changing code on your computer, because
publishing adds commits to `main`.

## Run locally

```
copy dev\.env.example dev\.env.local      (then edit the email and password in it)
node dev/server.mjs
```

Open http://localhost:5178 (website) and http://localhost:5178/admin/ (admin).
Local changes are stored in `.data/`, which is not committed.

## Not connected yet

- The quote form builds a summary for visitors to copy; it does not send email.
- The newsletter form only shows a thank-you message.
