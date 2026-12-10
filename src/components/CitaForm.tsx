import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { TIPOS, type Cita, type TipoCita } from "@/lib/agenda";
import { api, diaLima } from "@/lib/recepcion";
import { CHICO_PRINCIPAL, CHICO_SUAVE, PRESS } from "@/lib/ui";

const INPUT = "mt-1 h-11 w-full rounded-xl bg-white/[0.06] px-3 text-base text-white ring-1 ring-white/[0.06] transition-[box-shadow,background-color] placeholder:text-white/35 hover:bg-white/[0.09] focus:outline-none focus:ring-2 focus:ring-primary [color-scheme:dark]";

/** Próxima hora en punto, en hora de Lima ("15:00"). */
function proximaHora() {
  const h = Number(new Date().toLocaleTimeString("en-GB", { timeZone: "America/Lima", hour: "2-digit", hour12: false }));
  return `${String(Math.min(h + 1, 23)).padStart(2, "0")}:00`;
}

/** Crear o cambiar una cita. `inicial.id` = cambiar. */
export function CitaForm({ inicial, onGuardada, onBorrada }: {
  inicial: Partial<Cita>;
  onGuardada: (c: { id: number; inicio: string; tipo: TipoCita }) => void;
  onBorrada?: () => void;
}) {
  const [dia, setDia] = useState(inicial.inicio?.slice(0, 10) ?? diaLima());
  const [hora, setHora] = useState(inicial.inicio?.slice(11, 16) ?? proximaHora());
  const [tipo, setTipo] = useState<TipoCita>(inicial.tipo ?? "recepcion");
  const [titulo, setTitulo] = useState(inicial.titulo ?? "");
  const [nota, setNota] = useState(inicial.nota ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setOcupado(true);
    setError("");
    const inicio = `${dia} ${hora}`;
    try {
      const r = await api<{ id: number }>("cita", { id: inicial.id, inicio, tipo, titulo, nota, wa: inicial.wa ?? "", orden_id: inicial.orden_id ?? 0 });
      onGuardada({ id: r.id, inicio, tipo });
    } catch (err) { setError((err as Error).message); }
    setOcupado(false);
  };
  const borrar = async () => {
    if (!inicial.id || !window.confirm("¿Borrar esta cita?")) return;
    try { await api("borrar_cita", { id: inicial.id }); onBorrada?.(); } catch (err) { setError((err as Error).message); }
  };

  return (
    <form onSubmit={guardar} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm text-white/70">Día<input type="date" required value={dia} onChange={(e) => setDia(e.target.value)} className={INPUT} /></label>
        <label className="text-sm text-white/70">Hora<input type="time" required step={900} value={hora} onChange={(e) => setHora(e.target.value)} className={INPUT} /></label>
      </div>
      <fieldset>
        <legend className="text-sm text-white/70">Tipo</legend>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {(Object.keys(TIPOS) as TipoCita[]).map((t) => (
            <button key={t} type="button" aria-pressed={tipo === t} onClick={() => setTipo(t)}
              className={`${PRESS} inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm ${tipo === t ? "bg-white font-medium text-black" : "bg-white/[0.06] text-white/75 hover:bg-white/[0.12] hover:text-white"}`}>
              <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: TIPOS[t].color }} /> {TIPOS[t].nombre}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm text-white/70">Cliente y equipo
        <input required maxLength={100} value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej.: Carlos · ASUS ROG Strix G16" className={INPUT} />
      </label>
      <label className="block text-sm text-white/70">Nota (opcional)
        <textarea maxLength={300} rows={2} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: mantenimiento con metal líquido, trae cargador" className={`${INPUT} h-auto py-2`} />
      </label>
      {error && <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-[#ff9b80]">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={ocupado} className={CHICO_PRINCIPAL}>
          {ocupado && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} {inicial.id ? "Guardar cambios" : "Agendar"}
        </button>
        {inicial.id && (
          <button type="button" onClick={borrar} className={`${CHICO_SUAVE} ml-auto hover:bg-red-500/15 hover:text-[#ff9b80]`}>
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Borrar
          </button>
        )}
      </div>
    </form>
  );
}
