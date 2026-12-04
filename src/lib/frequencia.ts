export type Status = "P" | "F" | "J" | "D" | "E";
export interface Colaborador {
  id: string;
  nome: string;
  cpf: string;
  funcao: string;
  ativo: boolean;
  /** Salário próprio; quando vazio usa o salário da função. */
  salario?: number | null | undefined;
  /** Tipo de recebimento: quinzenal ou diária. */
  tipoRecebimento?: "quinzena" | "diaria" | null | undefined;
  /** Valor da diária quando tipoRecebimento for diaria. */
  valorDiaria?: number | null | undefined;
  /** Chave Pix opcional para copiar no perfil do colaborador. */
  chave_pix?: string | null | undefined;
  /** Define se o colaborador recebe hora extra (padrão true). */
  recebeExtra?: boolean | null | undefined;
  /** Data de início (admissão) no formato YYYY-MM-DD. */
  dataAdmissao?: string | null | undefined;
}
export type Marcas = Record<string, Status>; // `${id}|${yyyy-mm-dd}`

/** Ordena nomes em português sem alterar a coleção original. */
export const ordenarColaboradores = (colaboradores: Colaborador[]) =>
  [...colaboradores].sort((a, b) => a.nome.trim().localeCompare(b.nome.trim(), "pt-BR", { sensitivity: "base" }));

const SEED: [string, string, string][] = [
  ["Daniel Nery de Araújo", "51912694204", "Encarregado"],
  ["João Carlos Assunção Monteiro", "3357087227", "Meio oficial de montagem"],
  ["Jefferson Pereira Monteiro", "3297141204", "Montador"],
  ["Diogo de Paula Batista do Nascimento", "85332819220", "Montador"],
  ["Daniel Marques de Araújo", "62415700215", "Encarregado"],
  ["Alexandre Lima Tavares", "70421285217", "Ajudante"],
  ["Mailson Miranda Martins", "8042127283", "Ajudante de Solda"],
  ["Victor Prestes Rego", "7338227209", "Ajudante"],
  ["João Crisostomo Gomes", "20236786253", "Manutenção"],
  ["Alessandro Lima dos Santos", "92471978215", "Soldador MIG"],
  ["Edevaldo da Silva Negrão", "75068630225", "Soldador MIG"],
  ["Pablo Henrique das Neves", "739285262", "Soldador MIG"],
  ["Renilson Souza Martins", "3494695202", "Montador"],
  ["Bismarc da Silva Lima", "2483503233", "Ajudante"],
  ["Marcelo Moraes Barbosa", "70525480200", "Ajudante"],
  ["Adenilson de Souza Silva", "81559334244", "Montador"],
  ["Carlos Douglas Sales Ferreira", "70450254277", "Ajudante"],
  ["Glicioney Soares Martins", "77171187268", "Montador"],
  ["Alexsandro Silva Santos", "6303309239", "Ajudante"],
];
// Marks from the PDF (Seg..Sex)
const SEED_MARKS: string[] = [
  " PPPP", " PPPP", " PPFP", " PPPP", " PPPP", " PPPP", " PPPP", " PPPP", " PPPP", " PPPP",
  " PPPP", " PPPP", " PPPP", " PPPP", " PPPP", " PPPP", "  PPF", " PPPP", "    P",
];

export const onlyDigits = (s: string) => s.replace(/\D/g, "");
export const padCpf = (s: string) => onlyDigits(s).padStart(11, "0").slice(-11);
export const fmtCpf = (s: string) => {
  const d = padCpf(s);
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
};

export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const mondayOf = (d: Date) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const wd = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - wd);
  return x;
};
export const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

const KEY_C = "rjr-freq-colaboradores";
const KEY_M = "rjr-freq-marcas";

export function loadData(): { colaboradores: Colaboradores; marcas: Marcas } {
  const c = localStorage.getItem(KEY_C);
  const m = localStorage.getItem(KEY_M);
  if (c) return { colaboradores: JSON.parse(c), marcas: m ? JSON.parse(m) : {} };
  const colaboradores = SEED.map(([nome, cpf, funcao], i) => ({
    id: `c${i + 1}`,
    nome,
    cpf: padCpf(cpf),
    funcao,
    ativo: true,
  }));
  const marcas: Marcas = {};
  const mon = mondayOf(new Date());
  colaboradores.forEach((col, i) => {
    (SEED_MARKS[i] ?? "").split("").forEach((ch, d) => {
      if (ch === "P" || ch === "F") marcas[`${col.id}|${iso(addDays(mon, d))}`] = ch;
    });
  });
  return { colaboradores, marcas };
}
type Colaboradores = Colaborador[];

export function saveData(colaboradores: Colaborador[], marcas: Marcas) {
  localStorage.setItem(KEY_C, JSON.stringify(colaboradores));
  localStorage.setItem(KEY_M, JSON.stringify(marcas));
}

export type Horas = Record<string, number>; // horas trabalhadas informadas manualmente
export interface Jornada { feriados: string[] }
export const JORNADA_PADRAO: Jornada = { feriados: [] };
export interface Ponto { e?: number | undefined; s?: number | undefined } // minutos desde 00:00
export type Pontos = Record<string, Ponto>;
const KEY_H = "rjr-freq-horas";
const KEY_J = "rjr-freq-jornada";
const KEY_P = "rjr-freq-pontos";
export const loadHoras = (): Horas => JSON.parse(localStorage.getItem(KEY_H) ?? "{}");
export const loadPontos = (): Pontos => JSON.parse(localStorage.getItem(KEY_P) ?? "{}");
export const loadJornada = (): Jornada => {
  const j = JSON.parse(localStorage.getItem(KEY_J) ?? "{}");
  return { feriados: Array.isArray(j.feriados) ? j.feriados : [] };
};
export const saveExtras = (h: Horas, j: Jornada, p: Pontos) => {
  localStorage.setItem(KEY_H, JSON.stringify(h));
  localStorage.setItem(KEY_J, JSON.stringify(j));
  localStorage.setItem(KEY_P, JSON.stringify(p));
};
export const INICIO = 7 * 60;
export const TOLERANCIA = 15;
export const ALMOCO = 60; // minutos de almoço
/** Só desconta almoço quando a jornada registrada passa de 6 horas; turnos curtos contam inteiros. */
export const LIMITE_ALMOCO = 6 * 60;
const almoco = (min: number) => (min > LIMITE_ALMOCO ? ALMOCO : 0);
export const ehFeriado = (d: Date, j: Jornada) => j.feriados.includes(iso(d));
/** Fim do expediente (min); domingo e feriado são integralmente extras. No sábado o expediente normal termina às 12:00, e após as 12:00 começa a hora extra. */
export const fimDia = (d: Date, j: Jornada): number | null => {
  const w = d.getDay();
  if (w === 0 || ehFeriado(d, j)) return null;
  if (w === 6) return 12 * 60; // Sábado expediente normal até 12:00
  return w === 5 ? 16 * 60 : 17 * 60;
};
export const jornadaDia = (d: Date, j: Jornada) => { const f = fimDia(d, j); return f === null ? 0 : (f - INICIO - almoco(f - INICIO)) / 60; };
/** Calcula horas e extras a partir do ponto, aplicando tolerância de 15 min antes da entrada e da saída. */
export const calcPonto = (p: Ponto | undefined, d: Date, j: Jornada): { h: number; e: number } | null => {
  if (!p || p.e === undefined || p.s === undefined || p.s <= p.e) return null;
  const fim = fimDia(d, j);
  if (fim === null) { const h = Math.max(0, p.s - p.e - almoco(p.s - p.e)) / 60; return { h: 0, e: h }; }
  const w = d.getDay();
  if (w === 6) {
    const totalMin = Math.max(0, p.s - p.e - almoco(p.s - p.e));
    const normalMin = Math.max(0, Math.min(12 * 60, p.s) - Math.min(12 * 60, p.e));
    const normalH = normalMin / 60;
    const extraMin = Math.max(0, p.s - Math.max(12 * 60, p.e));
    const e = extraMin / 60;
    return { h: normalH, e };
  }
  const e = p.e >= INICIO - TOLERANCIA && p.e <= INICIO ? INICIO : p.e;
  const s = p.s >= fim - TOLERANCIA && p.s <= fim ? fim : p.s;
  const extraBruta = Math.max(0, Math.min(INICIO, s) - e) + Math.max(0, s - Math.max(fim, e));
  const h = Math.max(0, s - e - almoco(s - e));
  return { h: h / 60, e: Math.min(extraBruta, h) / 60 };
};
/** Presença sem horários usa 07:00–17:00 nos dias extras; no sábado sem ponto assume 07:00–12:00 (sem extras presumidas). */
export const horasPresenca = (d: Date, j: Jornada) => {
  const w = d.getDay();
  if (w === 6) return (12 * 60 - INICIO - almoco(12 * 60 - INICIO)) / 60;
  const fim = fimDia(d, j) ?? 17 * 60;
  return (fim - INICIO - almoco(fim - INICIO)) / 60;
};
/** Ponto com só entrada ou só saída: completa o lado que falta com o horário normal (07:00 / fim do expediente). */
export const pontoPresumido = (p: Ponto | undefined, d: Date, j: Jornada): Ponto | undefined =>
  !p || (p.e === undefined && p.s === undefined) ? undefined : { e: p.e ?? INICIO, s: p.s ?? (d.getDay() === 6 ? 12 * 60 : (fimDia(d, j) ?? 17 * 60)) };
/** Horas e extras do dia: sábado das 7h às 12h (ou presença/ponto) é computado inteiramente como hora extra. */
export const calcDia = (k: string, d: Date, m: Marcas, h: Horas, j: Jornada, p: Pontos = {}): { h: number; e: number } => {
  const w = d.getDay();
  if (w === 6) {
    const pt = p[k];
    if (pt && pt.e !== undefined && pt.s !== undefined && pt.s > pt.e) {
      return calcPonto(pt, d, j) ?? { h: 0, e: 0 };
    }
    const manual = h[k];
    if (manual !== undefined) {
      const jornadaSabado = (12 * 60 - INICIO - almoco(12 * 60 - INICIO)) / 60;
      const normal = Math.min(manual, jornadaSabado);
      const extra = Math.max(0, manual - jornadaSabado);
      return { h: normal, e: extra };
    }
    if (m[k] === "P" || m[k] === "D" || m[k] === "E") {
      const defMin = Math.max(0, 12 * 60 - INICIO - almoco(12 * 60 - INICIO));
      return { h: defMin / 60, e: 0 };
    }
    return { h: 0, e: 0 };
  }
  const c = calcPonto(p[k], d, j);
  if (c) return c;
  const manual = h[k];
  if (manual !== undefined) {
    return { h: manual, e: Math.min(manual, Math.max(0, manual - jornadaDia(d, j))) };
  }
  if (m[k] !== "P" && m[k] !== "D" && m[k] !== "E") return { h: 0, e: 0 };
  const parcial = calcPonto(pontoPresumido(p[k], d, j), d, j);
  if (parcial) return parcial;
  const hp = horasPresenca(d, j);
  return { h: hp, e: Math.max(0, hp - jornadaDia(d, j)) };
};
export const horasDia = (k: string, d: Date, m: Marcas, h: Horas, j: Jornada, p: Pontos = {}) => calcDia(k, d, m, h, j, p).h;
export const extrasDia = (k: string, d: Date, m: Marcas, h: Horas, j: Jornada, p: Pontos = {}) => calcDia(k, d, m, h, j, p).e;
export const fmtH = (n: number) => {
  const t = Math.round(n * 60);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

/** Salários mensais por função + percentuais de hora extra. */
export interface Salarios { porFuncao: Record<string, number>; divisor: number; pct50: number; pct100: number }
const KEY_S = "rjr-freq-salarios";
export const SALARIOS_PADRAO: Salarios = { porFuncao: {}, divisor: 220, pct50: 50, pct100: 100 };
export const loadSalarios = (): Salarios => ({ ...SALARIOS_PADRAO, ...JSON.parse(localStorage.getItem(KEY_S) ?? "{}") });
export const saveSalarios = (s: Salarios) => localStorage.setItem(KEY_S, JSON.stringify(s));

/** Preferências de visualização da planilha, gravadas por aparelho (ex.: celular). */
export interface Visao { semanaInteira: boolean; totais: boolean }
const KEY_V = "rjr-freq-visao";
export const VISAO_PADRAO: Visao = { semanaInteira: false, totais: false };
export const loadVisao = (): Visao => {
  let v: Record<string, unknown> = {};
  try { v = JSON.parse(localStorage.getItem(KEY_V) ?? "{}"); } catch { v = {}; }
  return {
    semanaInteira: typeof v["semanaInteira"] === "boolean" ? v["semanaInteira"] : VISAO_PADRAO.semanaInteira,
    totais: typeof v["totais"] === "boolean" ? v["totais"] : VISAO_PADRAO.totais,
  };
};
export const saveVisao = (v: Visao) => localStorage.setItem(KEY_V, JSON.stringify(v));
/** Domingo e feriado pagam o percentual maior; dias úteis e sábado, o menor. */
export const extra100 = (d: Date, j: Jornada) => d.getDay() === 0 || ehFeriado(d, j);
export const fmtR = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export interface ExtraDia { data: string; horas: number; pct: number; domingoFeriado: boolean }
export interface Resumo { extrasDias: ExtraDia[]; normais: number; e50: number; e100: number; p: number; f: number; j: number; valorHora: number; vNormal: number; v50: number; v100: number; total: number; salario: number; pct50: number; pct100: number }
export function resumo(id: string, funcao: string, dias: Date[], m: Marcas, h: Horas, j: Jornada, p: Pontos, s: Salarios, salarioProprio?: number | null, ativo = true, recebeExtra = true, dataAdmissao?: string | null, tipoRecebimento?: string | null): Resumo {
  let normais = 0, e50 = 0, e100 = 0, P = 0, F = 0, J = 0;
  const extrasDias: ExtraDia[] = [];
  for (const d of dias) {
    const dataIso = iso(d);
    if (dataAdmissao && dataIso < dataIso) continue;
    if (tipoRecebimento === "diaria" && dataAdmissao && dataIso < dataAdmissao) continue;
    const k = `${id}|${dataIso}`;
    const c = calcDia(k, d, m, h, j, p);
    normais += c.h;
    if (ativo && recebeExtra && c.e > 0) {
      const ex = c.e;
      if (extra100(d, j)) e100 += ex; else e50 += ex;
      extrasDias.push({ data: iso(d), horas: ex, pct: extra100(d, j) ? s.pct100 : s.pct50, domingoFeriado: extra100(d, j) });
    }
    if (m[k] === "P" || m[k] === "D" || m[k] === "E") P++; else if (m[k] === "F") F++; else if (m[k] === "J") J++;
  }
  const salario = salarioProprio ?? s.porFuncao[funcao] ?? 0;
  const valorHora = s.divisor > 0 ? salario / s.divisor : 0;
  const vNormal = normais * valorHora, v50 = recebeExtra ? e50 * valorHora * (1 + s.pct50 / 100) : 0, v100 = recebeExtra ? e100 * valorHora * (1 + s.pct100 / 100) : 0;
  return { extrasDias: recebeExtra ? extrasDias : [], normais, e50: recebeExtra ? e50 : 0, e100: recebeExtra ? e100 : 0, p: P, f: F, j: J, valorHora, vNormal, v50, v100, total: vNormal + v50 + v100, salario, pct50: s.pct50, pct100: s.pct100 };
}
