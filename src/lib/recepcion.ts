import { waLink } from "@/lib/site";

/** Lo que el cliente llena en /recepcion/. Los nombres coinciden con CAMPOS en public/api/recepcion.php. */
export type Registro = {
  nombre: string; dni: string; whatsapp: string; correo: string; distrito: string; como: string;
  tipo: string; marca: string; modelo: string; serie: string; pin: string; accesorios: string;
  servicio: string; falla: string; liquido: boolean | null; abierto: boolean | null; acepta: boolean;
  /** Cuándo llega el equipo: opción elegida y la fecha (AAAA-MM-DD) que se guarda. */
  cuando: string; llega: string;
  modo: "taller" | "recojo"; direccion: string;
  /** Monto hasta el que se puede reparar sin consultar (0 = consultar siempre). */
  autoriza: number;
  /** Foto de la etiqueta como data URL JPEG, ya reducida en el navegador. */
  foto: string;
  /** Campo trampa: oculto para personas, los robots lo llenan. */
  web: string;
};

export type Orden = Omit<Registro, "acepta" | "web" | "liquido" | "abierto" | "cuando" | "foto" | "llega" | "autoriza"> & {
  id: number; numero: string; creado: string; origen: "cliente" | "taller";
  liquido: 0 | 1 | null; abierto: 0 | 1 | null; llega: string | null; autoriza: number | null; foto: 0 | 1 | null;
  /** Solo llega con sesión de admin. */
  presupuesto?: number | null;
  estado: string; recibido: string | null; recibido_por: string | null;
  /** Cuándo pasó a su estado actual (null en casos de antes de guardarlo). */
  cambio?: string | null;
  /** Cotización del reemplazo de placa (obligatoria si no se reparó). Solo admin. */
  placa?: number | null;
  /** Clave del enlace público de seguimiento. */
  seguir?: string | null;
  historial?: Paso[];
  fotos_entrada?: number[];
  /** Solo admin: adelanto y saldo que pagó el cliente. */
  pagos?: Pago[];
  /** Encuesta tras la entrega: 1 bien, -1 pudo ser mejor. Solo admin. */
  nota?: number | null;
};
export type Paso = { estado: string; quien?: string; fecha: string };
export type Pago = { id: number; monto: number; fecha: string };
/** Lo que trae la lista del tablero: lo justo para el menú, el buscador y las filas (sin la falla ni datos privados). */
export type Resumen = Pick<Orden, "id" | "numero" | "creado" | "origen" | "nombre" | "whatsapp" | "tipo" | "marca" | "modelo" | "serie" | "servicio" | "liquido" | "abierto" | "estado" | "recibido" | "cambio" | "llega" | "modo" | "seguir"> & {
  /** 1 si ya se cotizó el reemplazo de placa. */
  cotizada: 0 | 1;
  /** Solo admin. */
  presupuesto?: number | null;
  /** Solo admin: suma de los pagos. */
  pagado?: number;
};
export type Rol = "admin" | "mostrador";

export const OPCIONES = {
  tipo: ["Laptop", "PC", "Tarjeta gráfica", "Consola", "Otro"],
  como: ["Google", "TikTok", "IA (ChatGPT, Gemini, Claude…)", "Recomendación", "Ya soy cliente", "Otro"],
  servicio: ["Mantenimiento", "Reparación"],
  accesorios: ["Cargador", "Funda o mochila", "Mouse", "Control", "Cables"],
  cuando: ["Ya estoy en el taller", "Hoy", "Mañana", "Otro día"],
  autoriza: [["Consúltame siempre", 0], ["Hasta S/ 150", 150], ["Hasta S/ 300", 300], ["Hasta S/ 500", 500]] as [string, number][],
};

/** Fecha de hoy en Lima (AAAA-MM-DD), más `dias`. */
export function diaLima(dias = 0) {
  const d = new Date(Date.now() + dias * 86_400_000);
  return d.toLocaleDateString("en-CA", { timeZone: "America/Lima" });
}

// ---------- Autocompletar: distritos de Lima y Callao, dominios de correo ----------

export const DISTRITOS_LIMA = [
  "Ancón", "Ate", "Barranco", "Bellavista", "Breña", "Callao", "Carabayllo", "Carmen de la Legua Reynoso", "Chaclacayo", "Chorrillos",
  "Cieneguilla", "Comas", "El Agustino", "Independencia", "Jesús María", "La Molina", "La Perla", "La Punta", "La Victoria", "Lima",
  "Lince", "Los Olivos", "Lurigancho", "Lurín", "Magdalena del Mar", "Mi Perú", "Miraflores", "Pachacámac", "Pucusana", "Pueblo Libre",
  "Puente Piedra", "Punta Hermosa", "Punta Negra", "Rímac", "San Bartolo", "San Borja", "San Isidro", "San Juan de Lurigancho",
  "San Juan de Miraflores", "San Luis", "San Martín de Porres", "San Miguel", "Santa Anita", "Santa María del Mar", "Santa Rosa",
  "Santiago de Surco", "Surquillo", "Ventanilla", "Villa El Salvador", "Villa María del Triunfo",
];
const DOMINIOS = ["gmail.com", "hotmail.com", "outlook.com", "yahoo.com", "icloud.com", "live.com"];

/** Sin tildes ni mayúsculas, para comparar lo que escribe el cliente. */
const plano = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Distritos que empiezan con lo escrito (o lo contienen en alguna palabra); vacío si ya está escrito tal cual. */
export function sugerirDistrito(v: string, max = 5) {
  const q = plano(v);
  if (q.length < 2 || DISTRITOS_LIMA.includes(v.trim())) return [];
  const empieza = DISTRITOS_LIMA.filter((d) => plano(d).startsWith(q));
  const palabra = DISTRITOS_LIMA.filter((d) => !empieza.includes(d) && plano(d).split(" ").some((w) => w.startsWith(q)));
  return [...empieza, ...palabra].slice(0, max);
}

/** "ana" o "ana@g" → ana@gmail.com, ana@hotmail.com…; vacío si el correo ya está completo. */
export function sugerirCorreo(v: string) {
  const [usuario, dominio = ""] = v.trim().split("@");
  if (!usuario || v.includes(" ") || DOMINIOS.includes(dominio.toLowerCase())) return [];
  return DOMINIOS.filter((d) => d.startsWith(dominio.toLowerCase())).map((d) => `${usuario}@${d}`);
}

// ---------- Validación: mismas reglas que public/api/recepcion.php ----------

export type Campo = "nombre" | "whatsapp" | "dni" | "correo" | "distrito" | "tipo" | "marca" | "modelo" | "serie" | "llega" | "direccion" | "falla" | "acepta";
export type Errores = Partial<Record<Campo, string>>;
/** Campos de cada ficha del carrusel. */
export const FICHAS: Campo[][] = [
  ["nombre", "whatsapp", "dni", "correo", "distrito"],
  ["tipo", "marca", "modelo", "serie"],
  ["llega", "direccion", "falla", "acepta"],
];

const LETRAS = /^[\p{L}' .-]+$/u;

export function validarWhatsapp(v: string) {
  const d = v.replace(/\D/g, "");
  const extranjero = v.trim().startsWith("+") && !d.startsWith("51") && d.length >= 8 && d.length <= 15;
  return /^(51)?9\d{8}$/.test(d) || extranjero;
}

export function validar(r: Registro): Errores {
  const e: Errores = {};
  const t = (v: string) => v.trim();
  if (!t(r.nombre)) e.nombre = "Escribe tu nombre.";
  else if (!LETRAS.test(t(r.nombre))) e.nombre = "Usa solo letras.";
  else if (t(r.nombre).split(/\s+/).length < 2) e.nombre = "Escribe tu nombre y apellido.";
  if (!t(r.whatsapp)) e.whatsapp = "Escribe tu WhatsApp.";
  else if (!validarWhatsapp(r.whatsapp)) e.whatsapp = "Debe tener 9 dígitos y empezar con 9. Si es extranjero, empieza con +.";
  if (t(r.dni) && !/^(\d{8}|[A-Za-z0-9]{9,12})$/.test(t(r.dni))) e.dni = "El DNI tiene 8 dígitos; el CE, de 9 a 12 caracteres.";
  if (t(r.correo) && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(t(r.correo))) e.correo = "Revisa tu correo, por ejemplo nombre@gmail.com.";
  if (t(r.distrito) && (!LETRAS.test(t(r.distrito)) || t(r.distrito).length < 3)) e.distrito = "Escribe un distrito válido.";
  if (!r.tipo) e.tipo = "Elige el tipo de equipo.";
  if (t(r.marca).length < 2) e.marca = "Escribe la marca.";
  if (t(r.modelo).length < 2) e.modelo = "Escribe el modelo.";
  if (t(r.serie) && !/^[A-Za-z0-9-]{5,30}$/.test(t(r.serie))) e.serie = "Solo letras y números, sin espacios (5 a 30).";
  if (!r.cuando) e.llega = "Elige cuándo traes el equipo.";
  else if (r.cuando === "Otro día" && (!r.llega || r.llega < diaLima() || r.llega > diaLima(60))) e.llega = "Elige una fecha desde hoy y dentro de 60 días.";
  if (r.modo === "recojo" && t(r.direccion).length < 8) e.direccion = "Escribe la dirección completa para recogerlo.";
  if (t(r.falla).length < 10) e.falla = "Cuéntame un poco más (mínimo 10 letras), o usa «No sé, ayúdame».";
  if (!r.acepta) e.acepta = "Debes aceptar las condiciones para registrar.";
  return e;
}

/**
 * Estados del caso, en el orden de la barra de progreso: Recibido → En diagnóstico → Reparado o No reparado → Entregado.
 * "devuelto" no se elige: es "Entregado" de un equipo que no se reparó (lo decide el servidor según el resultado anterior).
 */
export const ESTADOS: Record<string, string> = {
  registrado: "Por recibir", recibido: "Recibido", diagnostico: "En diagnóstico", reparado: "Reparado", no_reparado: "No reparado",
  entregado: "Entregado", devuelto: "Entregado sin reparar",
};
/** Los que se pueden elegir, en orden. */
export const PASOS = ["registrado", "recibido", "diagnostico", "reparado", "no_reparado", "entregado"];

/** Color de cada estado: barra superior de la tarjeta, punto del menú y botones. */
export const COLOR_ESTADO: Record<string, string> = {
  registrado: "#f59e0b", recibido: "#38bdf8", diagnostico: "#a78bfa", reparado: "#22c55e", no_reparado: "#ef4444",
  entregado: "#2dd4bf", devuelto: "#94a3b8",
};

// Estados de la primera versión que ya pueden estar guardados en casos antiguos.
const ANTIGUOS: Record<string, string> = { aprobacion: "diagnostico", reparacion: "diagnostico", pruebas: "diagnostico", listo: "reparado" };
export const estadoDe = (e: string) => ANTIGUOS[e] ?? (e in ESTADOS ? e : "recibido");

/** Cuántos pasos de la barra ya están hechos (0 = por recibir, 4 = entregado) y si terminó sin reparar. */
export function progreso(estado: string) {
  const e = estadoDe(estado);
  const etapa = { registrado: 0, recibido: 1, diagnostico: 2, reparado: 3, no_reparado: 3, entregado: 4, devuelto: 4 }[e] ?? 1;
  return { etapa, mal: e === "no_reparado" || e === "devuelto" };
}

/** Días completos que lleva en su estado actual; sin fecha de cambio, desde que se recibió o se registró. */
export function diasEnEstado(o: Pick<Orden, "cambio" | "recibido" | "creado">, ahora = Date.now()) {
  const desde = Date.parse(o.cambio || o.recibido || o.creado);
  return Number.isFinite(desde) ? Math.max(0, Math.floor((ahora - desde) / 86_400_000)) : 0;
}

// shortcut: plazos fijos en días; si un tipo de trabajo necesita otros, llevarlos a la config del servidor.
const PLAZOS: Record<string, number> = { recibido: 1, diagnostico: 4, reparado: 3, no_reparado: 3 };
/** Atrasado: lleva en su estado más días que el plazo (recibido sin revisar, diagnóstico largo, listo y sin recoger). */
export const atrasado = (o: Pick<Orden, "estado" | "cambio" | "recibido" | "creado">, ahora = Date.now()) =>
  estadoDe(o.estado) in PLAZOS && diasEnEstado(o, ahora) > PLAZOS[estadoDe(o.estado)];

/** Una semana o más listo (reparado o no) y el cliente no viene: toca recordárselo. */
export const sinRecoger = (o: Pick<Orden, "estado" | "cambio" | "recibido" | "creado">, ahora = Date.now()) =>
  ["reparado", "no_reparado"].includes(estadoDe(o.estado)) && diasEnEstado(o, ahora) >= 7;

/** Lo que falta cobrar: presupuesto menos lo pagado (nunca negativo). */
export const saldo = (presupuesto: number | null | undefined, pagado: number) => Math.max(0, Math.round(((presupuesto ?? 0) - pagado) * 100) / 100);

/**
 * Mismo criterio que destinoEstado() de recepcion.php: "Entregado" pasa a entregado o devuelto según el resultado,
 * y un equipo no reparado no se entrega sin cotizar el reemplazo de placa.
 */
export function destinoEstado(actual: string, pedido: string, cotizada: boolean): { estado: string } | { error: string } {
  if (pedido !== "entregado" && pedido !== "devuelto") return { estado: pedido };
  if (actual === "no_reparado" || actual === "devuelto") return cotizada ? { estado: "devuelto" } : { error: "Antes de entregarlo, cotiza el reemplazo de la placa." };
  if (["reparado", "listo", "entregado"].includes(actual)) return { estado: "entregado" };
  return { error: "Primero marca si quedó reparado o no reparado." };
}

/** No reparado y sin la cotización del reemplazo de placa: hay que cotizarla sí o sí. */
export const faltaCotizar = (o: Pick<Resumen, "estado" | "cotizada">) => estadoDe(o.estado) === "no_reparado" && !o.cotizada;

/** Enlace que recibe el cliente para ver cómo va su equipo. */
export const urlSeguimiento = (t: string) => `https://quickfix.pe/seguimiento/?t=${t}`;

/** Reduce la foto en el navegador (lado mayor 1600 px, JPEG) para que suba rápido con datos móviles. */
export async function reducirFoto(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const escala = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * escala);
  canvas.height = Math.round(img.height * escala);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

export const API = "/api/recepcion.php";

export async function api<T>(accion: string, body?: unknown, query = ""): Promise<T> {
  const res = await fetch(`${API}?accion=${accion}${query}`, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
  });
  const data = await res.json().catch(() => ({ error: "No hay conexión con el servidor." }));
  if (!res.ok || data.error) throw Object.assign(new Error(data.error ?? "Error"), { status: res.status });
  return data as T;
}

export const equipo = (o: Pick<Registro, "tipo" | "marca" | "modelo">) => [o.marca, o.modelo].filter(Boolean).join(" ") || o.tipo;

// ---------- Etiquetas (navegador y OpenLabel+) ----------

export type Etiqueta = {
  PARTE: string; QF: string; FECHA: string; SERVICIO: string; AVISO: string; CLIENTE: string; WHATSAPP: string; CLAVE: string;
  EQUIPO: string; SN: string; FALLA: string; URL: string;
};

/** Página del caso que abre el QR (pide la clave del taller si no hay sesión). */
export const urlCaso = (id: number) => `https://quickfix.pe/taller/?qf=${id}`;

/** 987654321 → "987 654 321"; otros formatos se dejan como los escribió el cliente. */
export const telefono = (v: string) => {
  const d = v.replace(/\D/g, "").replace(/^51(?=9\d{8}$)/, "");
  return /^9\d{8}$/.test(d) ? d.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3") : v.trim();
};

/** Datos de cada etiqueta: la del equipo y, si dejó cargador, la del cargador. Las claves son las columnas del CSV. */
export function etiquetas(o: Orden): Etiqueta[] {
  const base = {
    QF: o.numero,
    // en-GB da siempre dd/mm con dos dígitos (es-PE a veces quita el cero).
    FECHA: new Date(o.recibido ?? o.creado).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", timeZone: "America/Lima" }),
    SERVICIO: (o.servicio || "Revisión").toUpperCase(),
    // Riesgos que declaró el cliente, en palabras simples: equipos delicados de manipular.
    AVISO: [o.liquido === 1 && "⚠ SE MOJÓ", o.abierto === 1 && "⚠ YA LO ABRIERON"].filter(Boolean).join("  "),
    CLIENTE: o.nombre,
    WHATSAPP: o.whatsapp ? telefono(o.whatsapp) : "",
    // Solo admin recibe la clave del equipo: para mostrador no llega y la etiqueta muestra "—".
    CLAVE: o.pin === undefined ? "—" : o.pin.trim() || "sin clave",
    EQUIPO: equipo(o),
    SN: `S/N ${o.serie || "—"}`,
    URL: urlCaso(o.id),
  };
  // Todo el resumen escrito va en la etiqueta del equipo (la letra se achica para que entre).
  const lista: Etiqueta[] = [{ PARTE: "EQUIPO", ...base, FALLA: o.falla.replace(/\s+/g, " ").trim() }];
  if (/cargador/i.test(o.accesorios ?? "")) lista.push({ PARTE: "CARGADOR", ...base, FALLA: `Cargador de ${equipo(o)}` });
  return lista;
}

type DatosMensaje = Pick<Orden, "nombre" | "numero" | "tipo" | "marca" | "modelo">;
export const saludo = (o: DatosMensaje) => `Hola ${o.nombre.split(" ")[0]}, te escribo de QuickFix por tu ${equipo(o)} (${o.numero}).`;

/** Nombre para agendar al cliente: "QF-0007 Andy Hilario · G614JV". El N° primero para buscarlo igual que en la etiqueta. */
export function nombreContacto(o: DatosMensaje) {
  const p = o.nombre.trim().split(/\s+/).map((x) => x.charAt(0).toUpperCase() + x.slice(1).toLowerCase());
  // Nombre + primer apellido: con 4 palabras suele ser "Nombre Nombre Apellido Apellido".
  const persona = (p.length >= 4 ? [p[0], p[2]] : p.slice(0, 2)).join(" ");
  // El código del modelo (G614JV, GA402RJ) es lo que distingue una ROG de otra.
  const codigo = (o.modelo ?? "").split(/\s+/).filter((t) => t.length >= 4 && /\d/.test(t) && /[a-z]/i.test(t)).pop();
  const modelo = codigo?.toUpperCase() || (o.modelo && o.modelo.length <= 18 ? o.modelo : "") || equipo(o);
  return `${o.numero} ${persona} · ${modelo}`;
}

/** Contacto .vcf: al abrirlo en el celular se agenda con nombre y número en un toque. */
export function vcard(o: DatosMensaje & Pick<Orden, "id" | "whatsapp">) {
  const d = o.whatsapp.replace(/\D/g, "");
  const tel = `+${d.length === 9 ? `51${d}` : d}`;
  const nombre = nombreContacto(o).replace(/[\\,;]/g, (c) => `\\${c}`);
  return ["BEGIN:VCARD", "VERSION:3.0", `FN:${nombre}`, `N:${nombre};;;;`, `TEL;TYPE=CELL:${tel}`, `NOTE:${equipo(o)} · ${urlCaso(o.id)}`, "END:VCARD", ""].join("\r\n");
}

/** Mensajes de seguimiento ya redactados para el WhatsApp del cliente, según el momento del caso. */
export function mensajesCliente(o: DatosMensaje & { seguir?: string | null }, presupuesto?: number | null, placa?: number | null) {
  const hola = saludo(o);
  const enlace = o.seguir ? `\n\nSigue tu equipo aquí: ${urlSeguimiento(o.seguir)}` : "";
  return [
    { id: "recibido", titulo: "Recibido", texto: `${hola} Ya lo recibí y empiezo con la revisión. Te aviso apenas tenga el diagnóstico.${enlace}` },
    { id: "presupuesto", titulo: "Presupuesto", texto: `${hola} Ya tengo el diagnóstico. La reparación cuesta S/ ${presupuesto ?? "___"}. ¿Te parece si avanzo?` },
    { id: "avance", titulo: "Avance", texto: `${hola} Te cuento cómo va: ` },
    { id: "listo", titulo: "Listo", texto: `${hola} ¡Ya está listo para recoger! Talambo 135, San Miguel. Avísame a qué hora vienes.${enlace}` },
    { id: "placa", titulo: "Cotización de placa", texto: `${hola} Revisé la placa a nivel de componentes y no tiene reparación. La solución es reemplazar la placa: cuesta S/ ${placa ?? "___"}. ¿Quieres que lo coordinemos? Si prefieres no hacerlo, puedes recoger tu equipo en Talambo 135, San Miguel.` },
    { id: "recordatorio", titulo: "Recordatorio", texto: `${hola} Te recuerdo que tu equipo te espera en el taller, Talambo 135, San Miguel. ¿Qué día puedes pasar a recogerlo?` },
    { id: "entregado", titulo: "Entregado", texto: `${hola} Gracias por confiar en QuickFix. Cualquier duda con tu equipo, escríbeme por aquí.${o.seguir ? `\n\n¿Cómo te fue? Cuéntanos con 1 clic: ${urlSeguimiento(o.seguir)}` : ""}` },
  ];
}

/** El mensaje que toca ahora: el del estado, o el recordatorio si lleva una semana sin recoger. */
export const mensajeSugerido = (o: Pick<Orden, "estado" | "cambio" | "recibido" | "creado">, ahora = Date.now()) =>
  sinRecoger(o, ahora) ? "recordatorio" : MENSAJE_DE[estadoDe(o.estado)];

/** El mensaje que corresponde a cada estado (botón "Avisar al cliente"). */
export const MENSAJE_DE: Record<string, string> = {
  recibido: "recibido", diagnostico: "presupuesto", reparado: "listo", no_reparado: "placa", entregado: "entregado", devuelto: "entregado",
};

/** CSV con encabezados (sin BOM: OpenLabel+ lee UTF-8). Comillas solo donde hace falta. */
export function aCsv(filas: Record<string, string>[]) {
  if (!filas.length) return "";
  const celda = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const cols = Object.keys(filas[0]);
  return [cols, ...filas.map((f) => cols.map((c) => f[c] ?? ""))].map((r) => r.map(celda).join(",")).join("\r\n") + "\r\n";
}

/** Mensaje que el cliente te manda al terminar: así tienes su contacto en WhatsApp sí o sí. */
export const avisoCliente = (numero: string, r: Pick<Registro, "nombre" | "tipo" | "marca" | "modelo" | "falla"> & Partial<Pick<Registro, "modo" | "direccion">>) =>
  waLink(`Hola QuickFix, soy ${r.nombre}. Registré mi ${r.tipo.toLowerCase()} ${equipo(r)} con el N° ${numero}.\nFalla: ${r.falla}${r.modo === "recojo" ? `\nQuiero que lo recojan en: ${r.direccion}` : ""}`);

/** Chat con el cliente (números peruanos de 9 dígitos o con código de país). */
export function chatCliente(whatsapp: string, texto: string) {
  const d = whatsapp.replace(/\D/g, "");
  const num = d.length === 9 ? `51${d}` : d;
  return `https://wa.me/${num}?text=${encodeURIComponent(texto)}`;
}

export const fecha = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("es-PE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";

// ---------- Asistente "No sé": preguntas de reparación y resumen para el campo de la falla ----------

export type Pregunta = { id: string; titulo: string; opciones: string[]; multi?: boolean; si?: (r: Respuestas) => boolean };
export type Respuestas = Record<string, string[]>;

const NO_ENCIENDE = "No enciende para nada";
const SOLO_LAPTOP = ["No carga la batería", "Líneas, manchas o pantalla negra", "El teclado o touchpad no responde"];

/** Preguntas según el tipo de equipo. `si` muestra una pregunta solo cuando aplica. */
export function preguntas(tipo: string): Pregunta[] {
  const laptop = tipo === "Laptop";
  const corriente = laptop ? "conectar el cargador" : "conectarlo a la corriente";
  return [
    { id: "enciende", titulo: "¿Tu equipo enciende?", opciones: ["Enciende normal", "Enciende pero no da imagen", NO_ENCIENDE, "Se apaga solo", "Enciende a veces"] },
    { id: "luz", titulo: `Al ${corriente}, ¿se prende alguna luz?`, opciones: ["Sí", "No", "No me fijé"], si: (r) => r.enciende?.[0] === NO_ENCIENDE },
    {
      id: "sintomas", titulo: "¿Qué más notas?", multi: true,
      opciones: [
        "Se calienta mucho", "El ventilador suena fuerte", ...(laptop ? SOLO_LAPTOP : []),
        ...(tipo === "Consola" ? [] : ["Se reinicia o sale pantallazo azul"]), "Va muy lento", "No hay sonido",
        "Algún puerto no funciona (USB, HDMI, carga)", "Olor a quemado o chispazo",
      ],
    },
    { id: "antes", titulo: "¿Pasó algo antes de la falla?", multi: true, opciones: ["Le cayó líquido", "Se golpeó o se cayó", "Lo abrió otro técnico", "Una actualización o formateo", "Nada, fue de repente", "Fue empeorando poco a poco"] },
    { id: "desde", titulo: "¿Desde cuándo pasa?", opciones: ["Hoy o ayer", "Esta semana", "Este mes", "Hace más de un mes"] },
    { id: "datos", titulo: "¿Tiene archivos importantes sin copia?", opciones: ["Sí, hay que cuidarlos", "No, tengo copia o no importan"] },
  ];
}

const REPARACION = ["Enciende pero no da imagen", NO_ENCIENDE, "Se apaga solo", "Enciende a veces", ...SOLO_LAPTOP, "Se reinicia o sale pantallazo azul",
  "No hay sonido", "Algún puerto no funciona (USB, HDMI, carga)", "Olor a quemado o chispazo", "Le cayó líquido", "Se golpeó o se cayó"];
const min = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Convierte las respuestas en un resumen breve y deduce servicio, si se mojó y si otro técnico lo abrió. */
export function resumirFalla(r: Respuestas) {
  const enciende = r.enciende?.[0];
  const sintomas = r.sintomas ?? [];
  const antes = r.antes ?? [];
  const frases: string[] = [];
  if (enciende) {
    let f = enciende;
    if (r.luz?.[0] === "Sí") f += "; al conectarlo sí prende una luz";
    if (r.luz?.[0] === "No") f += "; al conectarlo no prende ninguna luz";
    frases.push(f + ".");
  }
  if (sintomas.length) frases.push(`${frases.length ? "Además: " : ""}${sintomas.map(min).join(", ")}.`.replace(/^./, (c) => c.toUpperCase()));
  const causas = antes.filter((a) => !a.startsWith("Nada") && !a.startsWith("Fue empeorando"));
  if (causas.length) frases.push(`Antes de la falla: ${causas.map(min).join(", ")}.`);
  if (antes.includes("Nada, fue de repente")) frases.push("Pasó de repente.");
  if (antes.includes("Fue empeorando poco a poco")) frases.push("Fue empeorando poco a poco.");
  if (r.desde?.[0]) frases.push(`Pasa desde: ${min(r.desde[0])}.`);
  if (r.datos?.[0]?.startsWith("Sí")) frases.push("Tiene archivos importantes sin copia: cuidar los datos.");

  const respondioAntes = antes.length > 0;
  const todo = [enciende, ...sintomas, ...antes].filter(Boolean) as string[];
  return {
    texto: frases.join(" "),
    // Solo calor, ruido o lentitud apunta a mantenimiento; cualquier otra señal, a reparación.
    servicio: todo.some((x) => REPARACION.includes(x)) || !todo.length ? "Reparación" : "Mantenimiento",
    liquido: antes.includes("Le cayó líquido") ? true : respondioAntes ? false : null,
    abierto: antes.includes("Lo abrió otro técnico") ? true : respondioAntes ? false : null,
  };
}

/** Campos de la ficha del cliente en la bandeja de WhatsApp: los mismos del registro del taller. */
export const CAMPOS_FICHA = ["nombre", "dni", "correo", "distrito", "como", "tipo", "marca", "modelo", "falla"] as const;
export type Ficha = Record<(typeof CAMPOS_FICHA)[number], string>;
/** La bandeja deja la ficha aquí para el registro del equipo (en localStorage, no en la URL: son datos personales). */
export const PREFILL = "qf-registro";

/** Lee y borra lo que dejó la bandeja: solo los campos del registro, como texto. */
export function tomarPrefill(): Partial<Registro> {
  const crudo = localStorage.getItem(PREFILL);
  if (!crudo) return {};
  localStorage.removeItem(PREFILL);
  try {
    const d = JSON.parse(crudo) as Record<string, unknown>;
    const r: Record<string, string> = {};
    for (const k of [...CAMPOS_FICHA, "whatsapp"] as const) if (typeof d[k] === "string" && d[k]) r[k] = d[k] as string;
    return r as Partial<Registro>; // solo campos de texto del registro
  } catch {
    return {};
  }
}

/** Cómo se muestra un chat sin nombre: el teléfono, o "Usuario de WhatsApp" si Meta solo mandó su identificador (BSUID). */
export function telefonoChat(wa: string): string {
  if (wa.includes(".")) return "Usuario de WhatsApp";
  return wa.startsWith("51") && wa.length === 11 ? `+51 ${wa.slice(2, 5)} ${wa.slice(5, 8)} ${wa.slice(8)}` : `+${wa}`;
}
