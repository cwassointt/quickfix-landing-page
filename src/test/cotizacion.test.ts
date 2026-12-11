import { describe, expect, it } from "vitest";
import { CATALOGO, traslado, cotizar, descuentoSugerido, mensajeCotizacion, precioRepuesto, redondear, type Item } from "@/lib/cotizacion";

const ventilador: Item = { id: 1, concepto: "Cambio de ventilador", tipo: "repuesto", costo: 160, precio: precioRepuesto(160) };
const mant: Item = { id: 2, concepto: "Mantenimiento PlayStation 5", tipo: "servicio", costo: 0, precio: 140 };

describe("cotizador", () => {
  it("redondea a precios que terminan en 9", () => {
    expect(redondear(216)).toBe(219);
    expect(redondear(219)).toBe(219);
    expect(redondear(220)).toBe(229);
    expect(redondear(0)).toBe(0);
    expect(precioRepuesto(160)).toBe(219);
  });
  it("sugiere descuento solo en combos de repuesto y servicio", () => {
    expect(descuentoSugerido([ventilador, mant])).toBe(0.1);
    expect(descuentoSugerido([mant])).toBe(0);
    expect(descuentoSugerido([ventilador])).toBe(0);
  });
  it("calcula total y ganancia con el descuento solo sobre los servicios", () => {
    const c = cotizar([ventilador, mant], 0.1);
    expect(c).toMatchObject({ subtotal: 359, rebaja: 14, total: 345, costo: 160, ganancia: 185, bajo: false });
    expect(cotizar([{ ...ventilador, precio: 170 }], 0).bajo).toBe(true);
  });
  it("arma el mensaje sin costos", () => {
    const m = mensajeCotizacion({ equipo: "PS5 (QF-0012)", items: [ventilador, mant], descuento: 0.1 });
    expect(m).toContain("para tu PS5 (QF-0012)");
    expect(m).toContain("• Cambio de ventilador: S/ 219");
    expect(m).toContain("-S/ 14");
    expect(m).toContain("*Total: S/ 345*");
    expect(m).not.toMatch(/160|185|costo|ganancia/i);
  });
  it("trae los servicios del catálogo, con la PS5 siempre con metal líquido", () => {
    const ps5 = CATALOGO.flatMap((c) => c.servicios).find((s) => s.nombre === "PlayStation 5");
    expect(ps5).toMatchObject({ concepto: "Mantenimiento PlayStation 5 (incluye metal líquido)", precio: 220 });
    expect(ps5!.extras.map((e) => e.nombre)).not.toContain("Metal líquido");
    expect(CATALOGO.map((c) => c.categoria)).toContain("Diagnóstico");
  });
  it("suma domicilio y recojo con las tarifas de la web, sin descuento", () => {
    expect(traslado("domicilio", "Surco").map((o) => o.precio)).toEqual([50, 35]);
    expect(traslado("recojo", "San Miguel")).toEqual([{ concepto: "Recojo a domicilio (San Miguel)", nombre: "Movilidad", precio: 15 }]);
    expect(traslado("recojo", "Ate")).toEqual([]);
    const vis: Item = { id: 3, concepto: "Visita a domicilio", tipo: "traslado", costo: 0, precio: 50 };
    expect(cotizar([mant, vis], 0.1)).toMatchObject({ subtotal: 190, rebaja: 14, total: 176 });
  });
  it("cotiza instalación remota con garantía y enlaces de RustDesk", () => {
    const office = CATALOGO.find((c) => c.categoria === "Instalación remota")!.servicios.find((s) => s.concepto === "Instalación remota: Microsoft Office (Windows)")!;
    expect(office.precio).toBe(8);
    const m = mensajeCotizacion({ equipo: "", items: [{ id: 9, concepto: office.concepto, tipo: "servicio", costo: 0, precio: 8 }], descuento: 0 });
    expect(m).toContain("Garantía de por vida");
    expect(m).toContain("rustdesk-1.5.5-x86_64.exe");
    expect(mensajeCotizacion({ equipo: "", items: [mant], descuento: 0 })).not.toContain("rustdesk");
  });
});
