import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, RotateCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AjusteFolhaForm } from "@/components/ajuste-folha-form";
import { FolhaPdfActions } from "@/components/folha-pdf-actions";
import type { AjusteFolha } from "@/lib/ajustes-folha";
import { excluirAjusteFolha, listarAjustesFolha, listarFechamentos, type Fechamento } from "@/lib/folha-nuvem";
import { recebimentoColaborador } from "@/lib/folha";
import { fmtH, fmtR, type Colaborador, type Horas, type Jornada, type Marcas, type Pontos, type Salarios } from "@/lib/frequencia";

const br = (s: string) => s.split("-").reverse().join("/");

type Props = {
  colab: Colaborador;
  referencia: Date;
  marcas: Marcas;
  horas: Horas;
  jornada: Jornada;
  pontos: Pontos;
  salarios: Salarios;
  onAbrirFolha: () => void;
};

export function FichaFolha({ colab, referencia, marcas, horas, jornada, pontos, salarios, onAbrirFolha }: Props) {
  const [ajustes, setAjustes] = useState<AjusteFolha[]>([]);
  const [fechamento, setFechamento] = useState<Fechamento | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [editando, setEditando] = useState<AjusteFolha | null | undefined>(undefined);
  const [ocupado, setOcupado] = useState(false);
  const tipoFolha = colab.tipoRecebimento === "diaria" ? "diaria" : "quinzenal";
  const recebimento = useMemo(
    () => recebimentoColaborador(referencia, colab, marcas, horas, jornada, pontos, salarios, ajustes),
    [referencia, colab, marcas, horas, jornada, pontos, salarios, ajustes],
  );

  const recarregar = useCallback(async () => {
    setCarregando(true);
    setErro("");
    try {
      const [todosAjustes, fechamentos] = await Promise.all([listarAjustesFolha(), listarFechamentos()]);
      setAjustes(todosAjustes.filter((a) => a.colaborador_id === colab.id));
      setFechamento(fechamentos.find((f) => f.data_pagamento === recebimento.dataPagamento && (f.tipo_folha ?? "quinzenal") === tipoFolha) ?? null);
    } catch (e) {
      setErro((e as Error).message || "Não foi possível carregar os dados da folha.");
      throw e;
    } finally {
      setCarregando(false);
    }
  }, [colab.id, recebimento.dataPagamento, tipoFolha]);

  useEffect(() => {
    setEditando(undefined);
    void recarregar().catch(() => {});
  }, [recarregar]);

  const ajustesQuinzena = ajustes.filter((a) => a.data_pagamento === recebimento.dataPagamento);
  const itemSalvo = fechamento?.itens.find((i) => i.colaborador_id === colab.id);

  async function removerAjuste(ajuste: AjusteFolha) {
    if (!ajuste.id || !confirm(`Excluir as extras anteriores de ${br(ajuste.periodo_inicio)} a ${br(ajuste.periodo_fim)}?`)) return;
    setOcupado(true);
    try {
      await excluirAjusteFolha(ajuste.id);
      await recarregar();
      toast.success("Ajuste de extras excluído.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  return <div className="space-y-4 border-t pt-3">
    <div>
      <div className="flex justify-between gap-3 text-base font-bold"><span>Total a receber no período</span><span className="font-mono text-primary">{fmtR(recebimento.total)}</span></div>
      <p className="pt-1 text-xs text-muted-foreground">Quinzena {br(recebimento.inicio)} a {br(recebimento.fim)} · pagamento {br(recebimento.dataPagamento)}</p>
    </div>

    {tipoFolha === "quinzenal" && <section className="space-y-3 border-t pt-3" aria-label="Extras anteriores nesta quinzena">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Extras anteriores nesta quinzena</h3>
        {colab.recebeExtra !== false && <Button size="sm" variant="outline" disabled={carregando || ocupado || !!erro || editando !== undefined} onClick={() => setEditando(null)}><Plus />Incluir extras</Button>}
      </div>
      <p className="text-xs text-muted-foreground">Os valores serão somados somente ao pagamento de {br(recebimento.dataPagamento)}, sem alterar as marcações de presença.</p>
      {colab.recebeExtra === false && <p className="text-xs text-muted-foreground">Este colaborador está marcado como “não recebe hora extra”.</p>}
      {editando !== undefined && <AjusteFolhaForm
        key={editando?.id ?? "novo"}
        dataPagamento={recebimento.dataPagamento}
        cols={[colab]}
        colaboradorId={colab.id}
        periodoInicial={{ inicio: "", fim: "" }}
        {...(editando ? { ajuste: editando } : {})}
        onCancel={() => setEditando(undefined)}
        onSaved={async () => { await recarregar(); setEditando(undefined); }}
      />}
      {!carregando && !ajustesQuinzena.length && <p className="text-sm text-muted-foreground">Nenhuma extra anterior incluída neste pagamento.</p>}
      {ajustesQuinzena.map((a) => <div key={a.id ?? `${a.periodo_inicio}-${a.periodo_fim}`} className="flex items-start gap-2 border-b pb-2 text-sm last:border-b-0">
        <div className="min-w-0 flex-1">
          <div>{br(a.periodo_inicio)} a {br(a.periodo_fim)}</div>
          <div>50%: {fmtH(a.horas50)} · 100%: {fmtH(a.horas100)}</div>
          <p className="break-words text-xs text-muted-foreground">{a.motivo}</p>
        </div>
        <Button size="icon" variant="ghost" aria-label="Editar extras anteriores" title="Editar extras anteriores" disabled={ocupado || editando !== undefined} onClick={() => setEditando(a)}><Pencil /></Button>
        <Button size="icon" variant="ghost" aria-label="Excluir extras anteriores" title="Excluir extras anteriores" disabled={ocupado || editando !== undefined} onClick={() => void removerAjuste(a)}><Trash2 /></Button>
      </div>)}
    </section>}

    <section className="space-y-2 border-t pt-3" aria-label="Demonstrativo individual">
      <h3 className="text-sm font-semibold">Demonstrativo individual</h3>
      {carregando && <p className="text-sm text-muted-foreground">Carregando ajustes e folha fechada…</p>}
      {erro && <div role="alert" className="space-y-2 text-sm text-destructive"><p>{erro}</p><Button size="sm" variant="outline" onClick={() => void recarregar().catch(() => {})}><RotateCw />Tentar novamente</Button></div>}
      {!carregando && !erro && fechamento && itemSalvo && <>
        <p className="text-xs text-muted-foreground">Folha fechada com pagamento em {br(fechamento.data_pagamento)}.</p>
        <FolhaPdfActions key={`${fechamento.id}-${fechamento.created_at}-${colab.id}`} fechamento={fechamento} colaboradorFixo={colab.id} />
        <p className="text-xs text-muted-foreground">Após incluir ou alterar extras, use “Fechar novamente” na página da folha para atualizar o demonstrativo salvo.</p>
        <Button size="sm" variant="outline" onClick={onAbrirFolha}>Revisar fechamento da folha</Button>
      </>}
      {!carregando && !erro && (!fechamento || !itemSalvo) && <>
        <p className="text-sm text-muted-foreground">{fechamento ? "Este colaborador ainda não consta no fechamento salvo. Feche a folha novamente para incluí-lo no demonstrativo." : "A folha desta quinzena ainda não foi fechada. Feche a folha para disponibilizar o demonstrativo aqui."}</p>
        <Button size="sm" variant="outline" onClick={onAbrirFolha}>Abrir fechamento da folha</Button>
      </>}
    </section>
  </div>;
}
