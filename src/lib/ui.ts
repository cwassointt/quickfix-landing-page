// Lenguaje visual del panel (taller y mensajes): negro #050505, tarjetas apenas más claras, naranja para lo principal.
// Todo botón tiene hover, foco visible con el teclado y una leve presión al tocarlo.
export const PRESS = "transition-[transform,background-color,color,box-shadow] duration-150 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-[#050505]";
export const BTN = `${PRESS} inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-base`;
export const SUAVE = `${BTN} bg-white/[0.07] text-white hover:bg-white/[0.13]`;
export const PRINCIPAL = `${BTN} bg-primary font-medium text-black hover:bg-[#ff7a1f] hover:shadow-lg hover:shadow-primary/20`;
/** Botón chico (barras de herramientas, chips de acción). */
export const CHICO = `${PRESS} inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-sm disabled:pointer-events-none disabled:opacity-50`;
export const CHICO_SUAVE = `${CHICO} bg-white/[0.07] text-white hover:bg-white/[0.13]`;
export const CHICO_PRINCIPAL = `${CHICO} bg-primary font-medium text-black hover:bg-[#ff7a1f] hover:shadow-lg hover:shadow-primary/20`;
/** Botón de solo ícono. */
export const ICONO = `${PRESS} inline-flex h-10 w-10 items-center justify-center rounded-full text-white/70 hover:bg-white/[0.09] hover:text-white`;
export const CARD = "rounded-3xl bg-white/[0.035] ring-1 ring-white/[0.07]";
export const CAMPO = "h-12 w-full rounded-xl bg-white/[0.06] text-base text-white ring-1 ring-white/[0.06] transition-[box-shadow,background-color] placeholder:text-white/35 hover:bg-white/[0.09] hover:ring-white/15 focus:outline-none focus:ring-2 focus:ring-primary";
