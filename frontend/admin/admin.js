/* Pyrox admin panel.
   - Every change is saved straight away as a private draft on the server.
   - "Preview changes" shows the website with the draft (only for the signed-in admin).
   - "Publish" makes the draft the live content. "Discard" throws the draft away. */
{
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const same = (a, b) => JSON.stringify(strip(a)) === JSON.stringify(strip(b));
  const strip = c => { if (!c) return c; const { publishedAt, ...rest } = c; return rest; };
  const src = u => (/^(https?:)?\//.test(u) ? u : "/" + u); // built-in images are stored as "assets/…"

  let defaults = null;   // content/default.json
  let published = null;  // live content on the server (null = never published)
  let base = null;       // what visitors see now: published, or defaults
  let draft = null;      // working copy shown in the admin
  let saveCount = 0, saveDone = 0, saveError = "";
  let saving = Promise.resolve();
  const actions = new Map(); // card key -> { edit(url), del(), confirm }
  let busyKey = "";

  /* ---------- server calls ---------- */
  async function call(url, { method = "POST", body } = {}) {
    const opts = { method, credentials: "same-origin", headers: {} };
    if (method !== "GET") { opts.headers["Content-Type"] = "application/json"; opts.headers["X-Pyrox-Admin"] = "1"; }
    if (body !== undefined) opts.body = JSON.stringify(body);
    let r;
    try { r = await fetch(url, opts); } catch { throw new Error("Could not reach the server. Check your internet connection."); }
    let data = {};
    try { data = await r.json(); } catch { /* empty body */ }
    if (r.status === 401 && url.startsWith("/api/admin")) { showLogin(data.error || "Please sign in again."); throw new Error(data.error || "Signed out"); }
    if (!r.ok) throw new Error(data.error || `Request failed (${r.status})`);
    return data;
  }
  const admin = (action, body, method) => call(`/api/admin?action=${action}`, { body, method });

  /* ---------- views ---------- */
  function show(id) {
    for (const v of ["#loginView", "#loadingView", "#adminView"]) $(v).hidden = v !== id;
  }
  function showLogin(msg = "") {
    closePreview(); closeModal(false);
    $("#loginErr").textContent = msg;
    $("#password").value = "";
    show("#loginView");
    setTimeout(() => ($("#email").value ? $("#password") : $("#email")).focus(), 50);
  }

  let toastTimer;
  function toast(msg, bad = false) {
    const t = $("#toast");
    t.textContent = msg; t.classList.toggle("bad", bad); t.classList.add("on");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("on"), bad ? 6000 : 3500);
  }

  /* ---------- start ---------- */
  async function boot() {
    show("#loadingView");
    let s;
    try { s = await call("/api/auth?action=session", { method: "GET" }); }
    catch (e) { $("#loadingView").innerHTML = `<p class="err">${esc(e.message)}</p>`; return; }
    if (!s.configured) {
      showLogin("Admin login is not set up yet. Add ADMIN_EMAIL and ADMIN_PASSWORD in Vercel → Settings → Environment Variables, then redeploy.");
      return;
    }
    if (!s.loggedIn) return showLogin();
    if (s.storageProblem) {
      show("#loadingView");
      $("#loadingView").innerHTML = `<div class="login-box"><h1>One more setup step</h1><p>${esc(s.storageProblem)}</p><button class="btn ghost" id="lo2">Sign out</button></div>`;
      $("#lo2").onclick = logout;
      return;
    }
    await loadAll();
  }

  async function loadAll() {
    show("#loadingView");
    try {
      const [def, data] = await Promise.all([
        fetch("/content/default.json", { cache: "no-store" }).then(r => { if (!r.ok) throw new Error("Could not load the built-in content."); return r.json(); }),
        admin("load", undefined, "GET")
      ]);
      defaults = def;
      published = data.published;
      base = published || defaults;
      draft = clone(data.draft || base);
      saveError = "";
      show("#adminView");
      render();
    } catch (e) {
      if ($("#loginView").hidden) $("#loadingView").innerHTML = `<div class="login-box"><h1>Could not load</h1><p class="err">${esc(e.message)}</p><button class="btn" onclick="location.reload()">Try again</button></div>`;
    }
  }

  $("#loginForm").addEventListener("submit", async e => {
    e.preventDefault();
    const email = $("#email").value.trim(), password = $("#password").value;
    if (!email || !password) { $("#loginErr").textContent = "Enter your email and password."; return; }
    $("#loginBtn").disabled = true; $("#loginErr").textContent = "";
    try {
      await call("/api/auth?action=login", { body: { email, password } });
      $("#password").value = "";
      await boot();
    } catch (err) {
      $("#loginErr").textContent = err.message;
    } finally {
      $("#loginBtn").disabled = false;
    }
  });

  async function logout() {
    await saving;
    try { await call("/api/auth?action=logout", { body: {} }); } catch { /* ignore */ }
    showLogin("You are signed out.");
  }
  $("#logoutBtn").onclick = logout;

  /* ---------- saving ---------- */
  function persist(message) {
    const snapshot = clone(draft);
    const n = ++saveCount;
    saveError = "";
    render();
    if (message) toast(message);
    saving = saving
      .then(() => admin("save", { content: snapshot }))
      .then(() => { saveDone = Math.max(saveDone, n); })
      .catch(e => { saveError = e.message; saveDone = Math.max(saveDone, n); toast(`Not saved: ${e.message}`, true); })
      .finally(() => renderStatus());
    return saving;
  }
  const isSaving = () => saveDone < saveCount;
  addEventListener("beforeunload", e => { if (isSaving()) { e.preventDefault(); e.returnValue = ""; } });

  /* ---------- what changed compared to the live site ---------- */
  function restoreInto(list, baseList, item) {
    const bi = baseList.findIndex(x => x.id === item.id);
    let pos = list.length;
    for (let j = bi + 1; j < baseList.length; j++) {
      const k = list.findIndex(x => x.id === baseList[j].id);
      if (k >= 0) { pos = k; break; }
    }
    list.splice(pos, 0, clone(item));
  }

  function changes() {
    const out = [];
    base.slides.forEach(b => {
      const d = draft.slides.find(s => s.id === b.id);
      if (!d) out.push({ text: `Slide “${b.title}” deleted`, undo: () => restoreInto(draft.slides, base.slides, b) });
      else if (d.img !== b.img) out.push({ text: `Slide “${b.title}”: image replaced`, undo: () => { d.img = b.img; } });
    });
    for (const [k, b] of Object.entries(base.sections)) {
      const d = draft.sections[k];
      if (!d) { out.push({ text: `${b.label}: removed`, undo: () => { draft.sections[k] = clone(b); } }); continue; }
      if (d.img === b.img) continue;
      const what = !d.img ? "image deleted, section hidden" : b.img ? "image replaced" : "image added";
      out.push({ text: `${b.label}: ${what}`, undo: () => { d.img = b.img; } });
    }
    base.categories.forEach(b => {
      const d = draft.categories.find(c => c.id === b.id);
      if (!d) { out.push({ text: `Product “${b.name}” deleted with all its information`, undo: () => restoreInto(draft.categories, base.categories, b) }); return; }
      if (d.hero !== b.hero) out.push({ text: `${b.name}: main image replaced`, undo: () => { d.hero = b.hero; } });
      if (JSON.stringify(d.gallery) !== JSON.stringify(b.gallery)) {
        const removed = b.gallery.filter(u => !d.gallery.includes(u)).length;
        const added = d.gallery.filter(u => !b.gallery.includes(u)).length;
        const parts = [];
        if (added && removed) parts.push(`${Math.min(added, removed)} replaced`);
        if (removed > added) parts.push(`${removed - added} deleted`);
        out.push({ text: `${b.name}: gallery photos ${parts.join(", ") || "changed"}`, undo: () => { d.gallery = [...b.gallery]; } });
      }
    });
    base.hardware.forEach(b => {
      const d = draft.hardware.find(h => h.id === b.id);
      if (!d) out.push({ text: `Hardware “${b.name}” deleted`, undo: () => restoreInto(draft.hardware, base.hardware, b) });
      else if (d.img !== b.img) out.push({ text: `${b.name}: image replaced`, undo: () => { d.img = b.img; } });
    });
    return out;
  }
  let changeList = [];

  /* ---------- rendering ---------- */
  function renderStatus() {
    const st = $("#status");
    const dirty = !same(draft, base);
    st.className = "status";
    if (isSaving()) { st.classList.add("saving"); st.textContent = "Saving…"; }
    else if (saveError) { st.classList.add("error"); st.innerHTML = `Last change not saved. <button class="link" id="retry">Retry</button>`; $("#retry").onclick = () => persist(); }
    else if (dirty) { st.classList.add("dirty"); st.textContent = `${changeList.length} unpublished change${changeList.length === 1 ? "" : "s"}, saved as a draft`; }
    else st.textContent = published ? "The live site is up to date" : "No changes yet: the live site shows the original content";
    $("#publishBtn").disabled = !dirty || isSaving() || Boolean(saveError);
    $("#pvPublish").disabled = $("#publishBtn").disabled;
  }

  function card({ key, search = "", img, title, sub, badge, main, del, editLabel = "Edit", emptyText }) {
    return `<article class="card${main ? " main" : ""}" data-key="${esc(key)}" data-search="${esc((title + " " + sub + " " + search).toLowerCase())}">
      <div class="thumb">${img ? `<img loading="lazy" src="${esc(src(img))}" alt="">` : `<div class="none">${esc(emptyText || "No image")}</div>`}
        ${badge ? `<span class="badge">${esc(badge)}</span>` : ""}${busyKey === key ? `<div class="busy">Uploading…</div>` : ""}</div>
      <div class="cap"><b>${esc(title)}</b><span>${esc(sub)}</span></div>
      <div class="acts${del ? "" : " one"}"><button class="btn ghost" data-act="edit" data-key="${esc(key)}">${esc(editLabel)}</button>${del ? `<button class="btn del" data-act="del" data-key="${esc(key)}">Delete</button>` : ""}</div>
    </article>`;
  }

  function render() {
    actions.clear();
    changeList = changes();
    const groups = [];

    // Slideshow
    const slideCards = draft.slides.map((s, i) => {
      const b = base.slides.find(x => x.id === s.id);
      const key = `slide:${s.id}`;
      actions.set(key, {
        edit: url => { s.img = url; },
        del: () => { draft.slides = draft.slides.filter(x => x.id !== s.id); },
        img: s.img,
        confirm: { title: `Delete slide “${s.title}”?`, text: "This slide, with its heading and button, is removed from the home page slideshow." }
      });
      return card({ key, img: s.img, title: s.title, sub: `Home slideshow · slide ${i + 1}`, badge: b && b.img !== s.img ? "Replaced" : "", del: true });
    });
    groups.push(`<section class="group"><h2>Home page slideshow</h2><p class="muted">The large rotating pictures at the top of the home page.</p>
      ${slideCards.length ? `<div class="grid">${slideCards.join("")}</div>` : `<p class="empty">All slides are deleted. Undo a deletion under Unpublished changes to bring one back.</p>`}</section>`);

    // Sections and page headers
    const secCards = Object.entries(draft.sections).map(([k, s]) => {
      const b = base.sections[k];
      const key = `section:${k}`;
      const header = /Hero$/.test(k);
      actions.set(key, {
        edit: url => { s.img = url; },
        del: () => { s.img = null; },
        img: s.img,
        confirm: { title: `Delete the image of “${s.label}”?`, text: header ? "The page header is then shown without a picture." : "This section is then hidden on the website." }
      });
      return card({
        key, img: s.img, title: s.label, sub: header ? "Page header" : "Home page section",
        badge: b && b.img !== s.img && s.img ? (b.img ? "Replaced" : "Added") : "",
        del: Boolean(s.img), editLabel: s.img ? "Edit" : "Add image",
        emptyText: header ? "No image: header shown plain" : "No image: section hidden"
      });
    });
    groups.push(`<section class="group"><h2>Page and section images</h2><p class="muted">Pictures used in home page sections and page headers.</p><div class="grid">${secCards.join("")}</div></section>`);

    // Products
    const prodHtml = draft.categories.map(p => {
      const b = base.categories.find(x => x.id === p.id);
      const group = draft.groups.find(g => g.id === p.group)?.name || "";
      const mainKey = `product:${p.id}`;
      // Slides and home page sections that promote this product go with it.
      const linkedSlides = draft.slides.filter(s => s.href === `#${p.id}`);
      const linkedSections = Object.values(draft.sections).filter(s => s.product === p.id && s.img);
      const alsoNames = [...linkedSlides.map(s => `the slideshow slide “${s.title}”`), ...linkedSections.map(s => `the “${s.label.replace(/^Home: /, "")}”`)];
      actions.set(mainKey, {
        edit: url => { p.hero = url; },
        del: () => {
          draft.categories = draft.categories.filter(x => x.id !== p.id);
          draft.slides = draft.slides.filter(s => s.href !== `#${p.id}`);
          for (const s of Object.values(draft.sections)) if (s.product === p.id) s.img = null;
        },
        img: p.hero,
        confirm: {
          title: `Delete “${p.name}”?`,
          text: `This is the product's main image. Deleting it removes the product “${p.name}” and all of its information (description, technical data, models and ${p.gallery.length} gallery photo${p.gallery.length === 1 ? "" : "s"}) from every page of the website${alsoNames.length ? `, together with ${alsoNames.join(" and ")}` : ""}.`,
          ok: "Delete product"
        }
      });
      const cards = [card({ key: mainKey, img: p.hero, title: "Main image", sub: "Deleting removes the product", badge: b && b.hero !== p.hero ? "Replaced" : "", main: true, del: true })];
      p.gallery.forEach((u, i) => {
        const key = `gallery:${p.id}:${i}`;
        actions.set(key, {
          edit: url => { p.gallery[i] = url; },
          del: () => { p.gallery.splice(i, 1); },
          img: u,
          confirm: { title: "Delete this gallery photo?", text: `The photo is removed from the “${p.name}” gallery. The product stays on the website.` }
        });
        cards.push(card({ key, img: u, title: `Gallery photo ${i + 1}`, sub: p.short || p.name, badge: b && !b.gallery.includes(u) ? "New" : "", del: true }));
      });
      return `<div class="product" data-search="${esc((p.name + " " + group).toLowerCase())}"><div class="product-h"><h3>${esc(p.name)}</h3><span class="muted small">${esc([group, p.rating].filter(Boolean).join(" · "))}</span></div><div class="grid">${cards.join("")}</div></div>`;
    });
    groups.push(`<section class="group"><h2>Products</h2><p class="muted">The black-framed card is each product's main image.</p>${prodHtml.join("") || `<p class="empty">All products are deleted.</p>`}</section>`);

    // Hardware, grouped by type like on the website
    const hwCard = h => {
      const b = base.hardware.find(x => x.id === h.id);
      const key = `hw:${h.id}`;
      actions.set(key, {
        edit: url => { h.img = url; },
        del: () => { draft.hardware = draft.hardware.filter(x => x.id !== h.id); },
        img: h.img,
        confirm: { title: `Delete “${h.name}”?`, text: `Removes “${h.name}” and its information from the hardware range on the website.`, ok: "Delete item" }
      });
      return card({ key, search: h.type, img: h.img, title: h.name, sub: h.note, badge: b && b.img !== h.img ? "Replaced" : "", del: true });
    };
    const hwHtml = hardwareTypes().map(([t, items]) => `<div class="hwt"><h3>${esc(t)}</h3><div class="grid">${items.map(hwCard).join("")}</div></div>`).join("");
    groups.push(`<section class="group"><h2>Exit hardware</h2><p class="muted">Items shown in the hardware range.</p>${hwHtml || `<p class="empty">All hardware items are deleted.</p>`}</section>`);

    $("#groups").innerHTML = groups.join("");
    renderMenus();
    applyFilter();

    // Pending changes
    $("#changesBox").hidden = !changeList.length && same(draft, base);
    $("#changesList").innerHTML = changeList.map((c, i) => `<li><span>${esc(c.text)}</span><button class="link" data-undo="${i}">Undo</button></li>`).join("");
    renderStatus();
  }

  function hardwareTypes() {
    const m = new Map();
    draft.hardware.forEach(h => { const t = h.type || "More hardware"; m.set(t, [...(m.get(t) || []), h]); });
    return [...m];
  }

  /* ---------- jump menus: every image, grouped like the website's top bar ---------- */
  let openMenu = "", megaTimer;
  function renderMenus() {
    const row = (key, img, name) => `<button class="m-row" data-jump="${esc(key)}">${img ? `<img loading="lazy" src="${esc(src(img))}" alt="">` : "<i></i>"}<span>${esc(name)}</span></button>`;
    const col = (title, rows) => rows.length ? `<div class="m-col"><h3>${esc(title)}</h3>${rows.join("")}</div>` : "";
    const products = g => draft.categories.filter(c => c.group === g).map(c => row(`product:${c.id}`, c.hero, c.short || c.name));
    const sections = Object.entries(draft.sections);
    const menus = [
      { id: "all", name: "All products", html: draft.groups.map(g => col(g.name, products(g.id))).join("") },
      { id: "pages", name: "Home & pages", html: col("Home page slideshow", draft.slides.map(s => row(`slide:${s.id}`, s.img, s.title)))
        + col("Home page sections", sections.filter(([k]) => !/Hero$/.test(k)).map(([k, s]) => row(`section:${k}`, s.img, s.label)))
        + col("Page headers", sections.filter(([k]) => /Hero$/.test(k)).map(([k, s]) => row(`section:${k}`, s.img, s.label))) },
      ...draft.groups.map(g => ({ id: `g-${g.id}`, name: g.short || g.name, html: col(g.name, products(g.id))
        + (g.id === "hardware" ? hardwareTypes().map(([t, items]) => col(t, items.map(h => row(`hw:${h.id}`, h.img, h.name)))).join("") : "") }))
    ].filter(m => m.html);
    $("#anav").innerHTML = menus.map(m => `<button data-menu="${esc(m.id)}" aria-expanded="false" aria-controls="mega">${esc(m.name)}<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5"/></svg></button>`).join("");
    $("#mega").innerHTML = menus.map(m => `<div class="m-panel" data-panel="${esc(m.id)}" hidden><div class="m-flow">${m.html}</div></div>`).join("");
    openMenu = ""; $("#mega").hidden = true;
  }
  function setMenu(id) {
    clearTimeout(megaTimer);
    if (id === openMenu) return;
    openMenu = id;
    const mega = $("#mega");
    mega.hidden = !id;
    document.querySelectorAll(".m-panel").forEach(p => { p.hidden = p.dataset.panel !== id; });
    document.querySelectorAll("#anav button").forEach(b => b.setAttribute("aria-expanded", b.dataset.menu === id));
    if (id) { mega.style.maxHeight = `${Math.max(240, innerHeight - $(".bar").getBoundingClientRect().bottom)}px`; mega.scrollTop = 0; }
  }
  function jumpTo(key) {
    setMenu("");
    $("#filter").value = ""; applyFilter();
    const el = document.querySelector(`#groups .card[data-key="${key}"]`);
    if (!el) return;
    document.querySelectorAll(".card.hit").forEach(c => c.classList.remove("hit"));
    el.classList.add("hit");
    el.scrollIntoView({ block: "center" });
    el.querySelector("[data-act=edit]").focus({ preventScroll: true });
  }
  {
    const bar = $(".bar");
    let hovered = ""; // opened by the mouse resting on it: a click then keeps it open
    bar.addEventListener("pointerover", e => {
      if (e.pointerType !== "mouse") return;
      clearTimeout(megaTimer);
      if (e.target.closest("#mega")) return;
      const id = e.target.closest("[data-menu]")?.dataset.menu || "";
      if (id !== openMenu) megaTimer = setTimeout(() => { hovered = id; setMenu(id); }, 130);
    });
    bar.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") { clearTimeout(megaTimer); megaTimer = setTimeout(() => setMenu(""), 250); } });
    $("#anav").addEventListener("click", e => {
      const id = e.target.closest("[data-menu]")?.dataset.menu;
      if (!id) return;
      const keep = hovered === id && openMenu === id;
      hovered = "";
      setMenu(openMenu === id && !keep ? "" : id);
      if (e.detail === 0 && openMenu) document.querySelector(".m-panel:not([hidden]) .m-row")?.focus();
    });
    $("#mega").addEventListener("click", e => { const b = e.target.closest("[data-jump]"); if (b) jumpTo(b.dataset.jump); });
    bar.addEventListener("keydown", e => {
      if (e.key !== "Escape" || !openMenu) return;
      document.querySelector(`#anav [data-menu="${openMenu}"]`).focus();
      setMenu("");
    });
    bar.addEventListener("focusout", e => { if (openMenu && e.relatedTarget && !bar.contains(e.relatedTarget)) setMenu(""); });
    addEventListener("pointerdown", e => { if (openMenu && !bar.contains(e.target)) setMenu(""); });
  }

  function applyFilter() {
    const q = $("#filter").value.trim().toLowerCase();
    document.querySelectorAll("#groups .product").forEach(el => { el.hidden = Boolean(q) && !el.dataset.search.includes(q); });
    document.querySelectorAll("#groups .group > .grid > .card, #groups .hwt .card").forEach(el => { el.hidden = Boolean(q) && !el.dataset.search.includes(q); });
    document.querySelectorAll("#groups .hwt").forEach(el => { el.hidden = !el.querySelector(".card:not([hidden])"); });
  }
  $("#filter").addEventListener("input", applyFilter);

  /* ---------- edit (replace image) ---------- */
  let editKey = "";
  async function prepareImage(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Please choose a JPG, PNG or WebP image.");
    if (file.size > 30 * 1024 * 1024) throw new Error("That file is too large (30 MB at most).");
    let bmp;
    try { bmp = await createImageBitmap(file); } catch { throw new Error("This image could not be read. Try another file."); }
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close?.();
    let q = 0.86, blob;
    do {
      blob = await new Promise(r => canvas.toBlob(r, "image/jpeg", q));
      q -= 0.1;
    } while (blob && blob.size > 2.5 * 1024 * 1024 && q > 0.4);
    if (!blob) throw new Error("This image could not be processed.");
    const data = await new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result).split(",")[1]);
      fr.onerror = () => rej(new Error("This image could not be read."));
      fr.readAsDataURL(blob);
    });
    return { data, type: "image/jpeg" };
  }

  $("#fileInput").addEventListener("change", async e => {
    const file = e.target.files[0];
    e.target.value = "";
    const key = editKey;
    if (!file || !actions.has(key)) return;
    busyKey = key; render();
    try {
      await saving; // one change at a time
      const img = await prepareImage(file);
      const { url } = await admin("upload", img);
      const act = actions.get(key);
      if (!act) throw new Error("That image no longer exists.");
      act.edit(url);
      busyKey = "";
      await persist("Image replaced. Preview it, then publish.");
    } catch (err) {
      busyKey = ""; render();
      toast(err.message, true);
    }
  });

  // Images published a moment ago are not on the live site until Vercel has redeployed:
  // show them through the admin API meanwhile.
  addEventListener("error", e => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.retried) return;
    const m = (img.getAttribute("src") || "").match(/assets\/uploads\/([\w.-]+)$/);
    if (m) { img.dataset.retried = "1"; img.src = `/api/admin?action=image&f=${m[1]}`; }
  }, true);

  /* ---------- confirm dialog ---------- */
  let modalResolve = null;
  function confirmBox({ title, text, ok = "Delete", img, danger = true }) {
    $("#mTitle").textContent = title;
    $("#mText").textContent = text;
    $("#mOk").textContent = ok;
    $("#mOk").className = danger ? "btn danger" : "btn";
    $("#mImg").hidden = !img;
    if (img) { delete $("#mImg").dataset.retried; $("#mImg").src = src(img); }
    $("#modal").hidden = false;
    setTimeout(() => $("#mCancel").focus(), 30);
    return new Promise(r => { modalResolve = r; });
  }
  function closeModal(result) {
    if ($("#modal").hidden) return;
    $("#modal").hidden = true;
    const r = modalResolve; modalResolve = null;
    r?.(result);
  }
  $("#mOk").onclick = () => closeModal(true);
  $("#mCancel").onclick = () => closeModal(false);
  $("#modal").addEventListener("click", e => { if (e.target.id === "modal") closeModal(false); });
  addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (!$("#modal").hidden) closeModal(false);
    else if (!$("#pv").hidden) closePreview();
  });

  /* ---------- clicks on cards and undo ---------- */
  $("#groups").addEventListener("click", async e => {
    const b = e.target.closest("[data-act]");
    if (!b || busyKey) return;
    const key = b.dataset.key, act = actions.get(key);
    if (!act) return;
    if (b.dataset.act === "edit") {
      editKey = key;
      $("#fileInput").click();
      return;
    }
    const ok = await confirmBox({ ...act.confirm, img: act.img });
    if (!ok || actions.get(key) !== act) return;
    act.del();
    persist("Deleted. It stays on the live site until you publish.");
  });

  $("#changesList").addEventListener("click", e => {
    const b = e.target.closest("[data-undo]");
    if (!b) return;
    const c = changeList[+b.dataset.undo];
    if (!c) return;
    c.undo();
    persist("Change undone.");
  });

  /* ---------- discard & publish ---------- */
  $("#discardBtn").onclick = async () => {
    const ok = await confirmBox({ title: "Discard all unpublished changes?", text: "Every change since the last publish is thrown away, including uploaded images. The live site is not affected.", ok: "Discard changes" });
    if (!ok) return;
    try {
      await saving;
      const res = await admin("discard", {});
      published = res.published;
      base = published || defaults;
      draft = clone(base);
      saveError = "";
      render();
      toast("Changes discarded.");
    } catch (err) { toast(err.message, true); }
  };

  async function publish() {
    await saving;
    if (saveError) { toast("Fix the unsaved change first (press Retry).", true); return; }
    const n = changeList.length;
    const ok = await confirmBox({ title: "Publish to the live website?", text: `${n} change${n === 1 ? "" : "s"} will go live for every visitor in about a minute. Deleted products and images are removed from the website for good.`, ok: "Publish now", danger: false });
    if (!ok) return;
    $("#publishBtn").disabled = true; $("#pvPublish").disabled = true;
    try {
      const res = await admin("publish", { content: draft });
      published = res.published;
      base = published;
      draft = clone(base);
      render();
      if (!$("#pv").hidden) reloadPreview();
      toast("Published. Vercel is updating the live site; the changes show in about a minute.");
    } catch (err) {
      renderStatus();
      toast(`Not published: ${err.message}`, true);
    }
  }
  $("#publishBtn").onclick = publish;
  $("#pvPublish").onclick = publish;

  /* ---------- preview ---------- */
  function pages() {
    return [["", "Home"], ["collections", "All products"], ["about", "About"], ["contact", "Enquiry"], ...draft.categories.map(c => [c.id, c.name])];
  }
  async function openPreview() {
    await saving;
    $("#pvPage").innerHTML = pages().map(([h, n]) => `<option value="${esc(h)}">${esc(n)}</option>`).join("");
    $("#pv").hidden = false;
    document.body.style.overflow = "hidden";
    reloadPreview();
  }
  function reloadPreview() {
    $("#pvFrame").src = `/?preview=1&t=${Date.now()}#${encodeURIComponent($("#pvPage").value || "")}`;
  }
  function closePreview() {
    $("#pv").hidden = true;
    document.body.style.overflow = "";
    $("#pvFrame").src = "about:blank";
  }
  $("#previewBtn").onclick = openPreview;
  $("#pvClose").onclick = closePreview;
  $("#pvPage").onchange = () => {
    const w = $("#pvFrame").contentWindow;
    try { w.location.hash = $("#pvPage").value; } catch { reloadPreview(); }
  };
  document.querySelectorAll(".seg button").forEach(b => b.onclick = () => {
    document.querySelectorAll(".seg button").forEach(x => x.classList.toggle("on", x === b));
    $("#pvFrame").style.width = b.dataset.w;
  });

  boot();
}
