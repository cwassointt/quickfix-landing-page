import { describe, expect, it } from "vitest";
import { horaBonita, mensajeCita, porDia, semana, sumarDias, type Cita } from "@/lib/agenda";

describe("agenda", () => {
  it("arma la semana de lunes a domingo, también al cruzar mes y año", () => {
    expect(semana("2026-12-10")).toEqual(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]);
    expect(semana("2026-12-13")[0]).toBe("2026-12-07"); // domingo es el último día
    expect(semana("2027-01-01")).toContain("2026-12-28");
    expect(sumarDias("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("muestra la hora en formato de 12 horas", () => {
    expect(horaBonita("16:30")).toBe("4:30 pm");
    expect(horaBonita("00:05")).toBe("12:05 am");
    expect(horaBonita("12:00")).toBe("12:00 pm");
  });
  it("agrupa por día y ordena por hora", () => {
    const c = (id: number, inicio: string): Cita => ({ id, inicio, tipo: "recepcion", titulo: "x", wa: null, orden_id: null, nota: null });
    const g = porDia(["2026-12-10", "2026-12-11"], [c(1, "2026-12-10 16:00"), c(2, "2026-12-10 09:30"), c(3, "2026-12-12 10:00")], []);
    expect(g[0].citas.map((x) => x.id)).toEqual([2, 1]);
    expect(g[1].citas).toEqual([]);
  });
  it("redacta la confirmación con día, hora y dirección", () => {
    const m = mensajeCita("2026-12-10 16:30", "recepcion");
    expect(m).toMatch(/jueves, 10 de diciembre/);
    expect(m).toContain("4:30 pm");
    expect(m).toMatch(/Talambo|San Miguel/);
  });
});
