// Checks a content document before it is saved, so a bad save can never break the site.

const IMAGE = [
  /^assets\/img\/[\w.-]+\.(jpe?g|png|webp)$/i,                                        // built-in photos
  /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/images\/[\w.-]+$/i,       // uploads on Vercel
  /^\/__local\/images\/[\w.-]+$/                                                       // uploads in local dev
];
const isImage = v => typeof v === "string" && IMAGE.some(r => r.test(v));
const isText = v => typeof v === "string" && v.length <= 5000;
const isId = v => typeof v === "string" && /^[a-z0-9-]{1,80}$/.test(v);

function bad(msg) {
  return Object.assign(new Error(`Invalid content: ${msg}`), { status: 400 });
}

export function validateContent(c) {
  if (!c || typeof c !== "object" || Array.isArray(c)) throw bad("not an object");
  if (JSON.stringify(c).length > 1024 * 1024) throw bad("too large");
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

  return c;
}

// Every image address used by a content document (for clean-up of old uploads).
export function contentText(c) {
  return c ? JSON.stringify(c) : "";
}
