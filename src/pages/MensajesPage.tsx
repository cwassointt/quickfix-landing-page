import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  AlertTriangle, ArrowLeft, Bot, Calculator, CalendarPlus, Check, CheckCheck, ClipboardPlus, ExternalLink, Loader2, LogOut, MessageCircle, MessageSquareHeart, Plus, Search, Send, Sparkles, Trash2, UserRound, X,
} from "lucide-react";
import { PanelNav } from "@/components/PanelNav";
import { CitaForm } from "@/components/CitaForm";
import { homeVisit } from "@/data/catalog";
import { mensajeCita } from "@/lib/agenda";
import { CAMPOS_FICHA, COLOR_ESTADO, ESTADOS, OPCIONES, PREFILL, api, estadoDe, telefonoChat, type Ficha, type Rol } from "@/lib/recepcion";
import { CATALOGO, DISTRITOS, MARGEN_REPUESTO, cotizar, traslado, descuentoSugerido, mensajeCotizacion, precioRepuesto, type Item } from "@/lib/cotizacion";
import { CHICO, CHICO_PRINCIPAL, CHICO_SUAVE, ICONO, PRESS } from "@/lib/ui";

// Bandeja de WhatsApp (solo admin): los mensajes llegan por el webhook de Meta. La IA puede responder sola
// (interruptor general), o sugerir y tú decides. Si respondes tú, la IA se calla en ese chat por 12 h.
type Chat = { wa: string; nombre: string | null; ultimo: string; ultimo_cliente: string | null; etapa: string; sin_leer: number; ia: number; pausa: string | null; atencion: string | null; texto?: string; de?: string };
type Mensaje = { id: number; de: "cliente" | "yo" | "ia"; texto: string; fecha: string; estado: string | null };
type Caso = { id: number; numero: string; estado: string; equipo: string; avance: string | null };
type Detalle = { chat: Chat & Partial<Record<keyof Ficha, string | null>> & { borrador: string | null }; mensajes: Mensaje[]; casos: Caso[]; plantilla: boolean };
type ResultadoIA = { resultado: "enviado" | "atencion" | "omitido"; motivo?: string; atencion?: string; respuesta?: string };
type Panel = "ficha" | "cotizar" | "cita" | null;

/**
 * Trae lo nuevo sin recargar: cada `ms` con la pestaña a la vista, cada minuto en segundo plano (para el contador del título)
 * y al instante cuando vuelves a la pestaña.
 * shortcut: consulta periódica en vez de conexión abierta (WebSocket); basta para una persona en el panel.
 */
function useSondeo(cargar: () => void, ms: number, activo = true) {
  useEffect(() => {
    if (!activo) return;
    cargar();
    let ultimo = Date.now();
    const tic = () => { if (!document.hidden || Date.now() - ultimo >= 60_000) { ultimo = Date.now(); cargar(); } };
    const volver = () => { if (!document.hidden) { ultimo = Date.now(); cargar(); } };
    const t = setInterval(tic, ms);
    document.addEventListener("visibilitychange", volver);
    window.addEventListener("focus", volver);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", volver); window.removeEventListener("focus", volver); };
  }, [cargar, ms, activo]);
}

const ETAPAS: Record<string, { nombre: string; color: string }> = {
  nuevo: { nombre: "Nuevo", color: "#60a5fa" },
  cotizado: { nombre: "Cotizado", color: "#fbbf24" },
  agendado: { nombre: "Agendado", color: "#ff6600" },
  cliente: { nombre: "Cliente", color: "#4ade80" },
  perdido: { nombre: "Perdido", color: "#737373" },
};
const INPUT = "mt-1 h-10 w-full rounded-lg bg-white/[0.06] px-3 text-base text-white ring-1 ring-white/[0.06] transition-[box-shadow,background-color] placeholder:text-white/35 hover:bg-white/[0.09] focus:outline-none focus:ring-2 focus:ring-primary";
const VENTANA = 24 * 3600_000;
const ETIQUETAS: Ficha = { nombre: "Nombre", dni: "DNI o CE", correo: "Correo", distrito: "Distrito", como: "¿Cómo nos conoció?", tipo: "Tipo de equipo", marca: "Marca", modelo: "Modelo", falla: "Falla o servicio" };

const titulo = (c: Chat) => c.nombre || telefonoChat(c.wa);
const abierta = (c: Chat) => !!c.ultimo_cliente && Date.parse(c.ultimo_cliente) + VENTANA > Date.now();
const pendiente = (c: Chat) => c.de === "cliente";
const enPausa = (c: Chat) => !!c.pausa && Date.parse(c.pausa) > Date.now();
const horaCorta = (iso: string | number) => new Date(iso).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });
function hora(iso: string) {
  const d = new Date(iso);
  return new Date().toDateString() === d.toDateString() ? horaCorta(iso) : d.toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit" });
}

function Visto({ estado }: { estado: string | null }) {
  if (estado === "failed") return <AlertTriangle className="h-3.5 w-3.5 text-[#fca5a5]" aria-label="No se entregó" />;
  if (estado === "read") return <CheckCheck className="h-3.5 w-3.5 text-[#60a5fa]" aria-label="Leído" />;
  if (estado === "delivered") return <CheckCheck className="h-3.5 w-3.5" aria-label="Entregado" />;
  return <Check className="h-3.5 w-3.5" aria-label="Enviado" />;
}

/** Panel al costado del chat en pantallas anchas; en laptop chica y celular se desliza encima, con fondo oscuro. */
function Lateral({ titulo, onCerrar, children }: { titulo: string; onCerrar: () => void; children: ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onCerrar(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onCerrar]);
  return (
    <>
    <button aria-label={`Cerrar ${titulo.toLowerCase()}`} tabIndex={-1} onClick={onCerrar} className="fixed inset-0 z-30 bg-black/60 animate-in fade-in duration-150 xl:hidden" />
    <aside aria-label={titulo} className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[420px] flex-col bg-[#0c0c0c] shadow-2xl shadow-black ring-1 ring-white/[0.08] animate-in slide-in-from-right duration-200 xl:static xl:z-auto xl:w-[360px] xl:max-w-none xl:animate-none xl:bg-white/[0.015] xl:shadow-none xl:ring-0 xl:border-l xl:border-white/[0.07]">
      <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
        <h2 className="font-display text-base font-bold text-white">{titulo}</h2>
        <button onClick={onCerrar} aria-label={`Cerrar ${titulo.toLowerCase()}`} className={ICONO}><X className="h-5 w-5" /></button>
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">{children}</div>
    </aside>
    </>
  );
}

/** Nota breve de cómo va cada equipo: la IA la cuenta en sus palabras cuando el cliente pregunta. */
function AvanceCaso({ c, onGuardado }: { c: Caso; onGuardado: () => void }) {
  const [texto, setTexto] = useState(c.avance ?? "");
  const [estado, setEstado] = useState<"" | "guardando" | "guardado">("");
  const [error, setError] = useState("");
  const guardar = async () => {
    setEstado("guardando");
    setError("");
    try { await api("avance", { id: c.id, texto }); setEstado("guardado"); onGuardado(); } catch (e) { setError((e as Error).message); setEstado(""); }
  };
  return (
    <div className="rounded-2xl bg-white/[0.04] p-3 ring-1 ring-white/[0.06]">
      <div className="flex items-center gap-2 text-sm">
        <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: COLOR_ESTADO[estadoDe(c.estado)] }} />
        <a href={`/taller/?qf=${c.id}`} className="font-mono text-primary underline-offset-4 hover:underline">{c.numero}</a>
        <span className="truncate text-white/70">{c.equipo}</span>
        <span className="ml-auto shrink-0 text-white/45">{ESTADOS[estadoDe(c.estado)]}</span>
      </div>
      <label className="mt-2 block text-sm text-white/60">
        Cómo va (la IA lo cuenta en sus palabras)
        <textarea value={texto} onChange={(e) => { setTexto(e.target.value); setEstado(""); }} rows={2} maxLength={300}
          placeholder="Ej.: cambié el IC de carga, lo estoy probando; mañana en la tarde queda listo"
          className={`${INPUT} h-auto py-2 text-sm`} />
      </label>
      {error && <p role="alert" className="mt-1 text-sm text-[#ff9b80]">{error}</p>}
      <button onClick={guardar} disabled={estado === "guardando" || texto === (c.avance ?? "")} className={`${CHICO_SUAVE} mt-2`}>
        {estado === "guardando" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : estado === "guardado" ? <Check className="h-4 w-4" aria-hidden="true" /> : null}
        {estado === "guardado" ? "Guardado" : "Guardar avance"}
      </button>
    </div>
  );
}

/** Ficha del cliente con los mismos campos que el registro del taller; desde aquí se registra su equipo. */
function FichaCliente({ d, onGuardada, onBorrado }: { d: Detalle; onGuardada: () => void; onBorrado: () => void }) {
  const [f, setF] = useState<Ficha>(() => Object.fromEntries(CAMPOS_FICHA.map((k) => [k, d.chat[k] ?? ""])) as Ficha);
  const [estado, setEstado] = useState<"" | "guardando" | "guardado">("");
  const [error, setError] = useState("");
  const tocados = useRef(new Set<string>());
  // La IA puede completar campos vacíos mientras la ficha está abierta: se suman sin pisar lo que escribes.
  useEffect(() => { setF((x) => Object.fromEntries(CAMPOS_FICHA.map((k) => [k, tocados.current.has(k) ? x[k] : x[k] || (d.chat[k] ?? "")])) as Ficha); }, [d.chat]);

  const guardar = async () => {
    setEstado("guardando");
    setError("");
    try { await api("contacto", { wa: d.chat.wa, ...f }); setEstado("guardado"); onGuardada(); return true; }
    catch (e) { setError((e as Error).message); setEstado(""); return false; }
  };
  const registrar = async () => {
    if (!(await guardar())) return;
    localStorage.setItem(PREFILL, JSON.stringify({ ...f, ...(d.chat.wa.includes(".") ? {} : { whatsapp: `+${d.chat.wa}` }) }));
    window.open("/recepcion/", "_blank", "noopener");
  };
  const borrar = async () => {
    if (!window.confirm("¿Borrar esta conversación y su ficha de la bandeja? No se puede deshacer. En WhatsApp sigue existiendo.")) return;
    try { await api("borrar_chat", { wa: d.chat.wa }); onBorrado(); } catch (e) { setError((e as Error).message); }
  };
  const cambiar = (k: keyof Ficha) => (e: { target: { value: string } }) => { tocados.current.add(k); setF({ ...f, [k]: e.target.value }); setEstado(""); };

  return (
    <>
      {d.casos.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-medium text-white">Sus equipos en el taller</h3>
          {d.casos.map((c) => <AvanceCaso key={c.id} c={c} onGuardado={onGuardada} />)}
        </section>
      )}
      <section className="space-y-3">
        <h3 className="text-sm font-medium text-white">Datos del cliente</h3>
        <p className="text-sm text-white/50">Los mismos del registro del taller. La IA llena los vacíos con lo que el cliente cuenta.</p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
          {CAMPOS_FICHA.map((k) => (
            <label key={k} className={`block text-sm text-white/70 ${k === "falla" ? "sm:col-span-2 xl:col-span-1" : ""}`}>
              {ETIQUETAS[k]}
              {k === "como" || k === "tipo" ? (
                <select value={f[k]} onChange={cambiar(k)} className={`${INPUT} cursor-pointer [&>option]:bg-[#151515]`}>
                  <option value="">—</option>
                  {OPCIONES[k].map((o) => <option key={o}>{o}</option>)}
                  {f[k] && !OPCIONES[k].includes(f[k]) && <option>{f[k]}</option>}
                </select>
              ) : k === "falla" ? (
                <textarea value={f[k]} onChange={cambiar(k)} rows={2} className={`${INPUT} h-auto py-2`} />
              ) : (
                <input value={f[k]} onChange={cambiar(k)} inputMode={k === "dni" ? "numeric" : k === "correo" ? "email" : undefined} className={INPUT} />
              )}
            </label>
          ))}
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-[#ff9b80]">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button onClick={guardar} disabled={estado === "guardando"} className={CHICO_SUAVE}>
            {estado === "guardando" ? "Guardando…" : estado === "guardado" ? <><Check className="h-4 w-4" aria-hidden="true" /> Guardado</> : "Guardar"}
          </button>
          <button onClick={registrar} className={CHICO_PRINCIPAL}><ClipboardPlus className="h-4 w-4" aria-hidden="true" /> Registrar equipo</button>
        </div>
      </section>
      <button onClick={borrar} className={`${PRESS} inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-sm text-white/45 hover:bg-red-500/10 hover:text-[#ff9b80]`}>
        <Trash2 className="h-4 w-4" aria-hidden="true" /> Borrar conversación
      </button>
    </>
  );
}

/** Cotización ordenada para el cliente: servicios del catálogo, repuestos con tu ganancia y descuento sugerido. */
/** Minúsculas y sin tildes, para que "grafica" encuentre "gráfica". */
const normal = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Categoría que corresponde al equipo del chat, para abrir el cotizador en la pestaña correcta. */
function categoriaDe(equipo: string): string {
  if (/ps[45]|playstation|consola/i.test(equipo)) return "Consolas";
  if (/mac/i.test(equipo)) return "MacBook";
  if (/tarjeta gr[aá]fica/i.test(equipo)) return "Tarjetas gráficas";
  if (/\bpc\b|torre|escritorio/i.test(equipo)) return "PC de escritorio";
  return "Laptops";
}

function Cotizador({ equipo, onUsar }: { equipo: string; onUsar: (mensaje: string) => void }) {
  const [items, setItems] = useState<Item[]>([]);
  const [desc, setDesc] = useState<number | null>(null); // null = usa el sugerido
  const [nota, setNota] = useState("");
  const [eq, setEq] = useState(equipo);
  const [rep, setRep] = useState({ concepto: "", costo: "", margen: String(Math.round(MARGEN_REPUESTO * 100)) });
  const [cat, setCat] = useState(() => CATALOGO.find((c) => c.categoria === categoriaDe(equipo))?.categoria ?? CATALOGO[0].categoria);
  const [buscar, setBuscar] = useState("");
  const [visita, setVisita] = useState<{ modo: "" | "domicilio" | "recojo"; distrito: string }>({ modo: "", distrito: "" });
  const sig = useRef(1);

  const sugerido = descuentoSugerido(items);
  const descuento = desc ?? sugerido;
  const c = cotizar(items, descuento);
  const costo = Number(rep.costo);
  const precioRep = costo > 0 ? precioRepuesto(costo, Number(rep.margen) / 100) : 0;

  // Tocar un servicio lo suma; tocarlo otra vez lo quita (y con él sus adicionales).
  const elegido = (concepto: string) => items.some((i) => i.concepto === concepto);
  const alternarServicio = (o: { concepto: string; precio: number }, extras: { concepto: string }[] = []) => {
    if (elegido(o.concepto)) setItems(items.filter((i) => i.concepto !== o.concepto && !extras.some((e) => e.concepto === i.concepto)));
    else setItems([...items, { id: sig.current++, concepto: o.concepto, tipo: "servicio", costo: 0, precio: o.precio }]);
  };
  const q = normal(buscar).replace(/\bps\s?([45])\b/g, "playstation $1");
  const visibles = q
    ? CATALOGO.flatMap((c) => c.servicios.filter((s) => normal(`${c.categoria} ${s.nombre} ${s.detalle}`).includes(q)))
    : CATALOGO.find((c) => c.categoria === cat)?.servicios ?? [];
  const agregarRepuesto = () => {
    if (!rep.concepto.trim() || !(costo > 0)) return;
    setItems([...items, { id: sig.current++, concepto: rep.concepto.trim(), tipo: "repuesto", costo, precio: precioRep }]);
    setRep({ ...rep, concepto: "", costo: "" });
  };
  // Domicilio o recojo: reemplaza las líneas de traslado anteriores (el precio se puede ajustar luego en la lista).
  const elegirVisita = (v: typeof visita) => {
    setVisita(v);
    const nuevas = v.modo && v.distrito ? traslado(v.modo, v.distrito) : [];
    setItems((xs) => [...xs.filter((i) => i.tipo !== "traslado"), ...nuevas.map((o) => ({ id: sig.current++, concepto: o.concepto, tipo: "traslado" as const, costo: 0, precio: o.precio }))]);
  };
  const cambiarPrecio = (id: number, precio: number) => setItems(items.map((i) => (i.id === id ? { ...i, precio: Math.max(0, Math.round(precio) || 0) } : i)));

  return (
    <>
      <label className="block text-sm text-white/70">
        Equipo
        <input value={eq} onChange={(e) => setEq(e.target.value)} placeholder="Ej.: PS5 (QF-0012)" className={INPUT} />
      </label>

      <section className="space-y-2">
        <h3 className="text-sm font-medium text-white">Servicios del catálogo</h3>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" aria-hidden="true" />
          <input type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar: ps5, gamer, gráfica…" aria-label="Buscar servicio" className={`${INPUT} mt-0 pl-9`} />
        </div>
        {!q && (
          <div role="tablist" aria-label="Categoría" className="flex flex-wrap gap-1.5">
            {CATALOGO.map((c) => (
              <button key={c.categoria} role="tab" aria-selected={cat === c.categoria} onClick={() => setCat(c.categoria)}
                className={`${PRESS} rounded-full px-3 py-1.5 text-sm ${cat === c.categoria ? "bg-white font-medium text-black" : "bg-white/[0.06] text-white/75 hover:bg-white/[0.12] hover:text-white"}`}>
                {c.categoria}
              </button>
            ))}
          </div>
        )}
        <ul className="space-y-1.5">
          {visibles.map((s) => {
            const on = elegido(s.concepto);
            return (
              <li key={s.concepto + s.detalle} className={`rounded-xl ring-1 transition-colors ${on ? "bg-primary/[0.08] ring-primary/50" : "bg-white/[0.04] ring-white/[0.06] hover:bg-white/[0.07]"}`}>
                <button onClick={() => alternarServicio(s, s.extras)} aria-pressed={on}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md ring-1 transition-colors ${on ? "bg-primary text-black ring-primary" : "ring-white/25"}`}>
                    {on && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-white">{s.nombre}</span>
                    {s.detalle && <span className="block text-xs text-white/50">{s.detalle}</span>}
                  </span>
                  <span className="shrink-0 text-sm font-medium text-white">S/ {s.precio}</span>
                </button>
                {on && s.extras.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 px-3 pb-2.5 pl-11">
                    {s.extras.map((e) => {
                      const x = elegido(e.concepto);
                      return (
                        <button key={e.concepto} onClick={() => alternarServicio(e)} aria-pressed={x}
                          className={`${PRESS} inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs ${x ? "bg-white font-medium text-black" : "bg-white/[0.07] text-white/80 hover:bg-white/[0.14] hover:text-white"}`}>
                          {x ? <Check className="h-3 w-3" aria-hidden="true" /> : <Plus className="h-3 w-3" aria-hidden="true" />} {e.nombre} · S/ {e.precio}
                        </button>
                      );
                    })}
                  </div>
                )}
              </li>
            );
          })}
          {!visibles.length && <li className="px-1 py-2 text-sm text-white/45">No hay servicios con ese nombre. Agrégalo abajo como reparación.</li>}
        </ul>
      </section>

      <section className="space-y-2 rounded-2xl bg-white/[0.04] p-3 ring-1 ring-white/[0.06]">
        <h3 className="text-sm font-medium text-white">Repuesto o reparación</h3>
        <input value={rep.concepto} onChange={(e) => setRep({ ...rep, concepto: e.target.value })} placeholder="Ej.: Cambio de ventilador" aria-label="Concepto del repuesto" className={`${INPUT} mt-0`} />
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-white/55">Te cuesta (S/)<input value={rep.costo} onChange={(e) => setRep({ ...rep, costo: e.target.value })} inputMode="decimal" className={INPUT} /></label>
          <label className="text-xs text-white/55">Ganancia (%)<input value={rep.margen} onChange={(e) => setRep({ ...rep, margen: e.target.value })} inputMode="numeric" className={INPUT} /></label>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-white/60">{precioRep > 0 ? <>Precio al cliente: <b className="text-white">S/ {precioRep}</b></> : "Escribe el costo"}</span>
          <button onClick={agregarRepuesto} disabled={!rep.concepto.trim() || !(costo > 0)} className={`${CHICO_SUAVE} ml-auto`}><Plus className="h-4 w-4" aria-hidden="true" /> Agregar</button>
        </div>
      </section>

      <section className="space-y-2 rounded-2xl bg-white/[0.04] p-3 ring-1 ring-white/[0.06]">
        <h3 className="text-sm font-medium text-white">Domicilio o recojo</h3>
        <div className="flex flex-wrap gap-1.5">
          {([["", "En el taller"], ["domicilio", "A domicilio"], ["recojo", "Recojo a domicilio"]] as const).map(([m, t]) => (
            <button key={m} aria-pressed={visita.modo === m} onClick={() => elegirVisita({ ...visita, modo: m })}
              className={`${PRESS} rounded-full px-3 py-1.5 text-sm ${visita.modo === m ? "bg-white font-medium text-black" : "bg-white/[0.06] text-white/75 hover:bg-white/[0.12] hover:text-white"}`}>
              {t}
            </button>
          ))}
        </div>
        {visita.modo && (
          <>
            <select value={visita.distrito} onChange={(e) => elegirVisita({ ...visita, distrito: e.target.value })} aria-label="Distrito" className={`${INPUT} mt-0 cursor-pointer [&>option]:bg-[#151515]`}>
              <option value="">Elige el distrito…</option>
              {DISTRITOS.map((d) => <option key={d} value={d}>{d} · movilidad S/ {traslado("recojo", d)[0]?.precio}</option>)}
            </select>
            <p className="text-xs text-white/45">
              {visita.modo === "domicilio" ? `Visita S/ ${homeVisit.fee} + movilidad. ` : "Solo movilidad: recojo el equipo y lo traigo al taller. "}
              Otro distrito: agrégalo como reparación con el precio que acuerdes.
            </p>
          </>
        )}
      </section>

      {items.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-medium text-white">Cotización</h3>
          <ul className="space-y-1.5">
            {items.map((i) => (
              <li key={i.id} className="flex items-center gap-2 rounded-xl bg-white/[0.04] px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 text-white">{i.concepto}{i.tipo === "repuesto" && <span className="block text-xs text-white/40">costo S/ {i.costo} · ganas S/ {i.precio - i.costo}</span>}</span>
                <label className="flex items-center gap-1 text-white/50">S/
                  <input value={i.precio} onChange={(e) => cambiarPrecio(i.id, Number(e.target.value))} inputMode="numeric" aria-label={`Precio de ${i.concepto}`}
                    className="h-8 w-20 rounded-lg bg-white/[0.06] px-2 text-right text-white ring-1 ring-white/[0.06] focus:outline-none focus:ring-2 focus:ring-primary" />
                </label>
                <button onClick={() => setItems(items.filter((x) => x.id !== i.id))} aria-label={`Quitar ${i.concepto}`} className={`${ICONO} h-8 w-8`}><X className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-1.5 text-sm text-white/60">
            Descuento en servicios:
            {[0, 0.05, 0.1, 0.15].map((p) => (
              <button key={p} aria-pressed={descuento === p} onClick={() => setDesc(p)}
                className={`${PRESS} rounded-full px-2.5 py-1 ${descuento === p ? "bg-white font-medium text-black" : "bg-white/[0.06] text-white/75 hover:bg-white/[0.12]"}`}>
                {p ? `${p * 100}%` : "No"}
              </button>
            ))}
          </div>
          {sugerido > 0 && desc === null && <p className="text-xs text-[#fcd34d]">Sugerido: {sugerido * 100}% en el servicio por combo con la reparación; ayuda a cerrar sin tocar el precio del repuesto.</p>}
          <dl className="space-y-1 rounded-xl bg-white/[0.04] p-3 text-sm">
            {c.rebaja > 0 && <div className="flex justify-between text-white/60"><dt>Subtotal</dt><dd>S/ {c.subtotal}</dd></div>}
            {c.rebaja > 0 && <div className="flex justify-between text-white/60"><dt>Descuento</dt><dd>-S/ {c.rebaja}</dd></div>}
            <div className="flex justify-between font-medium text-white"><dt>Total al cliente</dt><dd>S/ {c.total}</dd></div>
            <div className={`flex justify-between ${c.bajo ? "text-[#ff9b80]" : "text-[#4ade80]"}`}><dt>Tu ganancia (no se envía)</dt><dd>S/ {c.ganancia}</dd></div>
            {c.bajo && <p className="text-xs text-[#ff9b80]">Ganancia baja para este total: revisa el precio o el descuento.</p>}
          </dl>
          <label className="block text-sm text-white/70">
            Nota opcional
            <textarea value={nota} onChange={(e) => setNota(e.target.value)} rows={2} placeholder="Ej.: El ventilador es original Sony. Lo tengo listo en 2 días." className={`${INPUT} h-auto py-2`} />
          </label>
          <button onClick={() => onUsar(mensajeCotizacion({ equipo: eq, items, descuento, nota }))} className={`${CHICO_PRINCIPAL} w-full`}>
            <Send className="h-4 w-4" aria-hidden="true" /> Pasar al mensaje
          </button>
          <p className="text-xs text-white/40">Los costos y tu ganancia se quedan en esta pantalla: no se guardan ni se envían.</p>
        </section>
      )}
    </>
  );
}

/** La conversación abierta: mensajes, IA, ficha, cotizador y envío. */
function Conversacion({ wa, auto, onVolver, onCambio }: { wa: string; auto: boolean | null; onVolver: () => void; onCambio: () => void }) {
  const [d, setD] = useState<Detalle | null>(null);
  const [texto, setTexto] = useState("");
  const [atencion, setAtencion] = useState("");
  const [ocupado, setOcupado] = useState<"" | "sugiriendo" | "respondiendo" | "enviando" | "retomando">("");
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [panel, setPanel] = useState<Panel>(null);
  const fondo = useRef<HTMLDivElement>(null);
  const caja = useRef<HTMLTextAreaElement>(null);
  const sugeridoPara = useRef(0);
  const borradorDe = useRef<string | null>(null);

  const cargar = useCallback(async () => {
    try { setD(await api<Detalle>("chat", undefined, `&wa=${encodeURIComponent(wa)}`)); }
    catch (e) { setError((e as Error).message); }
  }, [wa]);
  useSondeo(cargar, 4_000);

  // El aviso y el borrador que dejó la IA (cuando algo necesita tu criterio) aparecen listos para revisar.
  useEffect(() => {
    if (!d) return;
    setAtencion(d.chat.atencion ?? "");
    if (d.chat.borrador && d.chat.borrador !== borradorDe.current) { borradorDe.current = d.chat.borrador; setTexto((t) => t.trim() ? t : d.chat.borrador!); }
  }, [d?.chat.atencion, d?.chat.borrador]); // eslint-disable-line react-hooks/exhaustive-deps

  const sugerir = useCallback(async () => {
    setOcupado("sugiriendo");
    setError("");
    try { const r = await api<{ respuesta: string; atencion: string }>("sugerir", { wa }); setTexto(r.respuesta); setAtencion(r.atencion); cargar(); }
    catch (e) { setError((e as Error).message); }
    setOcupado("");
  }, [wa, cargar]);

  const ultimo = d?.mensajes[d.mensajes.length - 1];
  // Si la IA no va a responder sola (apagada o en pausa), prepara una sugerencia al llegar un mensaje del cliente.
  const iaSola = !!d && !!auto && !!d.chat.ia && !enPausa(d.chat);
  useEffect(() => {
    if (!d || auto === null || iaSola || d.chat.borrador || !abierta(d.chat)) return;
    if (ultimo?.de === "cliente" && sugeridoPara.current !== ultimo.id && !texto.trim()) { sugeridoPara.current = ultimo.id; sugerir(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ultimo?.id, iaSola, auto]);
  useEffect(() => { fondo.current?.scrollIntoView({ block: "end" }); }, [d?.mensajes.length]);

  const accion = async (tipo: "enviando" | "respondiendo" | "retomando", fn: () => Promise<unknown>) => {
    setOcupado(tipo);
    setError("");
    setAviso("");
    try { await fn(); await cargar(); onCambio(); } catch (e) { setError((e as Error).message); }
    setOcupado("");
  };
  const enviar = () => accion("enviando", async () => { await api("enviar_chat", { wa, texto: texto.trim() }); setTexto(""); setAtencion(""); });
  const responderIA = () => accion("respondiendo", async () => {
    const r = await api<ResultadoIA>("responder_ia", { wa });
    if (r.resultado === "omitido") setAviso(r.motivo ?? "");
    if (r.resultado === "enviado") setTexto("");
  });
  const retomar = () => accion("retomando", () => api("retomar", { wa }));
  const descartar = async () => { setAtencion(""); try { await api("descartar_aviso", { wa }); onCambio(); } catch { /* el aviso vuelve en la próxima carga */ } };
  const cambiarIA = async (on: boolean) => {
    if (!d) return;
    setD({ ...d, chat: { ...d.chat, ia: on ? 1 : 0, pausa: null } });
    try { await api("ia_chat", { wa, ia: on }); onCambio(); } catch (e) { setError((e as Error).message); }
  };
  const etapa = async (e: string) => {
    if (!d) return;
    setD({ ...d, chat: { ...d.chat, etapa: e } });
    try { await api("etapa_chat", { wa, etapa: e }); onCambio(); } catch (err) { setError((err as Error).message); }
  };
  const usarCotizacion = (m: string) => {
    setTexto(m);
    setPanel(null);
    if (d?.chat.etapa === "nuevo") etapa("cotizado");
    setTimeout(() => caja.current?.focus(), 0);
  };

  if (!d) return <div className="grid flex-1 place-items-center">{error ? <p className="text-[#ff9b80]">{error}</p> : <Loader2 className="h-7 w-7 animate-spin text-white/50" aria-label="Cargando" />}</div>;
  const cierra = d.chat.ultimo_cliente ? Date.parse(d.chat.ultimo_cliente) + VENTANA : 0;
  const ventana = abierta(d.chat);
  const estadoIA = !d.chat.ia ? "IA apagada en este chat" : enPausa(d.chat) ? `IA en pausa hasta las ${horaCorta(d.chat.pausa!)} (respondiste tú)` : auto ? "La IA responde sola" : "La IA sugiere; tú envías";
  const numero = !d.chat.wa.includes(".");
  const equipo = d.casos[0] ? `${d.casos[0].equipo} (${d.casos[0].numero})` : [d.chat.marca, d.chat.modelo].filter(Boolean).join(" ");
  const alternar = (p: Panel) => setPanel(panel === p ? null : p);
  const lateral = panel && (
    <Lateral titulo={panel === "ficha" ? "Ficha del cliente" : panel === "cita" ? "Agendar cita" : "Cotizar"} onCerrar={() => setPanel(null)}>
      {panel === "ficha"
        ? <FichaCliente d={d} onGuardada={() => { cargar(); onCambio(); }} onBorrado={() => { onCambio(); onVolver(); }} />
        : panel === "cita"
          ? <CitaForm inicial={{ wa, orden_id: d.casos[0]?.id ?? null, titulo: [d.chat.nombre, equipo].filter(Boolean).join(" · ").slice(0, 100) }}
              onGuardada={(c) => { setTexto(mensajeCita(c.inicio, c.tipo)); setPanel(null); cargar(); onCambio(); setTimeout(() => caja.current?.focus(), 0); }} />
          : <Cotizador equipo={equipo} onUsar={usarCotizacion} />}
    </Lateral>
  );

  return (
    <section className="flex min-h-0 flex-1 flex-col xl:flex-row" aria-label={`Conversación con ${titulo(d.chat)}`}>
      <div className="flex min-h-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center gap-x-2 gap-y-2 border-b border-white/[0.07] px-3 py-2.5 sm:px-4">
          <button onClick={onVolver} aria-label="Volver a la lista" className={`${ICONO} lg:hidden`}><ArrowLeft className="h-5 w-5" /></button>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-lg font-bold text-white">{titulo(d.chat)}</p>
            <p className="truncate text-sm text-white/50">
              {d.chat.nombre ? telefonoChat(d.chat.wa) : ""}
              {d.casos.map((c) => (
                <a key={c.id} href={`/taller/?qf=${c.id}`} title={ESTADOS[estadoDe(c.estado)]} className="ml-2 inline-flex items-center gap-1 font-mono text-primary underline-offset-4 hover:underline">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ background: COLOR_ESTADO[estadoDe(c.estado)] }} />{c.numero}
                </a>
              ))}
            </p>
          </div>
          <select value={d.chat.etapa} onChange={(e) => etapa(e.target.value)} aria-label="Etapa de la venta"
            className={`${PRESS} h-10 cursor-pointer rounded-full bg-white/[0.07] px-3 text-sm text-white hover:bg-white/[0.13] [&>option]:bg-[#151515]`}>
            {Object.entries(ETAPAS).map(([id, e]) => <option key={id} value={id}>{e.nombre}</option>)}
          </select>
          <button onClick={() => alternar("cotizar")} aria-pressed={panel === "cotizar"} title="Cotizar"
            className={`${CHICO} ${panel === "cotizar" ? "bg-white text-black" : "bg-white/[0.07] text-white hover:bg-white/[0.13]"}`}>
            <Calculator className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Cotizar</span>
          </button>
          <button onClick={() => alternar("cita")} aria-pressed={panel === "cita"} title="Agendar cita"
            className={`${CHICO} ${panel === "cita" ? "bg-white text-black" : "bg-white/[0.07] text-white hover:bg-white/[0.13]"}`}>
            <CalendarPlus className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Agendar</span>
          </button>
          <button onClick={() => alternar("ficha")} aria-pressed={panel === "ficha"} title="Ficha del cliente"
            className={`${CHICO} ${panel === "ficha" ? "bg-white text-black" : "bg-white/[0.07] text-white hover:bg-white/[0.13]"}`}>
            <UserRound className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Ficha</span>
          </button>
          {numero && (
            <a href={`https://wa.me/${d.chat.wa}`} target="_blank" rel="noopener noreferrer" aria-label="Abrir en WhatsApp" title="Abrir en WhatsApp" className={ICONO}>
              <ExternalLink className="h-5 w-5" />
            </a>
          )}
        </header>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-4">
          {d.mensajes.map((m) => (
            <div key={m.id} className={`flex ${m.de === "cliente" ? "justify-start" : "justify-end"}`}>
              <p className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-snug sm:max-w-[70%] ${m.de === "cliente" ? "rounded-bl-md bg-white/[0.07] text-white" : "rounded-br-md bg-primary/[0.16] text-white"}`}>
                {m.texto}
                <span className="mt-1 flex items-center justify-end gap-1 text-[11px] text-white/45">
                  {m.de === "ia" && <span className="inline-flex items-center gap-0.5 font-medium text-primary/80"><Bot className="h-3 w-3" aria-hidden="true" />IA ·</span>}
                  {hora(m.fecha)}{m.de !== "cliente" && <Visto estado={m.estado} />}
                </span>
              </p>
            </div>
          ))}
          <div ref={fondo} />
        </div>

        <div className="border-t border-white/[0.07] p-3 sm:p-4">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="inline-flex items-center gap-1.5 text-white/55"><Bot className="h-4 w-4" aria-hidden="true" /> {estadoIA}</span>
            <button onClick={() => cambiarIA(!d.chat.ia || enPausa(d.chat))} className={`${PRESS} rounded-full px-2.5 py-1 text-white/70 hover:bg-white/[0.08] hover:text-white`}>
              {!d.chat.ia ? "Encender" : enPausa(d.chat) ? "Reanudar ya" : "Apagar en este chat"}
            </button>
          </div>
          {atencion && (
            <p className="mb-2 flex items-start gap-2 rounded-xl bg-[#fbbf24]/10 px-3 py-2 text-sm text-[#fcd34d] ring-1 ring-[#fbbf24]/30">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> <span className="flex-1">{atencion}</span>
              <button onClick={descartar} aria-label="Descartar aviso" className={`${PRESS} rounded-full p-0.5 hover:bg-white/10`}><X className="h-4 w-4" /></button>
            </p>
          )}
          {aviso && <p className="mb-2 text-sm text-white/55">{aviso}</p>}
          {error && <p role="alert" className="mb-2 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-[#ff9b80] ring-1 ring-red-500/30">{error}</p>}
          {!ventana && (
            <div className="mb-2 flex flex-wrap items-center gap-2 text-sm text-white/55">
              <span className="flex-1">Pasaron más de 24 h desde su último mensaje: WhatsApp solo deja escribirle con una plantilla aprobada.</span>
              {d.plantilla
                ? <button onClick={retomar} disabled={!!ocupado} className={CHICO_SUAVE}>
                    {ocupado === "retomando" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />} Retomar con plantilla
                  </button>
                : <span>Aún no hay plantilla configurada.</span>}
            </div>
          )}
          <textarea ref={caja} value={texto} onChange={(e) => setTexto(e.target.value)} rows={texto.split("\n").length > 4 ? 8 : 4} disabled={!ventana}
            placeholder={ocupado === "sugiriendo" || ocupado === "respondiendo" ? "La IA está preparando una respuesta…" : "Escribe tu respuesta"} aria-label="Respuesta"
            onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && texto.trim() && ventana) enviar(); }}
            className="w-full resize-y rounded-xl bg-white/[0.06] px-4 py-3 text-base leading-relaxed text-white ring-1 ring-white/[0.06] transition-[box-shadow,background-color] placeholder:text-white/35 hover:bg-white/[0.08] focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50" />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button onClick={sugerir} disabled={!!ocupado || !ventana} className={CHICO_SUAVE}>
              {ocupado === "sugiriendo" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />} {texto.trim() ? "Otra sugerencia" : "Sugerir"}
            </button>
            {ultimo?.de === "cliente" && (
              <button onClick={responderIA} disabled={!!ocupado || !ventana} title="La IA responde y envía. Si algo necesita tu criterio, te deja el borrador." className={CHICO_SUAVE}>
                {ocupado === "respondiendo" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Bot className="h-4 w-4" aria-hidden="true" />} Responder con IA
              </button>
            )}
            {ventana && (
              <span className="text-xs text-white/40">
                Hasta las {horaCorta(cierra)}{new Date(cierra).toDateString() !== new Date().toDateString() ? " de mañana" : ""}
              </span>
            )}
            <button onClick={enviar} disabled={!!ocupado || !texto.trim() || !ventana} className={`${CHICO_PRINCIPAL} ml-auto px-5 py-2.5 text-base`}>
              {ocupado === "enviando" ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Send className="h-5 w-5" aria-hidden="true" />} Enviar
            </button>
          </div>
          <p className="mt-1.5 hidden text-xs text-white/35 sm:block">Al enviar tú, la IA se pausa 12 h en este chat. Ctrl + Enter envía.</p>
        </div>
      </div>
      {lateral}
    </section>
  );
}

const MensajesPage = () => {
  const [rol, setRol] = useState<Rol | null | undefined>(undefined);
  const [chats, setChats] = useState<Chat[] | null>(null);
  const [auto, setAuto] = useState<boolean | null>(null); // null: todavía no se sabe
  const [abierto, setAbierto] = useState<string | null>(null);
  const [filtro, setFiltro] = useState("todos");
  const [buscar, setBuscar] = useState("");
  const [error, setError] = useState("");
  const [lote, setLote] = useState<{ hechos: number; total: number; enviados: number; revisar: number } | null>(null);
  const [saludo, setSaludo] = useState<string | null>(null); // texto en edición; null: panel cerrado
  const [saludoGuardado, setSaludoGuardado] = useState("");

  const cargar = useCallback(async () => {
    try { const r = await api<{ chats: Chat[]; auto: boolean; saludo: string }>("chats"); setChats(r.chats); setAuto(r.auto); setSaludoGuardado(r.saludo); setError(""); }
    catch (e) { if ((e as { status?: number }).status === 401) setRol(null); else setError((e as Error).message); }
  }, []);
  useEffect(() => {
    api<{ rol: Rol | null }>("sesion").then((r) => setRol(r.rol)).catch(() => setRol(null));
    setAbierto(new URLSearchParams(window.location.search).get("wa"));
  }, []);
  useSondeo(cargar, 5_000, rol === "admin");
  const sinLeer = chats?.reduce((s, c) => s + (c.sin_leer ? 1 : 0), 0) ?? 0;
  useEffect(() => { document.title = `${sinLeer ? `(${sinLeer}) ` : ""}Mensajes | QuickFix`; }, [sinLeer]);

  const abrir = (wa: string | null) => {
    setAbierto(wa);
    window.history.replaceState(null, "", wa ? `/mensajes/?wa=${encodeURIComponent(wa)}` : "/mensajes/");
    if (wa) setChats((cs) => cs && cs.map((c) => (c.wa === wa ? { ...c, sin_leer: 0 } : c)));
  };
  const cambiarAuto = async () => {
    const on = !auto;
    if (on && !window.confirm("La IA va a responder sola a los clientes. Si algo necesita tu criterio (descuentos, horarios, reclamos, fotos), no envía: te deja un aviso y el borrador. ¿Encender?")) return;
    setAuto(on);
    try { await api("auto_chats", { auto: on }); } catch (e) { setAuto(!on); setError((e as Error).message); }
  };
  const guardarSaludo = async () => {
    try { await api("saludo", { saludo: saludo ?? "" }); setSaludoGuardado((saludo ?? "").trim()); setSaludo(null); } catch (e) { setError((e as Error).message); }
  };
  // Mensajes sin responder dentro de las 24 h: la IA los contesta uno por uno (también los antiguos que quedaron pendientes).
  const porResponder = (chats ?? []).filter((c) => pendiente(c) && abierta(c));
  const responderTodos = async () => {
    const lista = porResponder;
    if (!lista.length || !window.confirm(`La IA va a responder ${lista.length} ${lista.length === 1 ? "conversación" : "conversaciones"} pendientes. Las que necesiten tu criterio quedan con aviso. ¿Seguir?`)) return;
    const r = { hechos: 0, total: lista.length, enviados: 0, revisar: 0 };
    setLote({ ...r });
    for (const c of lista) {
      try {
        const x = await api<ResultadoIA>("responder_ia", { wa: c.wa });
        if (x.resultado === "enviado") r.enviados++;
        if (x.resultado === "atencion") r.revisar++;
      } catch { r.revisar++; }
      r.hechos++;
      setLote({ ...r });
    }
    await cargar();
  };

  if (rol === undefined) return <main className="grid min-h-[100svh] place-items-center bg-[#050505]"><Loader2 className="h-8 w-8 animate-spin text-white/50" aria-label="Cargando" /></main>;
  if (rol !== "admin") {
    return (
      <main className="grid min-h-[100svh] place-items-center bg-[#050505] px-5 text-center">
        <div><p className="text-lg text-white">Los mensajes son solo para el administrador.</p>
          <a href="/taller/" className={`${CHICO_PRINCIPAL} mt-4 px-6 py-3 text-base`}>Entrar al taller</a></div>
      </main>
    );
  }

  const q = buscar.trim().toLowerCase();
  const pasa = (c: Chat) => filtro === "todos" || (filtro === "pendientes" ? pendiente(c) : filtro === "revisar" ? !!c.atencion : c.etapa === filtro);
  const visibles = (chats ?? []).filter((c) => pasa(c) && (!q || `${c.nombre ?? ""} ${c.wa} ${c.texto ?? ""}`.toLowerCase().includes(q)));
  const nPend = (chats ?? []).filter(pendiente).length;
  const nRevisar = (chats ?? []).filter((c) => c.atencion).length;
  const filtros: [string, string][] = [["todos", "Todos"], ["pendientes", `Sin responder${nPend ? ` (${nPend})` : ""}`], ["revisar", `Revisar${nRevisar ? ` (${nRevisar})` : ""}`], ...Object.entries(ETAPAS).map(([id, e]) => [id, e.nombre] as [string, string])];
  const trabajando = !!lote && lote.hechos < lote.total;

  return (
    <div className="flex h-[100svh] flex-col bg-[#050505]">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-white/[0.07] px-4 py-3 md:px-6">
        <a href="/taller/" className="mr-1 text-xl font-bold text-white transition-opacity hover:opacity-80 sm:text-2xl">QUICK<span className="text-primary">FIX</span></a>
        <PanelNav actual="mensajes" rol="admin" />
        <button role="switch" aria-checked={!!auto} onClick={cambiarAuto} disabled={auto === null}
          title={auto ? "La IA responde sola. Toca para apagar." : "La IA solo sugiere. Toca para que responda sola."}
          className={`${CHICO} ml-auto disabled:opacity-40 ${auto ? "bg-primary/[0.16] text-primary hover:bg-primary/[0.24]" : "bg-white/[0.07] text-white/75 hover:bg-white/[0.13] hover:text-white"}`}>
          <span aria-hidden="true" className={`relative h-5 w-9 rounded-full transition-colors ${auto ? "bg-primary" : "bg-white/20"}`}>
            <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-[left] ${auto ? "left-[18px]" : "left-0.5"}`} />
          </span>
          <Bot className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Respuestas automáticas</span><span className="sm:hidden">IA sola</span>
        </button>
        <button onClick={() => setSaludo(saludo === null ? saludoGuardado : null)} aria-expanded={saludo !== null}
          title={saludoGuardado ? "Saludo de bienvenida activo. Toca para editarlo." : "Sin saludo de bienvenida. Toca para escribirlo."}
          className={`${CHICO} ${saludoGuardado ? "bg-white/[0.07] text-white hover:bg-white/[0.13]" : "bg-white/[0.07] text-white/55 hover:bg-white/[0.13] hover:text-white"}`}>
          <MessageSquareHeart className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Saludo</span>
        </button>
        <button onClick={async () => { await api("salir", {}); setRol(null); }} aria-label="Salir" title="Salir" className={ICONO}><LogOut className="h-5 w-5" /></button>
      </header>
      {saludo !== null && (
        <div className="border-b border-white/[0.07] px-4 py-3 md:px-6">
          <label className="block text-sm text-white/70">
            Saludo de bienvenida: se envía solo al primer mensaje de cada conversación nueva (o si pasaron 14 días sin hablar), aunque la IA esté apagada. Déjalo vacío para no enviar saludo.
            <textarea value={saludo} onChange={(e) => setSaludo(e.target.value)} rows={3} maxLength={1000} autoFocus
              placeholder="Ej.: ¡Hola! Gracias por escribir a QuickFix 👋 Soy Gianluca. Cuéntame qué equipo tienes y en qué te ayudo."
              className={`${INPUT} block h-auto max-w-3xl py-2`} />
          </label>
          <div className="mt-2 flex gap-2">
            <button onClick={guardarSaludo} className={CHICO_PRINCIPAL}><Check className="h-4 w-4" aria-hidden="true" /> Guardar</button>
            <button onClick={() => setSaludo(null)} className={CHICO_SUAVE}>Cancelar</button>
          </div>
        </div>
      )}
      <div className="flex min-h-0 flex-1">
        <aside className={`min-h-0 w-full flex-col border-white/[0.07] lg:flex lg:w-[360px] lg:border-r xl:w-[380px] ${abierto ? "hidden" : "flex"}`}>
          <div className="space-y-2 p-3">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" aria-hidden="true" />
              <input type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar nombre, número o texto" aria-label="Buscar conversaciones"
                className="h-11 w-full rounded-xl bg-white/[0.06] pl-10 pr-3 text-base text-white ring-1 ring-white/[0.06] transition-[box-shadow,background-color] placeholder:text-white/35 hover:bg-white/[0.09] focus:outline-none focus:ring-2 focus:ring-primary" />
            </label>
            <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:thin]">
              {filtros.map(([id, nombre]) => (
                <button key={id} aria-pressed={filtro === id} onClick={() => setFiltro(id)}
                  className={`${PRESS} shrink-0 rounded-full px-3 py-1.5 text-sm ${filtro === id ? "bg-white font-medium text-black" : "bg-white/[0.06] text-white/75 hover:bg-white/[0.12] hover:text-white"}`}>{nombre}</button>
              ))}
            </div>
            {(porResponder.length > 0 || lote) && (
              <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white/[0.04] px-3 py-2 text-sm text-white/70 ring-1 ring-white/[0.06]">
                {lote
                  ? <span className="flex-1" aria-live="polite">{trabajando ? `Respondiendo ${lote.hechos + 1} de ${lote.total}…` : `Listo: ${lote.enviados} enviadas, ${lote.revisar} para revisar.`}</span>
                  : <span className="flex-1">{porResponder.length} sin responder dentro de las 24 h</span>}
                {!trabajando && porResponder.length > 0 && <button onClick={responderTodos} className={CHICO_SUAVE}><Bot className="h-4 w-4" aria-hidden="true" /> Responder con IA</button>}
                {trabajando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              </div>
            )}
          </div>
          {error && <p role="alert" className="mx-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-[#ff9b80]">{error}</p>}
          <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
            {!chats && <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-white/50" aria-label="Cargando" />}
            {chats && !visibles.length && (
              <li className="px-4 py-10 text-center text-sm text-white/50">
                <MessageCircle className="mx-auto mb-2 h-8 w-8 text-white/25" aria-hidden="true" />
                {chats.length ? "Nada con ese filtro." : "Todavía no llegan mensajes. Aparecen aquí cuando WhatsApp esté conectado."}
              </li>
            )}
            {visibles.map((c) => (
              <li key={c.wa}>
                <button onClick={() => abrir(c.wa)} aria-current={abierto === c.wa}
                  className={`${PRESS} flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left ${abierto === c.wa ? "bg-white/[0.09] ring-1 ring-white/[0.08]" : "hover:bg-white/[0.05]"}`}>
                  <span aria-hidden="true" className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: ETAPAS[c.etapa]?.color }} title={ETAPAS[c.etapa]?.nombre} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className={`truncate text-base ${c.sin_leer ? "font-bold text-white" : "text-white/90"}`}>{titulo(c)}</span>
                      {c.atencion && <AlertTriangle className="h-4 w-4 shrink-0 self-center text-[#fbbf24]" aria-label="Necesita tu revisión" />}
                      <span className={`ml-auto shrink-0 text-xs ${c.sin_leer ? "text-primary" : "text-white/40"}`}>{hora(c.ultimo)}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className={`truncate text-sm ${c.sin_leer ? "text-white/80" : "text-white/50"}`}>{c.de === "yo" ? "Tú: " : c.de === "ia" ? "IA: " : ""}{c.texto}</span>
                      {c.sin_leer > 0 && <span className="ml-auto shrink-0 rounded-full bg-primary px-1.5 text-xs font-bold text-black">{c.sin_leer}</span>}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <div className={`min-h-0 flex-1 flex-col ${abierto ? "flex" : "hidden lg:flex"}`}>
          {abierto ? <Conversacion key={abierto} wa={abierto} auto={auto} onVolver={() => abrir(null)} onCambio={cargar} />
            : <div className="grid flex-1 place-items-center text-center text-white/40"><div><MessageCircle className="mx-auto mb-2 h-10 w-10 text-white/15" aria-hidden="true" /><p>Elige una conversación</p></div></div>}
        </div>
      </div>
    </div>
  );
};

export default MensajesPage;
