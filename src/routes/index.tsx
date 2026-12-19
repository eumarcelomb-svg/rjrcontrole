import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { carregar, sincronizar, restaurarBackup, type Estado } from "@/lib/nuvem";
import { baixarBackup, contarRegistros, criarBackup, lerBackup } from "@/lib/backup";
import { ChevronLeft, ChevronRight, CalendarX, Clock, Columns3, Copy, DollarSign, FileSpreadsheet, LogIn, LogOut, FileText, Pencil, Plus, Menu, Info, X, Search, UserX, UserCheck, Download, Upload, Trash2, Utensils, BarChart3, MessageSquare } from "lucide-react";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import logo from "@/assets/rjr-logo-oficial.png.asset.json";
import { calcPonto, ehFeriado, extrasDia, fimDia, fmtH, horasDia, jornadaDia, loadVisao, resumo, saveVisao, fmtR, SALARIOS_PADRAO, VISAO_PADRAO, type Visao, type Salarios, type Horas, type Jornada, type Ponto, type Pontos } from "@/lib/frequencia";
import { addDays, fmtCpf, iso, mondayOf, ordenarColaboradores, padCpf, type Colaborador, type Marcas, type Status } from "@/lib/frequencia";
import { exportPdf, exportXlsx } from "@/lib/exportar";
import { EpiDialog } from "@/components/epi-dialog";
import { PresencaManualDialog } from "@/components/presenca-manual-dialog";
import { VtDialog } from "@/components/vt-dialog";
import { ObservacoesDialog } from "@/components/observacoes-dialog";
import { recebimentoColaborador } from "@/lib/folha";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Controle de Frequência — RJR Construção Naval" },
      { name: "description", content: "Planilha interativa de presença dos colaboradores da RJR Construção Naval." },
      { property: "og:title", content: "Controle de Frequência — RJR Construção Naval" },
      { property: "og:description", content: "Planilha interativa de presença dos colaboradores da RJR Construção Naval." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" },
    ],
  }),
  component: Index,
});

const NEXT: Record<string, Status | undefined> = { "": "P", P: "F", F: "J", J: undefined };
const PREV: Record<string, Status | undefined> = { "": "J", P: undefined, F: "P", J: "F" };
const CELL: Record<Status, string> = {
  P: "bg-present/20 text-present",
  F: "bg-absent/20 text-absent",
  J: "bg-justified/25 text-justified",
  D: "bg-muted text-muted-foreground",
  E: "bg-muted text-muted-foreground",
};
const WD = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

function Index() {
  const navigate = Route.useNavigate();
  const [loaded, setLoaded] = useState(false);
  const [cols, setCols] = useState<Colaborador[]>([]);
  const [marcas, setMarcas] = useState<Marcas>({});
  const [modo, setModo] = useState<"semana" | "mes">("semana");
  const [ref, setRef] = useState(() => new Date());
  const [menuOpen, setMenuOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [visao, setVisao] = useState<Visao>(VISAO_PADRAO);
  const [busca, setBusca] = useState("");
  const [funcao, setFuncao] = useState("");
  const [mostrarInativos, setMostrarInativos] = useState(false);
  const [edit, setEdit] = useState<Colaborador | null>(null);
  const [remover, setRemover] = useState<Colaborador | null>(null);
  const [horas, setHoras] = useState<Horas>({});
  const [jornada, setJornada] = useState<Jornada>({ feriados: [] });
  const [pontos, setPontos] = useState<Pontos>({});
  const [pontoOpen, setPontoOpen] = useState(false);
  const [horaEdit, setHoraEdit] = useState<{ k: string; d: Date; nome: string } | null>(null);
  const [cfgOpen, setCfgOpen] = useState(false);
  const [salarios, setSalarios] = useState<Salarios>(SALARIOS_PADRAO);
  const [salOpen, setSalOpen] = useState(false);
  const [epiOpen, setEpiOpen] = useState(false);
  const [presencaManualOpen, setPresencaManualOpen] = useState(false);
  const [vtOpen, setVtOpen] = useState(false);
  const [observacaoAlvo, setObservacaoAlvo] = useState<{ data?: string; colaboradorId?: string; nome?: string } | null>(null);
  const [ficha, setFicha] = useState<Colaborador | null>(null);
  const [backupPendente, setBackupPendente] = useState<Estado | null>(null);
  const [backupNome, setBackupNome] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [backupPronto, setBackupPronto] = useState<string | null>(null);
  const [mostrarTabela, setMostrarTabela] = useState(true);
  const [horasExtrasOpen, setHorasExtrasOpen] = useState(false);
  const arquivoBackup = useRef<HTMLInputElement>(null);
  const tabelaScroll = useRef<HTMLDivElement>(null);
  const colunaHoje = useRef<HTMLTableCellElement>(null);

  const ultimo = useRef<Estado | null>(null);
  const fila = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    carregar()
      .then((d) => {
        ultimo.current = d;
        setCols(d.cols); setMarcas(d.marcas); setHoras(d.horas); setJornada(d.jornada); setPontos(d.pontos); setSalarios(d.salarios);
        setLoaded(true);
      })
      .catch((e) => { console.error(e); toast.error("Não foi possível carregar os dados do Supabase. Recarregue a página."); });
  }, []);
  useEffect(() => { setVisao(loadVisao()); }, []);
  useEffect(() => {
    if (!loaded || ocupado || !ultimo.current) return;
    const novo: Estado = { cols, marcas, horas, jornada, pontos, salarios };
    const t = setTimeout(() => {
      const antes = ultimo.current;
      if (!antes) return;
      ultimo.current = novo;
      fila.current = fila.current.then(() => sincronizar(antes, novo)).catch((e) => {
        console.error(e); toast.error("Falha ao salvar no Supabase. Verifique a conexão.");
      });
    }, 400);
    return () => clearTimeout(t);
  }, [cols, marcas, horas, jornada, pontos, salarios, loaded, ocupado]);

  async function salvarPendencias() {
    const novo = { cols, marcas, horas, jornada, pontos, salarios };
    const antes = ultimo.current;
    await fila.current;
    if (antes) await sincronizar(antes, novo);
    ultimo.current = novo;
  }
  async function abrirFolha() {
    setOcupado(true);
    try {
      await salvarPendencias();
      await navigate({ to: "/folha" });
    } catch (e) {
      console.error(e);
      toast.error("Não foi possível abrir a folha. Verifique a conexão e tente novamente.");
    } finally { setOcupado(false); }
  }
  async function prepararBackup() {
    setOcupado(true);
    try {
      await salvarPendencias();
      setBackupPronto(criarBackup(await carregar()));
    } catch { toast.error("Não foi possível preparar o backup. Verifique a conexão e tente novamente."); }
    finally { setOcupado(false); }
  }
  async function selecionarBackup(file: File | undefined) {
    if (!file) return;
    try {
      const dados = lerBackup(await file.text());
      setBackupNome(file.name); setBackupPendente(dados);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Arquivo inválido."); }
  }
  async function confirmarRestauracao() {
    if (!backupPendente) return;
    setOcupado(true);
    try {
      await salvarPendencias();
      const d = await restaurarBackup(backupPendente);
      ultimo.current = d;
      setCols(d.cols); setMarcas(d.marcas); setHoras(d.horas); setPontos(d.pontos); setJornada(d.jornada); setSalarios(d.salarios);
      setBackupPendente(null); setFicha(null); setBusca(""); setFuncao("");
      toast.success("Backup restaurado e salvo no Supabase.");
    } catch { toast.error("Não foi possível restaurar. Nenhum dado do backup foi aplicado; tente novamente."); }
    finally { setOcupado(false); }
  }

  const dias = useMemo(() => {
    if (modo === "semana") {
      const m = mondayOf(ref);
      return [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(m, i));
    }
    const n = new Date(ref.getFullYear(), ref.getMonth() + 1, 0).getDate();
    return Array.from({ length: n }, (_, i) => new Date(ref.getFullYear(), ref.getMonth(), i + 1));
  }, [modo, ref]);

  const titulo =
    modo === "semana"
      ? `Semana ${dias[0] ? dias[0].toLocaleDateString("pt-BR") : "--/--/----"} a ${dias[6] ? dias[6].toLocaleDateString("pt-BR") : "--/--/----"}`
      : `${MESES[ref.getMonth()]} ${ref.getFullYear()}`;

  const funcoes = useMemo(() => [...new Set(cols.map((c) => c.funcao))].sort(), [cols]);
  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    const qd = q.replace(/\D/g, "");
    return ordenarColaboradores(cols.filter(
      (c) =>
        (mostrarInativos || c.ativo) &&
        (!funcao || c.funcao === funcao) &&
        (!q || c.nome.toLowerCase().includes(q) || (qd && c.cpf.includes(qd))),
    ));
  }, [cols, busca, funcao, mostrarInativos]);

  const navegar = (dir: number) => {
    const d = new Date(ref);
    if (modo === "semana") d.setDate(d.getDate() + 7 * dir);
    else d.setMonth(d.getMonth() + dir, 1);
    setRef(d);
  };

  const setMarca = (id: string, dia: string, s: Status | undefined) =>
    setMarcas((m) => {
      const n = { ...m };
      const k = `${id}|${dia}`;
      if (s) n[k] = s;
      else delete n[k];
      return n;
    });

  const total = (id: string, s: Status) => dias.filter((d) => marcas[`${id}|${iso(d)}`] === s).length;
  const totalDia = (dia: string, s: Status) => lista.filter((c) => marcas[`${c.id}|${dia}`] === s).length;
  const report = () => ({ titulo, dias, colaboradores: lista, marcas, horas, jornada, pontos });
  const resumos = useMemo(() => new Map(cols.map((c) => [c.id, resumo(c.id, c.funcao, dias, marcas, horas, jornada, pontos, salarios, c.salario)])), [cols, dias, marcas, horas, jornada, pontos, salarios]);
  const recebimento = useMemo(() => ficha ? recebimentoColaborador(ref, ficha, marcas, horas, jornada, pontos, salarios) : null, [ref, ficha, marcas, horas, jornada, pontos, salarios]);
  const somaH = (id: string) => resumos.get(id)?.normais ?? 0;
  const somaE = (id: string) => { const r = resumos.get(id); return r ? r.e50 + r.e100 : 0; };
  const totH = lista.reduce((a, c) => a + somaH(c.id), 0);
  const totE = lista.reduce((a, c) => a + somaE(c.id), 0);
  const hoje = iso(new Date());
  const mensal = modo === "mes";
  const mudarVisao = (muda: Partial<Visao>) => setVisao((v) => { const n = { ...v, ...muda }; saveVisao(n); return n; });
  /** Semana inteira na tela: só faz sentido na visão semanal. */
  const semanaAberta = !mensal && visao.semanaInteira;
  const clsDia = (k: string) => (k === hoje ? "" : semanaAberta ? "table-cell" : "hidden md:table-cell landscape:table-cell");
  /** Colunas de resumo: no celular aparecem só quando o menu de visualização liga. */
  const clsTot = (mostra: boolean) => (mostra ? "table-cell" : "hidden md:table-cell");
  /** Com mais colunas na tela do celular, o nome encurta para as datas caberem. */
  const nomeCurto = semanaAberta || visao.totais;

  useEffect(() => {
    if (!loaded || mensal || !window.matchMedia("(max-width: 767px)").matches) return;
    const frame = requestAnimationFrame(() => {
      const container = tabelaScroll.current;
      const coluna = colunaHoje.current;
      const nome = container?.querySelector("thead th");
      if (!container || !coluna || !nome) return;
      const esquerda = coluna.getBoundingClientRect().left - container.getBoundingClientRect().left + container.scrollLeft;
      container.scrollTo({ left: Math.max(0, esquerda - nome.getBoundingClientRect().width), behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [loaded, mensal, dias, semanaAberta, visao.totais]);

  const alternarVinculo = (c: Colaborador) => {
    const atualizado = { ...c, ativo: !c.ativo };
    setCols((cs) => cs.map((x) => x.id === c.id ? atualizado : x));
    setFicha((atual) => atual?.id === c.id ? atualizado : atual);
  };

  const salvar = (c: Colaborador) => {
    setCols((cs) => (cs.some((x) => x.id === c.id) ? cs.map((x) => (x.id === c.id ? c : x)) : [...cs, c]));
    setEdit(null);
  };
  const excluirColab = (c: Colaborador) => {
    const fora = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith(`${c.id}|`)));
    setMarcas((m) => fora(m)); setHoras((h) => fora(h)); setPontos((p) => fora(p));
    setCols((cs) => cs.filter((x) => x.id !== c.id));
    if (ficha?.id === c.id) setFicha(null);
    setRemover(null);
    toast.success(`${c.nome} excluído.`);
  };

  const acoes = () => (
    <>
      <Button size="sm" variant="secondary" onClick={() => setPontoOpen(true)}><Clock /> Check-in / Check-out</Button>
      <Button variant="outline" size="sm" onClick={() => setCfgOpen(true)}><CalendarX /> Feriados</Button>
      <Button variant="outline" size="sm" onClick={() => setSalOpen(true)}><DollarSign /> Salários</Button>
      <Button variant="outline" size="sm" disabled={!loaded || ocupado} onClick={() => void abrirFolha()}><DollarSign /> Fechamento da folha</Button>
      <Button variant="outline" size="sm" onClick={() => exportXlsx(report())}><FileSpreadsheet /> Excel</Button>
      <Button variant="outline" size="sm" onClick={() => exportPdf(report(), logo.url)}><FileText /> PDF</Button>
      <Button variant="outline" size="sm" disabled={!loaded || ocupado} onClick={() => setPresencaManualOpen(true)}><FileText /> Presença manual</Button>
      <Button variant="outline" size="sm" disabled={!loaded || ocupado} onClick={() => setEpiOpen(true)}><FileText /> Recebimento de EPI</Button>
      <Button variant="outline" size="sm" asChild><Link to="/dashboard"><BarChart3 /> Dashboard</Link></Button>
      <Button variant="outline" size="sm" asChild><Link to="/epi"><FileText /> Controle de EPI</Link></Button>

      <Button variant="outline" size="sm" onClick={() => setHorasExtrasOpen(true)}><Clock /> Horas Extras (50% / 100%)</Button>
      <Button variant="outline" size="sm" asChild><Link to="/refeicoes"><Utensils /> Controle de refeições</Link></Button>
      <Button variant="outline" size="sm" disabled={!loaded || ocupado} onClick={() => setVtOpen(true)}><DollarSign /> Recebimento de VT</Button>
      <Button variant="outline" size="sm" disabled={!loaded || ocupado} onClick={prepararBackup}><Download /> Exportar backup JSON</Button>
      <Button variant="outline" size="sm" disabled={!loaded || ocupado} onClick={() => arquivoBackup.current?.click()}><Upload /> Restaurar backup JSON</Button>
      <Button size="sm" onClick={() => setEdit({ id: crypto.randomUUID(), nome: "", cpf: "", funcao: "", ativo: true, tipoRecebimento: "quinzena" })}><Plus /> Colaborador</Button>
    </>
  );

  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <input ref={arquivoBackup} type="file" accept=".json,application/json" className="hidden" aria-label="Arquivo de backup JSON" onChange={(e) => { void selecionarBackup(e.target.files?.[0]); e.target.value = ""; }} />
      <header className="border-b bg-card">
        <div className="mx-auto grid max-w-[1600px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2 md:flex md:flex-wrap md:gap-4">
          <div className="mr-auto min-w-0">
            <img src={logo.url} alt="RJR Construção Naval" width={1133} height={757} className="h-14 w-auto max-w-full shrink-0 object-contain md:h-16" />
            <h1 className="sr-only">Lista de Presença — Colaboradores</h1>
          </div>
          <Button variant="outline" size="icon" className="shrink-0 md:hidden" onClick={() => setMenuOpen(true)} aria-label="Abrir menu"><Menu /></Button>
          <div className="hidden flex-wrap items-center gap-2 md:flex">{acoes()}</div>
        </div>
      </header>
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background p-4 md:hidden" role="dialog" aria-label="Menu">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-lg font-bold">Menu</span>
            <Button variant="ghost" size="icon" onClick={() => setMenuOpen(false)} aria-label="Fechar menu"><X /></Button>
          </div>
          <div className="flex flex-col gap-3 [&_button]:h-12 [&_button]:justify-start [&_button]:text-base" onClick={() => setMenuOpen(false)}>{acoes()}</div>
        </div>
      )}

      <main inert={ocupado} className="mx-auto max-w-[1600px] space-y-3 px-4 py-4">
        <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-1">
          <div className="flex items-center gap-1">
          <div className="inline-flex rounded-md border bg-card p-0.5">
            {(["semana", "mes"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setModo(m)}
                className={`rounded px-3 py-1 text-sm font-medium ${modo === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
              >
                {m === "semana" ? "Semanal" : "Mensal"}
              </button>
            ))}
          </div>
          <Button variant="ghost" size="sm" className="ml-auto md:order-last" onClick={() => setRef(new Date())}>Hoje</Button>
          <Button variant="ghost" size="icon" className="md:order-last" onClick={() => setInfoOpen((v) => !v)} aria-label="Informações do expediente" aria-expanded={infoOpen}><Info /></Button>
          </div>
          <div className="flex items-center gap-1 rounded-md border bg-card md:border-0 md:bg-transparent">
          <Button variant="ghost" size="icon" onClick={() => navegar(-1)} aria-label="Anterior"><ChevronLeft /></Button>
          <span className="flex-1 text-center md:min-w-52 md:flex-none text-sm font-semibold">{titulo}</span>
          <Button variant="ghost" size="icon" onClick={() => navegar(1)} aria-label="Próximo"><ChevronRight /></Button>
          </div>
          </div>

          <div className="relative md:ml-auto">
            <Search className="absolute left-2 top-2.5 size-4 text-muted-foreground" />
            <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar nome ou CPF" className="w-full pl-8 md:w-56" />
          </div>
          <select value={funcao} onChange={(e) => setFuncao(e.target.value)} className="h-9 rounded-md border bg-card px-2 text-sm">
            <option value="">Todas as funções</option>
            {funcoes.map((f) => <option key={f}>{f}</option>)}
          </select>
          <label className="flex items-center gap-1 text-sm text-muted-foreground">
            <input type="checkbox" checked={mostrarInativos} onChange={(e) => setMostrarInativos(e.target.checked)} /> Desligados
          </label>
        </div>

        {infoOpen && <p className="rounded-md border bg-card p-3 text-xs text-muted-foreground">
          Expediente 07:00–17:00 de segunda a quinta, sexta até 16:00 e sábado até 12:00. Após o expediente: extra de 50%. Domingos e feriados: todas as horas extras de 100%. Clique na célula para alternar: vazio → <b className="text-present">P</b> Presença → <b className="text-absent">F</b> Falta → <b className="text-justified">J</b> Justificada → vazio. Botão direito limpa. Duplo clique informa entrada e saída (ou o total de horas) do dia.
        </p>}

        <div className="flex md:hidden">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="w-full justify-between gap-2">
                <span className="flex items-center gap-2"><Columns3 /> Ver planilha</span>
                <span className="text-xs font-normal text-muted-foreground">
                  {visao.semanaInteira ? "Semana inteira" : "Só o dia de hoje"}
                  {visao.totais ? " · totais" : ""}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-72">
              <DropdownMenuLabel>Visualização no celular</DropdownMenuLabel>
              <DropdownMenuCheckboxItem
                checked={visao.semanaInteira}
                disabled={mensal}
                onCheckedChange={(v) => mudarVisao({ semanaInteira: v === true })}
              >
                Mostrar a semana inteira
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={visao.totais}
                onCheckedChange={(v) => mudarVisao({ totais: v === true })}
              >
                Mostrar P, F, J e as horas
              </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {mostrarTabela && (<div ref={tabelaScroll} className="overflow-auto rounded-md border bg-card">
          <table className={`w-full border-collapse text-sm ${nomeCurto ? "min-w-max md:min-w-0" : ""}`}>
            <thead className="sticky top-0 z-10 bg-muted">
              <tr>
                <th className="sticky left-0 z-20 md:min-w-60 border-b border-r bg-muted px-2 py-2 text-left">Nome</th>
                {!mensal && <th className="hidden md:table-cell border-b border-r px-2 text-left">CPF</th>}
                <th className="hidden md:table-cell border-b border-r px-2 text-left">Função</th>
                {dias.map((d) => {
                  const k = iso(d);
                  const fds = d.getDay() === 0 || d.getDay() === 6 || ehFeriado(d, jornada);
                  return (
                    <th
                      key={k}
                      ref={k === hoje ? colunaHoje : undefined}
                      aria-current={k === hoje ? "date" : undefined}
                      className={`${clsDia(k)} border-b border-r px-1 py-1 text-center text-xs ${fds ? "text-muted-foreground/60" : ""} ${k === hoje ? "bg-primary/15" : ""}`}
                    >
                      <div>{WD[d.getDay()]}</div>
                      <div className="font-mono">{String(d.getDate()).padStart(2, "0")}</div>
                      <button type="button" aria-label={`Observações do dia ${k}`} title="Observações do dia" className="inline-flex min-h-8 min-w-8 items-center justify-center rounded text-primary hover:bg-primary/10" onClick={() => setObservacaoAlvo({ data: k })}><MessageSquare className="h-3.5 w-3.5" /></button>
                      {k === hoje && <div className="text-[9px] font-bold text-primary">Hoje</div>}
                      {ehFeriado(d, jornada) ? <div className="text-[9px] text-primary">Feriado</div> : d.getDay() === 6 ? <div className="text-[9px] text-primary">50% após 12h</div> : d.getDay() === 0 && <div className="text-[9px] text-primary">Extra</div>}
                      {(() => {
                        if (fds || k > hoje) return null;
                        const faltam = cols.filter((c) => c.ativo && !marcas[`${c.id}|${k}`]).length;
                        return faltam > 0 ? (
                          <div className="mx-auto mt-0.5 w-fit rounded-full bg-absent px-1.5 text-[9px] font-bold leading-4 text-primary-foreground" title={`${faltam} colaborador(es) sem frequência registrada`}>
                            {faltam}
                          </div>
                        ) : null;
                      })()}
                    </th>
                  );
                })}
                <th className={`${clsTot(visao.totais)} border-b border-r px-2 text-present`}>P</th>
                <th className={`${clsTot(visao.totais)} border-b border-r px-2 text-absent`}>F</th>
                <th className={`${clsTot(visao.totais)} border-b border-r px-2 text-justified`}>J</th>
                <th className={`${clsTot(visao.totais)} min-w-16 border-b border-r px-2`}>H. Normais</th>
                <th className={`${clsTot(visao.totais)} sticky right-0 z-30 min-w-24 border-b border-l border-r bg-muted px-2 text-primary`}>H. Extras</th>
                <th className="hidden md:table-cell border-b px-2"></th>
              </tr>
            </thead>
            <tbody>
              {lista.map((c) => (
                <tr key={c.id} className={`hover:bg-accent/40 ${c.ativo ? "" : "opacity-50"}`}>
                  <td className="sticky left-0 border-b border-r bg-card px-2 py-1 font-medium">
                    <div className="flex items-center justify-between gap-1">
                      <button className={`min-w-0 text-left hover:text-primary hover:underline ${nomeCurto ? "block max-w-24 truncate" : ""}`} onClick={() => setFicha(c)}>{c.nome}</button>
                      <Button variant="ghost" size="icon" className="size-8 shrink-0 md:hidden" onClick={() => alternarVinculo(c)} aria-label={`${c.ativo ? "Desligar" : "Readmitir"} ${c.nome}`} title={c.ativo ? "Desligar colaborador" : "Readmitir colaborador"}>
                        {c.ativo ? <UserX /> : <UserCheck />}
                      </Button>
                    </div>
                    {mensal && <div className="font-mono text-[11px] text-muted-foreground">{fmtCpf(c.cpf)}</div>}
                  </td>
                  {!mensal && <td className="hidden md:table-cell whitespace-nowrap border-b border-r px-2 font-mono text-xs">{fmtCpf(c.cpf)}</td>}
                  <td className="hidden md:table-cell whitespace-nowrap border-b border-r px-2 text-xs">{c.funcao}</td>
                  {dias.map((d) => {
                    const k = iso(d);
                    const v = marcas[`${c.id}|${k}`];
                    return (
                      <td key={k} className={`${clsDia(k)} border-b border-r p-0`}>
                        <button
                          disabled={!c.ativo}
                          onClick={(e) => e.detail === 1 && setMarca(c.id, k, NEXT[v ?? ""])}
                          onDoubleClick={() => (setMarca(c.id, k, PREV[v ?? ""]), setHoraEdit({ k: `${c.id}|${k}`, d, nome: c.nome }))}
                          onContextMenu={(e) => { e.preventDefault(); setMarca(c.id, k, undefined); }}
                          className={`min-h-8 w-full py-0.5 font-mono text-sm font-semibold ${mensal ? "min-w-7" : semanaAberta ? "min-w-8" : "min-w-14"} ${v ? CELL[v] : "hover:bg-accent"}`}
                        >
                          <div className="leading-none">{v ?? ""}</div>
                        </button>
                      </td>
                    );
                  })}
                  <td className={`${clsTot(visao.totais)} border-b border-r px-2 text-center font-mono text-present`}>{total(c.id, "P")}</td>
                  <td className={`${clsTot(visao.totais)} border-b border-r px-2 text-center font-mono text-absent`}>{total(c.id, "F")}</td>
                  <td className={`${clsTot(visao.totais)} border-b border-r px-2 text-center font-mono text-justified`}>{total(c.id, "J")}</td>
                  <td className={`${clsTot(visao.totais)} border-b border-r px-2 text-center font-mono`}>{fmtH(somaH(c.id))}</td>
                  <td className={`${clsTot(visao.totais)} sticky right-0 z-20 min-w-24 border-b border-l border-r bg-card px-2 text-center font-mono font-bold text-primary`}>{fmtH(somaE(c.id))}</td>
                  <td className="hidden md:table-cell whitespace-nowrap border-b px-1">
                    <Button variant="ghost" size="icon" className="size-7" onClick={() => setEdit(c)} aria-label="Editar"><Pencil /></Button>
                    <Button
                      variant="ghost" size="icon" className="size-7"
                      onClick={() => alternarVinculo(c)}
                      aria-label={c.ativo ? "Desligar" : "Readmitir"} title={c.ativo ? "Desligar" : "Readmitir"}
                    >
                      {c.ativo ? <UserX /> : <UserCheck />}
                    </Button>
                    {!c.ativo && <Button variant="ghost" size="icon" className="size-7 text-destructive" onClick={() => setRemover(c)} aria-label={`Excluir ${c.nome}`} title="Excluir colaborador desligado"><Trash2 /></Button>}
                  </td>
                </tr>
              ))}
              {lista.length === 0 && (
                <tr><td colSpan={dias.length + 10} className="p-6 text-center text-muted-foreground">Nenhum colaborador encontrado.</td></tr>
              )}
            </tbody>
            <tfoot className="bg-muted text-xs">
              {(["P", "F", "J"] as Status[]).map((s) => (
                <tr key={s}>
                  <td className="sticky left-0 border-r bg-muted px-2 py-1 font-semibold" colSpan={1}>
                    <span className={nomeCurto ? "block max-w-24 truncate" : ""}>Total {s === "P" ? "presenças" : s === "F" ? "faltas" : "justificadas"}</span>
                  </td>
                  <td className="hidden md:table-cell border-r" colSpan={mensal ? 1 : 2}></td>
                  {dias.map((d) => (
                    <td key={iso(d)} className={`${clsDia(iso(d))} border-r text-center font-mono`}>{totalDia(iso(d), s) || ""}</td>
                  ))}
                  <td className={clsTot(visao.totais)} colSpan={3}></td>
                  <td className={`${clsTot(visao.totais)} border-r text-center font-mono font-semibold`}>{s === "P" ? fmtH(totH) : ""}</td>
                  <td className={`${clsTot(visao.totais)} sticky right-0 z-20 min-w-24 border-l border-r bg-muted text-center font-mono font-bold text-primary`}>{s === "P" ? fmtH(totE) : ""}</td>
                  <td className="hidden md:table-cell"></td>
                </tr>
              ))}
            </tfoot>
          </table>
        </div>
      )}
        <p className="text-xs text-muted-foreground">{lista.length} colaborador(es) exibido(s) · {cols.filter((c) => c.ativo).length} ativo(s)</p>
      </main>

      <Dialog open={!!backupPronto} onOpenChange={(o) => { if (!o) setBackupPronto(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Backup completo pronto</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Inclui todos os colaboradores, ativos e desligados, registros de todos os períodos, entradas, saídas, horas manuais, feriados e salários. Guarde o arquivo em local seguro: ele contém CPFs e salários.</p>
          <DialogFooter><Button onClick={() => { if (backupPronto) baixarBackup(backupPronto); }}><Download /> Baixar JSON</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      {epiOpen && <EpiDialog colaboradores={cols} onClose={() => setEpiOpen(false)} />}
      {vtOpen && <VtDialog colaboradores={cols} onClose={() => setVtOpen(false)} />}
      {presencaManualOpen && <PresencaManualDialog colaboradores={lista} onClose={() => setPresencaManualOpen(false)} />}
      <Dialog open={!!backupPendente} onOpenChange={(o) => { if (!o && !ocupado) setBackupPendente(null); }}>
        <DialogContent onEscapeKeyDown={(e) => { if (ocupado) e.preventDefault(); }} onPointerDownOutside={(e) => { if (ocupado) e.preventDefault(); }}>
          <DialogHeader><DialogTitle>Restaurar backup completo?</DialogTitle></DialogHeader>
          <p className="break-all text-sm font-medium">{backupNome}</p>
          <p className="text-sm">{backupPendente?.cols.length ?? 0} colaboradores · {backupPendente ? contarRegistros(backupPendente) : 0} registros de frequência.</p>
          <p className="text-sm text-destructive">Todos os dados atuais serão substituídos, inclusive feriados e salários, em todos os aparelhos. Exporte um backup antes de continuar.</p>
          <DialogFooter><Button variant="outline" disabled={ocupado} onClick={() => setBackupPendente(null)}>Cancelar</Button><Button variant="destructive" disabled={ocupado} onClick={confirmarRestauracao}><Upload /> {ocupado ? "Restaurando…" : "Confirmar restauração"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <HorasDialog
        alvo={horaEdit}
        valor={horaEdit ? horas[horaEdit.k] : undefined}
        ponto={horaEdit ? pontos[horaEdit.k] : undefined}
        cfg={jornada}
        onClose={() => setHoraEdit(null)}
        onSave={(n, pt) => {
          if (!horaEdit) return;
          const k = horaEdit.k;
          setPontos((ps) => { const x = { ...ps }; if (pt) x[k] = pt; else delete x[k]; return x; });
          if (pt && !marcas[k]) setMarcas((m) => ({ ...m, [k]: "P" }));
          setHoras((h) => { const x = { ...h }; if (n === undefined) delete x[k]; else x[k] = n; return x; });
          if (n !== undefined && n > 0 && !marcas[k]) setMarcas((m) => ({ ...m, [k]: "P" }));
          setHoraEdit(null);
        }}
      />
      <FeriadosDialog open={cfgOpen} jornada={jornada} onClose={() => setCfgOpen(false)} onSave={(j) => { setJornada(j); setCfgOpen(false); }} />
      <PontoDialog
        open={pontoOpen}
        colaboradores={ordenarColaboradores(cols.filter((c) => c.ativo))}
        pontos={pontos}
        cfg={jornada}
        onClose={() => setPontoOpen(false)}
        onMarcar={(id, tipo) => {
          const now = new Date();
          const k = `${id}|${iso(now)}`;
          const min = now.getHours() * 60 + now.getMinutes();
          setPontos((ps) => ({ ...ps, [k]: { ...ps[k], [tipo]: min } }));
          setMarcas((m) => ({ ...m, [k]: "P" }));
        }}
      />
      <SalariosDialog open={salOpen} funcoes={funcoes} valor={salarios} onClose={() => setSalOpen(false)} onSave={(v) => { setSalarios(v); setSalOpen(false); }} />
      <ObservacoesDialog alvo={observacaoAlvo} onClose={() => setObservacaoAlvo(null)} />
      <FichaDialog onObservacoes={(c) => { setFicha(null); setObservacaoAlvo({ colaboradorId: c.id, nome: c.nome }); }} colab={ficha} periodo={titulo} r={ficha ? resumos.get(ficha.id) ?? null : null} recebimento={recebimento} onClose={() => setFicha(null)} onSalarios={() => { setFicha(null); setSalOpen(true); }} onEditar={(c) => { setFicha(null); setEdit(c); }} onExcluir={(c) => setRemover(c)} onAlternarVinculo={alternarVinculo} />
      <Dialog open={!!remover} onOpenChange={(o) => !o && setRemover(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Excluir colaborador desligado?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground"><strong className="text-foreground">{remover?.nome}</strong> e todas as marcações de presença e horas dele serão apagados definitivamente. O histórico de entregas de EPI é mantido. Faça um backup antes se precisar guardar esses dados.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemover(null)}>Cancelar</Button>
            <Button variant="destructive" onClick={() => remover && excluirColab(remover)}><Trash2 /> Excluir</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ColabDialog colab={edit} funcoes={funcoes} onClose={() => setEdit(null)} onSave={salvar} />
    </div>
  );
}

function ColabDialog({ colab, funcoes, onClose, onSave }: { colab: Colaborador | null; funcoes: string[]; onClose: () => void; onSave: (c: Colaborador) => void }) {
  const [f, setF] = useState<Colaborador | null>(colab);
  useEffect(() => setF(colab), [colab]);
  if (!f) return null;
  const tipoRecebimento = f.tipoRecebimento ?? "quinzena";
  const valido = (f.salario == null || (Number.isFinite(f.salario) && f.salario >= 0)) && (tipoRecebimento !== "diaria" || (f.valorDiaria != null && Number.isFinite(f.valorDiaria) && f.valorDiaria > 0)) && f.nome.trim() && f.cpf.replace(/\D/g, "").length >= 9 && f.funcao.trim();
  return (
    <Dialog open={!!colab} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>{f.nome ? "Editar colaborador" : "Novo colaborador"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <label className="block text-sm">Nome<Input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></label>
          <label className="block text-sm">CPF<Input value={f.cpf} inputMode="numeric" onChange={(e) => setF({ ...f, cpf: e.target.value.replace(/\D/g, "").slice(0, 11) })} /></label>
          <label className="block text-sm">Chave Pix
            <Input maxLength={254} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória" value={f.chave_pix ?? ""} onChange={(e) => setF({ ...f, chave_pix: e.target.value })} />
          </label>
          <div className="flex items-center justify-between pt-2">
            <div className="space-y-0.5">
              <label className="text-sm font-medium">Recebe Hora Extra</label>
              <p className="text-xs text-muted-foreground">Determina se o colaborador tem direito ao cálculo de horas extras</p>
            </div>
            <input
              type="checkbox"
              checked={f.recebeExtra !== false}
              onChange={(e) => setF({ ...f, recebeExtra: e.target.checked })}
              className="h-4 w-4 rounded border-input accent-primary"
            />
          </div>
          <label className="block text-sm">Função
            <Input list="funcoes" value={f.funcao} onChange={(e) => setF({ ...f, funcao: e.target.value })} />
            <datalist id="funcoes">{funcoes.map((x) => <option key={x} value={x} />)}</datalist>
          </label>
          <label className="block text-sm">Tipo de recebimento
            <select value={tipoRecebimento} onChange={(e) => setF({ ...f, tipoRecebimento: e.target.value as "quinzena" | "diaria" })} className="w-full h-9 rounded-md border bg-card px-3 text-sm">
              <option value="quinzena">Quinzena</option>
              <option value="diaria">Diária</option>
            </select>
          </label>
          {tipoRecebimento === "diaria" && (
            <label className="block text-sm">Valor da diária (R$)
              <Input inputMode="decimal" placeholder="Ex: 150.00" value={f.valorDiaria ?? ""} onChange={(e) => { const v = e.target.value.replace(",", "."); setF({ ...f, valorDiaria: v.trim() === "" ? undefined : Number(v) }); }} />
            </label>
          )}
          <label className="block text-sm">Salário mensal próprio (R$)
            <Input inputMode="decimal" placeholder="Vazio = salário da função" value={f.salario ?? ""} onChange={(e) => { const v = e.target.value.replace(",", "."); setF({ ...f, salario: v.trim() === "" ? null : Number(v) }); }} />
            <span className="text-xs text-muted-foreground">Deixe vazio para usar o salário da função.</span>
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={!valido} onClick={() => onSave({ ...f, nome: f.nome.trim(), funcao: f.funcao.trim(), cpf: padCpf(f.cpf), chave_pix: f.chave_pix?.trim() || null, recebeExtra: f.recebeExtra ?? true, tipoRecebimento, valorDiaria: tipoRecebimento === "diaria" ? f.valorDiaria : undefined })}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const parseH = (t: string): number | undefined => {
  const v = t.trim();
  if (!v) return undefined;
  if (v.includes(":")) {
    const [h, m] = v.split(":");
    return Number(h) + Number(m || 0) / 60;
  }
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
};

const hm = (n?: number) => (n === undefined ? "--:--" : fmtH(n / 60));
const parseMin = (t: string) => { const h = parseH(t); return h === undefined ? undefined : Math.round(h * 60); };

function HorasDialog({ alvo, valor, ponto, cfg, onClose, onSave }: { alvo: { k: string; d: Date; nome: string } | null; valor: number | undefined; ponto: Ponto | undefined; cfg: Jornada; onClose: () => void; onSave: (n: number | undefined, p: Ponto | undefined) => void }) {
  const [t, setT] = useState("");
  const [e, setE] = useState("");
  const [s, setS] = useState("");
  useEffect(() => {
    setT(valor !== undefined ? fmtH(valor) : "");
    setE(ponto?.e !== undefined ? hm(ponto.e) : "");
    setS(ponto?.s !== undefined ? hm(ponto.s) : "");
  }, [alvo, valor, ponto]);
  const n = parseH(t);
  const pt: Ponto | undefined = e || s ? { e: parseMin(e), s: parseMin(s) } : undefined;
  const fim = alvo ? fimDia(alvo.d, cfg) : null;
  const calc = alvo ? calcPonto(pt, alvo.d, cfg) : null;
  const extra = alvo ? extrasDia(alvo.k, alvo.d, {}, n === undefined ? {} : { [alvo.k]: n }, cfg, pt ? { [alvo.k]: pt } : {}) : 0;
  const pontoInvalido = !!pt && pt.e !== undefined && pt.s !== undefined && !calc;
  const salvar = () => { if (!pontoInvalido) onSave(calc ? undefined : n, pt); };
  return (
    <Dialog open={!!alvo} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Entrada, saída e horas</DialogTitle></DialogHeader>
        {alvo && (
          <p className="text-sm text-muted-foreground">
            {alvo.nome} · {alvo.d.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" })} ·{" "}
            {fim === null ? "todas as horas contam como extra" : `expediente 07:00–${hm(fim)}`}
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">Entrada (check-in)<Input placeholder="07:00" value={e} onChange={(x) => setE(x.target.value)} /></label>
          <label className="block text-sm">Saída (check-out)<Input placeholder={fim ? hm(fim) : "17:00"} value={s} onChange={(x) => setS(x.target.value)} /></label>
        </div>
        {calc && <p className="text-sm">Horas: <b>{fmtH(calc.h)}</b> · Hora extra: <b className="text-primary">{fmtH(calc.e)}</b></p>}
        {!calc && (
          <>
            <label className="block text-sm">Ou informe só o total de horas (ex.: 10:30 ou 10,5)
              <Input value={t} onChange={(x) => setT(x.target.value)} onKeyDown={(x) => x.key === "Enter" && salvar()} />
            </label>
            {n !== undefined && <p className="text-sm">Hora extra no dia: <b className="text-primary">{fmtH(extra)}</b></p>}
          </>
        )}
        {pontoInvalido && <p role="alert" className="text-sm text-destructive">Informe uma saída posterior à entrada.</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onSave(undefined, undefined)}>Limpar horários</Button>
          <Button disabled={pontoInvalido} onClick={salvar}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PontoDialog({ open, colaboradores, pontos, cfg, onClose, onMarcar }: { open: boolean; colaboradores: Colaborador[]; pontos: Pontos; cfg: Jornada; onClose: () => void; onMarcar: (id: string, t: "e" | "s") => void }) {
  const [q, setQ] = useState("");
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => { if (!open) return; const t = setInterval(() => setAgora(new Date()), 15000); return () => clearInterval(t); }, [open]);
  const dia = iso(agora);
  const fim = fimDia(agora, cfg);
  const ql = q.trim().toLowerCase();
  const lista = colaboradores.filter((c) => !ql || c.nome.toLowerCase().includes(ql) || c.cpf.includes(ql.replace(/\D/g, "") || "x"));
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>Check-in / Check-out — {agora.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" })} {hm(agora.getHours() * 60 + agora.getMinutes())}</DialogTitle></DialogHeader>
        <p className="text-xs text-muted-foreground">
          {fim === null ? "Domingo ou feriado: todas as horas contam como extra de 100%." : `Expediente 07:00–${hm(fim)}; depois, extra de 50%. Entrada a partir de 06:45 e saída a partir de ${hm(fim - 15)} contam como horário normal, sem extra.`}
        </p>
        <Input placeholder="Buscar nome ou CPF" value={q} onChange={(x) => setQ(x.target.value)} />
        <div className="max-h-[55vh] divide-y overflow-auto rounded-md border">
          {lista.map((c) => {
            const p = pontos[`${c.id}|${dia}`];
            const r = calcPonto(p, agora, cfg);
            return (
              <div key={c.id} className="flex items-center gap-2 px-2 py-1.5 text-sm">
                <div className="mr-auto">
                  <div className="font-medium">{c.nome}</div>
                  <div className="font-mono text-xs text-muted-foreground">
                    {hm(p?.e)} → {hm(p?.s)}{r ? ` · ${fmtH(r.h)}h${r.e ? ` (+${fmtH(r.e)} extra)` : ""}` : ""}
                  </div>
                </div>
                <Button size="sm" variant={p?.e !== undefined ? "outline" : "default"} onClick={() => onMarcar(c.id, "e")}><LogIn /> Entrada</Button>
                <Button size="sm" variant="outline" disabled={p?.e === undefined} onClick={() => onMarcar(c.id, "s")}><LogOut /> Saída</Button>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function FeriadosDialog({ open, jornada, onClose, onSave }: { open: boolean; jornada: Jornada; onClose: () => void; onSave: (j: Jornada) => void }) {
  const [lista, setLista] = useState<string[]>([]);
  const [d, setD] = useState("");
  useEffect(() => setLista([...jornada.feriados].sort()), [open, jornada]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Feriados</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">Domingos e feriados: todas as horas são extras de 100%, inclusive quando o feriado cai no sábado. Nos demais sábados, horas normais até 12h e extras de 50% depois.</p>
        <div className="flex gap-2">
          <Input type="date" value={d} onChange={(e) => setD(e.target.value)} />
          <Button variant="outline" disabled={!d} onClick={() => { if (!lista.includes(d)) setLista([...lista, d].sort()); setD(""); }}><Plus /> Adicionar</Button>
        </div>
        <ul className="max-h-60 divide-y overflow-auto rounded-md border text-sm">
          {lista.length === 0 && <li className="p-3 text-muted-foreground">Nenhum feriado cadastrado.</li>}
          {lista.map((f) => (
            <li key={f} className="flex items-center justify-between px-3 py-1">
              {new Date(`${f}T12:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" })}
              <Button variant="ghost" size="sm" onClick={() => setLista(lista.filter((x) => x !== f))}>Remover</Button>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => onSave({ ...jornada, feriados: lista })}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SalariosDialog({ open, funcoes, valor, onClose, onSave }: { open: boolean; funcoes: string[]; valor: Salarios; onClose: () => void; onSave: (s: Salarios) => void }) {
  const [f, setF] = useState(valor);
  useEffect(() => { if (open) setF(valor); }, [open, valor]);
  const num = (v: string) => { const n = parseFloat(v.replace(/\./g, "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Salário mensal por função</DialogTitle></DialogHeader>
        <div className="space-y-2">
          {funcoes.map((fn) => (
            <label key={fn} className="flex items-center justify-between gap-3 text-sm">
              <span>{fn}</span>
              <Input className="w-36 text-right" inputMode="decimal" placeholder="0,00"
                defaultValue={f.porFuncao[fn] ? String(f.porFuncao[fn]).replace(".", ",") : ""}
                onChange={(e) => setF((x) => ({ ...x, porFuncao: { ...x.porFuncao, [fn]: num(e.target.value) } }))} />
            </label>
          ))}
          <div className="grid grid-cols-3 gap-2 border-t pt-3 text-xs">
            <label>Horas/mês (divisor)<Input type="number" value={f.divisor} onChange={(e) => setF({ ...f, divisor: Number(e.target.value) })} /></label>
            <label>Extra seg–sáb (%)<Input type="number" value={f.pct50} onChange={(e) => setF({ ...f, pct50: Number(e.target.value) })} /></label>
            <label>Extra dom/feriado (%)<Input type="number" value={f.pct100} onChange={(e) => setF({ ...f, pct100: Number(e.target.value) })} /></label>
          </div>
          <p className="text-xs text-muted-foreground">Valor da hora = salário ÷ horas/mês.</p>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => onSave(f)}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FichaDialog({ onObservacoes, colab, periodo, r, recebimento, onClose, onSalarios, onEditar, onExcluir, onAlternarVinculo }: { onObservacoes: (c: Colaborador) => void; colab: Colaborador | null; periodo: string; r: ReturnType<typeof resumo> | null; recebimento: ReturnType<typeof recebimentoColaborador> | null; onClose: () => void; onSalarios: () => void; onEditar: (c: Colaborador) => void; onExcluir: (c: Colaborador) => void; onAlternarVinculo: (c: Colaborador) => void }) {
  const pixInput = useRef<HTMLInputElement>(null);
  const copiarPix = async () => {
    const chave = colab?.chave_pix?.trim();
    if (!chave) return;
    try {
      await navigator.clipboard.writeText(chave);
      toast.success("Chave Pix copiada.");
    } catch {
      pixInput.current?.focus();
      pixInput.current?.select();
      toast.error("Não foi possível copiar automaticamente. Copie a chave selecionada.");
    }
  };
  const L = ({ a, b, c }: { a: string; b: string; c?: string }) => (
    <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 border-b py-1.5 text-sm"><span className="text-muted-foreground">{a}</span><span className="flex flex-wrap gap-x-3 font-mono">{b}{c && <span className="font-semibold">{c}</span>}</span></div>
  );
  return (
    <Dialog open={!!colab} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        {colab && r && (<>
          <DialogHeader><DialogTitle>{colab.nome}</DialogTitle></DialogHeader>
          <p className="text-xs text-muted-foreground">{fmtCpf(colab.cpf)} · {colab.funcao} · {periodo}</p>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">{colab.ativo ? "Ativo" : "Desligado"}</span>
            <Button variant="outline" size="sm" onClick={() => onObservacoes(colab)}><MessageSquare /> Observações</Button>
            <Button variant="outline" size="sm" onClick={() => onAlternarVinculo(colab)}>{colab.ativo ? <UserX /> : <UserCheck />}{colab.ativo ? "Desligar" : "Readmitir"}</Button>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="perfil-chave-pix" className="text-sm font-medium">Chave Pix</label>
            {colab.chave_pix ? (
              <div className="flex min-w-0 gap-2">
                <Input ref={pixInput} id="perfil-chave-pix" className="min-w-0 font-mono" value={colab.chave_pix} readOnly onFocus={(e) => e.currentTarget.select()} />
                <Button variant="outline" size="icon" className="shrink-0" aria-label="Copiar chave Pix" title="Copiar chave Pix" onClick={copiarPix}><Copy /></Button>
              </div>
            ) : <p className="text-sm text-muted-foreground">Não informada</p>}
          </div>
          <div className="flex items-center justify-between gap-3 border-y py-3 text-primary">
            <span className="font-semibold">Total de horas extras</span>
            <span className="font-mono text-2xl font-bold">{fmtH(r.e50 + r.e100)}</span>
          </div>
          <div>
            <L a="Presenças / Faltas / Justificadas" b={`${r.p} / ${r.f} / ${r.j}`} />
            <L a="Salário mensal da função" b={r.salario ? fmtR(r.salario) : "não informado"} />
            <L a="Valor da hora" b={fmtR(r.valorHora)} />
            <L a="Horas normais" b={fmtH(r.normais)} c={fmtR(r.vNormal)} />
            <L a={`Horas extras ${r.pct50}% (seg–sáb, após o expediente)`} b={fmtH(r.e50)} c={fmtR(r.v50)} />
            <L a={`Horas extras ${r.pct100}% (domingo e feriado)`} b={fmtH(r.e100)} c={fmtR(r.v100)} />
            <div className="pt-3">
              <div className="mb-1 text-sm font-semibold">Dias com hora extra</div>
              {r.extrasDias.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nenhuma hora extra no período.</p>
              ) : (
                <ul className="max-h-40 overflow-y-auto rounded border text-sm">
                  {[...r.extrasDias].sort((a, b) => a.data.localeCompare(b.data)).map((x) => (
                    <li key={x.data} className="flex justify-between gap-3 border-b px-2 py-1 last:border-b-0">
                      <span>{new Date(`${x.data}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" })}</span>
                      <span className="font-mono">{fmtH(x.horas)} <b className={x.domingoFeriado ? "text-absent" : "text-primary"}>{x.pct}%</b></span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {recebimento && <>
              <div className="flex justify-between pt-3 text-base font-bold"><span>Total a receber no período</span><span className="font-mono text-primary">{fmtR(recebimento.total)}</span></div>
              <p className="pt-1 text-xs text-muted-foreground">Quinzena {new Date(`${recebimento.inicio}T12:00:00`).toLocaleDateString("pt-BR")} a {new Date(`${recebimento.fim}T12:00:00`).toLocaleDateString("pt-BR")} · pagamento {new Date(`${recebimento.dataPagamento}T12:00:00`).toLocaleDateString("pt-BR")}</p>
            </>}
          </div>
          {!r.salario && <p className="text-xs text-absent">Informe o salário da função para calcular os valores.</p>}
          <DialogFooter className="flex-wrap gap-2">{colab && !colab.ativo && <Button variant="destructive" onClick={() => onExcluir(colab)}><Trash2 /> Excluir</Button>}{colab && <Button variant="outline" onClick={() => onEditar(colab)}><Pencil /> Editar colaborador / salário</Button>}<Button variant="outline" onClick={onSalarios}>Salários por função</Button><Button onClick={onClose}>Fechar</Button></DialogFooter>
        </>)}
      </DialogContent>
    </Dialog>
  );
}
