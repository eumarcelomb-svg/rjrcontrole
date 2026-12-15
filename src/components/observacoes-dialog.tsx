import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { excluirObservacao, listarObservacoes, salvarObservacao, type Observacao } from "@/lib/observacoes";

const fmt = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });
const hojeIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** alvo: { data } para anotações do dia, ou { colaboradorId, nome } para anotações do colaborador. */
export function ObservacoesDialog({ alvo, onClose, onChange }: { alvo: { data?: string; colaboradorId?: string; nome?: string } | null; onClose: () => void; onChange?: () => void }) {
  const [lista, setLista] = useState<Observacao[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [texto, setTexto] = useState("");
  const [data, setData] = useState(hojeIso());
  const [editando, setEditando] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const recarregar = async () => {
    if (!alvo) return;
    setCarregando(true);
    try { setLista(await listarObservacoes(alvo)); } catch (e) { toast.error((e as Error).message); } finally { setCarregando(false); }
  };
  useEffect(() => {
    setTexto(""); setEditando(null); setData(alvo?.data ?? hojeIso()); setLista([]);
    if (alvo) void recarregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alvo?.data, alvo?.colaboradorId]);

  const salvar = async () => {
    if (!alvo) return;
    setSalvando(true);
    try {
      await salvarObservacao({ data: alvo.data ?? data, colaborador_id: alvo.colaboradorId ?? null, texto }, editando ?? undefined);
      setTexto(""); setEditando(null);
      await recarregar(); onChange?.();
      toast.success("Observação salva.");
    } catch (e) { toast.error(e instanceof Error && !("issues" in e) ? e.message : "Escreva a observação (até 2000 caracteres)."); }
    finally { setSalvando(false); }
  };
  const excluir = async (o: Observacao) => {
    if (!confirm("Excluir esta observação?")) return;
    try { await excluirObservacao(o.id); await recarregar(); onChange?.(); } catch (e) { toast.error((e as Error).message); }
  };

  const titulo = alvo?.colaboradorId ? `Observações — ${alvo.nome ?? "colaborador"}` : alvo?.data ? `Observações do dia ${fmt(alvo.data)}` : "Observações";
  return (
    <Dialog open={!!alvo} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>{titulo}</DialogTitle></DialogHeader>
        <div className="space-y-2">
          {alvo?.colaboradorId && (
            <div className="space-y-1">
              <label htmlFor="obs-data" className="text-sm font-medium">Data</label>
              <Input id="obs-data" type="date" value={data} onChange={(e) => setData(e.target.value)} />
            </div>
          )}
          <label htmlFor="obs-texto" className="text-sm font-medium">{editando ? "Editar observação" : "Nova observação"}</label>
          <textarea id="obs-texto" value={texto} maxLength={2000} onChange={(e) => setTexto(e.target.value)} rows={3} placeholder="Anote algo importante..." className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          <div className="flex justify-end gap-2">
            {editando && <Button variant="outline" onClick={() => { setEditando(null); setTexto(""); }}>Cancelar</Button>}
            <Button onClick={salvar} disabled={salvando || !texto.trim()}>{editando ? "Salvar alteração" : "Adicionar"}</Button>
          </div>
        </div>
        <div className="pt-2">
          {carregando ? <p className="text-sm text-muted-foreground">Carregando...</p> : lista.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma observação.</p> : (
            <ul className="divide-y rounded border text-sm">
              {lista.map((o) => (
                <li key={o.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 px-2 py-2">
                  <div className="min-w-0">
                    {alvo?.colaboradorId && <div className="text-xs text-muted-foreground">{fmt(o.data)}</div>}
                    <p className="whitespace-pre-wrap break-words">{o.texto}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button variant="ghost" size="icon" aria-label="Editar observação" onClick={() => { setEditando(o.id); setTexto(o.texto); setData(o.data); }}><Pencil /></Button>
                    <Button variant="ghost" size="icon" aria-label="Excluir observação" onClick={() => excluir(o)}><Trash2 /></Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
