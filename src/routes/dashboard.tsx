import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowLeft, RotateCw } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { carregar } from "@/lib/nuvem";
import { calcularDashboard } from "@/lib/dashboard";
import { fmtH, fmtR, iso } from "@/lib/frequencia";
import logo from "@/assets/rjr-logo-oficial.png.asset.json";

const q = queryOptions({ queryKey: ["frequencia-dashboard"], queryFn: carregar, staleTime: 0, retry: 2 });

export const Route = createFileRoute("/dashboard")({
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(q),
  head: () => ({ meta: [
    { title: "Dashboard de gestão — RJR Construção Naval" },
    { name: "description", content: "Absenteísmo, presenças, horas extras e custos dos colaboradores da RJR Construção Naval." },
    { property: "og:title", content: "Dashboard de gestão — RJR Construção Naval" },
    { property: "og:description", content: "Indicadores de frequência e horas extras por período." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  pendingComponent: () => <main className="p-6 text-muted-foreground">Carregando dashboard…</main>,
  errorComponent: Erro,
  component: Dashboard,
});

function Erro({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return <main className="mx-auto max-w-xl space-y-4 p-6"><h1 className="text-xl font-bold">Dashboard indisponível</h1>
    <p role="alert">Não foi possível carregar os dados. Tente novamente.</p>
    <Button onClick={() => { void router.invalidate(); reset(); }}><RotateCw />Tentar novamente</Button></main>;
}

const pct = (n: number) => `${(n * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const parse = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y ?? 2000, (m ?? 1) - 1, d ?? 1); };

function Dashboard() {
  const { data } = useSuspenseQuery(q);
  const hoje = new Date();
  const [ini, setIni] = useState(iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)));
  const [fim, setFim] = useState(iso(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0)));
  const valido = ini && fim && ini <= fim;
  const d = useMemo(() => valido ? calcularDashboard(data.cols, data.marcas, data.horas, data.jornada, data.pontos, data.salarios, parse(ini), parse(fim)) : null, [data, ini, fim, valido]);
  const faltosos = d ? [...d.linhas].filter((l) => l.faltas + l.justificadas > 0).sort((a, b) => b.absenteismo - a.absenteismo).slice(0, 10) : [];
  const extras = d ? [...d.linhas].filter((l) => l.e50 + l.e100 > 0).sort((a, b) => b.e50 + b.e100 - (a.e50 + a.e100)).slice(0, 10) : [];
  const kpis = d ? [
    ["Colaboradores ativos", String(d.ativos), `${d.desligados} desligados`],
    ["Absenteísmo", pct(d.absenteismo), `${d.faltas} faltas · ${d.justificadas} justificadas`],
    ["Taxa de presença", pct(d.previstos ? d.presencas / d.previstos : 0), `${d.presencas} de ${d.previstos} dias previstos`],
    ["Dias sem marcação", String(d.semMarca), `${d.diasUteis} dias úteis até hoje`],
    ["Horas normais", fmtH(d.normais), "no período"],
    ["Horas extras 50%", fmtH(d.e50), "semana e sábado após 12h"],
    ["Horas extras 100%", fmtH(d.e100), "domingos e feriados"],
    ["Custo das extras", fmtR(d.custoExtras), "valor estimado"],
  ] : [];
  return <main className="mx-auto max-w-7xl space-y-6 p-4 md:p-6">
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
      <div className="flex min-w-0 items-center gap-3"><img src={logo.url} alt="RJR Construção Naval" className="h-9 w-auto shrink-0 md:h-11" /><h1 className="truncate text-lg font-bold md:text-2xl">Dashboard de gestão</h1></div>
      <Button variant="outline" size="sm" asChild><Link to="/"><ArrowLeft />Frequência</Link></Button>
    </header>
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <label className="text-sm">Início<Input type="date" value={ini} onChange={(e) => setIni(e.target.value)} /></label>
      <label className="text-sm">Fim<Input type="date" value={fim} onChange={(e) => setFim(e.target.value)} /></label>
      {!valido && <p role="alert" className="text-sm text-destructive">Informe um período válido.</p>}
    </div>
    {d && <>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map(([t, v, s]) => <Card key={t}><CardHeader className="pb-1"><CardTitle className="text-sm font-medium text-muted-foreground">{t}</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold">{v}</p><p className="text-xs text-muted-foreground">{s}</p></CardContent></Card>)}
      </section>
      <section className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle className="text-base">Faltas por dia útil</CardTitle></CardHeader><CardContent>
          <ChartContainer config={{ faltas: { label: "Faltas", color: "var(--destructive)" }, justificadas: { label: "Justificadas", color: "var(--primary)" } }} className="h-64 w-full">
            <BarChart data={d.porDia.map((x) => ({ ...x, dia: x.data.slice(8, 10) + "/" + x.data.slice(5, 7) }))}><CartesianGrid vertical={false} /><XAxis dataKey="dia" /><YAxis allowDecimals={false} width={28} />
              <ChartTooltip content={<ChartTooltipContent />} /><Bar dataKey="faltas" stackId="a" fill="var(--color-faltas)" /><Bar dataKey="justificadas" stackId="a" fill="var(--color-justificadas)" /></BarChart>
          </ChartContainer></CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">Colaboradores por função</CardTitle></CardHeader><CardContent className="space-y-2">
          {d.porFuncao.map((f) => <div key={f.funcao} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm">
            <div className="min-w-0"><p className="truncate">{f.funcao}</p><div className="h-2 rounded bg-muted"><div className="h-2 rounded bg-primary" style={{ width: `${(f.qtd / Math.max(1, d.ativos)) * 100}%` }} /></div></div><span className="font-semibold">{f.qtd}</span></div>)}
        </CardContent></Card>
      </section>
      <section className="grid gap-4 lg:grid-cols-2">
        <Ranking titulo="Maiores faltosos (absenteísmo)" vazio="Nenhuma falta no período." linhas={faltosos.map((l) => [l.col.nome, l.col.funcao, `${l.faltas} F · ${l.justificadas} J`, pct(l.absenteismo)])} />
        <Ranking titulo="Mais horas extras" vazio="Nenhuma hora extra no período." linhas={extras.map((l) => [l.col.nome, l.col.funcao, `${fmtH(l.e50)} (50%) · ${fmtH(l.e100)} (100%)`, fmtR(l.custoExtras)])} />
      </section>
    </>}
  </main>;
}

function Ranking({ titulo, vazio, linhas }: { titulo: string; vazio: string; linhas: string[][] }) {
  return <Card><CardHeader><CardTitle className="text-base">{titulo}</CardTitle></CardHeader><CardContent>
    {linhas.length === 0 ? <p className="text-sm text-muted-foreground">{vazio}</p> : <ol className="divide-y">
      {linhas.map(([n, f, det, v]) => <li key={n} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 py-2 text-sm"><div className="min-w-0"><p className="truncate font-medium">{n}</p><p className="truncate text-xs text-muted-foreground">{f} · {det}</p></div><span className="font-semibold">{v}</span></li>)}
    </ol>}</CardContent></Card>;
}
