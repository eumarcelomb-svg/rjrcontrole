import { beforeEach, describe, expect, it } from "vitest";
import { carregarRefeicoes, filtrarRefeicoes, gravarRefeicoes, refeicaoSchema, registrarRefeicao, totalRefeicoes } from "../lib/refeicoes";
import { resumoExportacaoRefeicoes, criarExcelRefeicoes, criarPdfRefeicoes } from "../lib/refeicoes-exportar";

describe("Controle de refeições", () => {
  beforeEach(() => localStorage.clear());
  it("cobra R$11 por café da manhã individual", () => {
    expect(totalRefeicoes([{ data: "2026-11-21", cafes: 3, almocos: 0 }]).valorCafe).toBe(33);
  });
  it("cobra R$20 por almoço individual", () => {
    expect(totalRefeicoes([{ data: "2026-11-21", cafes: 0, almocos: 4 }]).valorAlmoco).toBe(80);
  });
  it("soma as quantidades manuais sem derivar da frequência", () => {
    expect(totalRefeicoes([{ data: "2026-11-21", cafes: 3, almocos: 4 }]).total).toBe(113);
  });
  it("edita o dia sem duplicar suas quantidades", () => {
    const registros = registrarRefeicao([{ data: "2026-11-21", cafes: 5, almocos: 6 }], { data: "2026-11-21", cafes: 3, almocos: 4 });
    gravarRefeicoes(registros);
    expect(carregarRefeicoes()).toEqual([{ data: "2026-11-21", cafes: 3, almocos: 4 }]);
  });
  it("restringe totais ao intervalo inclusive", () => {
    const registros = [20, 21, 22].map((dia) => ({ data: `2026-11-${dia}`, cafes: 1, almocos: 1 }));
    expect(totalRefeicoes(filtrarRefeicoes(registros, "2026-11-20", "2026-11-21")).total).toBe(62);
  });
  it("rejeita quantidades negativas, fracionadas e datas inexistentes", () => {
    for (const input of [{ data: "2026-11-21", cafes: -1, almocos: 1 }, { data: "2026-11-21", cafes: 1, almocos: 1.5 }, { data: "2026-02-30", cafes: 1, almocos: 1 }]) {
      expect(refeicaoSchema.safeParse(input).success).toBe(false);
    }
  });
  it("exporta somente o período selecionado, com quantidades e totais compartilhados", () => {
    const registros = [
      { data: "2026-11-20", cafes: 100, almocos: 100 },
      { data: "2026-11-21", cafes: 3, almocos: 4 },
      { data: "2026-11-22", cafes: 2, almocos: 1 },
      { data: "2026-11-23", cafes: 100, almocos: 100 },
    ];
    const relatorio = resumoExportacaoRefeicoes(registros, "2026-11-21", "2026-11-22");
    expect(relatorio.linhas.map((r) => r.data)).toEqual(["2026-11-22", "2026-11-21"]);
    expect(relatorio.totais).toEqual({ cafes: 5, almocos: 5, valorCafe: 55, valorAlmoco: 100, total: 155 });
    expect(registros[0]?.cafes).toBe(100);
  });
  it("Excel mantém fórmulas e totais numéricos do período", async () => {
    const XLSX = await import("xlsx");
    const blob = await criarExcelRefeicoes([{ data: "2026-11-21", cafes: 3, almocos: 4 }], "2026-11-21", "2026-11-21");
    const bytes = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => reader.result instanceof ArrayBuffer ? resolve(reader.result) : reject(new Error("Leitura inválida"));
      reader.onerror = reject; reader.readAsArrayBuffer(blob);
    });
    const ws = XLSX.read(bytes).Sheets["Refeições"];
    expect(ws?.["C8"]?.f).toBe("B8*$B$4");
    expect(ws?.["F8"]?.v).toBe(113);
    expect(ws?.["F9"]?.f).toBe("SUM(F8:F8)");
    expect(ws?.["F9"]?.v).toBe(113);
  });
  it("impede exportações vazias e intervalos invertidos", async () => {
    expect(() => resumoExportacaoRefeicoes([], "2026-11-22", "2026-11-21")).toThrow();
    await expect(criarExcelRefeicoes([], "", "")).rejects.toThrow();
    await expect(criarPdfRefeicoes([], "", "")).rejects.toThrow();
  });
});