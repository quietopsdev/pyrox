/* Pyrox website.
   Visitors load the static file content/published.json, which the admin panel updates
   on Publish (it is committed to the repository and Vercel redeploys). If it is missing,
   the built-in content/default.json is used.
   Add ?preview=1 to the address to see the admin's unpublished draft (admin sign-in needed). */

const PREVIEW = new URLSearchParams(location.search).get("preview") === "1";

async function loadContent() {
  const getJson = async (url, opts = {}) => {
    try {
      const r = await fetch(url, { credentials: "same-origin", cache: "no-cache", ...opts });
      return { ok: r.ok, status: r.status, data: r.ok ? await r.json() : null };
    } catch {
      return { ok: false, status: 0, data: null };
    }
  };
  let note = "";
  if (PREVIEW) {
    const r = await getJson("/api/content?preview=1", { cache: "no-store" });
    if (r.ok && r.data.content) return { content: r.data.content, preview: true, note };
    if (r.status === 401) note = "signin"; // not signed in: show the live content
  }
  for (const url of ["content/published.json", "content/default.json"]) {
    const r = await getJson(url);
    if (r.ok && r.data) return { content: r.data, preview: PREVIEW && !note, note };
  }
  throw new Error("Content could not be loaded");
}

// In the admin preview, images published a moment ago may not be deployed yet:
// load them through the admin API until Vercel has finished.
if (PREVIEW) {
  addEventListener("error", e => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.retried) return;
    const m = (img.getAttribute("src") || "").match(/assets\/uploads\/([\w.-]+)$/);
    if (m) { img.dataset.retried = "1"; img.src = `/api/admin?action=image&f=${m[1]}`; }
  }, true);
}

function start(D, meta) {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const app = $("#app");
  const cats = D.categories;
  const sec = D.sections || {};
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Catalogues (PDF). "product" links one to a product page; "also" lists older product links that now open it.
  const docs = (D.catalogues || []).map(d => ({ ...d, kind: "doc", hero: d.cover }));
  const byId = Object.fromEntries([...docs.flatMap(d => (d.also || []).map(a => [a, d])), ...docs.map(d => [d.id, d]),
    ...cats.map(c => [c.id, { ...c, kind: "cat" }]), ...D.hardware.map(h => [h.id, { ...h, kind: "hw", hero: h.img }])]);
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };
  const heart = '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';
  const PAGES = ["", "home", "collections", "catalogues", "about", "contact", "enquiry"];
  // A link to a product that was deleted goes to the collections page instead.
  const link = href => {
    const h = String(href || "").replace(/^#/, "");
    return PAGES.includes(h) || ["cat", "doc"].includes(byId[h]?.kind) || groupOf(h) || docGroupOf(h) ? `#${h}` : "#collections";
  };
  const firstOfGroup = g => cats.find(c => c.group === g);
  // Each group has its own page (#group-glass). Exit hardware opens the hardware page.
  const groupHref = g => (!firstOfGroup(g) ? "#collections" : g === "hardware" ? `#${firstOfGroup(g).id}` : `#group-${g}`);
  const groupOf = h => D.groups.find(g => `group-${g.id}` === h && firstOfGroup(g.id));
  const docsIn = g => docs.filter(d => d.group === g);
  const docGroups = () => D.groups.filter(g => docsIn(g.id).length);
  const docGroupOf = h => docGroups().find(g => `catalogues-${g.id}` === h);
  // Built-in drawings are shown whole on a light background; photos fill their frame.
  const isArt = src => /assets\/img\/art-/.test(src || "");

  /* ---------- preview banner ---------- */
  const inAdminFrame = window.self !== window.top; // shown inside the admin's preview window
  if ((meta.preview && !inAdminFrame) || meta.note === "signin") {
    const bar = document.createElement("div");
    bar.className = "pv-bar";
    bar.innerHTML = meta.preview
      ? `<b>Preview</b><span>This shows unpublished changes. Visitors still see the live site.</span><a href="/admin/">Back to admin</a>`
      : `<b>Preview unavailable</b><span>Sign in to the admin panel to see unpublished changes.</span><a href="/admin/" target="_top">Sign in</a>`;
    document.body.prepend(bar);
  }

  /* ---------- enquiry list ---------- */
  let list = [...new Set(store.get("pyrox-enquiry", []).filter(id => byId[id]).map(id => byId[id].id))];
  const inList = id => list.includes(id);
  function toggle(id) {
    if (!byId[id]) return;
    list = inList(id) ? list.filter(x => x !== id) : [...list, id];
    store.set("pyrox-enquiry", list);
    syncBag();
    $$(`[data-fav="${id}"]`).forEach(b => { b.classList.toggle("on", inList(id)); b.setAttribute("aria-pressed", inList(id)); });
    $$(`[data-add="${id}"]`).forEach(setAddBtn);
    toast(inList(id) ? `${byId[id].short || byId[id].name} added to your enquiry` : "Removed from your enquiry", inList(id));
    if (route() === "contact") renderList();
  }
  function syncBag() {
    const b = $("#bagCount");
    b.textContent = list.length;
    b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
  }
  function setAddBtn(b) {
    const on = inList(b.dataset.add);
    b.classList.toggle("added", on);
    b.textContent = on ? "Added to enquiry ✓" : "Add to enquiry";
  }
  let tt;
  function toast(msg, withLink) {
    const t = $("#toast");
    t.innerHTML = esc(msg) + (withLink ? ' <a href="#contact">View enquiry</a>' : "");
    t.classList.add("on");
    clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 3200);
  }

  /* ---------- pieces ---------- */
  // A hardware item opens the hardware page at that item.
  const itemHref = it => (it.kind === "hw" && !byId["panic-exit-devices"] ? "#collections" : `#${esc(it.id)}`);
  const card = it => `
    <article class="card${isArt(it.hero) ? " art" : ""}"${it.kind === "hw" ? ` data-hw="${esc(it.id)}"` : ""}>
      <button class="fav ${inList(it.id) ? "on" : ""}" data-fav="${esc(it.id)}" aria-pressed="${inList(it.id)}" aria-label="Add ${esc(it.name)} to enquiry">${heart}</button>
      <a href="${itemHref(it)}">
        <div class="ph"><img loading="lazy" src="${esc(it.hero)}" alt="${esc(it.name)}"></div>
        <div class="info"><h3>${esc(it.short || it.name)}</h3><div class="meta">${esc(it.rating || it.note)}</div></div>
      </a>
    </article>`;
  const docCard = d => `
    <article class="card doc" data-doc="${esc(d.id)}">
      ${byId[d.product]?.kind === "cat" ? "" : `<button class="fav ${inList(d.id) ? "on" : ""}" data-fav="${esc(d.id)}" aria-pressed="${inList(d.id)}" aria-label="Add ${esc(d.name)} to enquiry">${heart}</button>`}
      <a href="${esc(d.file)}" target="_blank" rel="noopener" aria-label="Open the ${esc(d.name)} catalogue (PDF, new tab)">
        <div class="ph"><img loading="lazy" src="${esc(d.cover)}" alt=""></div>
        <div class="info"><h3>${esc(d.name)}</h3><div class="meta">PDF · ${esc(d.pages)} pages · ${esc(d.mb)} MB</div></div>
      </a>
      <div class="doc-act"><a href="${esc(d.file)}" target="_blank" rel="noopener">View</a><a href="${esc(d.file)}" download>Download</a>${byId[d.product]?.kind === "cat" ? `<a href="#${esc(d.product)}">Product</a>` : ""}</div>
    </article>`;
  const anyCard = it => (it.kind === "doc" ? docCard(it) : card(it));
  const docTiles = items => `<div class="tiles docs">${items.map(docCard).join("")}</div>`;
  const groupChip = g => `<a class="chip" href="${groupHref(g.id)}"><img loading="lazy" src="${esc(firstOfGroup(g.id).hero)}" alt="">${esc(g.name)}</a>`;
  const productChip = (c, copy) => `<a class="chip" href="#${esc(c.id)}"${copy ? ' tabindex="-1"' : ""}><img src="${esc(c.hero)}" alt="" draggable="false">${esc(c.short || c.name)}</a>`;
  // Moving banner: the row is shown twice, so it can loop without a jump. The second copy is hidden from screen readers.
  const marquee = items => `<div class="marq" style="--n:${items.length}"><div class="marq-t">${[0, 1].map(copy => `<div class="marq-set"${copy ? ' aria-hidden="true"' : ""}>${items.map(c => productChip(c, copy)).join("")}</div>`).join("")}</div></div>
    <p class="marq-ctl"><button type="button" data-marq aria-pressed="false">Pause</button></p>`;
  const carousel = (id, items) => `
    <div class="car-wrap"><div class="car${items.some(i => i.kind === "hw") ? " hw" : ""}" id="${id}" tabindex="0" aria-label="Products">${items.map(card).join("")}</div>
    <div class="car-nav"><button data-car="${id}" data-dir="-1" aria-label="Previous">‹</button><button data-car="${id}" data-dir="1" aria-label="Next">›</button></div></div>`;
  const groupItems = g => (g === "hardware"
    ? [byId["panic-exit-devices"], ...D.hardware.map(h => byId[h.id])]
    : cats.filter(c => c.group === g).map(c => byId[c.id])).filter(Boolean);
  // Hardware items in catalogue order, grouped by type.
  const hardwareTypes = () => {
    const m = new Map();
    D.hardware.forEach(h => { const t = h.type || "More hardware"; m.set(t, [...(m.get(t) || []), byId[h.id]]); });
    return [...m];
  };
  const liveGroups = () => D.groups.filter(g => groupItems(g.id).length);
  const chips = () => `<div class="chips">${liveGroups().filter(g => firstOfGroup(g.id)).map(groupChip).join("")}</div>`;
  const tiles = g => { const items = groupItems(g); return `<div class="tiles${g === "hardware" ? " hw" : items.every(i => isArt(i.hero)) ? " arts" : ""}">${items.map(card).join("")}</div>`; };
  const pageHero = (img, inner, style = "") =>
    `<section class="c-hero${img ? "" : " noimg"}"${style}>${img ? `<img src="${esc(img)}" alt="">` : ""}<div class="txt">${inner}</div></section>`;

  /* ---------- views ---------- */
  function home() {
    const slides = D.slides || [];
    const tabs = liveGroups();
    const special = ["bulletproof-doors", "x-ray-doors", "soundproof-doors", "fire-cabinet", "fire-security-doors", "passage-control"].map(id => byId[id]).filter(Boolean);
    return `
    ${slides.length ? `<section class="hero" aria-roledescription="carousel" aria-label="Featured">
      ${slides.map((s, i) => `<div class="slide ${i ? "" : "on"}" aria-hidden="${!!i}"><img src="${esc(s.img)}" alt="" ${i ? 'loading="lazy"' : ""}>
        <div class="hero-txt"><h1>${esc(s.title)}</h1><p>${esc(s.text)}</p><a class="ulink" href="${link(s.href)}">${esc(s.cta)}</a></div></div>`).join("")}
      ${slides.length > 1 ? `<div class="dots">${slides.map((_, i) => `<button data-slide="${i}" class="${i ? "" : "on"}" aria-label="Show slide ${i + 1}"></button>`).join("")}</div>` : ""}
    </section>` : ""}

    ${cats.length ? `<section class="sec rv marq-sec">
      <div class="sec-h"><h2>Explore the collections</h2><p>${cats.length} ${cats.length === 1 ? "product" : "products"}, from steel fire doors to exit hardware.</p></div>
      ${marquee(liveGroups().flatMap(g => cats.filter(c => c.group === g.id)))}
    </section>` : ""}

    ${tabs.length ? `<section class="sec rv" style="padding-top:0">
      <div class="tabs" role="tablist">${tabs.map((g, i) => `<button role="tab" data-tab="${esc(g.id)}" class="${i ? "" : "on"}" aria-selected="${!i}">${esc(g.name)}</button>`).join("")}</div>
      <div id="tabPanel">${carousel("car1", groupItems(tabs[0].id))}</div>
    </section>` : ""}

    ${sec.about?.img ? `<section class="split rv">
      <div class="pic"><img loading="lazy" src="${esc(sec.about.img)}" alt="Pyrox facility"></div>
      <div class="txt">
        <h2>About Pyrox</h2>
        <p>Fire safety and exit systems for buildings where people live, work and travel: doors, hardware, glazing, ventilation, passive fire protection, cable protection and façade barriers.</p>
        <a class="ulink" href="#about" style="align-self:flex-start">Discover our story</a>
      </div>
    </section>` : ""}

    <section class="figs rv" aria-label="Key figures">
      <div><b>${cats.length}</b><span>products</span></div>
      <div><b><em>EI</em>120</b><span>highest fire class, solid steel doors</span></div>
      <div><b>60 mm</b><span>lead shielding in X-ray doors</span></div>
      <div><b>300 kg</b><span>load on ENS300 concealed hinges</span></div>
    </section>

    ${sec.feature?.img ? `<section class="feature rv">
      <img loading="lazy" src="${esc(sec.feature.img)}" alt="Fire door with a panic push bar">
      <div class="txt"><h2>Panic Exit Devices</h2><p>Cross bars, touch bars, trims, hinges and ANSI grade 1 closers that complete every fire-rated door.</p><a class="ulink" href="${link("#panic-exit-devices")}">Shop the hardware</a></div>
    </section>` : ""}

    ${special.length ? `<section class="sec rv">
      <div class="sec-h"><h2>Specialist protection</h2><p>When fire is only one of the risks.</p></div>
      ${carousel("car2", special)}
    </section>` : ""}

    ${sec.certified?.img ? `<section class="split rv" style="background:#0b0b0b;color:#fff">
      <div class="txt">
        <h2>Certified where it matters</h2>
        <p style="color:#cfcfcf">Pyrox doors are certified by competent institutions and authorities under the applicable standards, and every frame carries its own data plate with type, fire class and classification report.</p>
        <a class="ulink" href="${link("#steel-fire-doors")}" style="align-self:flex-start">See the technical data</a>
      </div>
      <div class="pic"><img loading="lazy" src="${esc(sec.certified.img)}" alt="Steel fire door in an underground car park"></div>
    </section>` : ""}`;
  }

  function collections() {
    const groups = liveGroups();
    return `
    ${pageHero(sec.collectionsHero?.img, `<div class="crumbs"><a href="#">Home</a> / All products</div><h1>All collections</h1><p>Fire doors, specialist doors, smoke control and exit hardware.</p>`, ' style="height:min(50vh,460px)"')}
    ${groups.length ? groups.map(g => `<section class="sec rv"><div class="sec-h"><h2>${esc(g.name)}</h2></div>${tiles(g.id)}</section>`).join("")
      : `<section class="sec"><p class="empty-note">No products are listed at the moment.</p></section>`}`;
  }

  function catalogues() {
    const groups = docGroups();
    return `
    <section class="sec">
      <div class="sec-h"><h1 class="h-page">Catalogues</h1><p>View or download the Pyrox catalogue for each product. Products shown only here can be added to your enquiry with the heart.</p></div>
      ${groups.length ? `<div class="doc-find"><label>Find a catalogue<input id="docQ" type="search" autocomplete="off" placeholder="Damper, glass, cable…"></label></div>
      <nav class="doc-jump" aria-label="Catalogue groups">${groups.map(g => `<a href="#catalogues-${esc(g.id)}">${esc(g.name)}</a>`).join("")}</nav>
      ${groups.map(g => `<section class="doc-group" id="cg-${esc(g.id)}"><h2>${esc(g.name)}</h2>${docTiles(docsIn(g.id))}</section>`).join("")}
      <p class="empty-note" id="docNone" hidden>No catalogues match your search.</p>` : `<p class="empty-note">No catalogues are listed at the moment.</p>`}
    </section>`;
  }
  function filterDocs() {
    const q = $("#docQ").value.trim().toLowerCase();
    let n = 0;
    $$(".doc-group").forEach(g => {
      let shown = 0;
      g.querySelectorAll("[data-doc]").forEach(c => { const d = byId[c.dataset.doc]; c.hidden = !docText(d).includes(q); if (!c.hidden) shown++; });
      g.hidden = !shown; n += shown;
    });
    $("#docNone").hidden = n > 0;
  }
  const docText = d => [d.name, d.note, ...(d.also || []), D.groups.find(g => g.id === d.group)?.name].join(" ").replace(/-/g, " ").toLowerCase() + " " + d.name.toLowerCase();

  function groupPage(g) {
    const first = firstOfGroup(g.id), n = groupItems(g.id).length;
    return `
    ${pageHero(isArt(first.hero) ? "" : first.hero, `<div class="crumbs"><a href="#">Home</a> / <a href="#collections">All products</a> / ${esc(g.name)}</div><h1>${esc(g.name)}</h1><p>${n} product${n === 1 ? "" : "s"}</p>`, ' style="height:min(50vh,460px)"')}
    <section class="sec">${tiles(g.id)}</section>
    <section class="sec" style="padding-top:0"><div class="sec-h"><h2>Other collections</h2></div>${chips()}</section>`;
  }

  function collection(c) {
    const art = isArt(c.hero);
    const related = cats.filter(x => x.group === c.group && x.id !== c.id).map(x => byId[x.id]);
    const others = related.length ? related : cats.filter(x => x.id !== c.id).slice(0, 4).map(x => byId[x.id]);
    const group = D.groups.find(g => g.id === c.group) || { name: "Products" };
    const pics = [c.hero, ...(c.gallery || [])];
    const own = docs.filter(d => d.product === c.id);
    return `
    ${pageHero(art ? "" : c.hero, `<div class="crumbs"><a href="#">Home</a> / <a href="${c.group === "hardware" ? "#collections" : groupHref(c.group)}">${esc(group.name)}</a> / ${esc(c.name)}</div>
      <h1>${esc(c.name)}</h1><p>${esc(c.lead)}</p>`)}

    <section class="sec">
      <div class="c-body">
        <div class="c-intro rv">
          ${c.rating ? `<span class="rating">${esc(c.rating)}</span>` : ""}
          <h2>${esc(c.short || c.name)}</h2>
          <p>${esc(c.body)}</p>
          <ul class="models">${(c.models || []).map(m => `<li>${esc(m)}</li>`).join("")}</ul>
          <div class="btn-row"><button class="btn" data-add="${esc(c.id)}">Add to enquiry</button><a class="btn ghost" href="#contact">Request a quote</a>${own.length ? `<a class="btn ghost" href="${esc(own[0].file)}" target="_blank" rel="noopener">View catalogue</a>` : ""}</div>
        </div>
        <div class="rv">
          ${art ? `<img class="c-art" src="${esc(c.hero)}" alt="Drawing of ${esc(c.name)}">` : ""}
          <table class="specs"><caption>Technical data</caption><tbody>
            ${(c.specs || []).map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}
          </tbody></table>
          ${c.note ? `<div class="acc">
            <details><summary>Ratings &amp; certificates</summary><p>Fire rating, test standard and certificate details are confirmed for each product with your quotation.</p></details>
            <details><summary>Installation &amp; service</summary><p>Our team helps you to select the right product and prepare the technical details for your project. Install and maintain every fire safety product in line with its test evidence and local regulations.</p></details>
          </div>` : `<div class="acc">
            <details><summary>Certification</summary><p>The doors are certified by competent institutions and authorities under the applicable standards. Each frame carries a data plate with serial number, product type, fire class and classification report.</p></details>
            <details><summary>Finishes &amp; colours</summary><p>Galvanised, plasticised in RAL colours, or with a decorative veneer, depending on the model. Hardware finishes include satin stainless steel, silver, PVD, black and red.</p></details>
            <details><summary>Installation &amp; service</summary><p>Our team supports installation details, door swing, rough and clearance openings and the right hardware set for each escape route.</p></details>
          </div>`}
        </div>
      </div>
    </section>

    ${own.length ? `<section class="sec rv" style="padding-top:0"><div class="sec-h"><h2>${own.length > 1 ? "Catalogues" : "Catalogue"}</h2></div>${docTiles(own)}</section>` : ""}

    ${pics.length > 1 ? `<section class="sec rv" style="padding-top:0"><div class="sec-h"><h2>In place</h2></div>
      <div class="gallery${c.id === "panic-exit-devices" ? " hw" : ""}">${pics.map((g, i) => `<button data-lb="${i}" aria-label="Open image ${i + 1}"><img loading="lazy" src="${esc(g)}" alt="${esc(c.name)} installation ${i + 1}"></button>`).join("")}</div></section>` : ""}

    ${c.id === "panic-exit-devices" && D.hardware.length ? `<section class="sec rv" style="padding-top:0"><div class="sec-h"><h2>Hardware range</h2></div>${hardwareTypes().map(([t, items]) => `<h3 class="hw-type">${esc(t)}</h3><div class="tiles">${items.map(card).join("")}</div>`).join("")}</section>` : ""}

    ${others.length ? `<section class="sec rv" style="padding-top:0"><div class="sec-h"><h2>You may also like</h2></div>${carousel("car3", others)}</section>` : ""}`;
  }

  function about() {
    return `
    ${pageHero(sec.aboutHero?.img, `<div class="crumbs"><a href="#">Home</a> / About</div><h1>Technology for a safer way out</h1><p>Pyrox is a Carl Fitch enterprise.</p>`)}
    <section class="sec rv"><div class="about-txt">
      <p style="font-size:clamp(18px,2vw,22px);color:#000">Pyrox designs and supplies fire safety and exit systems for buildings where people live, work and travel. Our name stands for one idea: technology for a safer way out.</p>
      <p>Our range covers the whole fire strategy of a building, from fire doors, panic exit devices and door hardware to glazing, ventilation, passive fire protection, cable protection and façade barriers.</p>
      <h3>What we do</h3><p>We help architects, contractors and building owners to keep fire and smoke contained, and escape routes open. We bring doors, hardware and fire protection products together, so that they are specified and planned as one system.</p>
      <h3>Who we work for</h3><p>Our solutions are made for offices, commercial and hospitality buildings, industrial facilities, transport and tunnel projects, healthcare spaces and residential complexes.</p>
      <h3>How we work</h3><p>We start with how a building is used and how people will leave it. We then help to select the right products and prepare the technical details. Every fire safety product should be chosen, installed and maintained in line with its test evidence and local regulations.</p>
    </div></section>
    <section class="figs rv" aria-label="Key figures">
      <div><b>${cats.length}</b><span>products</span></div><div><b><em>EI</em>120</b><span>highest fire class, solid steel doors</span></div>
      <div><b>Class 3</b><span>ballistic resistance, NV-1</span></div><div><b>D120</b><span>smoke downstand rating</span></div>
    </section>
    ${cats.length ? `<section class="sec rv"><div class="sec-h"><h2>Our collections</h2></div>${chips()}</section>` : ""}`;
  }

  function contact() {
    return `
    <section class="sec">
      <div class="sec-h"><h2>Your enquiry</h2><p>Collect the products for your project, add the details and prepare a quote request for our team.</p></div>
      <div class="ct">
        <div><h3 style="font-size:20px;margin-bottom:12px">Selected products</h3><ul class="elist" id="elist"></ul>
          <a class="ulink" href="#collections">Add more products</a></div>
        <div id="formWrap"></div>
      </div>
    </section>`;
  }
  const FIELDS = ["fName", "fCompany", "fEmail", "fPhone", "fCountry", "fType", "fMsg"];
  function renderForm() {
    const d = store.get("pyrox-draft", {});
    $("#formWrap").innerHTML = `
      <form class="form" id="qForm">
        <div class="two"><label>Full name<input id="fName" required autocomplete="name"></label>
        <label>Company<input id="fCompany" autocomplete="organization"></label></div>
        <div class="two"><label>Email<input id="fEmail" type="email" required autocomplete="email"></label>
        <label>Phone<input id="fPhone" type="tel" autocomplete="tel"></label></div>
        <div class="two"><label>Country<input id="fCountry" autocomplete="country-name"></label>
        <label>Project type<select id="fType"><option>Commercial</option><option>Residential</option><option>Hospitality</option><option>Industrial</option><option>Healthcare</option><option>Infrastructure / tunnel</option></select></label></div>
        <label>Project details<textarea id="fMsg" rows="5" placeholder="Quantities, sizes, fire class, deadlines…"></textarea></label>
        <button class="btn" type="submit">Prepare quote request</button>
      </form>`;
    FIELDS.forEach(f => { if (d[f] != null) $("#" + f).value = d[f]; });
  }
  function renderList() {
    const el = $("#elist"); if (!el) return;
    el.innerHTML = list.length ? list.map(id => { const it = byId[id]; return `<li><img src="${esc(it.hero)}" alt=""><div><b style="font-weight:500">${esc(it.name)}</b><div style="color:#6b6b6b;font-size:13px">${esc(it.rating || it.note)}</div></div><button class="rm" data-rm="${esc(id)}">Remove</button></li>`; }).join("")
      : `<li class="empty-note" style="display:block">Your enquiry list is empty. Tap the heart on any product to add it.</li>`;
  }

  /* ---------- router ---------- */
  const route = () => { const h = decodeURIComponent(location.hash.slice(1)); return h === "enquiry" ? "contact" : h; };
  let timer;
  function render() {
    const wanted = route();
    const hw = byId[wanted]?.kind === "hw" && byId["panic-exit-devices"] ? wanted : "";
    const doc = byId[wanted]?.kind === "doc" ? byId[wanted].id : ""; // opens the catalogues page at that catalogue
    const dg = docGroupOf(wanted);
    const r = hw ? "panic-exit-devices" : doc || dg ? "catalogues" : wanted;
    clearInterval(timer);
    closeAll();
    closeMega();
    let html, title = "Pyrox | Technology for a safer way out";
    if (r === "collections") { html = collections(); title = "All collections | Pyrox"; }
    else if (r === "catalogues") { html = catalogues(); title = "Catalogues | Pyrox"; }
    else if (r === "about") { html = about(); title = "About | Pyrox"; }
    else if (r === "contact") { html = contact(); title = "Enquiry | Pyrox"; }
    else if (groupOf(r)) { html = groupPage(groupOf(r)); title = `${groupOf(r).name} | Pyrox`; }
    else if (byId[r]?.kind === "cat") { html = collection(byId[r]); title = `${byId[r].name} | Pyrox`; }
    else html = home();
    app.innerHTML = html;
    app.classList.remove("fade"); void app.offsetWidth; app.classList.add("fade");
    document.title = (meta.preview ? "Preview · " : "") + title;
    scrollTo({ top: 0, behavior: "instant" });
    const navHref = byId[r]?.group ? groupHref(byId[r].group) : "#" + r;
    $$(".catnav a").forEach(a => a.classList.toggle("on", !!r && a.getAttribute("href") === navHref));
    $$("[data-add]").forEach(setAddBtn);
    if (r === "contact") { renderList(); renderForm(); }
    startHero();
    observe();
    if (hw) showItem(`#app .tiles [data-hw="${hw}"]`);
    if (doc) showItem(`#app [data-doc="${doc}"]`);
    if (dg) $(`#cg-${dg.id}`).scrollIntoView({ block: "start", behavior: "instant" });
  }
  function showItem(selector) {
    const el = $(selector);
    if (!el) return;
    el.closest(".rv")?.classList.add("in");
    el.classList.add("hit");
    el.scrollIntoView({ block: "center", behavior: "instant" });
  }

  function startHero() {
    const s = $$(".slide"), d = $$(".dots button"); if (s.length < 2) return;
    let i = 0;
    const go = n => { i = (n + s.length) % s.length; s.forEach((x, k) => { x.classList.toggle("on", k === i); x.setAttribute("aria-hidden", k !== i); }); d.forEach((x, k) => x.classList.toggle("on", k === i)); };
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const run = () => { clearInterval(timer); if (!reduce) timer = setInterval(() => go(i + 1), 6000); };
    d.forEach((b, k) => b.onclick = () => { go(k); run(); });
    run();
  }

  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .12 });
  function observe() { $$(".rv").forEach(el => io.observe(el)); }

  /* ---------- header nav, drawer & search ---------- */
  const navGroups = liveGroups().filter(g => g.id !== "hardware" || firstOfGroup("hardware"));
  const menus = navGroups.length ? [{ id: "all", name: "All products", href: "#collections" }, ...navGroups.map(g => ({ id: g.id, name: g.short || g.name, href: groupHref(g.id) }))] : [];
  if (docs.length) menus.push({ id: "catalogues", name: "Catalogues", href: "#catalogues" });
  const chev = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5"/></svg>';
  $("#catnav").innerHTML = (navGroups.length ? "" : `<a href="#collections">All products</a>`)
    + menus.map(m => `<span class="nav-i" data-menu="${esc(m.id)}"><a href="${m.href}">${esc(m.name)}</a><button aria-expanded="false" aria-controls="mega" aria-label="Show ${esc(m.name)} menu">${chev}</button></span>`).join("")
    + `<a href="#about">About Pyrox</a>`;

  /* ---------- dropdown menus: products with their pictures ---------- */
  const mega = $("#mega");
  const megaCard = it => `<a class="m-card" href="${itemHref(it)}"><span class="m-pic"><img loading="lazy" src="${esc(it.hero)}" alt=""></span><b>${esc(it.short || it.name)}</b><small>${esc(it.rating || it.note)}</small></a>`;
  const megaRow = it => `<a class="m-row" href="${itemHref(it)}"><img loading="lazy" src="${esc(it.hero)}" alt=""><span>${esc(it.short || it.name)}</span></a>`;
  const megaCol = (title, items) => `<div class="m-col"><h3>${esc(title)}</h3>${items.map(megaRow).join("")}</div>`;
  function megaBody(m) {
    if (m.id === "all") return `<div class="m-cards">${navGroups.map(g => { const n = groupItems(g.id).length; return `<a class="m-card" href="${groupHref(g.id)}"><span class="m-pic"><img loading="lazy" src="${esc(firstOfGroup(g.id).hero)}" alt=""></span><b>${esc(g.name)}</b><small>${n} product${n === 1 ? "" : "s"}</small></a>`; }).join("")}</div>`;
    if (m.id === "catalogues") return `<div class="m-cards">${docGroups().map(g => { const n = docsIn(g.id).length; return `<a class="m-card" href="#catalogues-${esc(g.id)}"><span class="m-pic doc"><img loading="lazy" src="${esc(docsIn(g.id)[0].cover)}" alt=""></span><b>${esc(g.name)}</b><small>${n} catalogue${n === 1 ? "" : "s"}</small></a>`; }).join("")}</div>`;
    if (m.id === "hardware") return `<div class="m-cols m-flow">${hardwareTypes().map(([t, items]) => megaCol(t, items)).join("")}</div>`;
    return `<div class="m-cards">${groupItems(m.id).map(megaCard).join("")}</div>`;
  }
  mega.innerHTML = menus.map(m => `<div class="m-panel" data-panel="${esc(m.id)}" hidden>${megaBody(m)}<a class="ulink m-all" href="${["hardware", "catalogues"].includes(m.id) ? m.href : "#collections"}">${m.id === "hardware" ? "View all exit hardware" : m.id === "catalogues" ? "View all catalogues" : "View all products"}</a></div>`).join("");
  let openMenu = "", megaTimer;
  function setMega(id) {
    clearTimeout(megaTimer);
    if (id === openMenu) return;
    openMenu = id;
    mega.hidden = !id;
    $$(".m-panel").forEach(p => { p.hidden = p.dataset.panel !== id; });
    $$(".nav-i").forEach(n => { const on = n.dataset.menu === id; n.classList.toggle("open", on); n.querySelector("button").setAttribute("aria-expanded", on); });
    if (id) { mega.style.maxHeight = `${Math.max(200, innerHeight - $("#top").getBoundingClientRect().bottom)}px`; mega.scrollTop = 0; }
  }
  function closeMega() { setMega(""); }
  const top = $("#top");
  // Mouse: open on hover, with a short delay so crossing the bar does not flicker.
  top.addEventListener("pointerover", e => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(megaTimer);
    if (e.target.closest("#mega")) return;
    const id = e.target.closest(".nav-i")?.dataset.menu || "";
    if (id !== openMenu) megaTimer = setTimeout(() => setMega(id), 130);
  });
  top.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") { clearTimeout(megaTimer); megaTimer = setTimeout(closeMega, 250); } });
  // Touch: a tap on the name or the arrow opens the menu. Mouse click on the name goes to the page.
  let lastPointer = "mouse";
  addEventListener("pointerdown", e => { lastPointer = e.pointerType; if (openMenu && !top.contains(e.target)) closeMega(); }, true);
  $("#catnav").addEventListener("click", e => {
    const item = e.target.closest(".nav-i");
    if (!item) { closeMega(); return; }
    const id = item.dataset.menu, byKey = e.detail === 0, arrow = e.target.closest("button");
    if (!arrow && (byKey || lastPointer === "mouse")) { closeMega(); return; }
    e.preventDefault();
    if (arrow && !byKey && lastPointer === "mouse") { setMega(id); return; }
    setMega(openMenu === id ? "" : id);
    if (byKey && openMenu) focusMega();
  });
  const focusMega = () => mega.querySelector(".m-panel:not([hidden]) a")?.focus();
  top.addEventListener("keydown", e => {
    const item = e.target.closest(".nav-i");
    if (e.key === "ArrowDown" && item) { e.preventDefault(); setMega(item.dataset.menu); focusMega(); }
    if (e.key === "Escape" && openMenu) { const b = $(`.nav-i[data-menu="${openMenu}"] button`); if (mega.contains(document.activeElement)) b.focus(); closeMega(); }
  });
  top.addEventListener("focusout", e => { if (openMenu && e.relatedTarget && !top.contains(e.relatedTarget)) closeMega(); });
  mega.addEventListener("click", e => {
    const a = e.target.closest("a");
    if (!a) return;
    closeMega();
    if (a.getAttribute("href") === location.hash) { e.preventDefault(); render(); } // already on this page
  });
  let winW = innerWidth; // ignore height-only changes: phones resize when the address bar hides
  addEventListener("resize", () => { if (innerWidth !== winW) { winW = innerWidth; closeMega(); } });
  $("#drawerBody").innerHTML = D.groups.filter(g => cats.some(c => c.group === g.id)).map(g => `<details><summary>${esc(g.name)}</summary>${cats.filter(c => c.group === g.id).map(c => `<a href="#${esc(c.id)}"><img loading="lazy" src="${esc(c.hero)}" alt="">${esc(c.short || c.name)}</a>`).join("")}</details>`).join("")
    + `<h4>Pyrox</h4><a href="#collections">All products</a>${docs.length ? `<a href="#catalogues">Catalogues</a>` : ""}<a href="#about">About Pyrox</a><a href="#contact">Request a quote</a>`;
  const scrim = $("#scrim");
  function closeAll() {
    ["#drawer", "#search"].forEach(s => { $(s).classList.remove("open"); $(s).setAttribute("aria-hidden", "true"); });
    scrim.classList.remove("on"); $("#menuBtn").setAttribute("aria-expanded", "false");
  }
  function openPanel(s) { closeAll(); closeMega(); $(s).classList.add("open"); $(s).setAttribute("aria-hidden", "false"); scrim.classList.add("on"); }
  $("#menuBtn").onclick = () => { openPanel("#drawer"); $("#menuBtn").setAttribute("aria-expanded", "true"); };
  $("#drawerClose").onclick = closeAll;
  $("#searchBtn").onclick = () => { openPanel("#search"); search(); setTimeout(() => $("#q").focus(), 300); };
  $("#searchClose").onclick = closeAll;
  scrim.onclick = closeAll;
  addEventListener("keydown", e => { if (e.key === "Escape") { closeAll(); closeLb(); } });

  const all = [...cats.map(c => byId[c.id]), ...D.hardware.map(h => byId[h.id]), ...docs];
  function search() {
    const q = $("#q").value.trim().toLowerCase();
    const hits = !q ? all.slice(0, 8) : all.filter(it => [it.name, it.rating, it.note, it.lead, it.body, it.kind === "doc" ? docText(it) + " catalogue" : "", ...(it.models || []), ...(it.specs || []).flat()].join(" ").toLowerCase().includes(q));
    $("#searchRes").innerHTML = hits.length ? hits.map(anyCard).join("") : `<p class="empty">No products match “${esc(q)}”. Try “EI90”, “damper” or “hinge”.</p>`;
  }
  $("#q").addEventListener("input", search);
  app.addEventListener("input", e => { if (e.target.id === "docQ") filterDocs(); });

  /* ---------- lightbox ---------- */
  let lbImgs = [], lbI = 0;
  const lb = document.createElement("div");
  lb.className = "lb"; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-label", "Image viewer");
  lb.innerHTML = `<img alt=""><button class="icon-btn x" aria-label="Close">×</button><button class="icon-btn pv" aria-label="Previous image">‹</button><button class="icon-btn nx" aria-label="Next image">›</button>`;
  document.body.append(lb);
  const showLb = i => { lbI = (i + lbImgs.length) % lbImgs.length; lb.querySelector("img").src = lbImgs[lbI]; lb.classList.add("on"); };
  function closeLb() { lb.classList.remove("on"); }
  lb.querySelector(".x").onclick = closeLb;
  lb.querySelector(".pv").onclick = () => showLb(lbI - 1);
  lb.querySelector(".nx").onclick = () => showLb(lbI + 1);
  lb.onclick = e => { if (e.target === lb) closeLb(); };
  addEventListener("keydown", e => { if (!lb.classList.contains("on")) return; if (e.key === "ArrowLeft") showLb(lbI - 1); if (e.key === "ArrowRight") showLb(lbI + 1); });

  /* ---------- delegated clicks ---------- */
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-marq],[data-fav],[data-add],[data-rm],[data-tab],[data-car],[data-lb],.drawer a,.search-res a");
    if (!t) return;
    if (t.matches(".drawer a,.search-res a")) { closeAll(); return; }
    if ("marq" in t.dataset) { const off = $(".marq").classList.toggle("paused"); t.setAttribute("aria-pressed", off); t.textContent = off ? "Play" : "Pause"; return; }
    if (t.dataset.fav) { e.preventDefault(); toggle(t.dataset.fav); }
    else if (t.dataset.add) toggle(t.dataset.add);
    else if (t.dataset.rm) toggle(t.dataset.rm);
    else if (t.dataset.tab) {
      $$("[data-tab]").forEach(b => { b.classList.toggle("on", b === t); b.setAttribute("aria-selected", b === t); });
      $("#tabPanel").innerHTML = carousel("car1", groupItems(t.dataset.tab));
    } else if (t.dataset.car) {
      const c = $("#" + t.dataset.car);
      c.scrollBy({ left: t.dataset.dir * c.clientWidth * .8, behavior: "smooth" });
    } else if (t.dataset.lb) {
      lbImgs = $$(".gallery img").map(i => i.src); showLb(+t.dataset.lb);
    }
  });
  document.addEventListener("keydown", e => {
    const c = e.target.closest && e.target.closest(".car");
    if (c && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { e.preventDefault(); c.scrollBy({ left: (e.key === "ArrowRight" ? 1 : -1) * c.clientWidth * .8, behavior: "smooth" }); }
  });

  /* ---------- forms ---------- */
  document.addEventListener("input", e => {
    if (!FIELDS.includes(e.target.id)) return;
    const d = store.get("pyrox-draft", {}); d[e.target.id] = e.target.value; store.set("pyrox-draft", d);
  });
  document.addEventListener("submit", e => {
    if (e.target.id === "qForm") {
      e.preventDefault();
      const v = id => $("#" + id).value.trim();
      const lines = [
        "Quote request – Pyrox",
        `Name: ${v("fName")}`, `Company: ${v("fCompany")}`, `Email: ${v("fEmail")}`, `Phone: ${v("fPhone")}`,
        `Country: ${v("fCountry")}`, `Project type: ${v("fType")}`, "",
        "Products:", ...(list.length ? list.map(id => `- ${byId[id].name} (${byId[id].rating || byId[id].note})`) : ["- none selected"]),
        "", "Details:", v("fMsg") || "-"
      ].join("\n");
      $("#formWrap").innerHTML = `<div class="done"><h3 style="font-size:20px">Your quote request is ready</h3>
        <p>Copy the summary below and send it to the Pyrox team. This page does not send it for you.</p>
        <pre id="sum">${esc(lines)}</pre>
        <div class="btn-row"><button class="btn" id="copySum">Copy summary</button><button class="btn ghost" id="newReq">Start a new request</button></div></div>`;
      store.set("pyrox-draft", {});
      $("#copySum").onclick = async () => { try { await navigator.clipboard.writeText(lines); toast("Summary copied"); } catch { toast("Select the text above to copy it"); } };
      $("#newReq").onclick = renderForm;
    }
    if (e.target.id === "newsForm") {
      e.preventDefault();
      $("#newsMsg").textContent = "Thank you. Your address is noted on this device; newsletter sign-up is not connected yet.";
      e.target.reset();
    }
  });

  /* ---------- static bits ---------- */
  const fl = g => `<li><a href="${groupHref(g.id)}">${esc(g.name)}</a></li>`;
  const half = Math.ceil(navGroups.length / 2);
  $("#footProducts").innerHTML = navGroups.slice(0, half).map(fl).join("");
  $("#footProducts2").innerHTML = navGroups.slice(half).map(fl).join("");
  $("#yr").textContent = new Date().getFullYear();
  const icons = [
    '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H8l-4 4z"/></svg>',
    '<svg viewBox="0 0 24 24"><path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
    '<svg viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="18"/><circle cx="15" cy="12" r="1"/></svg>',
    '<svg viewBox="0 0 24 24"><path d="M6 8h12l-1 12H7z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>'
  ];
  $("#svc").innerHTML = D.services.map((s, i) => `<div class="svc">${icons[i % icons.length]}<h3>${esc(s.t)}</h3><p>${esc(s.d)}</p><a class="ulink" href="${link(s.href)}">${esc(s.a)}</a></div>`).join("");

  let pi = 0;
  const ann = D.announcements.length ? D.announcements : ["Technology for a safer way out"];
  $("#promoText").textContent = ann[0];
  const showPromo = n => { pi = (n + ann.length) % ann.length; const p = $("#promoText"); p.style.opacity = 0; setTimeout(() => { p.textContent = ann[pi]; p.style.opacity = 1; }, 250); };
  $("#promoPrev").onclick = () => showPromo(pi - 1);
  $("#promoNext").onclick = () => showPromo(pi + 1);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setInterval(() => showPromo(pi + 1), 5000);

  addEventListener("scroll", () => $("#top").classList.toggle("scrolled", scrollY > 10), { passive: true });
  addEventListener("hashchange", render);

  $("#bagCount").textContent = list.length;
  render();
}

loadContent()
  .then(({ content, preview, note }) => start(content, { preview, note }))
  .catch(err => {
    console.error(err);
    document.getElementById("app").innerHTML = '<section class="sec"><p class="empty-note">The page could not load. Please refresh.</p></section>';
  });
