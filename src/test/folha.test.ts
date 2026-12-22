import { describe, expect, it } from "vitest";
import { calcularFolha, periodoPagamento, proximoPagamento, recebimentoColaborador } from "@/lib/folha";
import { ajusteFolhaSchema, lerHorasExtras, type AjusteFolha } from "@/lib/ajustes-folha";
describe("folha quinzenal", () => {
  it("dia 20 paga 01 a 15 do mês", () => expect(periodoPagamento("2026-11-20")).toEqual({ inicio: "2026-11-01", fim: "2026-11-15" }));
  it("dia 05 paga 16 ao fim do mês anterior", () => expect(periodoPagamento("2026-12-05")).toEqual({ inicio: "2026-11-16", fim: "2026-11-30" }));
  it("dia 05 de janeiro paga dezembro", () => expect(periodoPagamento("2027-01-05")).toEqual({ inicio: "2026-12-16", fim: "2026-12-31" }));
  it("próximo pagamento após 16/11 é 20/11", () => expect(proximoPagamento(new Date(2026, 10, 16))).toBe("2026-11-20"));
});

const id = "00000000-0000-4000-8000-000000000001";
const cols = [{ id, nome: "Teste", cpf: "", funcao: "Montador", ativo: true, salario: 2200 }];
const salarios = { porFuncao: {}, divisor: 220, pct50: 50, pct100: 100 };
const ajuste = (inicio: string, fim: string, h50: number, h100: number): AjusteFolha => ({ data_pagamento: "2026-11-20", colaborador_id: id, colaborador_nome: "Teste", periodo_inicio: inicio, periodo_fim: fim, horas50: h50, horas100: h100, motivo: "Extras não medidas" });
const ajustes = [ajuste("2026-11-02", "2026-11-08", 10, 3), ajuste("2026-11-09", "2026-11-15", 8, 2)];

describe("desconto de uma diária por falta", () => {
  const col = { ...cols[0]!, salario: 6000 };
  const s = { ...salarios, porFuncao: { Montador: 3000 } };
  it("usa o salário da função dividido por 30, sem substituir a base individual", () => {
    const marcas = { [`${id}|2026-11-03`]: "F" as const, [`${id}|2026-11-04`]: "F" as const, [`${id}|2026-11-05`]: "J" as const };
    const f = calcularFolha("2026-11-20", [col], marcas, {}, { feriados: [] }, {}, s);
    expect(f.itens[0]).toMatchObject({ faltas: 2, descontoFaltas: 200, base: 2800, total: 2800 });
    expect(recebimentoColaborador(new Date(2026, 10, 3), col, marcas, {}, { feriados: [] }, {}, s).total).toBe(2800);
  });
  it("usa o salário individual quando a função não tem salário cadastrado", () => {
    const f = calcularFolha("2026-11-20", [col], { [`${id}|2026-11-03`]: "F" }, {}, { feriados: [] }, {}, salarios);
    expect(f.itens[0]).toMatchObject({ descontoFaltas: 200, base: 2800 });
  });
  it("mantém uma diária diferente para cada função", () => {
    const outro = { ...col, id: "outro", funcao: "Soldador" };
    const f = calcularFolha("2026-11-20", [col, outro], { [`${id}|2026-11-03`]: "F", "outro|2026-11-03": "F" }, {}, { feriados: [] }, {}, { ...s, porFuncao: { Montador: 3000, Soldador: 4500 } });
    expect(f.itens.find((i) => i.colaborador_id === id)?.descontoFaltas).toBe(100);
    expect(f.itens.find((i) => i.colaborador_id === "outro")?.descontoFaltas).toBe(150);
  });
});

describe("total quinzenal no card do colaborador", () => {
  const col = { id, nome: "Teste", cpf: "", funcao: "Montador", ativo: true, salario: 2200 };
  const pontos = {
    [`${id}|2026-11-03`]: { e: 420, s: 1140 },
    [`${id}|2026-11-10`]: { e: 420, s: 1080 },
    [`${id}|2026-11-17`]: { e: 420, s: 1140 },
    [`${id}|2026-11-24`]: { e: 420, s: 1080 },
    [`${id}|2026-12-01`]: { e: 420, s: 1080 },
  };
  const receber = (ref: Date) => recebimentoColaborador(ref, col, {}, {}, { feriados: [] }, pontos, salarios);
  it("mantém 50% do salário mais todas as extras de 01–15 entre semanas, pago dia 20", () => {
    const primeiraSemana = receber(new Date(2026, 10, 3));
    expect(primeiraSemana).toEqual({ dataPagamento: "2026-11-20", inicio: "2026-11-01", fim: "2026-11-15", total: 1145 });
    expect(receber(new Date(2026, 10, 10))).toEqual(primeiraSemana);
    expect(receber(new Date(2026, 10, 15))).toEqual(primeiraSemana);
    expect(primeiraSemana.total).toBe(calcularFolha("2026-11-20", [col], {}, {}, { feriados: [] }, pontos, salarios).total);
  });
  it("mantém a quinzena 16–fim entre semanas, paga dia 05 seguinte, excluindo outras quinzenas", () => {
    const segundaQuinzena = receber(new Date(2026, 10, 16));
    expect(segundaQuinzena).toEqual({ dataPagamento: "2026-12-05", inicio: "2026-11-16", fim: "2026-11-30", total: 1145 });
    expect(receber(new Date(2026, 10, 24))).toEqual(segundaQuinzena);
    expect(receber(new Date(2026, 10, 30))).toEqual(segundaQuinzena);
  });
  it("inicia nova quinzena apenas na mudança de período, preservando a base de 50% e a extra de 01/12", () => {
    expect(receber(new Date(2026, 11, 1))).toEqual({ dataPagamento: "2026-12-20", inicio: "2026-12-01", fim: "2026-12-15", total: 1115 });
  });
  it("a segunda quinzena de dezembro é paga em 05 de janeiro", () => {
    expect(receber(new Date(2026, 11, 31))).toEqual({ dataPagamento: "2027-01-05", inicio: "2026-12-16", fim: "2026-12-31", total: 1100 });
  });
  it("inclui extras anteriores no card somente no pagamento escolhido", () => {
    const anterior = ajuste("2026-10-05", "2026-10-05", 2, 1);
    const comAjuste = recebimentoColaborador(new Date(2026, 10, 3), col, {}, {}, { feriados: [] }, {}, salarios, [anterior]);
    expect(comAjuste).toEqual({ dataPagamento: "2026-11-20", inicio: "2026-11-01", fim: "2026-11-15", total: 1150 });
    expect(recebimentoColaborador(new Date(2026, 10, 16), col, {}, {}, { feriados: [] }, {}, salarios, [anterior]).total).toBe(1100);
  });
});

describe("proporção de colaboradores novos pela data de admissão", () => {
  it("calcula a base proporcional para colaborador admitido no meio da quinzena", () => {
    const colNovo = { id: "novo", nome: "Novo", cpf: "", funcao: "Montador", ativo: true, salario: 2200, dataAdmissao: "2026-11-08" };
    const folha = calcularFolha("2026-11-20", [colNovo], {}, {}, { feriados: [] }, {}, salarios);
    // 15 dias no total (01 a 15). Dias válidos a partir de 08/11: 08, 09, 10, 11, 12, 13, 14, 15 (8 dias).
    // Proporção = 8/15. Base bruta = 2200 * 0.5 * (8/15) = 1100 * 8 / 15 = 586.67
    expect(folha.itens[0]?.base).toBeCloseTo(586.67, 2);
  });
});

describe("correções pontuais de extras na folha", () => {
  it("soma as semanas 02–08/11 e 09–15/11 a 50% e 100% no pagamento de 20/11", () => {
    const folha = calcularFolha("2026-11-20", cols, {}, {}, { feriados: [] }, {}, salarios, ajustes);
    expect(folha.itens[0]).toMatchObject({ base: 1100, e50: 18, e100: 5, v50: 270, v100: 100, total: 1470, ajustes });
    expect(folha.total).toBe(1470);
  });
  it("não repete a correção no pagamento seguinte de 05/12", () => {
    expect(calcularFolha("2026-12-05", cols, {}, {}, { feriados: [] }, {}, salarios, ajustes).total).toBe(1100);
  });
  it("preserva a frequência e adiciona somente as horas complementares", () => {
    const marcas = { [`${id}|2026-11-03`]: "P" as const };
    const pontos = { [`${id}|2026-11-03`]: { e: 420, s: 1140 } };
    const folha = calcularFolha("2026-11-20", cols, marcas, {}, { feriados: [] }, pontos, salarios, ajustes);
    expect(folha.itens[0]?.e50).toBe(20);
    expect(marcas).toEqual({ [`${id}|2026-11-03`]: "P" });
    expect(pontos[`${id}|2026-11-03`]).toEqual({ e: 420, s: 1140 });
  });
  it("substituir as horas de um ajuste recalcula sem acumular o valor anterior", () => {
    const editados = [{ ...ajustes[0], horas50: 4 } as AjusteFolha, ajustes[1] as AjusteFolha];
    expect(calcularFolha("2026-11-20", cols, {}, {}, { feriados: [] }, {}, salarios, editados).itens[0]?.e50).toBe(12);
  });
  it("remover um ajuste remove seu valor da folha", () => {
    expect(calcularFolha("2026-11-20", cols, {}, {}, { feriados: [] }, {}, salarios, ajustes.slice(1)).total).toBe(1260);
  });
  it("permite extras de períodos anteriores ao da folha", () => {
    expect(ajusteFolhaSchema.safeParse(ajuste("2026-10-05", "2026-10-11", 2, 0)).success).toBe(true);
  });
  it("rejeita período posterior ao fechamento", () => {
    expect(ajusteFolhaSchema.safeParse(ajuste("2026-11-16", "2026-11-22", 2, 0)).success).toBe(false);
  });
  it("rejeita horas negativas ou zeradas", () => {
    expect(ajusteFolhaSchema.safeParse(ajuste("2026-11-02", "2026-11-08", -2, 0)).success).toBe(false);
    expect(ajusteFolhaSchema.safeParse(ajuste("2026-11-02", "2026-11-08", 0, 0)).success).toBe(false);
  });
  it("aceita horas acumuladas em H:MM ou decimal", () => {
    expect(lerHorasExtras("32:30")).toBe(32.5);
    expect(lerHorasExtras("2,5")).toBe(2.5);
    expect(() => lerHorasExtras("2:75")).toThrow();
  });
});
