import { describe, expect, it } from "vitest";
import { calcularDashboard } from "@/lib/dashboard";
import { SALARIOS_PADRAO } from "@/lib/frequencia";

const cols = [{ id: "a", nome: "Ana", cpf: "1", funcao: "Ajudante", ativo: true }, { id: "b", nome: "Bia", cpf: "2", funcao: "Ajudante", ativo: true }, { id: "c", nome: "Caio", cpf: "3", funcao: "Montador", ativo: false }];
const ini = new Date(2026, 10, 2), fim = new Date(2026, 10, 8); // seg–dom

describe("dashboard", () => {
  it("absenteísmo conta faltas e justificadas sobre dias úteis previstos dos ativos", () => {
    const m = { "a|2026-11-02": "F", "a|2026-11-03": "J", "b|2026-11-02": "P" } as const;
    const d = calcularDashboard(cols, { ...m }, {}, { feriados: [] }, {}, SALARIOS_PADRAO, ini, fim, new Date(2026, 10, 30));
    expect(d.ativos).toBe(2); expect(d.desligados).toBe(1); expect(d.previstos).toBe(10);
    expect(d.absenteismo).toBeCloseTo(0.2); expect(d.linhas[0]?.absenteismo).toBeCloseTo(0.4);
    expect(d.semMarca).toBe(7);
  });
  it("feriado não entra nos dias previstos", () => {
    const d = calcularDashboard(cols, {}, {}, { feriados: ["2026-11-02"] }, {}, SALARIOS_PADRAO, ini, fim, new Date(2026, 10, 30));
    expect(d.diasUteis).toBe(4);
  });
});
