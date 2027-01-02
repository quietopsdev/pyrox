// Checks a content document before it is saved, so a bad save can never break the site.

export const UPLOAD_NAME = /^\d{13}-[0-9a-f]{16}\.(jpg|png|webp)$/;
export const DRAFT_IMAGE_PREFIX = "/api/admin?action=image&f=";
const IMAGE = [
  /^assets\/img\/[\w.-]+\.(jpe?g|png|webp)$/i,                                 // built-in photos
  /^assets\/uploads\/\d{13}-[0-9a-f]{16}\.(jpg|png|webp)$/,                     // published uploads
  /^\/api\/admin\?action=image&f=\d{13}-[0-9a-f]{16}\.(jpg|png|webp)$/         // uploads still in the draft
];
const isImage = v => typeof v === "string" && IMAGE.some(r => r.test(v));
const isText = v => typeof v === "string" && v.length <= 5000;
const isId = v => typeof v === "string" && /^[a-z0-9-]{1,80}$/.test(v);

function bad(msg) {
  return Object.assign(new Error(`Invalid content: ${msg}`), { status: 400 });
}

export function validateContent(c) {
  if (!c || typeof c !== "object" || Array.isArray(c)) throw bad("not an object");
  if (JSON.stringify(c).length > 800 * 1024) throw bad("too large");
  for (const k of ["announcements", "groups", "slides", "categories", "hardware", "services"]) {
    if (!Array.isArray(c[k])) throw bad(`${k} must be a list`);
  }
  if (!c.sections || typeof c.sections !== "object") throw bad("sections missing");

  const ids = new Set();
  const uniqueId = (id, where) => {
    if (!isId(id)) throw bad(`${where} has an invalid id`);
    if (ids.has(id)) throw bad(`duplicate id ${id}`);
    ids.add(id);
  };

  c.slides.forEach((s, i) => {
    uniqueId(s.id, `slide ${i + 1}`);
    if (!isImage(s.img)) throw bad(`slide ${s.id} image`);
    for (const k of ["title", "text", "href", "cta"]) if (!isText(s[k])) throw bad(`slide ${s.id} ${k}`);
  });

  for (const [key, s] of Object.entries(c.sections)) {
    if (!s || typeof s !== "object") throw bad(`section ${key}`);
    if (s.img !== null && !isImage(s.img)) throw bad(`section ${key} image`);
    if (!isText(s.label)) throw bad(`section ${key} label`);
  }

  const groups = new Set(c.groups.map(g => g.id));
  c.categories.forEach(p => {
    uniqueId(p.id, "product");
    if (!isText(p.name) || !groups.has(p.group)) throw bad(`product ${p.id} name or group`);
    if (!isImage(p.hero)) throw bad(`product ${p.id} main image`);
    if (!Array.isArray(p.gallery) || !p.gallery.every(isImage)) throw bad(`product ${p.id} gallery`);
    if (!Array.isArray(p.specs) || !Array.isArray(p.models)) throw bad(`product ${p.id} specs or models`);
  });

  c.hardware.forEach(h => {
    uniqueId(h.id, "hardware item");
    if (!isText(h.name) || !isImage(h.img)) throw bad(`hardware ${h.id}`);
  });

  // Catalogues (PDF files that ship with the site). Optional, so older drafts still load.
  if (c.catalogues !== undefined) {
    if (!Array.isArray(c.catalogues)) throw bad("catalogues must be a list");
    c.catalogues.forEach(d => {
      uniqueId(d.id, "catalogue");
      if (!isText(d.name) || !groups.has(d.group)) throw bad(`catalogue ${d.id} name or group`);
      if (!/^assets\/catalogues\/[\w-]+\.pdf$/.test(d.file) || !/^assets\/catalogues\/[\w-]+\.webp$/.test(d.cover)) throw bad(`catalogue ${d.id} file`);
      if (d.product !== undefined && !isId(d.product)) throw bad(`catalogue ${d.id} product`);
      if (d.also !== undefined && !(Array.isArray(d.also) && d.also.every(isId))) throw bad(`catalogue ${d.id} links`);
    });
  }

  return c;
}

// Turns draft image addresses into their published form and lists the uploads in use.
export function toPublished(c) {
  const text = JSON.stringify(c).split(DRAFT_IMAGE_PREFIX).join("assets/uploads/");
  const used = [...new Set([...text.matchAll(/assets\/uploads\/([\w.-]+)/g)].map(m => m[1]))];
  return { doc: JSON.parse(text), used };
}
