// Genera el HTML de cada página (portada + servicios) para que Google y WhatsApp lean el contenido sin ejecutar JavaScript.
// Corre después de `vite build` (cliente en dist/) y `vite build --ssr` (dist-ssr/). Uso: node scripts/prerender.mjs
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const SITE = "https://quickfix.pe";
const dist = path.resolve("dist");
const ssrDir = path.resolve("dist-ssr");
const template = fs.readFileSync(path.join(dist, "index.html"), "utf8");
const { render, heads, conocimiento } = await import(pathToFileURL(path.join(ssrDir, "entry-server.js")).href);

const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
// Reemplazos con función: el texto puede traer "$" y no debe interpretarse como patrón.
const setAttr = (html, selector, value) => html.replace(new RegExp(`(${selector}[^>]*?content=")[^"]*`), (_, a) => a + esc(value));

function page(head, appHtml, { noindex = false } = {}) {
  let html = template
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(head.title)}</title>`)
    .replace(/(<link rel="canonical" href=")[^"]*/, (_, a) => a + SITE + head.path);
  html = setAttr(html, '<meta name="description"', head.description);
  html = setAttr(html, '<meta property="og:url"', SITE + head.path);
  html = setAttr(html, '<meta property="og:title"', head.title);
  html = setAttr(html, '<meta property="og:description"', head.description);
  if (head.image) html = setAttr(html, '<meta property="og:image"', head.image);
  if (noindex) html = setAttr(html, '<meta name="robots"', "noindex, follow");
  const jsonLd = head.jsonLd.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, "\\u003c")}</script>`).join("\n  ");
  return html.replace("<!--json-ld-->", () => jsonLd).replace("<!--app-->", () => appHtml);
}

for (const head of heads) {
  const file = path.join(dist, head.path, "index.html");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, page(head, render(head.path)));
  console.log(`prerender ${head.path}`);
}

// Páginas de uso interno (registro de equipos y taller): fuera de Google y del sitemap.
for (const head of [
  { path: "/recepcion/", title: "Registra tu equipo | QuickFix", description: "Registra el equipo que dejas en QuickFix y recibe tu número de orden.", jsonLd: [] },
  { path: "/taller/", title: "Taller | QuickFix", description: "Uso interno.", jsonLd: [] },
  { path: "/seguimiento/", title: "Seguimiento de tu equipo | QuickFix", description: "Mira cómo va la reparación de tu equipo en QuickFix.", jsonLd: [] },
  { path: "/mensajes/", title: "Mensajes | QuickFix", description: "Uso interno.", jsonLd: [] },
  { path: "/agenda/", title: "Agenda | QuickFix", description: "Uso interno.", jsonLd: [] },
]) {
  const file = path.join(dist, head.path, "index.html");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, page(head, render(head.path), { noindex: true }));
  console.log(`prerender ${head.path} (noindex)`);
}

// Lo que sabe el asistente de WhatsApp (solo datos públicos de la web); lo lee recepcion.php.
fs.writeFileSync(path.join(dist, "api", "conocimiento.txt"), conocimiento());

// 404 para Apache (ErrorDocument 404 /404.html): fuera del índice de Google.
fs.writeFileSync(
  path.join(dist, "404.html"),
  page({ path: "/404.html", title: "Página no encontrada | QuickFix", description: "Esta página no existe.", jsonLd: [] }, render("/404"), { noindex: true }),
);

// Sitemap con todas las páginas, siempre al día con la compilación.
const today = new Date().toISOString().slice(0, 10);
const urls = heads.map((h) => `  <url>\n    <loc>${SITE}${h.path}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${h.path === "/" ? "1.0" : "0.8"}</priority>\n  </url>`);
fs.writeFileSync(path.join(dist, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`);

fs.rmSync(ssrDir, { recursive: true, force: true });
console.log(`prerender listo: ${heads.length} páginas + 404 + sitemap.xml`);
