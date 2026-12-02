import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Trash2, Plus, Pencil, RotateCw, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fmtH, fmtR, type Colaborador, type Horas, type Jornada, type Marcas, type Pontos, type Salarios } from "@/lib/frequencia";
import { calcularFolha, datasPagamento, proximoPagamento } from "@/lib/folha";
import { excluirAjusteFolha, listarAjustesFolha, excluirFechamento, listarFechamentos, salvarFechamento, type Fechamento } from "@/lib/folha-nuvem";
import type { AjusteFolha } from "@/lib/ajustes-folha";
import { AjusteFolhaForm } from "@/components/ajuste-folha-form";
import { FolhaPdfActions } from "@/components/folha-pdf-actions";
import { BuscaExtrasFolhaForm } from "@/components/busca-extras-folha-form";

const br = (s: string) => s.split("-").reverse().join("/");

type Props = { cols: Colaborador[]; marcas: Marcas; horas: Horas; jornada: Jornada; pontos: Pontos; salarios: Salarios };

export function FolhaPage({ cols, marcas, horas, jornada, pontos, salarios }: Props) {
  const [data, setData] = useState(() => proximoPagamento(new Date()));
  const [removerSemExtras, setRemoverSemExtras] = useState(true);
  const [hist, setHist] = useState<Fechamento[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [ver, setVer] = useState<Fechamento | null>(null);
  const [ajustes, setAjustes] = useState<AjusteFolha[]>([]);
  const [editando, setEditando] = useState<AjusteFolha | null | undefined>(undefined);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState("");
  const opcoes = useMemo(() => datasPagamento(new Date(), 6, 3), []);
  const colsFiltradas = useMemo(() => {
    if (!removerSemExtras) return cols;
    return cols.filter((c) => c.ativo);
  }, [cols, removerSemExtras]);
  const folha = useMemo(() => calcularFolha(data, colsFiltradas, marcas, horas, jornada, pontos, salarios, ajustes), [data, colsFiltradas, marcas, horas, jornada, pontos, salarios, ajustes]);
  const recarregar = async () => {
    setCarregando(true);
    setErroCarga("");
    try {
      const [h, a] = await Promise.all([listarFechamentos(), listarAjustesFolha()]);
      setHist(h); setAjustes(a);
    } catch (e) { setErroCarga((e as Error).message); throw e; }
    finally { setCarregando(false); }
  };
  useEffect(() => { void recarregar().catch(() => {}); }, []);
  const jaFechado = hist.find((f) => f.data_pagamento === data);
  const itens = ver ? ver.itens : folha.itens;
  const ajustesVisiveis = ver ? ver.itens.flatMap((i) => i.ajustes ?? []) : ajustes.filter((a) => a.data_pagamento === data);

  async function fechar() {
    if (carregando || erroCarga || editando !== undefined) return;
    setOcupado(true);
    try {
      await salvarFechamento({ data_pagamento: data, periodo_inicio: folha.inicio, periodo_fim: folha.fim, itens: folha.itens, total: folha.total });
      toast.success(`Folha de ${br(data)} fechada.`);
      await recarregar();
    } catch (e) { toast.error((e as Error).message); } finally { setOcupado(false); }
  }
  async function excluir(f: Fechamento) {
    if (!confirm(`Excluir o fechamento de ${br(f.data_pagamento)}?`)) return;
    try { await excluirFechamento(f.id); if (ver?.id === f.id) setVer(null); await recarregar(); } catch (e) { toast.error((e as Error).message); }
  }
  async function removerAjuste(a: AjusteFolha) {
    if (!a.id || !confirm(`Excluir o ajuste de ${a.colaborador_nome}, de ${br(a.periodo_inicio)} a ${br(a.periodo_fim)}?`)) return;
    setOcupado(true);
    try { await excluirAjusteFolha(a.id); await recarregar(); }
    catch (e) { toast.error((e as Error).message); }
    finally { setOcupado(false); }
  }

  return <div className="space-y-6">
      <div className="border-b pb-4">
        <p className="text-sm text-muted-foreground">Dia 20 paga de 01 a 15 · dia 05 paga de 16 ao fim do mês anterior · 50% do salário + horas extras do período</p>
      </div>
      {!ver && <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-sm font-medium">Data de pagamento
            <select aria-label="Data de pagamento" disabled={ocupado || editando !== undefined} className="block h-9 rounded-md border bg-background px-2 text-sm" value={data} onChange={(e) => setData(e.target.value)}>
              {opcoes.map((d) => <option key={d} value={d}>{br(d)}</option>)}
            </select>
          </label>
          <p className="text-sm text-muted-foreground">Período: {br(folha.inicio)} a {br(folha.fim)}{jaFechado && " · já fechada (fechar de novo substitui)"}</p>
        </div>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input type="checkbox" checked={removerSemExtras} onChange={(e) => setRemoverSemExtras(e.target.checked)} className="h-4 w-4 rounded border" />
          <span>Ocultar desligados e sem atividade</span>
        </label>
      </div>}
      {carregando && <p className="text-sm text-muted-foreground">Carregando fechamentos e ajustes…</p>}
      {erroCarga && <div role="alert" className="space-y-2 text-sm text-destructive"><p>{erroCarga}</p><Button variant="outline" onClick={() => void recarregar().catch(() => {})}><RotateCw />Tentar novamente</Button></div>}
      {ver && <div className="flex items-center justify-between text-sm"><span>Fechamento salvo de <b>{br(ver.data_pagamento)}</b> · período {br(ver.periodo_inicio)} a {br(ver.periodo_fim)}</span><Button size="sm" variant="outline" onClick={() => setVer(null)}>Voltar</Button></div>}
      {ver && <FolhaPdfActions key={`${ver.id}-${ver.created_at}`} fechamento={ver} />}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-sm">
          <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2">Colaborador</th><th className="text-right">Recebimento</th><th className="text-right">Tipo / Base</th><th className="text-right">Sábado</th><th className="text-right">Faltas</th><th className="text-right">Total</th></tr></thead>
          <tbody>{itens.map((i) => {
            const [gerandoIndiv, setGerandoIndiv] = useState(false);
            const tipoRec = i.tipoRecebimento === "diaria" ? "Diária" : "Quinzenal";
            return <tr key={i.colaborador_id} className="border-b">
              <td className="py-2"><div className="font-medium">{i.nome}</div><div className="text-xs text-muted-foreground">{i.funcao}</div></td>
              <td className="text-right text-muted-foreground capitalize">{tipoRec}</td>
              <td className="text-right">{i.base != null ? fmtR(i.base) : "—"}</td>
              <td className="text-right">
                {fmtH(i.horasSabado ?? 0)}
                <div className="text-xs text-muted-foreground">{fmtR((i.horasSabado ?? 0) * (i.valorHora ?? 0))}</div>
                {i.sabadosDias && i.sabadosDias.length > 0 && (
                  <div className="mt-0.5 text-[10px] text-muted-foreground">
                    {i.sabadosDias.map((s) => `${br(s.data)} (${fmtH(s.horas)})`).join(", ")}
                  </div>
                )}
              </td>
              <td className="text-right">
                {i.faltas}
                {(i.descontoFaltas ?? 0) > 0 && <div className="text-xs text-destructive">-{fmtR(i.descontoFaltas!)}</div>}
              </td>
              <td className="text-right font-semibold">
                <div className="flex items-center justify-end gap-2">
                  <span>{fmtR(i.total)}</span>
                  <Button
                    size="icon"
                    variant="ghost"
                    title="Baixar holerite individual em PDF"
                    aria-label={`Baixar holerite de ${i.nome}`}
                    disabled={gerandoIndiv}
                    onClick={async () => {
                      setGerandoIndiv(true);
                      try {
                        const fechamentoObj = ver ?? { id: "temp", data_pagamento: data, periodo_inicio: folha.inicio, periodo_fim: folha.fim, itens, total: folha.total, created_at: new Date().toISOString() };
                        const { criarPdfFolha, baixarPdfFolha } = await import("@/lib/folha-pdf");
                        const blob = await criarPdfFolha(fechamentoObj, i.colaborador_id);
                        const nomeSanitizado = (i.nome || "colaborador").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-");
                        const nomeArquivo = `pagamento-rjr-${fechamentoObj.data_pagamento}-${nomeSanitizado}.pdf`;
                        await baixarPdfFolha(blob, nomeArquivo);
                        toast.success(`Holerite de ${i.nome} gerado.`);
                      } catch (e) {
                        toast.error((e as Error).message || "Erro ao gerar holerite.");
                      } finally {
                        setGerandoIndiv(false);
                      }
                    }}
                  >
                    <FileText className="h-4 w-4" />
                  </Button>
                </div>
              </td>
            </tr>;
          })}</tbody>
          <tfoot><tr><td className="py-2 font-semibold" colSpan={6}>Total da folha</td><td className="text-right font-bold">{fmtR(ver ? ver.total : folha.total)}</td></tr></tfoot>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">Faltas geram desconto proporcional automático na base quinzenal.</p>
      <section className="space-y-3 border-t pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Ajustes de extras anteriores</h3>{!ver && <Button size="sm" variant="outline" disabled={ocupado || carregando || !!erroCarga || editando !== undefined} onClick={() => setEditando(null)}><Plus />Adicionar extras anteriores</Button>}</div>
        {!ver && <p className="text-xs text-muted-foreground">Busque as extras nos registros do intervalo. Valores já incluídos na folha, em ajustes ou em fechamentos não serão adicionados novamente.</p>}
        {!ver && jaFechado && <p className="text-xs text-muted-foreground">Os ajustes serão incluídos no fechamento salvo ao fechar novamente.</p>}
        {!ver && editando === null && <BuscaExtrasFolhaForm dataPagamento={data} cols={cols} jornada={jornada} salarios={salarios} onCancel={() => setEditando(undefined)} onSaved={async () => { await recarregar(); setEditando(undefined); }} />}
        {!ver && editando && <AjusteFolhaForm key={editando.id} dataPagamento={data} cols={cols} ajuste={editando} onCancel={() => setEditando(undefined)} onSaved={async () => { await recarregar(); setEditando(undefined); }} />}
        {ajustesVisiveis.length === 0 && <p className="text-sm text-muted-foreground">Nenhum ajuste de extras nesta folha.</p>}
        {ajustesVisiveis.map((a, idx) => <div key={a.id ?? idx} className="flex items-start gap-2 border-b pb-2 text-sm">
          <div className="min-w-0 flex-1"><div className="font-medium">{a.colaborador_nome}</div><div>{br(a.periodo_inicio)} a {br(a.periodo_fim)}</div><div>50%: {fmtH(a.horas50)} · 100%: {fmtH(a.horas100)}</div><p className="break-words text-xs text-muted-foreground">{a.motivo}</p></div>
          {!ver && <><Button size="icon" variant="ghost" title="Editar ajuste" aria-label={`Editar ajuste de ${a.colaborador_nome}`} disabled={ocupado || editando !== undefined} onClick={() => setEditando(a)}><Pencil /></Button><Button size="icon" variant="ghost" title="Excluir ajuste" aria-label={`Excluir ajuste de ${a.colaborador_nome}`} disabled={ocupado || editando !== undefined} onClick={() => removerAjuste(a)}><Trash2 /></Button></>}
        </div>)}
      </section>
      {!ver && <div className="flex justify-end border-t pt-4"><Button disabled={ocupado || carregando || !!erroCarga || editando !== undefined || folha.itens.length === 0} onClick={fechar}>{jaFechado ? "Fechar novamente" : "Fechar folha"}</Button></div>}
      <div className="space-y-2 border-t pt-3">
        <h3 className="text-sm font-semibold">Folhas fechadas</h3>
        {hist.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma folha fechada ainda.</p>}
        {hist.map((f) => <div key={f.id} className="flex items-center gap-2 text-sm">
          <Button variant="link" className="h-auto min-w-0 flex-1 justify-start whitespace-normal px-0 text-left" disabled={ocupado || editando !== undefined} onClick={() => setVer(f)}>Pagamento {br(f.data_pagamento)} · {br(f.periodo_inicio)} a {br(f.periodo_fim)}</Button>
          <span className="font-medium">{fmtR(Number(f.total))}</span>
          <Button size="icon" variant="ghost" aria-label="Excluir fechamento" onClick={() => excluir(f)}><Trash2 /></Button>
        </div>)}
      </div>
  </div>;
}
