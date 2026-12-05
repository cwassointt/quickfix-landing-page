import { describe, expect, it } from "vitest";
import { conocimiento } from "@/lib/conocimiento";

describe("conocimiento del asistente", () => {
  it("lleva los precios públicos de la web y nada de proveedores", () => {
    const t = conocimiento();
    expect(t).toContain("ASUS ROG · Paquete completo");
    expect(t).toContain("S/ 329");
    expect(t).toContain("Diagnóstico electrónico");
    expect(t).toContain("https://quickfix.pe/recepcion/");
    expect(t).not.toMatch(/deltron|tipo de cambio/i);
  });
});
