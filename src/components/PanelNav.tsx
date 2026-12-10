import { useEffect, useState } from "react";
import { CalendarDays, ClipboardList, MessageCircle } from "lucide-react";
import { api, type Rol } from "@/lib/recepcion";
import { PRESS } from "@/lib/ui";

/** Pestañas del panel: Equipos (taller), Agenda y, solo para el administrador, Mensajes con el aviso de chats sin leer o por revisar. */
export function PanelNav({ actual, rol }: { actual: "taller" | "agenda" | "mensajes"; rol: Rol }) {
  const [r, setR] = useState<{ sin_leer: number; revisar: number } | null>(null);
  useEffect(() => {
    if (rol !== "admin") return;
    const cargar = () => { if (!document.hidden) api<{ sin_leer: number; revisar: number }>("resumen_chats").then(setR).catch(() => {}); };
    cargar();
    const t = setInterval(cargar, 30_000);
    return () => clearInterval(t);
  }, [rol]);
  const avisos = (r?.sin_leer ?? 0) + (r?.revisar ?? 0);
  const tab = (on: boolean) => `${PRESS} relative inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium sm:px-4 ${on ? "bg-white text-black" : "text-white/70 hover:bg-white/[0.09] hover:text-white"}`;
  return (
    <nav aria-label="Secciones del panel" className="inline-flex rounded-full bg-white/[0.05] p-1 ring-1 ring-white/[0.07]">
      <a href="/taller/" aria-current={actual === "taller" ? "page" : undefined} className={tab(actual === "taller")}>
        <ClipboardList className="h-4 w-4" aria-hidden="true" /> Equipos
      </a>
      <a href="/agenda/" aria-current={actual === "agenda" ? "page" : undefined} className={tab(actual === "agenda")}>
        <CalendarDays className="h-4 w-4" aria-hidden="true" /> Agenda
      </a>
      {rol === "admin" && (
        <a href="/mensajes/" aria-current={actual === "mensajes" ? "page" : undefined} className={tab(actual === "mensajes")}>
          <MessageCircle className="h-4 w-4" aria-hidden="true" /> Mensajes
          {avisos > 0 && (
            <span className={`min-w-5 rounded-full px-1.5 text-center text-xs font-bold leading-5 ${r?.revisar ? "bg-[#fbbf24] text-black" : "bg-primary text-black"}`}>
              {avisos}<span className="sr-only"> {r?.revisar ? "por revisar o sin leer" : "sin leer"}</span>
            </span>
          )}
        </a>
      )}
    </nav>
  );
}
