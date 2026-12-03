import { describe, expect, it } from "vitest";
import { calcularFolha, colaboradoresDaFolha } from "@/lib/folha";
import { colaboradorDaNuvem, colaboradorParaNuvem } from "@/lib/colaborador-nuvem";
import { criarBackup, lerBackup } from "@/lib/backup";
import type { Colaborador } from "@/lib/frequencia";

const id = "00000000-0000-4000-8000-000000000001";
const col: Colaborador = { id, nome: "Teste diária", cpf: "00000000001", funcao: "Montador", ativo: true, salario: 6000, tipoRecebimento: "diaria", valorDiaria: 150 };
const salarios = { porFuncao: { Montador: 6000 }, divisor: 220, pct50: 50, pct100: 100 };
const jornada = { feriados: [] };
const calcular = (marcas = {}, pontos = {}) => calcularFolha("2026-12-20", [col], marcas, {}, jornada, pontos, salarios, [], "diaria");

describe("folha de pagamentos por diária", () => {
  it("grava e relê o tipo diária e o valor sem usar o salário mensal", () => {
    const row = colaboradorParaNuvem(col);
    expect(row).toMatchObject({ tipo_recebimento: "diaria", valor_diaria: 150, salario: 6000 });
    expect(colaboradorDaNuvem({ ...row, created_at: "", updated_at: "" })).toMatchObject({ tipoRecebimento: "diaria", valorDiaria: 150 });
  });
  it("separa todos os diaristas da folha quinzenal sem alterar a lista", () => {
    const mensal: Colaborador = { ...col, id: "mensal", tipoRecebimento: "quinzena" };
    const lista = [col, mensal, { ...col, id: "outra-diaria" }];
    expect(colaboradoresDaFolha(lista, "diaria").map((c) => c.id)).toEqual([id, "outra-diaria"]);
    expect(calcularFolha("2026-12-20", lista, {}, {}, jornada, {}, salarios).itens.map((i) => i.colaborador_id)).toEqual(["mensal"]);
    expect(lista).toHaveLength(3);
  });
  it("paga uma diária inteira no sábado, sem pagamento adicional das horas", () => {
    const f = calcular({ [`${id}|2026-12-05`]: "P" }, { [`${id}|2026-12-05`]: { e: 420, s: 720 } });
    expect(f.itens[0]).toMatchObject({ diasTrabalhados: 1, valorDiaria: 150, base: 150, total: 150, diariasDias: [{ data: "2026-12-05", valor: 150 }] });
    expect(f.total).toBe(150);
  });
  it("soma apenas dias trabalhados do período, excluindo faltas e outra quinzena", () => {
    const f = calcular({ [`${id}|2026-12-01`]: "P", [`${id}|2026-12-02`]: "F", [`${id}|2026-12-03`]: "J", [`${id}|2026-12-05`]: "P", [`${id}|2026-12-16`]: "P" });
    expect(f.total).toBe(300);
    expect(f.itens[0]?.diasTrabalhados).toBe(2);
  });
  it("inclui dia com ponto salvo mesmo sem marca P e não presume salário como diária", () => {
    expect(calcular({}, { [`${id}|2026-12-01`]: { e: 420, s: 1020 } }).total).toBe(150);
    expect(calcularFolha("2026-12-20", [{ ...col, valorDiaria: null }], { [`${id}|2026-12-01`]: "P" }, {}, jornada, {}, salarios, [], "diaria").total).toBe(0);
  });
  it("preserva tipo, diária e opção de extras nos backups", () => {
    const dados = { cols: [{ ...col, recebeExtra: false }], marcas: {}, horas: {}, pontos: {}, jornada, salarios };
    expect(lerBackup(criarBackup(dados)).cols[0]).toMatchObject({ tipoRecebimento: "diaria", valorDiaria: 150, recebeExtra: false });
  });
});