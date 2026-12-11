// Lo que sabe el asistente de WhatsApp: precios, servicios y preguntas frecuentes, sacados de los mismos datos que muestra la web.
// prerender.mjs lo escribe en dist/api/conocimiento.txt al compilar: si cambia un precio en catalog.ts, el asistente lo sabe en el próximo deploy.
// Solo información pública de la web (nada de costos de proveedores).
import { GPU_COMBO_DISCOUNT, diagnosis, homeVisit, includes, maintenance, others, remoteApp, remoteInstalls, repairs, warranty } from "@/data/catalog";
import { faq } from "@/data/faq";
import { ADDRESS, MAPS_URL } from "@/lib/site";

const soles = (n: number) => `S/ ${n}`;

export function conocimiento(): string {
  const l: string[] = [];
  l.push("# Taller", `Dirección: ${ADDRESS}. Mapa: ${MAPS_URL}`, "Atención solo con cita, las 24 horas, todos los días.",
    "Registro del equipo antes de traerlo (crea su número de orden): https://quickfix.pe/recepcion/", "Web y cotizador: https://quickfix.pe/#cotizar");

  l.push("", "# Mantenimiento (precio por equipo)");
  for (const c of maintenance) {
    l.push(`## ${c.name}. Incluye: ${(includes[c.id] ?? []).join(", ")}.`);
    for (const s of c.services) {
      const extras = s.extras?.length ? ` Adicionales: ${s.extras.map((e) => `${e.name} ${soles(e.price)}`).join(", ")}.` : "";
      l.push(`- ${s.name}${s.detail ? ` (${s.detail})` : ""}: ${soles(s.price)}${s.regularPrice ? ` (precio regular ${soles(s.regularPrice)})` : ""}.${extras}${s.tallerOnly ? " Solo en el taller." : ""}`);
    }
  }
  l.push(`Tarjeta gráfica junto con una PC gamer: ${GPU_COMBO_DISCOUNT * 100}% de descuento en la tarjeta.`);

  l.push("", "# Diagnóstico");
  for (const d of diagnosis) l.push(`- ${d.name} (${d.detail}): ${soles(d.price)}.`);

  l.push("", "# Reparación de placa (después del diagnóstico electrónico)");
  for (const r of repairs) l.push(`- ${r.name} (${r.detail}): ${r.from ? `desde ${soles(r.from)}` : "precio tras el diagnóstico"}${r.days ? `, ${r.days}` : ""}. Trabajos: ${r.work.join(", ")}.`);

  l.push("", "# Otros trabajos");
  for (const o of others) l.push(`- ${o.name} (${o.detail}): desde ${soles(o.from)}.`);

  l.push("", "# Instalación remota de programas (me conecto a su PC o Mac por internet, últimas versiones)");
  for (const p of remoteInstalls) l.push(`- ${p.name} (${p.detail}): ${soles(p.price)}.`);
  l.push("Otros programas: primero los reviso y los cotizo según su tamaño.",
    `Para conectarme, el cliente instala ${remoteApp.name} (${remoteApp.site}). Descarga directa Windows: ${remoteApp.windows} · Mac: ${remoteApp.mac}`,
    warranty.remoteInstall, "El formateo de Windows incluye la instalación de Office sin costo.");

  l.push("", "# Servicio a domicilio", `Visita ${soles(homeVisit.fee)} más movilidad según el distrito:`);
  for (const z of homeVisit.zones) l.push(`- ${soles(z.price)}: ${z.districts.join(", ")}.`);

  l.push("", "# Garantía", `Mantenimiento: ${warranty.thermalMonths} meses de garantía térmica. Materiales en ASUS ROG: ${warranty.rogMaterialsYears} años. Reparación de placa: 90 días sobre la zona reparada.`);

  l.push("", "# Preguntas frecuentes");
  for (const f of faq) l.push(`P: ${f.q}`, `R: ${f.a.join(" ")}`);
  return l.join("\n") + "\n";
}
