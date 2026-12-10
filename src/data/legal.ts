import { diagnosis, warranty } from "@/data/catalog";
import { GA_ID } from "@/lib/analytics";

const electronic = diagnosis.find((d) => d.id === "diag-electronico")!.price;

export type LegalSection = { title: string; paragraphs: string[]; covers?: string[]; excludes?: string[] };
export type LegalDoc = { slug: string; title: string; description: string; intro: string; sections: LegalSection[]; closing: string };

export const warrantyDoc: LegalDoc = {
  slug: "garantia",
  title: "Garantía",
  description: `Garantía térmica de ${warranty.thermalMonths} meses en mantenimientos, 90 días en reparación de placa y 2 años en instalación. QuickFix, San Miguel, Lima.`,
  intro: "Cada servicio tiene su propia garantía. Si algo no quedó como esperabas, escríbeme por WhatsApp y lo reviso con prioridad.",
  sections: [
    {
      title: `Garantía térmica · ${warranty.thermalMonths} meses`,
      paragraphs: [
        `Todos los mantenimientos tienen ${warranty.thermalMonths} meses de garantía térmica. Si después del servicio las temperaturas no mejoran como se esperaba o el equipo baja su rendimiento por calor sin motivo, lo reviso sin costo.`,
        `En el paquete ASUS ROG con metal líquido, los materiales duran ${warranty.rogMaterialsYears} años.`,
      ],
      covers: ["Revisión prioritaria en el taller", "Reaplicación de materiales si hace falta"],
    },
    {
      title: "Reparación de placa · 90 días",
      paragraphs: ["Las reparaciones a nivel de componente tienen 90 días de garantía sobre la zona o el componente reparado (por ejemplo, circuito de carga, MOSFET o VRAM)."],
      excludes: [
        "Fallas futuras en circuitos distintos al reparado",
        "Variaciones de voltaje (cargadores genéricos) o nuevos derrames de líquido",
      ],
    },
    {
      title: "Instalación · 2 años",
      paragraphs: [
        "Cambios de piezas (teclados, pantallas, baterías) y ensamble de componentes tienen 2 años de garantía sobre la instalación: cualquier falla por mal montaje la corrijo sin costo.",
        "La garantía de la pieza en sí depende de su fabricante.",
      ],
    },
  ],
  closing: "La garantía se pierde si el equipo fue abierto por terceros, recibió golpes, líquidos o un mal uso eléctrico después del servicio.",
};

export const termsDoc: LegalDoc = {
  slug: "terminos",
  title: "Términos y condiciones",
  description: "Términos del servicio de mantenimiento y reparación de QuickFix: respaldo de datos, fallas preexistentes, metal líquido, equipos no recogidos y diagnóstico electrónico.",
  intro: "Al entregar tu equipo a QuickFix aceptas estos términos, válidos desde que recibo el equipo.",
  sections: [
    {
      title: "Respaldo de tu información",
      paragraphs: [
        "Haz una copia de seguridad antes de entregar tu equipo. El mantenimiento no toca tu disco, pero QuickFix no se responsabiliza por pérdida de datos, programas o archivos durante el mantenimiento, el diagnóstico o un formateo que pidas.",
      ],
    },
    {
      title: "Fallas preexistentes y ocultas",
      paragraphs: [
        "Asumo que las fallas que declaras al entregar el equipo son las únicas. Si al desarmarlo aparecen daños previos (placas fisuradas, flex rotos, sulfatación o cortos ocultos), QuickFix no se responsabiliza por las fallas que deriven de ellos.",
      ],
    },
    {
      title: "Metal líquido",
      paragraphs: [
        "El metal líquido se recomienda solo para equipos de gama alta. Lo aplico con aislamiento (conformal coating y barreras); si el equipo es manipulado después por ti o por otro técnico, la garantía se pierde.",
      ],
    },
    {
      title: "Equipos no recogidos",
      paragraphs: [
        "Si no recoges tu equipo dentro de los 30 días calendario desde que te aviso que está listo, se cobra almacenaje. Pasados los 60 días, QuickFix podrá disponer del equipo para cubrir los costos, según la ley vigente.",
      ],
    },
    {
      title: "Diagnóstico y reparación electrónica",
      paragraphs: [
        `El diagnóstico electrónico (S/ ${electronic}) cubre horas de trabajo e instrumentación de laboratorio y no se devuelve, sea el equipo reparable o no. Si apruebas la reparación conmigo, se descuenta del total.`,
        "En equipos con cortos severos o daños por líquido, aislar la falla puede hacer que la placa pierda funciones que aún tenía o deje de encender. QuickFix no se responsabiliza por daños propios de esa degradación.",
      ],
    },
    {
      title: "Venta de componentes",
      paragraphs: [
        "Los precios de la tienda de componentes son finales y en soles. QuickFix no emite boleta ni factura.",
        "El stock se actualiza una vez al día: antes de que pagues te confirmo por WhatsApp que el producto está disponible y su precio. Con tu pago compro el producto al proveedor y lo entrego en 24 a 48 horas, o en la fecha de llegada si está en tránsito. Si el proveedor no puede atender el pedido, te devuelvo el pago completo.",
        "La garantía del producto es la de su fabricante y yo me encargo del trámite. La instalación tiene la garantía de instalación de QuickFix.",
      ],
    },
  ],
  closing: GA_ID
    ? "Esta web usa Google Analytics para contar visitas y clics de forma anónima, sin datos personales. Para consultas sobre estos términos, escribe a quickfix.pe24@gmail.com."
    : "Para consultas sobre estos términos, escribe a quickfix.pe24@gmail.com.",
};

// Ley 29733 (Protección de Datos Personales) y requisito de Meta para publicar la app de WhatsApp.
export const privacyDoc: LegalDoc = {
  slug: "privacidad",
  title: "Política de privacidad",
  description: "Qué datos personales recibe QuickFix al registrar tu equipo o escribir por WhatsApp, para qué se usan, con quién se comparten y cómo pedir que se borren.",
  intro: "Cuido tus datos como cuido tu equipo. Aquí explico qué información recibo, para qué la uso y cómo puedes pedirme que la corrija o la borre. Responsable: QuickFix, Talambo 135, San Miguel, Lima, Perú · quickfix.pe24@gmail.com.",
  sections: [
    {
      title: "Qué datos recibo",
      paragraphs: [
        "Cuando registras tu equipo en quickfix.pe/recepcion o en el taller: nombre, número de WhatsApp y, si los das, DNI, correo, distrito, dirección para el recojo y cómo nos conociste.",
        "Del equipo: tipo, marca, modelo, número de serie, accesorios, la falla que describes, la clave para probarlo si me la das, y fotos de la etiqueta y del estado del equipo al recibirlo. Durante el servicio guardo el diagnóstico, el informe técnico, los pagos y, si respondes la encuesta, tu calificación.",
        "Cuando me escribes por WhatsApp: tu número, el nombre de tu perfil y los mensajes de la conversación.",
      ],
    },
    {
      title: "Para qué los uso",
      paragraphs: ["Solo para atenderte. Nunca vendo ni alquilo tus datos, y no los uso para publicidad de terceros."],
      covers: [
        "Identificar tu equipo, repararlo y entregártelo",
        "Avisarte por WhatsApp cómo va, cotizar y responder tus consultas",
        "Emitir el informe técnico y atender la garantía",
        "Mostrarte el avance en tu enlace de seguimiento (solo tu primer nombre, el equipo y su estado)",
      ],
    },
    {
      title: "Con quién se comparten",
      paragraphs: [
        "WhatsApp (Meta): los mensajes viajan por WhatsApp Business, con las políticas de privacidad de Meta.",
        "Inteligencia artificial: uso un proveedor de IA (actualmente DeepSeek) para leer la etiqueta del equipo, redactar el borrador del informe técnico y responder WhatsApp: algunas respuestas sobre precios, servicios y el estado de tu equipo las envía la IA automáticamente, y lo que necesita criterio (horarios, descuentos, reclamos) lo reviso yo. A la IA solo le envío lo técnico y el texto de los mensajes: nunca tu número, DNI, correo ni la clave de tu equipo. Si en el chat me cuentas tu nombre, distrito o equipo, lo anoto en tu ficha para registrarlo más rápido. Ese proveedor puede procesar los datos en servidores fuera del Perú.",
        "Mi proveedor de hosting guarda la base de datos en un servidor privado, fuera de la parte pública de la web, con una copia de seguridad diaria que se conserva 14 días.",
      ],
    },
    {
      title: "Cuánto tiempo los guardo",
      paragraphs: [
        "Mientras dure el servicio y su garantía, y lo que exija la ley. Puedes pedirme que los borre antes, salvo lo que deba conservar por una obligación legal o un reclamo en curso.",
      ],
    },
    {
      title: "Tus derechos",
      paragraphs: [
        "Puedes pedirme acceder a tus datos, corregirlos, borrarlos u oponerte a su uso (derechos ARCO de la Ley 29733). Escríbeme a quickfix.pe24@gmail.com o por WhatsApp desde el número que registraste; te respondo dentro del plazo legal.",
        "Si no quedas conforme, puedes acudir a la Autoridad Nacional de Protección de Datos Personales del Ministerio de Justicia y Derechos Humanos.",
      ],
    },
  ],
  closing: GA_ID
    ? "Esta web usa Google Analytics para contar visitas y clics de forma anónima, sin datos personales. Si cambio esta política, la publico en esta misma página."
    : "Si cambio esta política, la publico en esta misma página.",
};

export const legalDocs = [warrantyDoc, termsDoc, privacyDoc];
