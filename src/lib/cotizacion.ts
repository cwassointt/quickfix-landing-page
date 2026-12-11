// Cotizador de la bandeja de WhatsApp: arma el mensaje para el cliente con precios, descuento y total.
// El costo de los repuestos se queda en el navegador: no se guarda, no va al servidor ni a la IA ni al cliente.
import { diagnosis, homeVisit, maintenance, remoteApp, remoteInstalls, warranty } from "@/data/catalog";
import { travelFor } from "@/lib/quote";

export type Item = { id: number; concepto: string; tipo: "servicio" | "repuesto" | "traslado"; costo: number; precio: number };

/** Ganancia que se suma al costo de un repuesto si no eliges otra. */
export const MARGEN_REPUESTO = 0.35;
/** Descuento que se sugiere en los servicios cuando van junto con una reparación o un repuesto. */
export const DESCUENTO_COMBO = 0.1;
/** Por debajo de este margen sobre el total, el cotizador avisa. */
export const MARGEN_MINIMO = 0.15;

/** Precio "comercial": sube al siguiente que termina en 9 (216 → 219, 220 → 229). */
export const redondear = (n: number) => (n <= 0 ? 0 : Math.ceil((Math.round(n) + 1) / 10) * 10 - 1);
export const precioRepuesto = (costo: number, margen = MARGEN_REPUESTO) => redondear(costo * (1 + margen));

export type Opcion = { concepto: string; nombre: string; precio: number };
export type ServicioCatalogo = Opcion & { detalle: string; extras: Opcion[] };

/** Servicios del catálogo por categoría (mantenimiento y diagnóstico), con sus adicionales, para sumar con un clic. */
export const CATALOGO: { categoria: string; servicios: ServicioCatalogo[] }[] = [
  ...maintenance.map((c) => ({
    categoria: c.name,
    servicios: c.services.map((s) => ({
      // "Incluye …" va en el mensaje para que el cliente vea qué paga (ej. PS5 con metal líquido).
      concepto: `Mantenimiento ${s.name}${s.detail.startsWith("Incluye") ? ` (${s.detail.toLowerCase()})` : ""}`,
      nombre: s.name,
      detalle: s.detail,
      precio: s.price,
      extras: (s.extras ?? []).map((e) => ({ concepto: `${e.name} (${s.name})`, nombre: e.name, precio: e.price })),
    })),
  })),
  { categoria: "Diagnóstico", servicios: diagnosis.map((d) => ({ concepto: d.name, nombre: d.name, detalle: d.detail, precio: d.price, extras: [] })) },
  {
    categoria: "Instalación remota",
    servicios: remoteInstalls.map((p) => ({ concepto: `Instalación remota: ${p.name} (${p.detail.split(" · ")[0]})`, nombre: p.name, detalle: p.detail, precio: p.price, extras: [] })),
  },
];

const esRemota = (i: Item) => i.concepto.startsWith("Instalación remota");

/** Distritos con tarifa de movilidad, de la zona más cercana a la más lejana. */
export const DISTRITOS = homeVisit.zones.flatMap((z) => z.districts);

/**
 * Líneas de traslado (mismas tarifas que el cotizador de la web): a domicilio = visita + movilidad; recojo = solo movilidad.
 * No llevan descuento: el combo solo rebaja servicios.
 */
export function traslado(modo: "domicilio" | "recojo", distrito: string): Opcion[] {
  const mov = travelFor(distrito);
  if (mov === undefined) return [];
  const movilidad = { concepto: `Movilidad (${distrito})`, nombre: "Movilidad", precio: mov };
  return modo === "domicilio" ? [{ concepto: "Visita a domicilio", nombre: "Visita", precio: homeVisit.fee }, movilidad] : [{ ...movilidad, concepto: `Recojo a domicilio (${distrito})` }];
}

/** Combo: si hay un repuesto o reparación y además servicios, sugiere descuento en los servicios. */
export function descuentoSugerido(items: Item[]): number {
  return items.some((i) => i.tipo === "repuesto") && items.some((i) => i.tipo === "servicio") ? DESCUENTO_COMBO : 0;
}

export function cotizar(items: Item[], descuento: number) {
  const subtotal = items.reduce((s, i) => s + i.precio, 0);
  const servicios = items.filter((i) => i.tipo === "servicio").reduce((s, i) => s + i.precio, 0);
  const rebaja = Math.round(servicios * descuento);
  const total = subtotal - rebaja;
  const costo = items.reduce((s, i) => s + (i.tipo === "repuesto" ? i.costo : 0), 0);
  const ganancia = total - costo;
  return { subtotal, rebaja, total, costo, ganancia, bajo: total > 0 && ganancia < total * MARGEN_MINIMO };
}

const soles = (n: number) => `S/ ${n.toLocaleString("es-PE")}`;

/** Mensaje ordenado para WhatsApp. Nunca incluye costos ni márgenes. */
export function mensajeCotizacion(o: { equipo: string; items: Item[]; descuento: number; nota?: string }): string {
  const c = cotizar(o.items, o.descuento);
  const l = [`Hola! Te paso la cotización${o.equipo ? ` para tu ${o.equipo}` : ""}:`, ""];
  for (const i of o.items) l.push(`• ${i.concepto}: ${soles(i.precio)}`);
  if (c.rebaja > 0) l.push("", `Subtotal: ${soles(c.subtotal)}`, `Descuento por hacerlo junto (${Math.round(o.descuento * 100)}% en el servicio): -${soles(c.rebaja)}`);
  l.push(`*Total: ${soles(c.total)}*`);
  const garantias = [
    o.items.some((i) => i.tipo === "servicio" && /mantenimiento/i.test(i.concepto)) && `mantenimiento con ${warranty.thermalMonths} meses de garantía térmica`,
    o.items.some((i) => i.tipo === "repuesto") && "repuesto instalado con garantía",
  ].filter(Boolean);
  if (garantias.length) l.push("", `Incluye ${garantias.join(" y ")}.`);
  if (o.items.some(esRemota)) l.push("", warranty.remoteInstall, `Para conectarme, instala ${remoteApp.name}:`, `Windows: ${remoteApp.windows}`, `Mac: ${remoteApp.mac}`);
  if (o.nota?.trim()) l.push("", o.nota.trim());
  l.push("", "¿Te lo dejo listo? Apenas me confirmes, empiezo.");
  return l.join("\n");
}
