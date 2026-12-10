import { useCallback, useEffect, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Loader2, LogOut, MessageCircle, PackageOpen, Plus, X } from "lucide-react";
import { PanelNav } from "@/components/PanelNav";
import { CitaForm } from "@/components/CitaForm";
import { TIPOS, diaLargo, horaBonita, nombreDia, porDia, semana, sumarDias, type Cita, type Llegada } from "@/lib/agenda";
import { api, diaLima, type Rol } from "@/lib/recepcion";
import { CHICO_PRINCIPAL, CHICO_SUAVE, ICONO } from "@/lib/ui";

// Agenda del taller: citas con hora (recepción, entrega, recojo) y los equipos que el cliente dijo que trae ese día.
// Semana de lunes a domingo; en celular los días van uno debajo del otro.
const AgendaPage = () => {
  const [rol, setRol] = useState<Rol | null | undefined>(undefined);
  const [inicio, setInicio] = useState(() => semana(diaLima())[0]);
  const [datos, setDatos] = useState<{ citas: Cita[]; llegan: Llegada[] } | null>(null);
  const [error, setError] = useState("");
  const [editando, setEditando] = useState<Partial<Cita> | null>(null);
  const dias = semana(inicio);
  const hoy = diaLima();

  const cargar = useCallback(async () => {
    try { setDatos(await api<{ citas: Cita[]; llegan: Llegada[] }>("citas", undefined, `&desde=${dias[0]}&hasta=${dias[6]}`)); setError(""); }
    catch (e) { if ((e as { status?: number }).status === 401) setRol(null); else setError((e as Error).message); }
  }, [dias[0]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { api<{ rol: Rol | null }>("sesion").then((r) => setRol(r.rol)).catch(() => setRol(null)); }, []);
  useEffect(() => {
    if (!rol) return;
    cargar();
    const t = setInterval(() => { if (!document.hidden) cargar(); }, 60_000);
    return () => clearInterval(t);
  }, [rol, cargar]);
  useEffect(() => {
    if (!editando) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setEditando(null); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [editando]);

  if (rol === undefined) return <main className="grid min-h-[100svh] place-items-center bg-[#050505]"><Loader2 className="h-8 w-8 animate-spin text-white/50" aria-label="Cargando" /></main>;
  if (!rol) {
    return (
      <main className="grid min-h-[100svh] place-items-center bg-[#050505] px-5 text-center">
        <div><p className="text-lg text-white">Inicia sesión en el taller para ver la agenda.</p>
          <a href="/taller/" className={`${CHICO_PRINCIPAL} mt-4 px-6 py-3 text-base`}>Entrar al taller</a></div>
      </main>
    );
  }

  const grupos = datos ? porDia(dias, datos.citas, datos.llegan) : [];
  const total = datos ? datos.citas.length + datos.llegan.length : 0;
  const admin = rol === "admin";
  const rango = `${diaLargo(dias[0]).replace(/^\w+, /, "")} – ${diaLargo(dias[6]).replace(/^\w+, /, "")}`;

  return (
    <div className="min-h-[100svh] bg-[#050505]">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-white/[0.07] px-4 py-3 md:px-6">
        <a href="/taller/" className="mr-1 text-xl font-bold text-white transition-opacity hover:opacity-80 sm:text-2xl">QUICK<span className="text-primary">FIX</span></a>
        <PanelNav actual="agenda" rol={rol} />
        <button onClick={async () => { await api("salir", {}); setRol(null); }} aria-label="Salir" title="Salir" className={`${ICONO} ml-auto`}><LogOut className="h-5 w-5" /></button>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 pb-16 pt-5 md:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-auto">
            <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-white md:text-4xl">Agenda</h1>
            <p className="mt-0.5 text-sm text-white/55">{rango}{datos ? ` · ${total} ${total === 1 ? "pendiente" : "pendientes"}` : ""}</p>
          </div>
          <div className="flex items-center gap-1 rounded-full bg-white/[0.05] p-1 ring-1 ring-white/[0.07]">
            <button onClick={() => setInicio(sumarDias(inicio, -7))} aria-label="Semana anterior" className={`${ICONO} h-9 w-9`}><ChevronLeft className="h-5 w-5" /></button>
            <button onClick={() => setInicio(semana(hoy)[0])} disabled={dias.includes(hoy)} className={`${CHICO_SUAVE} bg-transparent`}>Hoy</button>
            <button onClick={() => setInicio(sumarDias(inicio, 7))} aria-label="Semana siguiente" className={`${ICONO} h-9 w-9`}><ChevronRight className="h-5 w-5" /></button>
          </div>
          {admin && <button onClick={() => setEditando({ inicio: `${dias.includes(hoy) ? hoy : dias[0]} 10:00` })} className={`${CHICO_PRINCIPAL} px-4 py-2.5`}><Plus className="h-4 w-4" aria-hidden="true" /> Nueva cita</button>}
        </div>

        {error && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-[#ff9b80]">{error}</p>}
        {!datos && !error && <Loader2 className="mx-auto mt-16 h-8 w-8 animate-spin text-white/50" aria-label="Cargando" />}

        {datos && (
          <ol className="mt-5 grid gap-3 lg:grid-cols-7 lg:gap-2">
            {grupos.map(({ dia, citas, llegan }) => {
              const esHoy = dia === hoy;
              const paso = dia < hoy;
              return (
                <li key={dia} className={`flex flex-col rounded-2xl ring-1 lg:min-h-[420px] ${esHoy ? "bg-primary/[0.06] ring-primary/40" : "bg-white/[0.03] ring-white/[0.07]"} ${paso ? "opacity-60" : ""}`}>
                  <div className="flex items-center justify-between px-3 pb-1 pt-3">
                    <h2 className={`text-sm font-medium capitalize ${esHoy ? "text-primary" : "text-white/80"}`}>{nombreDia(dia)}{esHoy && <span className="ml-1.5 normal-case text-primary/80">· hoy</span>}</h2>
                    {admin && !paso && (
                      <button onClick={() => setEditando({ inicio: `${dia} 10:00` })} aria-label={`Agendar el ${diaLargo(dia)}`} title="Agendar este día" className={`${ICONO} h-8 w-8`}><Plus className="h-4 w-4" /></button>
                    )}
                  </div>
                  <ul className="flex-1 space-y-1.5 p-2 pt-1">
                    {llegan.map((l) => (
                      <li key={`l${l.id}`}>
                        <a href={`/taller/?qf=${l.id}`} className="block rounded-xl bg-white/[0.04] px-2.5 py-2 text-sm border border-dashed border-white/15 transition-colors hover:bg-white/[0.08]">
                          <span className="flex items-center gap-1.5 text-xs text-white/50"><PackageOpen className="h-3.5 w-3.5" aria-hidden="true" /> {l.modo === "recojo" ? "Recojo, sin hora" : "Llega, sin hora"}</span>
                          <span className="mt-0.5 block font-mono text-xs text-primary">{l.numero}</span>
                          <span className="block truncate text-white">{l.nombre}</span>
                          <span className="block truncate text-xs text-white/50">{l.equipo}</span>
                        </a>
                      </li>
                    ))}
                    {citas.map((c) => {
                      const contenido = (
                        <>
                          <span className="flex items-center justify-between gap-2">
                            <span className="shrink-0 whitespace-nowrap font-medium text-white">{horaBonita(c.inicio.slice(11, 16))}</span>
                            <span className="truncate text-xs" style={{ color: TIPOS[c.tipo].color }}>{TIPOS[c.tipo].nombre}</span>
                          </span>
                          <span className="mt-0.5 block text-white/90 [overflow-wrap:anywhere]">{c.titulo}</span>
                          {c.nota && <span className="mt-0.5 block text-xs text-white/50 [overflow-wrap:anywhere]">{c.nota}</span>}
                        </>
                      );
                      const clase = "block w-full rounded-xl border-l-[3px] bg-white/[0.06] px-2.5 py-2 text-left text-sm transition-colors";
                      return (
                        <li key={c.id} className="group relative">
                          {admin
                            ? <button onClick={() => setEditando(c)} className={`${clase} hover:bg-white/[0.11] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`} style={{ borderColor: TIPOS[c.tipo].color }}>{contenido}</button>
                            : <div className={clase} style={{ borderColor: TIPOS[c.tipo].color }}>{contenido}</div>}
                          {admin && c.wa && (
                            <a href={`/mensajes/?wa=${encodeURIComponent(c.wa)}`} aria-label={`Abrir el chat de ${c.titulo}`} title="Abrir el chat"
                              className="absolute bottom-1.5 right-1.5 rounded-full p-1 text-white/40 transition-colors hover:bg-white/10 hover:text-white">
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </li>
                      );
                    })}
                    {!citas.length && !llegan.length && <li className="px-1 py-2 text-xs text-white/30">Libre</li>}
                  </ul>
                </li>
              );
            })}
          </ol>
        )}
        {datos && total === 0 && (
          <p className="mt-6 flex items-center justify-center gap-2 text-sm text-white/45"><CalendarDays className="h-4 w-4" aria-hidden="true" /> Nada agendado esta semana. Agenda desde aquí o desde un chat en Mensajes.</p>
        )}
      </main>

      {editando && (
        <>
          <button aria-label="Cerrar" tabIndex={-1} onClick={() => setEditando(null)} className="fixed inset-0 z-30 bg-black/60 animate-in fade-in duration-150" />
          <aside aria-label={editando.id ? "Cambiar cita" : "Nueva cita"} className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[420px] flex-col bg-[#0c0c0c] shadow-2xl shadow-black ring-1 ring-white/[0.08] animate-in slide-in-from-right duration-200">
            <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
              <h2 className="font-display text-base font-bold text-white">{editando.id ? "Cambiar cita" : "Nueva cita"}</h2>
              <button onClick={() => setEditando(null)} aria-label="Cerrar" className={ICONO}><X className="h-5 w-5" /></button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <CitaForm key={editando.id ?? editando.inicio} inicial={editando}
                onGuardada={(c) => { setEditando(null); setInicio(semana(c.inicio.slice(0, 10))[0]); cargar(); }}
                onBorrada={() => { setEditando(null); cargar(); }} />
            </div>
          </aside>
        </>
      )}
    </div>
  );
};

export default AgendaPage;
