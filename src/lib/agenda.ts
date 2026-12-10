// Agenda del taller: semanas de lunes a domingo, en hora de Lima. Las fechas viajan como texto ("AAAA-MM-DD" y "AAAA-MM-DD HH:MM").
import { ADDRESS } from "@/lib/site";

export type Cita = { id: number; inicio: string; tipo: TipoCita; titulo: string; wa: string | null; orden_id: number | null; nota: string | null };
export type Llegada = { id: number; numero: string; nombre: string; equipo: string; dia: string; modo: string | null };
export type TipoCita = "recepcion" | "entrega" | "recojo" | "otro";

export const TIPOS: Record<TipoCita, { nombre: string; color: string }> = {
  recepcion: { nombre: "Recepción", color: "#38bdf8" },
  entrega: { nombre: "Entrega", color: "#22c55e" },
  recojo: { nombre: "Recojo a domicilio", color: "#f59e0b" },
  otro: { nombre: "Otro", color: "#a78bfa" },
};

/** Suma días a una fecha "AAAA-MM-DD" (en UTC para que no la mueva el horario de verano de nadie). */
export function sumarDias(dia: string, n: number): string {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Los 7 días (lunes a domingo) de la semana que contiene `dia`. */
export function semana(dia: string): string[] {
  const dow = (new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7; // lunes = 0
  return Array.from({ length: 7 }, (_, i) => sumarDias(dia, i - dow));
}

const fecha = (dia: string, op: Intl.DateTimeFormatOptions) => new Date(`${dia}T12:00:00Z`).toLocaleDateString("es-PE", { timeZone: "UTC", ...op });
export const nombreDia = (dia: string) => fecha(dia, { weekday: "short", day: "numeric" });
export const diaLargo = (dia: string) => fecha(dia, { weekday: "long", day: "numeric", month: "long" });

/** "16:30" → "4:30 pm". */
export function horaBonita(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/** Citas y llegadas agrupadas por día, ordenadas por hora. */
export function porDia(dias: string[], citas: Cita[], llegan: Llegada[]) {
  return dias.map((dia) => ({
    dia,
    citas: citas.filter((c) => c.inicio.startsWith(dia)).sort((a, b) => a.inicio.localeCompare(b.inicio)),
    llegan: llegan.filter((l) => l.dia === dia),
  }));
}

/** Confirmación para el cliente por WhatsApp. */
export function mensajeCita(inicio: string, tipo: TipoCita): string {
  const [dia, hhmm] = inicio.split(" ");
  const cuando = `el ${diaLargo(dia)} a las ${horaBonita(hhmm)}`;
  if (tipo === "recojo") return `Listo, quedamos ${cuando} para recoger tu equipo. Te escribo cuando esté en camino.`;
  if (tipo === "entrega") return `Listo, tu equipo te espera ${cuando} en ${ADDRESS}. Cualquier cambio me avisas por aquí.`;
  return `Listo, te espero ${cuando} en ${ADDRESS}. Cualquier cambio me avisas por aquí.`;
}
