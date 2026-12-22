import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Trash2, Plus, Pencil, RotateCw, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fmtH, fmtR, type Colaborador, type Horas, type Jornada, type Marcas, type Pontos, type Salarios } from "@/lib/frequencia";
import { calcularFolha, datasPagamento, proximoPagamento, type TipoFolha } from "@/lib/folha";
import { excluirAjusteFolha, listarAjustesFolha, excluirFechamento, listarFechamentos, salvarFechamento, type Fechamento } from "@/lib/folha-nuvem";
import type { AjusteFolha } from "@/lib/ajustes-folha";
import { AjusteFolhaForm } from "@/components/ajuste-folha-form";
import { FolhaPdfActions } from "@/components/folha-pdf-actions";
import { criarPdfFolha, baixarPdfFolha, detalhesExtrasFolha } from "@/lib/folha-pdf";
import { BuscaExtrasFolhaForm } from "@/components/busca-extras-folha-form";

const br = (s: string) => s.split("-").reverse().join("/");

type Props = { cols: Colaborador[]; marcas: Marcas; horas: Horas; jornada: Jornada; pontos: Pontos; salarios: Salarios; tipoFolha: TipoFolha; funcao: string; onFuncaoChange: (funcao: string) => void };

export function FolhaPage({ cols, marcas, horas, jornada, pontos, salarios, tipoFolha, funcao, onFuncaoChange }: Props) {
  const diaria = tipoFolha === "diaria";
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
  const folhaTemp = useMemo(() => calcularFolha(data, cols, marcas, horas, jornada, pontos, salarios, ajustes, tipoFolha), [data, cols, marcas, horas, jornada, pontos, salarios, ajustes, tipoFolha]);
  const colsFiltradas = useMemo(() => {
    if (!removerSemExtras) return cols;
    return cols.filter((c) => c.ativo || (c.dataAdmissao && c.dataAdmissao <= folhaTemp.fim));
  }, [cols, removerSemExtras, folhaTemp.fim]);
  const folha = useMemo(() => calcularFolha(data, colsFiltradas, marcas, horas, jornada, pontos, salarios, ajustes, tipoFolha), [data, colsFiltradas, marcas, horas, jornada, pontos, salarios, ajustes, tipoFolha]);
  const recarregar = async () => {
    setCarregando(true);
    setErroCarga("");
    try {
      const [h, a] = await Promise.all([listarFechamentos(), listarAjustesFolha()]);
      setHist(h.filter((f) => (f.tipo_folha ?? "quinzenal") === tipoFolha)); setAjustes(a.filter((a) => cols.some((c) => c.id === a.colaborador_id)));
    } catch (e) { setErroCarga((e as Error).message); throw e; }
    finally { setCarregando(false); }
  };
  useEffect(() => { void recarregar().catch(() => {}); }, []);
  const jaFechado = hist.find((f) => f.data_pagamento === data);
  const itens = ver ? ver.itens : folha.itens;
  const funcoes = [...new Set([...itens.map((i) => i.funcao), ...(!ver ? cols.map((c) => c.funcao) : []), ...(funcao ? [funcao] : [])])].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const itensVisiveis = funcao ? itens.filter((i) => i.funcao === funcao) : itens;
  const ajustesDaFolha = ver ? ver.itens.flatMap((i) => i.ajustes ?? []) : ajustes.filter((a) => a.data_pagamento === data);
  const ajustesVisiveis = funcao ? ajustesDaFolha.filter((a) => (ver ? ver.itens : cols).some((c) => ("colaborador_id" in c ? c.colaborador_id : c.id) === a.colaborador_id && c.funcao === funcao)) : ajustesDaFolha;

  async function fechar() {
    if (carregando || erroCarga || editando !== undefined) return;
    setOcupado(true);
    try {
      await salvarFechamento({ data_pagamento: data, periodo_inicio: folha.inicio, periodo_fim: folha.fim, itens: folha.itens, total: folha.total, tipo_folha: tipoFolha });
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
        <p className="text-sm text-muted-foreground">{diaria ? "Diárias dos dias trabalhados no período · sábado trabalhado conta como uma diária inteira" : "Dia 20 paga de 01 a 15 · dia 05 paga de 16 ao fim do mês anterior · 50% do salário + horas extras do período"}</p>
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="space-y-1 text-sm font-medium">Filtrar por função
          <select aria-label="Filtrar por função" className="block h-9 w-full rounded-md border bg-background px-2 text-sm sm:w-64" value={funcao} onChange={(e) => onFuncaoChange(e.target.value)}>
            <option value="">Todas as funções</option>
            {funcoes.map((f) => <option key={f} value={f}>{f || "Sem função"}</option>)}
          </select>
        </label>
        <p className="text-sm text-muted-foreground">Exibindo {itensVisiveis.length} de {itens.length} colaboradores.</p>
      </div>
      {funcao && <p className="text-sm text-muted-foreground">Filtro apenas de visualização. O fechamento e o PDF completo continuam incluindo todas as funções. Total da função: <strong>{fmtR(itensVisiveis.reduce((total, i) => total + i.total, 0))}</strong>.</p>}
      {funcao && !itensVisiveis.length && <p role="status" className="text-sm text-muted-foreground">Nenhum colaborador desta função na folha exibida.</p>}
      {ver && <div className="space-y-4 rounded-lg border bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between text-sm">
          <span>Fechamento salvo de <b>{br(ver.data_pagamento)}</b> · período {br(ver.periodo_inicio)} a {br(ver.periodo_fim)}</span>
          <Button size="sm" variant="outline" onClick={() => setVer(null)}>Voltar</Button>
        </div>
        <FolhaPdfActions key={`${ver.id}-${ver.created_at}`} fechamento={ver} />
        <div className="space-y-6 pt-4 border-t">
          <h3 className="text-base font-bold">Demonstrativos de Pagamento (Holerites)</h3>
          {itensVisiveis.map((i) => (
            <div key={i.colaborador_id} className="rounded-lg border bg-background p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-bold text-base">{i.nome}</h4>
                  <p className="text-xs text-muted-foreground">Função: {i.funcao} {i.tipoRecebimento === "diaria" ? "· Diarista" : "· Quinzenal"}</p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Total a receber</div>
                    <div className="text-lg font-bold">{fmtR(i.total)}</div>
                  </div>
                  <Button size="sm" variant="outline" onClick={async () => {
                    const toastId = toast.loading(`Gerando PDF de ${i.nome}...`);
                    try {
                      const blob = await criarPdfFolha(ver, i.colaborador_id);
                      const nomeArq = `pagamento-rjr-${ver.data_pagamento}-${i.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-")}.pdf`;
                      await baixarPdfFolha(blob, nomeArq);
                      toast.dismiss(toastId);
                      toast.success(`PDF de ${i.nome} baixado com sucesso!`);
                    } catch (err) {
                      toast.dismiss(toastId);
                      toast.error((err as Error).message || "Erro ao baixar PDF individual.");
                    }
                  }}>
                    <FileText className="h-4 w-4 mr-1" /> Baixar Holerite PDF
                  </Button>
                </div>
              </div>
              {i.tipoRecebimento === "diaria" ? (
                <div className="text-sm space-y-1 text-muted-foreground">
                  <p>Dias trabalhados: <b>{i.diasTrabalhados ?? 0}</b> · Valor da diária: <b>{fmtR(i.valorDiaria ?? 0)}</b></p>
                  {i.diariasDias && i.diariasDias.length > 0 && (
                    <p className="text-xs">Datas: {i.diariasDias.map((d) => br(d.data)).join(", ")}</p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid gap-2 text-sm sm:grid-cols-2 md:grid-cols-4 bg-muted/30 p-3 rounded">
                    <div><span className="text-xs text-muted-foreground block">Base salarial</span><b>{fmtR(i.base)}</b></div>
                    <div><span className="text-xs text-muted-foreground block">Horas extras 50%</span><b>{fmtH(i.e50)} ({fmtR(i.v50)})</b></div>
                    <div><span className="text-xs text-muted-foreground block">Horas extras 100%</span><b>{fmtH(i.e100)} ({fmtR(i.v100)})</b></div>
                    <div><span className="text-xs text-muted-foreground block">Faltas / Descontos</span><b className="text-destructive">{i.faltas} {i.descontoFaltas ? `(-${fmtR(i.descontoFaltas)})` : ""}</b></div>
                  </div>
                  <div className="rounded border p-3 bg-card space-y-2 text-xs">
                    <div className="font-semibold text-foreground">Detalhamento das Extras por Data</div>
                    {detalhesExtrasFolha(i).length ? <div className="space-y-1">
                      {detalhesExtrasFolha(i).map((e, idx) => <div key={`${e.periodo}-${e.descricao}-${idx}`} className="flex flex-wrap justify-between gap-2 border-b pb-1 last:border-0">
                        <span><b>{e.periodo}</b> · {e.descricao} ({e.pct}%)</span>
                        <span>{fmtH(e.horas)} · <b>{fmtR(e.valor)}</b></span>
                      </div>)}
                    </div> : <p className="text-muted-foreground">Nenhuma hora extra registrada para este colaborador.</p>}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>}
      <div className="flex flex-wrap items-center gap-4 rounded-lg border bg-card p-4 shadow-sm">
        <div className="text-sm">
          <span className="text-muted-foreground">Total da folha:</span> <strong className="text-base">{fmtR(ver ? ver.total : folha.total)}</strong>
        </div>
        <div className="text-sm">
          <span className="text-muted-foreground">Total pendente:</span> <strong className="text-base text-destructive">{fmtR(itens.filter(i => !i.pago).reduce((acc, i) => acc + i.total, 0))}</strong>
        </div>
        <div className="text-sm">
          <span className="text-muted-foreground">Total pago:</span> <strong className="text-base text-green-600">{fmtR(itens.filter(i => i.pago).reduce((acc, i) => acc + i.total, 0))}</strong>
        </div>
      </div>

      {!diaria && (
        <div className="space-y-3 rounded-lg border bg-card p-4 shadow-sm">
          <h3 className="text-sm font-semibold">Cálculo de Extras por Função</h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[500px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-2">Função</th>
                  <th className="text-center">Colaboradores</th>
                  <th className="text-right">Horas Extras 50%</th>
                  <th className="text-right">Valor 50%</th>
                  <th className="text-right">Horas Extras 100%</th>
                  <th className="text-right">Valor 100%</th>
                  <th className="text-right">Total Extras</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(
                  itensVisiveis.reduce((acc, item) => {
                    const funcao = item.funcao || "Geral";
                    if (!acc[funcao]) {
                      acc[funcao] = { qtd: 0, e50: 0, v50: 0, e100: 0, v100: 0, total: 0 };
                    }
                    acc[funcao].qtd += 1;
                    acc[funcao].e50 += item.e50 || 0;
                    acc[funcao].v50 += item.v50 || 0;
                    acc[funcao].e100 += item.e100 || 0;
                    acc[funcao].v100 += item.v100 || 0;
                    acc[funcao].total += (item.v50 || 0) + (item.v100 || 0);
                    return acc;
                  }, {} as Record<string, { qtd: number; e50: number; v50: number; e100: number; v100: number; total: number }>)
                ).map(([funcao, dados]) => (
                  <tr key={funcao} className="border-b">
                    <td className="py-2 font-medium">{funcao}</td>
                    <td className="text-center text-muted-foreground">{dados.qtd}</td>
                    <td className="text-right">{fmtH(dados.e50)}</td>
                    <td className="text-right">{fmtR(dados.v50)}</td>
                    <td className="text-right">{fmtH(dados.e100)}</td>
                    <td className="text-right">{fmtR(dados.v100)}</td>
                    <td className="text-right font-semibold">{fmtR(dados.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-sm">
          <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2">Colaborador</th><th className="text-center">Status / Data Pag.</th><th className="text-right">{diaria ? "Dias trabalhados" : "Recebimento"}</th><th className="text-right">{diaria ? "Valor da diária" : "Tipo / Base"}</th><th className="text-right">{diaria ? "Datas trabalhadas" : "Sábado"}</th><th className="text-right">Faltas</th><th className="text-right">Total</th></tr></thead>
          <tbody>{itensVisiveis.map((i) => {
            const tipoRec = i.tipoRecebimento === "diaria" ? "Diária" : "Quinzenal";
            return <tr key={i.colaborador_id} className="border-b">
              <td className="py-2"><div className="font-medium">{i.nome}</div><div className="text-xs text-muted-foreground">{i.funcao}</div></td>
              <td className="text-center">
                <div className="flex flex-col items-center gap-1">
                  <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!i.pago}
                      onChange={async (e) => {
                        const pago = e.target.checked;
                        const dataPagamentoRegistro = pago ? (i.dataPagamentoRegistro || new Date().toISOString().slice(0, 10)) : undefined;
                        const novosItens = itens.map((it) => {
                          if (it.colaborador_id !== i.colaborador_id) return it;
                          const { dataPagamentoRegistro: _anterior, ...restante } = it;
                          return { ...restante, pago, ...(dataPagamentoRegistro ? { dataPagamentoRegistro } : {}) };
                        });
                        if (ver) {
                          const novoVer = { ...ver, itens: novosItens };
                          setVer(novoVer);
                          try {
                            await salvarFechamento({ data_pagamento: novoVer.data_pagamento, periodo_inicio: novoVer.periodo_inicio, periodo_fim: novoVer.periodo_fim, itens: novosItens, total: novoVer.total, tipo_folha: tipoFolha });
                            toast.success("Status de pagamento atualizado.");
                            await recarregar();
                          } catch (err) {
                            toast.error((err as Error).message);
                          }
                        }
                      }}
                      className="h-4 w-4 rounded border"
                    />
                    <span className={i.pago ? "font-semibold text-green-600" : "text-muted-foreground"}>{i.pago ? "Pago" : "Pendente"}</span>
                  </label>
                  {i.pago && (
                    <input
                      type="date"
                      aria-label="Data do pagamento"
                      value={i.dataPagamentoRegistro || new Date().toISOString().split("T")[0]}
                      onChange={async (e) => {
                        const dataPagamentoRegistro = e.target.value;
                        const novosItens = itens.map((it) => it.colaborador_id === i.colaborador_id ? { ...it, dataPagamentoRegistro } : it);
                        if (ver) {
                          const novoVer = { ...ver, itens: novosItens };
                          setVer(novoVer);
                          try {
                            await salvarFechamento({ data_pagamento: novoVer.data_pagamento, periodo_inicio: novoVer.periodo_inicio, periodo_fim: novoVer.periodo_fim, itens: novosItens, total: novoVer.total, tipo_folha: tipoFolha });
                            await recarregar();
                          } catch (err) {
                            toast.error((err as Error).message);
                          }
                        }
                      }}
                      className="h-7 rounded border bg-background px-1 text-xs"
                    />
                  )}
                </div>
              </td>
              <td className="text-right text-muted-foreground capitalize">{diaria ? i.diasTrabalhados ?? "—" : tipoRec}</td>
              <td className="text-right">{fmtR(diaria ? i.valorDiaria ?? 0 : i.base)}</td>
              <td className="text-right">
                {diaria ? <div className="max-w-64 ml-auto text-xs text-muted-foreground">{i.diariasDias?.map((d) => br(d.data)).join(", ") || "—"}</div> : <>
                  {fmtH(i.horasSabado ?? 0)}
                  <div className="text-xs text-muted-foreground">{fmtR((i.horasSabado ?? 0) * (i.valorHora ?? 0))}</div>
                  {i.sabadosDias && i.sabadosDias.length > 0 && <div className="mt-0.5 text-[10px] text-muted-foreground">{i.sabadosDias.map((s) => `${br(s.data)} (${fmtH(s.horas)})`).join(", ")}</div>}
                </>}
              </td>
              <td className="text-right">
                {i.faltas}
                {(i.descontoFaltas ?? 0) > 0 && <div className="text-xs text-destructive">-{fmtR(i.descontoFaltas ?? 0)}</div>}
              </td>
              <td className="text-right font-semibold">
                <div className="flex items-center justify-end gap-2">
                  {fmtR(i.total)}
                  <Button size="icon" variant="ghost" title={`Baixar PDF de ${i.nome}`} aria-label={`Baixar PDF de ${i.nome}`} onClick={async () => {
                    const toastId = toast.loading(`Gerando PDF de ${i.nome}...`);
                    try {
                      const dadosFechamento = ver ?? {
                        id: "nao-fechado",
                        data_pagamento: data,
                        periodo_inicio: folha.inicio,
                        periodo_fim: folha.fim,
                        itens: folha.itens,
                        total: folha.total,
                        created_at: new Date().toISOString(),
                        tipo_folha: tipoFolha
                      };
                      const blob = await criarPdfFolha(dadosFechamento, i.colaborador_id);
                      const nomeArq = `pagamento-rjr-${data}-${i.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-")}.pdf`;
                      await baixarPdfFolha(blob, nomeArq);
                      toast.dismiss(toastId);
                      toast.success(`PDF de ${i.nome} baixado!`);
                    } catch (err) {
                      toast.dismiss(toastId);
                      toast.error((err as Error).message || "Erro ao baixar PDF.");
                    }
                  }}>
                    <FileText className="h-4 w-4" />
                  </Button>
                </div>
              </td>
            </tr>;
          })}</tbody>
          <tfoot><tr><td className="py-2 font-semibold" colSpan={5}>Total da folha</td><td className="text-right font-bold">{fmtR(ver ? ver.total : folha.total)}</td></tr></tfoot>
        </table>
      </div>
      {!diaria && <p className="text-xs text-muted-foreground">Cada falta desconta uma diária: salário mensal da função ÷ 30. Sem salário cadastrado para a função, usa-se o salário do colaborador. Folhas já fechadas mantêm os valores salvos.</p>}
      {diaria && !itens.length && <p className="text-sm text-muted-foreground">Nenhuma diária a pagar neste período.</p>}
      {diaria && cols.some((c) => c.ativo && !(c.valorDiaria && c.valorDiaria > 0)) && <p role="alert" className="text-sm text-destructive">Informe o valor da diária no cadastro dos diaristas para calcular seus pagamentos.</p>}
      {!diaria && <section className="space-y-3 border-t pt-3">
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
      </section>}
      {!ver && <div className="flex justify-end border-t pt-4"><Button disabled={ocupado || carregando || !!erroCarga || editando !== undefined || folha.itens.length === 0} onClick={fechar}>{jaFechado ? "Fechar novamente" : "Fechar folha"}</Button></div>}
      <div className="space-y-3 border-t pt-4">
        <h3 className="text-sm font-semibold">Folhas fechadas e Holerites</h3>
        {hist.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma folha fechada ainda.</p>}
        {hist.map((f) => <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-3 text-sm bg-card">
          <Button variant="link" className="h-auto min-w-0 flex-1 justify-start whitespace-normal px-0 text-left font-medium" disabled={ocupado || editando !== undefined} onClick={() => setVer(f)}>Pagamento {br(f.data_pagamento)} · {br(f.periodo_inicio)} a {br(f.periodo_fim)}</Button>
          <span className="font-semibold">{fmtR(Number(f.total))}</span>
          <div className="flex items-center gap-1">
            <Button size="sm" variant="outline" disabled={ocupado || editando !== undefined} onClick={() => setVer(f)}>Ver holerites / PDF</Button>
            <Button size="icon" variant="ghost" aria-label="Excluir fechamento" onClick={() => excluir(f)}><Trash2 /></Button>
          </div>
        </div>)}
      </div>
  </div>;
}
