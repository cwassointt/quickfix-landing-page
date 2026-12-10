import { describe, expect, it } from "vitest";
import { SERVICIOS, cotizar, descuentoSugerido, mensajeCotizacion, precioRepuesto, redondear, type Item } from "@/lib/cotizacion";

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
  it("trae los servicios del catálogo", () => {
    expect(SERVICIOS).toContainEqual({ concepto: "Mantenimiento PlayStation 5", precio: 140 });
  });
});
