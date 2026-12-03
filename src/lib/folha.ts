import { addDays, calcDia, iso, ordenarColaboradores, resumo, type Colaborador, type Horas, type Jornada, type Marcas, type Pontos, type Salarios } from "./frequencia";
import { ajusteFolhaSchema, type AjusteFolha } from "./ajustes-folha";

// Pagamentos quinzenais: dia 20 paga 1–15 do mês; dia 05 paga 16–fim do mês anterior.
// Cada pagamento = 50% do salário + horas extras do próprio período.
export const PERCENTUAL_QUINZENA = 0.5;

const p2 = (n: number) => String(n).padStart(2, "0");
const ymd = (a: number, m: number, d: number) => `${a}-${p2(m)}-${p2(d)}`;

export function periodoPagamento(dataPagamento: string): { inicio: string; fim: string } {
  const [a = 0, m = 0, d = 0] = dataPagamento.split("-").map(Number);
  if (d === 20) return { inicio: ymd(a, m, 1), fim: ymd(a, m, 15) };
  if (d === 5) {
    const pa = m === 1 ? a - 1 : a, pm = m === 1 ? 12 : m - 1;
    return { inicio: ymd(pa, pm, 16), fim: ymd(pa, pm, new Date(pa, pm, 0).getDate()) };
  }
  throw new Error("A data de pagamento deve ser dia 05 ou dia 20.");
}

/** Próximas/últimas datas de pagamento em torno de uma data de referência. */
export function datasPagamento(ref: Date, antes = 4, depois = 2): string[] {
  const out: string[] = [];
  for (let i = -Math.ceil(antes / 2) - 1; i <= Math.ceil(depois / 2) + 1; i++) {
    const dt = new Date(ref.getFullYear(), ref.getMonth() + i, 1);
    out.push(ymd(dt.getFullYear(), dt.getMonth() + 1, 5), ymd(dt.getFullYear(), dt.getMonth() + 1, 20));
  }
  const hoje = ymd(ref.getFullYear(), ref.getMonth() + 1, ref.getDate());
  const idx = out.findIndex((x) => x >= hoje);
  return out.slice(Math.max(0, idx - antes), idx + depois);
}

export function proximoPagamento(ref: Date): string {
  const hoje = ymd(ref.getFullYear(), ref.getMonth() + 1, ref.getDate());
  return datasPagamento(ref, 0, 1)[0] ?? hoje;
}

export type ExtraFolha = { data: string; horas: number; pct: number; valor: number };
export type SabadoFolha = { data: string; horas: number; valor: number };
export type TipoFolha = "quinzenal" | "diaria";
export const colaboradoresDaFolha = (cols: Colaborador[], tipo: TipoFolha) => cols.filter((c) => (c.tipoRecebimento === "diaria") === (tipo === "diaria"));
export type ItemFolha = { colaborador_id: string; nome: string; funcao: string; salario: number; base: number; e50: number; e100: number; v50: number; v100: number; faltas: number; descontoFaltas?: number; horasSabado?: number; total: number; ajustes?: AjusteFolha[]; extrasDias?: ExtraFolha[]; sabadosDias?: SabadoFolha[]; valorHora?: number; pct50?: number; pct100?: number; tipoRecebimento?: "quinzena" | "diaria" | null; diasTrabalhados?: number; valorDiaria?: number; diariasDias?: { data: string; valor: number }[] };

export function calcularFolha(dataPagamento: string, cols: Colaborador[], m: Marcas, h: Horas, j: Jornada, p: Pontos, s: Salarios, ajustes: AjusteFolha[] = [], tipo: TipoFolha = "quinzenal") {
  const { inicio, fim } = periodoPagamento(dataPagamento);
  const dias: Date[] = [];
  const [a = 0, mm = 1, d = 1] = inicio.split("-").map(Number);
  for (let dt = new Date(a, mm - 1, d); ; dt = addDays(dt, 1)) {
    const k = ymd(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
    if (k > fim) break;
    dias.push(dt);
  }
  const ajustesPagamento = ajustes.map((a) => ajusteFolhaSchema.parse(a)).filter((a) => a.data_pagamento === dataPagamento);
  const itensBrutos: ItemFolha[] = ordenarColaboradores(colaboradoresDaFolha(cols, tipo).filter((c) => c.ativo || ajustesPagamento.some((a) => a.colaborador_id === c.id))).map((c) => {
    const r = resumo(c.id, c.funcao, dias, m, h, j, p, s, c.salario, c.ativo);
    const horasSabado = c.ativo ? dias.filter((d) => d.getDay() === 6).reduce((acc, d) => { const k = `${c.id}|${ymd(d.getFullYear(), d.getMonth() + 1, d.getDate())}`; return acc + calcDia(k, d, m, h, j, p).h; }, 0) : 0;
    const vNormaisSabado = c.ativo ? dias.filter((d) => d.getDay() === 6).reduce((acc, d) => { const k = `${c.id}|${ymd(d.getFullYear(), d.getMonth() + 1, d.getDate())}`; return acc + calcDia(k, d, m, h, j, p).h * r.valorHora; }, 0) : 0;
    if (c.tipoRecebimento === "diaria") {
      const valorDiaria = c.valorDiaria ?? 0;
      const diariasDias = c.ativo ? dias.filter((d) => {
        const k = `${c.id}|${iso(d)}`;
        if (m[k] === "F" || m[k] === "J") return false;
        const cd = calcDia(k, d, m, h, j, p);
        return m[k] === "P" || cd.h > 0 || cd.e > 0;
      }).map((d) => ({ data: iso(d), valor: valorDiaria })) : [];
      const diasTrabalhados = diariasDias.length;
      const total = diasTrabalhados * valorDiaria;
      return { colaborador_id: c.id, nome: c.nome, funcao: c.funcao, salario: valorDiaria, base: total, e50: 0, e100: 0, v50: 0, v100: 0, faltas: r.f, descontoFaltas: 0, horasSabado, total, ajustes: [], extrasDias: [], valorHora: 0, pct50: 0, pct100: 0, tipoRecebimento: "diaria", diasTrabalhados, valorDiaria, diariasDias };
    }
    const diasUteisPeriodo = dias.length;
    const diasTrabalhadosEfetivos = dias.filter((d) => {
      const k = `${c.id}|${iso(d)}`;
      if (m[k] === "F" || m[k] === "J") return false;
      const cd = calcDia(k, d, m, h, j, p);
      return m[k] === "P" || cd.h > 0 || cd.e > 0;
    }).length;
    const proporcaoDias = diasUteisPeriodo > 0 ? Math.min(1, diasTrabalhadosEfetivos / (diasUteisPeriodo / 2 || 1)) : 1;
    const baseBruta = c.ativo ? r.salario * PERCENTUAL_QUINZENA * (diasTrabalhadosEfetivos < diasUteisPeriodo ? (diasTrabalhadosEfetivos / Math.max(1, Math.round(diasUteisPeriodo / 2))) : 1) : 0;
    // Desconto proporcional por falta na quinzena (salario mensal / 30 * faltas, ou base / total de dias úteis/quinzena proporcional)
    // Cada quinzena corresponde a metade do salário mensal (aprox 15 dias). Desconto por falta = (salario / 30) * faltas ou (baseBruta / 15) * faltas.
    const valorDiaSalario = r.salario > 0 ? r.salario / 30 : 0;
    const descontoFaltas = c.ativo ? r.f * valorDiaSalario : 0;
    const base = Math.max(0, baseBruta - descontoFaltas);
    const ajustesColaborador = c.ativo ? ajustesPagamento.filter((a) => a.colaborador_id === c.id) : [];
    const semExtra = !c.ativo || c.recebeExtra === false;
    const e50 = semExtra ? 0 : r.e50 + ajustesColaborador.reduce((t, a) => t + a.horas50, 0);
    const e100 = semExtra ? 0 : r.e100 + ajustesColaborador.reduce((t, a) => t + a.horas100, 0);
    const v50 = e50 * r.valorHora * (1 + s.pct50 / 100);
    const v100 = e100 * r.valorHora * (1 + s.pct100 / 100);
    const sabadosDias = dias.filter((d) => d.getDay() === 6).map((d) => {
      const k = `${c.id}|${ymd(d.getFullYear(), d.getMonth() + 1, d.getDate())}`;
      const cd = calcDia(k, d, m, h, j, p);
      const horasTotal = cd.h + cd.e;
      return horasTotal > 0 ? { data: ymd(d.getFullYear(), d.getMonth() + 1, d.getDate()), horas: horasTotal, valor: cd.h * r.valorHora + cd.e * r.valorHora * (1 + s.pct50 / 100) } : null;
    }).filter(Boolean) as SabadoFolha[];
    const sabadoExtrasDias = dias.filter((d) => d.getDay() === 6).map((d) => {
      const k = `${c.id}|${ymd(d.getFullYear(), d.getMonth() + 1, d.getDate())}`;
      const cd = calcDia(k, d, m, h, j, p);
      return cd.e > 0 ? { data: ymd(d.getFullYear(), d.getMonth() + 1, d.getDate()), horas: cd.e, pct: s.pct50, valor: cd.e * r.valorHora * (1 + s.pct50 / 100) } : null;
    }).filter(Boolean) as { data: string; horas: number; pct: number; valor: number }[];
    const valorSabado = semExtra ? 0 : (vNormaisSabado + sabadoExtrasDias.reduce((acc, e) => acc + e.valor, 0));
    const extrasMapeadas = [...r.extrasDias.map((e) => ({ data: e.data, horas: e.horas, pct: e.pct, valor: e.horas * r.valorHora * (1 + e.pct / 100) }))];
    const extrasAjustesMapeados = ajustesColaborador.flatMap((a) => {
      const itensAjuste: { data: string; horas: number; pct: number; valor: number }[] = [];
      if (a.horas50 > 0) {
        itensAjuste.push({ data: a.periodo_inicio, horas: a.horas50, pct: 50, valor: a.horas50 * r.valorHora * (1 + s.pct50 / 100) });
      }
      if (a.horas100 > 0) {
        itensAjuste.push({ data: a.periodo_inicio, horas: a.horas100, pct: 100, valor: a.horas100 * r.valorHora * (1 + s.pct100 / 100) });
      }
      return itensAjuste;
    });
    const extrasDias = semExtra ? [] : [...extrasMapeadas, ...extrasAjustesMapeados];
    const totalColaborador = semExtra ? base : (base + v50 + v100 + valorSabado);
    return { colaborador_id: c.id, nome: c.nome, funcao: c.funcao, salario: r.salario, base, e50, e100, v50, v100, faltas: r.f, descontoFaltas, horasSabado, total: totalColaborador, ajustes: ajustesColaborador, extrasDias, sabadosDias, valorHora: r.valorHora, pct50: s.pct50, pct100: s.pct100, tipoRecebimento: c.tipoRecebimento ?? "quinzena" };
  });
  const itens = itensBrutos.filter((i) => i.base > 0 || i.e50 > 0 || i.e100 > 0 || (i.horasSabado ?? 0) > 0 || (i.ajustes && i.ajustes.length > 0));
  return { inicio, fim, itens, total: itens.reduce((t, i) => t + i.total, 0) };
}

/** Total do perfil na quinzena da data consultada, independente da semana exibida. */
export function recebimentoColaborador(ref: Date, col: Colaborador, m: Marcas, h: Horas, j: Jornada, p: Pontos, s: Salarios) {
  const pagamento = ref.getDate() <= 15
    ? new Date(ref.getFullYear(), ref.getMonth(), 20)
    : new Date(ref.getFullYear(), ref.getMonth() + 1, 5);
  const dataPagamento = ymd(pagamento.getFullYear(), pagamento.getMonth() + 1, pagamento.getDate());
  const folha = calcularFolha(dataPagamento, [col], m, h, j, p, s, [], col.tipoRecebimento === "diaria" ? "diaria" : "quinzenal");
  return { dataPagamento, inicio: folha.inicio, fim: folha.fim, total: folha.total };
}
