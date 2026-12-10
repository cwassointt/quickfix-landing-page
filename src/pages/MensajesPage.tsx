import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, Check, CheckCheck, ExternalLink, Loader2, MessageCircle, Search, Send, Sparkles } from "lucide-react";
import { COLOR_ESTADO, ESTADOS, api, estadoDe, type Rol } from "@/lib/recepcion";

// Bandeja de WhatsApp (solo admin): los mensajes llegan por el webhook de Meta; la IA sugiere y tú decides qué se envía.
type Chat = { wa: string; nombre: string | null; ultimo: string; ultimo_cliente: string | null; etapa: string; sin_leer: number; texto?: string; de?: string };
type Mensaje = { id: number; de: "cliente" | "yo"; texto: string; fecha: string; estado: string | null };
type Detalle = { chat: Chat; mensajes: Mensaje[]; casos: { id: number; numero: string; estado: string }[] };

const ETAPAS: Record<string, { nombre: string; color: string }> = {
  nuevo: { nombre: "Nuevo", color: "#60a5fa" },
  cotizado: { nombre: "Cotizado", color: "#fbbf24" },
  agendado: { nombre: "Agendado", color: "#ff6600" },
  cliente: { nombre: "Cliente", color: "#4ade80" },
  perdido: { nombre: "Perdido", color: "#737373" },
};
const PRESS = "transition-[transform,background-color,color] duration-150 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-[#050505]";
const VENTANA = 24 * 3600_000;

const telefono = (wa: string) => (wa.startsWith("51") && wa.length === 11 ? `+51 ${wa.slice(2, 5)} ${wa.slice(5, 8)} ${wa.slice(8)}` : `+${wa}`);
const titulo = (c: Chat) => c.nombre || telefono(c.wa);
function hora(iso: string) {
  const d = new Date(iso);
  const hoy = new Date().toDateString() === d.toDateString();
  return hoy ? d.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit" });
}

function Visto({ estado }: { estado: string | null }) {
  if (estado === "failed") return <AlertTriangle className="h-3.5 w-3.5 text-[#fca5a5]" aria-label="No se entregó" />;
  if (estado === "read") return <CheckCheck className="h-3.5 w-3.5 text-[#60a5fa]" aria-label="Leído" />;
  if (estado === "delivered") return <CheckCheck className="h-3.5 w-3.5" aria-label="Entregado" />;
  return <Check className="h-3.5 w-3.5" aria-label="Enviado" />;
}

/** La conversación abierta: mensajes, sugerencia de la IA y envío. */
function Conversacion({ wa, onVolver, onCambio }: { wa: string; onVolver: () => void; onCambio: () => void }) {
  const [d, setD] = useState<Detalle | null>(null);
  const [texto, setTexto] = useState("");
  const [atencion, setAtencion] = useState("");
  const [ocupado, setOcupado] = useState<"" | "sugiriendo" | "enviando">("");
  const [error, setError] = useState("");
  const fondo = useRef<HTMLDivElement>(null);
  const sugeridoPara = useRef(0);

  const cargar = useCallback(async () => {
    try { setD(await api<Detalle>("chat", undefined, `&wa=${wa}`)); }
    catch (e) { setError((e as Error).message); }
  }, [wa]);
  useEffect(() => {
    cargar();
    const t = setInterval(() => { if (!document.hidden) cargar(); }, 10_000);
    return () => clearInterval(t);
  }, [cargar]);

  const sugerir = useCallback(async () => {
    setOcupado("sugiriendo");
    setError("");
    try { const r = await api<{ respuesta: string; atencion: string }>("sugerir", { wa }); setTexto(r.respuesta); setAtencion(r.atencion); }
    catch (e) { setError((e as Error).message); }
    setOcupado("");
  }, [wa]);

  // Al llegar un mensaje del cliente, la IA prepara la respuesta sola (una vez por mensaje) si no estás escribiendo.
  const ultimo = d?.mensajes[d.mensajes.length - 1];
  useEffect(() => {
    if (ultimo?.de === "cliente" && sugeridoPara.current !== ultimo.id && !texto.trim()) { sugeridoPara.current = ultimo.id; sugerir(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ultimo?.id]);
  useEffect(() => { fondo.current?.scrollIntoView({ block: "end" }); }, [d?.mensajes.length]);

  const enviar = async () => {
    setOcupado("enviando");
    try { await api("enviar_chat", { wa, texto: texto.trim() }); setTexto(""); setAtencion(""); setError(""); await cargar(); onCambio(); }
    catch (e) { setError((e as Error).message); }
    setOcupado("");
  };
  const etapa = async (e: string) => {
    if (!d) return;
    setD({ ...d, chat: { ...d.chat, etapa: e } });
    try { await api("etapa_chat", { wa, etapa: e }); onCambio(); } catch (err) { setError((err as Error).message); }
  };

  if (!d) return <div className="grid flex-1 place-items-center">{error ? <p className="text-[#ff9b80]">{error}</p> : <Loader2 className="h-7 w-7 animate-spin text-white/50" aria-label="Cargando" />}</div>;
  const cierra = d.chat.ultimo_cliente ? Date.parse(d.chat.ultimo_cliente) + VENTANA : 0;
  const abierta = cierra > Date.now();

  return (
    <section className="flex min-h-0 flex-1 flex-col" aria-label={`Conversación con ${titulo(d.chat)}`}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-white/[0.07] px-4 py-3">
        <button onClick={onVolver} aria-label="Volver a la lista" className={`${PRESS} rounded-full p-2 text-white/70 hover:bg-white/[0.08] lg:hidden`}><ArrowLeft className="h-5 w-5" /></button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-bold text-white">{titulo(d.chat)}</p>
          {d.chat.nombre && <p className="text-sm text-white/50">{telefono(d.chat.wa)}</p>}
        </div>
        {d.casos.map((c) => (
          <a key={c.id} href={`/taller/?qf=${c.id}`} className={`${PRESS} inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1.5 font-mono text-sm text-primary hover:bg-white/[0.12]`} title={ESTADOS[estadoDe(c.estado)]}>
            <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: COLOR_ESTADO[estadoDe(c.estado)] }} />{c.numero}
          </a>
        ))}
        <select value={d.chat.etapa} onChange={(e) => etapa(e.target.value)} aria-label="Etapa de la venta"
          className={`${PRESS} h-9 cursor-pointer rounded-full bg-white/[0.08] px-3 text-sm text-white hover:bg-white/[0.14] [&>option]:bg-[#151515]`}>
          {Object.entries(ETAPAS).map(([id, e]) => <option key={id} value={id}>{e.nombre}</option>)}
        </select>
        <a href={`https://wa.me/${d.chat.wa}`} target="_blank" rel="noopener noreferrer" aria-label="Abrir en WhatsApp" title="Abrir en WhatsApp"
          className={`${PRESS} rounded-full p-2 text-white/70 hover:bg-white/[0.08] hover:text-white`}><ExternalLink className="h-5 w-5" /></a>
      </header>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {d.mensajes.map((m) => (
          <div key={m.id} className={`flex ${m.de === "yo" ? "justify-end" : "justify-start"}`}>
            <p className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-snug sm:max-w-[70%] ${m.de === "yo" ? "rounded-br-md bg-primary/[0.16] text-white" : "rounded-bl-md bg-white/[0.07] text-white"}`}>
              {m.texto}
              <span className="mt-1 flex items-center justify-end gap-1 text-[11px] text-white/45">{hora(m.fecha)}{m.de === "yo" && <Visto estado={m.estado} />}</span>
            </p>
          </div>
        ))}
        <div ref={fondo} />
      </div>

      <div className="border-t border-white/[0.07] p-3 sm:p-4">
        {atencion && <p className="mb-2 flex items-start gap-2 rounded-xl bg-[#fbbf24]/10 px-3 py-2 text-sm text-[#fcd34d] ring-1 ring-[#fbbf24]/30"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {atencion}</p>}
        {error && <p role="alert" className="mb-2 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-[#ff9b80] ring-1 ring-red-500/30">{error}</p>}
        {!abierta && <p className="mb-2 text-sm text-white/50">Pasaron más de 24 h desde su último mensaje: WhatsApp no deja responderle con texto libre. Escríbele desde tu celular o espera a que vuelva a escribir.</p>}
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={4} disabled={!abierta}
          placeholder={ocupado === "sugiriendo" ? "La IA está preparando una respuesta…" : "Escribe tu respuesta"} aria-label="Respuesta"
          onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && texto.trim() && abierta) enviar(); }}
          className="w-full resize-y rounded-xl bg-white/[0.06] px-4 py-3 text-base leading-relaxed text-white ring-1 ring-white/[0.06] placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50" />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button onClick={sugerir} disabled={!!ocupado || !abierta} className={`${PRESS} inline-flex items-center gap-2 rounded-full bg-white/[0.08] px-4 py-2.5 text-sm text-white hover:bg-white/[0.14] disabled:opacity-50`}>
            {ocupado === "sugiriendo" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />} {texto.trim() ? "Otra sugerencia" : "Sugerir con IA"}
          </button>
          {abierta && (
            <span className="text-xs text-white/40">
              Puedes responder hasta las {new Date(cierra).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}{new Date(cierra).toDateString() !== new Date().toDateString() ? " de mañana" : ""}
            </span>
          )}
          <button onClick={enviar} disabled={!!ocupado || !texto.trim() || !abierta}
            className={`${PRESS} ml-auto inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-base font-medium text-black hover:bg-[#ff7a1f] disabled:opacity-50`}>
            {ocupado === "enviando" ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Send className="h-5 w-5" aria-hidden="true" />} Enviar
          </button>
        </div>
        <p className="mt-1.5 hidden text-xs text-white/35 sm:block">Revisa la sugerencia antes de enviar: la IA puede equivocarse. Ctrl + Enter envía.</p>
      </div>
    </section>
  );
}

const MensajesPage = () => {
  const [rol, setRol] = useState<Rol | null | undefined>(undefined);
  const [chats, setChats] = useState<Chat[] | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [filtro, setFiltro] = useState("todos");
  const [buscar, setBuscar] = useState("");
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    try { setChats((await api<{ chats: Chat[] }>("chats")).chats); setError(""); }
    catch (e) { if ((e as { status?: number }).status === 401) setRol(null); else setError((e as Error).message); }
  }, []);
  useEffect(() => {
    api<{ rol: Rol | null }>("sesion").then((r) => setRol(r.rol)).catch(() => setRol(null));
    setAbierto(new URLSearchParams(window.location.search).get("wa"));
  }, []);
  useEffect(() => {
    if (rol !== "admin") return;
    cargar();
    const t = setInterval(() => { if (!document.hidden) cargar(); }, 15_000);
    return () => clearInterval(t);
  }, [rol, cargar]);
  const sinLeer = chats?.reduce((s, c) => s + (c.sin_leer ? 1 : 0), 0) ?? 0;
  useEffect(() => { document.title = `${sinLeer ? `(${sinLeer}) ` : ""}Mensajes | QuickFix`; }, [sinLeer]);

  const abrir = (wa: string | null) => {
    setAbierto(wa);
    window.history.replaceState(null, "", wa ? `/mensajes/?wa=${wa}` : "/mensajes/");
    if (wa) setChats((cs) => cs && cs.map((c) => (c.wa === wa ? { ...c, sin_leer: 0 } : c)));
  };

  if (rol === undefined) return <main className="grid min-h-[100svh] place-items-center bg-[#050505]"><Loader2 className="h-8 w-8 animate-spin text-white/50" aria-label="Cargando" /></main>;
  if (rol !== "admin") {
    return (
      <main className="grid min-h-[100svh] place-items-center bg-[#050505] px-5 text-center">
        <div><p className="text-lg text-white">Los mensajes son solo para el administrador.</p>
          <a href="/taller/" className="mt-4 inline-block rounded-full bg-primary px-6 py-3 font-medium text-black hover:bg-[#ff7a1f]">Entrar al taller</a></div>
      </main>
    );
  }

  const q = buscar.trim().toLowerCase();
  const visibles = (chats ?? []).filter((c) => (filtro === "todos" || c.etapa === filtro) && (!q || `${c.nombre ?? ""} ${c.wa} ${c.texto ?? ""}`.toLowerCase().includes(q)));

  return (
    <div className="flex h-[100svh] flex-col bg-[#050505]">
      <header className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-3 md:px-6">
        <a href="/taller/" className="text-xl font-bold text-white transition-opacity hover:opacity-80">QUICK<span className="text-primary">FIX</span> <span className="font-normal text-white/50">· Mensajes</span></a>
        <a href="/taller/" className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-white/60 transition-colors hover:bg-white/[0.08] hover:text-white"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Taller</a>
      </header>
      <div className="flex min-h-0 flex-1">
        <aside className={`min-h-0 w-full flex-col border-white/[0.07] lg:flex lg:w-[380px] lg:border-r ${abierto ? "hidden" : "flex"}`}>
          <div className="space-y-2 p-3">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" aria-hidden="true" />
              <input type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar nombre, número o texto" aria-label="Buscar conversaciones"
                className="h-11 w-full rounded-xl bg-white/[0.06] pl-10 pr-3 text-base text-white ring-1 ring-white/[0.06] placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-primary" />
            </label>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {[["todos", "Todos"], ...Object.entries(ETAPAS).map(([id, e]) => [id, e.nombre])].map(([id, nombre]) => (
                <button key={id} aria-pressed={filtro === id} onClick={() => setFiltro(id)}
                  className={`${PRESS} shrink-0 rounded-full px-3 py-1.5 text-sm ${filtro === id ? "bg-white font-medium text-black" : "bg-white/[0.06] text-white/75 hover:bg-white/[0.12]"}`}>{nombre}</button>
              ))}
            </div>
          </div>
          {error && <p role="alert" className="mx-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-[#ff9b80]">{error}</p>}
          <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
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
                  className={`${PRESS} flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left hover:bg-white/[0.06] ${abierto === c.wa ? "bg-white/[0.08]" : ""}`}>
                  <span aria-hidden="true" className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: ETAPAS[c.etapa]?.color }} title={ETAPAS[c.etapa]?.nombre} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className={`truncate text-base ${c.sin_leer ? "font-bold text-white" : "text-white/90"}`}>{titulo(c)}</span>
                      <span className={`ml-auto shrink-0 text-xs ${c.sin_leer ? "text-primary" : "text-white/40"}`}>{hora(c.ultimo)}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className={`truncate text-sm ${c.sin_leer ? "text-white/80" : "text-white/50"}`}>{c.de === "yo" ? "Tú: " : ""}{c.texto}</span>
                      {c.sin_leer > 0 && <span className="ml-auto shrink-0 rounded-full bg-primary px-1.5 text-xs font-bold text-black">{c.sin_leer}</span>}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <div className={`min-h-0 flex-1 flex-col ${abierto ? "flex" : "hidden lg:flex"}`}>
          {abierto ? <Conversacion key={abierto} wa={abierto} onVolver={() => abrir(null)} onCambio={cargar} />
            : <div className="grid flex-1 place-items-center text-white/40"><p>Elige una conversación</p></div>}
        </div>
      </div>
    </div>
  );
};

export default MensajesPage;
