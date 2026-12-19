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
  assets/                 logos and built-in photos
  admin/                  admin panel (index.html, admin.css, admin.js)
  api/
    auth.js               /api/auth     sign in / sign out
    admin.js              /api/admin    load, save draft, publish, discard, upload image
    content.js            /api/content  published content (or the draft, for the admin preview)
    _lib/                 shared server code (not public)
  package.json            server dependency: @vercel/blob
dev/
  server.mjs              local test server (stores data in .data/ instead of Vercel Blob)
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
4. **Publish** makes the draft live. Visitors see it within about 30 seconds.

Until something is published, the site shows `content/default.json`.

## One-time setup on Vercel

1. **Storage**: Vercel → project → **Storage** → **Create** → **Blob** → access **Public** →
   connect it to the project (all environments). This adds `BLOB_READ_WRITE_TOKEN`.
2. **Admin login**: Vercel → project → **Settings** → **Environment Variables**, add:
   - `ADMIN_EMAIL`: the admin's email
   - `ADMIN_PASSWORD`: a strong password (12+ characters)
   - `SESSION_SECRET` (recommended): any long random text, 32+ characters
3. **Redeploy** (Deployments → ⋯ → Redeploy) so the new variables take effect.

Changing `ADMIN_PASSWORD` or `SESSION_SECRET` later signs out every open admin session.

Vercel project settings stay as they are: Root Directory `frontend`, Framework Preset **Other**,
no build command.

## Run locally

```
cd frontend
npm install
cd ..
copy dev\.env.example dev\.env.local      (then edit the email and password in it)
node dev/server.mjs
```

Open http://localhost:5178 (website) and http://localhost:5178/admin/ (admin).
Local changes are stored in `.data/`, which is not committed.

## Not connected yet

- The quote form builds a summary for visitors to copy; it does not send email.
- The newsletter form only shows a thank-you message.
