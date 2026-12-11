// Única fuente de precios: cotizador, tarjetas de servicios y FAQ leen de aquí.
// Precios en soles (PEN).

/** Extras con el mismo `group` se excluyen entre sí (ej. metal líquido 1 o 2 chips). */
export type Extra = { id: string; name: string; price: number; group?: string };

export type Service = {
  id: string;
  name: string;
  detail: string;
  price: number;
  /** Precio tachado, para paquetes en promoción. */
  regularPrice?: number;
  extras?: Extra[];
  /** PC que permite sumar la GPU con descuento de combo. */
  gpuCombo?: boolean;
  /** Solo en el taller (no a domicilio); sí se puede recoger. */
  tallerOnly?: boolean;
};

export type Category = { id: string; name: string; services: Service[] };

const pads = (price: number, name = "Pads térmicos"): Extra => ({ id: "pads", name, price });
const putty = (price: number): Extra => ({ id: "pads", name: "Masilla térmica", price });
const vram = (price: number): Extra => ({ id: "pads", name: "Masilla o pads térmicos en VRAM", price });
const formateo: Extra = { id: "formateo", name: "Formateo e instalación de Windows + Office", price: 50 };

/** Descuento de la GPU cuando se hace junto con una PC gamer (en el mismo equipo o en el mismo ticket). */
export const GPU_COMBO_DISCOUNT = 0.1;

export const maintenance: Category[] = [
  {
    id: "laptops",
    name: "Laptops",
    services: [
      {
        id: "asus-rog",
        name: "ASUS ROG · Paquete completo",
        detail: "Limpieza profunda + masilla térmica + metal líquido",
        price: 329,
        regularPrice: 420,
        extras: [formateo],
      },
      { id: "laptop-oficina", name: "Laptop de oficina", detail: "Sin tarjeta gráfica", price: 70, extras: [formateo] },
      { id: "laptop-gamer", name: "Laptop gamer", detail: "Gama de entrada y media, u oficina con tarjeta gráfica", price: 120, extras: [putty(79), formateo] },
      {
        id: "laptop-gamer-pro",
        name: "Laptop gamer avanzada",
        detail: "Gama alta y toda la línea ROG Strix",
        price: 150,
        extras: [putty(99), { id: "metal", name: "Metal líquido", price: 80 }, formateo],
      },
    ],
  },
  {
    id: "pcs",
    name: "PC de escritorio",
    services: [
      { id: "pc-oficina", name: "PC de oficina", detail: "Sin tarjeta gráfica", price: 70, extras: [pads(35, "Pads térmicos VRM"), formateo] },
      { id: "pc-gamer", name: "PC gamer", detail: "Torre compacta o mediana", price: 120, extras: [pads(65, "Pads térmicos VRM"), formateo], gpuCombo: true, tallerOnly: true },
      { id: "pc-gamer-grande", name: "PC gamer grande", detail: "Full tower / alta gama", price: 220, extras: [pads(90, "Pads térmicos VRM"), formateo], gpuCombo: true, tallerOnly: true },
    ],
  },
  {
    id: "gpus",
    name: "Tarjetas gráficas",
    services: [
      { id: "gpu-2fan", name: "Tarjeta gráfica", detail: "1 o 2 ventiladores · hasta RTX 3060 / 4060 / 5060", price: 60, extras: [vram(35)] },
      { id: "gpu-3fan", name: "Tarjeta gráfica", detail: "3 ventiladores · hasta RTX 3060 / 4060 / 5060", price: 90, extras: [vram(55)] },
      { id: "gpu-alta", name: "Tarjeta gráfica de gama alta", detail: "RTX 3070 / 4070 / 5070 o superior", price: 135, extras: [vram(75)] },
    ],
  },
  {
    id: "macbook",
    name: "MacBook",
    services: [
      { id: "macbook-pro", name: "MacBook Pro", detail: "Todos los modelos Pro", price: 190 },
      { id: "macbook", name: "MacBook", detail: "Air y demás modelos", price: 150 },
    ],
  },
  {
    id: "consolas",
    name: "Consolas",
    services: [
      { id: "ps4", name: "PlayStation 4", detail: "", price: 110, extras: [pads(50)] },
      {
        id: "ps5",
        name: "PlayStation 5",
        // El metal líquido va siempre con el mantenimiento de PS5 (viene de fábrica y se renueva en cada apertura).
        detail: "Incluye metal líquido",
        price: 220,
        extras: [pads(100)],
      },
    ],
  },
];

/** Precio del diagnóstico; la reparación se cotiza después de revisar el equipo. */
export const diagnosis: Service[] = [
  { id: "diag-general", name: "Diagnóstico de hardware y software", detail: "Encontramos qué falla en tu equipo", price: 60 },
  { id: "diag-electronico", name: "Diagnóstico electrónico", detail: "Revisión a nivel de placa · 1 a 2 días", price: 99 },
];

/** Qué incluye el mantenimiento de cada tipo de equipo (sección Servicios). */
export const includes: Record<string, string[]> = {
  laptops: ["Desarmado completo", "Lavado químico y descontaminado", "Pasta Thermalright TF8 (13.8 W/mK)", "Bisagras calibradas y lubricadas", "Limpieza de teclado y pantalla", "Encerado mate"],
  pcs: ["Desarmado de todos los componentes", "Lavado químico y descontaminado", "Pasta Thermalright TF8 (13.8 W/mK)", "Gestión de cables", "Ventiladores lubricados", "Encerado mate"],
  gpus: ["Desarmado de la tarjeta", "Lavado químico y descontaminado", "Pasta Thermalright TF8 (13.8 W/mK)", "Ventiladores lubricados", "Encerado mate"],
  macbook: ["Desarmado completo", "Lavado químico y descontaminado", "Pasta térmica nueva", "Limpieza de teclado y pantalla", "Encerado mate"],
  // PS5 no lleva pasta: su procesador usa metal líquido (incluido en su precio).
  consolas: ["Desarmado completo", "Lavado químico y descontaminado", "PS4: pasta térmica nueva", "PS5: metal líquido renovado", "Encerado mate"],
};

/** Reparación a nivel de placa: precio desde, después del diagnóstico electrónico.
 *  Sin from/days se muestra "precio tras el diagnóstico". page: su página propia, si tiene. */
export type Repair = { id: string; name: string; detail: string; from?: number; days?: string; work: string[]; page?: string };

export const repairs: Repair[] = [
  {
    id: "gpu",
    name: "Tarjetas gráficas",
    detail: "RTX 3060 en adelante",
    from: 299,
    days: "2 a 4 días",
    work: ["Reballing y cambio de memorias VRAM", "Cortos en fases de poder (MOSFET / VRM)", "BIOS y pistas dañadas", "Puertos HDMI y DisplayPort"],
  },
  {
    id: "laptop-gamer",
    name: "Laptops gamer",
    detail: "ASUS ROG, TUF, Lenovo LOQ y similares",
    from: 399,
    days: "2 a 4 días",
    work: ["Placas en corto o con humedad", "Circuito de carga y encendido", "Chip KBC / Super I/O", "Daños por derrame de metal líquido"],
  },
  {
    id: "laptop-oficina",
    name: "Laptops de oficina",
    detail: "HP, Acer, Lenovo y similares",
    from: 199,
    days: "2 a 4 días",
    work: ["Equipos que no encienden", "Salida de video y retroiluminación", "Puertos USB-C, USB y de carga", "Lavado químico por derrame"],
  },
  {
    id: "consola",
    name: "Consolas PS5 y PS4",
    detail: "PlayStation 5 y PlayStation 4",
    from: 299,
    days: "2 a 3 días",
    work: ["Puerto HDMI dañado o sin imagen", "No enciende o se apaga sola", "Fuga de metal líquido en el procesador", "Cortos en la placa y la fuente"],
    page: "/reparacion-ps5-ps4/",
  },
];

/** Otros trabajos, cotizados por WhatsApp. */
export const others = [
  { name: "Ensamble de PC", detail: "Con tus componentes y gestión de cables", from: 70 },
  { name: "Ensamble a medida", detail: "Te asesoro en las piezas y lo armo", from: 100 },
  { name: "Instalación y software", detail: "Componentes, formateo y optimización", from: 30 },
];

/** Instalación remota de programas (por RustDesk), últimas versiones. Otros programas se cotizan según su tamaño. */
export const remoteInstalls: Service[] = [
  { id: "office-win", name: "Microsoft Office", detail: "Windows", price: 8 },
  { id: "office-mac", name: "Microsoft Office", detail: "Mac", price: 15 },
  { id: "adobe-win", name: "Adobe: 5 programas + Acrobat Pro de regalo", detail: "Windows · Premiere, Photoshop, Lightroom, After Effects, Illustrator u otros", price: 20 },
  { id: "adobe-mac", name: "Adobe: 5 programas + Acrobat Pro de regalo", detail: "Mac", price: 30 },
  { id: "autodesk", name: "AutoCAD + Revit + Civil 3D", detail: "Los 3 juntos", price: 25 },
  { id: "autodesk-uno", name: "AutoCAD, Revit o Civil 3D", detail: "Uno solo", price: 15 },
  { id: "sketchup", name: "SketchUp + Enscape + V-Ray", detail: "Paquete", price: 15 },
  { id: "ableton-win", name: "Ableton Live", detail: "Windows", price: 12 },
  { id: "ableton-mac", name: "Ableton Live", detail: "Mac", price: 15 },
];

/** Programa para conectarme a la PC del cliente en la instalación remota. */
export const remoteApp = {
  name: "RustDesk",
  site: "https://rustdesk.com/",
  windows: "https://github.com/rustdesk/rustdesk/releases/download/1.5.5/rustdesk-1.5.5-x86_64.exe",
  mac: "https://github.com/rustdesk/rustdesk/releases/download/1.5.5/rustdesk-1.5.5-x86_64.dmg",
};

/** Servicio a domicilio: visita fija + movilidad según el distrito. */
export const homeVisit = {
  fee: 50,
  zones: [
    { price: 15, districts: ["San Miguel", "La Perla", "Magdalena"] },
    { price: 25, districts: ["San Isidro", "Pueblo Libre", "Miraflores", "Lince", "Barranco", "San Borja", "Surquillo", "Jesús María", "La Victoria", "Breña"] },
    { price: 35, districts: ["Chorrillos", "La Molina", "Surco"] },
  ],
};

export const warranty = {
  thermalMonths: 6,
  rogMaterialsYears: 2,
  remoteInstall: "Garantía de por vida: si el programa empieza a dar errores o se desconfigura, lo corrijo sin costo.",
};
