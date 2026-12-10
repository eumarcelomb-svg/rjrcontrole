import { addDays, ehFeriado, iso, ordenarColaboradores, resumo, type Colaborador, type Horas, type Jornada, type Marcas, type Pontos, type Salarios } from "./frequencia";

export interface LinhaDashboard { col: Colaborador; previstos: number; presencas: number; faltas: number; justificadas: number; semMarca: number; absenteismo: number; e50: number; e100: number; custoExtras: number; normais: number }
export interface Dashboard { linhas: LinhaDashboard[]; ativos: number; desligados: number; diasUteis: number; previstos: number; presencas: number; faltas: number; justificadas: number; semMarca: number; absenteismo: number; e50: number; e100: number; custoExtras: number; normais: number; porFuncao: { funcao: string; qtd: number }[]; porDia: { data: string; faltas: number; justificadas: number; presencas: number }[] }

/** Dias úteis previstos: segunda a sexta, sem feriados, até a data de corte. */
export const diasPrevistos = (inicio: Date, fim: Date, j: Jornada, corte: Date) => {
  const out: Date[] = [];
  const lim = fim < corte ? fim : corte;
  for (let d = new Date(inicio); d <= lim; d = addDays(d, 1)) { const w = d.getDay(); if (w >= 1 && w <= 5 && !ehFeriado(d, j)) out.push(new Date(d)); }
  return out;
};

/** Absenteísmo = (faltas + justificadas) ÷ dias úteis previstos dos colaboradores ativos. */
export function calcularDashboard(cols: Colaborador[], m: Marcas, h: Horas, j: Jornada, p: Pontos, s: Salarios, inicio: Date, fim: Date, hoje = new Date()): Dashboard {
  const ativosL = ordenarColaboradores(cols.filter((c) => c.ativo));
  const todos: Date[] = []; for (let d = new Date(inicio); d <= fim; d = addDays(d, 1)) todos.push(new Date(d));
  const uteis = diasPrevistos(inicio, fim, j, hoje);
  const linhas = ativosL.map((col) => {
    let presencas = 0, faltas = 0, justificadas = 0, semMarca = 0;
    for (const d of uteis) { const st = m[`${col.id}|${iso(d)}`]; if (st === "F") faltas++; else if (st === "J") justificadas++; else if (st) presencas++; else semMarca++; }
    const r = resumo(col.id, col.funcao, todos, m, h, j, p, s, col.salario, true, col.recebeExtra ?? true);
    const previstos = uteis.length;
    return { col, previstos, presencas, faltas, justificadas, semMarca, absenteismo: previstos ? (faltas + justificadas) / previstos : 0, e50: r.e50, e100: r.e100, custoExtras: r.v50 + r.v100, normais: r.normais };
  });
  const soma = (f: (l: LinhaDashboard) => number) => linhas.reduce((a, l) => a + f(l), 0);
  const previstos = soma((l) => l.previstos), faltas = soma((l) => l.faltas), justificadas = soma((l) => l.justificadas);
  const funcoes = new Map<string, number>(); for (const c of ativosL) funcoes.set(c.funcao, (funcoes.get(c.funcao) ?? 0) + 1);
  const porDia = uteis.map((d) => { const k = iso(d); let f = 0, jj = 0, pr = 0; for (const c of ativosL) { const st = m[`${c.id}|${k}`]; if (st === "F") f++; else if (st === "J") jj++; else if (st) pr++; } return { data: k, faltas: f, justificadas: jj, presencas: pr }; });
  return { linhas, ativos: ativosL.length, desligados: cols.length - ativosL.length, diasUteis: uteis.length, previstos, presencas: soma((l) => l.presencas), faltas, justificadas, semMarca: soma((l) => l.semMarca), absenteismo: previstos ? (faltas + justificadas) / previstos : 0, e50: soma((l) => l.e50), e100: soma((l) => l.e100), custoExtras: soma((l) => l.custoExtras), normais: soma((l) => l.normais), porFuncao: [...funcoes].map(([funcao, qtd]) => ({ funcao, qtd })).sort((a, b) => b.qtd - a.qtd), porDia };
}
