import { supabase } from "@/integrations/supabase/client";
import { z } from "zod";

export type Observacao = { id: string; data: string; colaborador_id: string | null; texto: string };

const novaSchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  colaborador_id: z.string().uuid().nullable(),
  texto: z.string().trim().min(1, "Escreva a observação.").max(2000, "Máximo de 2000 caracteres."),
});

const CAMPOS = "id,data,colaborador_id,texto";

/** Anotações de um dia (sem colaborador) ou de um colaborador, mais recentes primeiro. Paginado. */
export async function listarObservacoes(filtro: { data?: string; colaboradorId?: string }): Promise<Observacao[]> {
  const out: Observacao[] = [];
  for (let offset = 0; ; offset += 500) {
    let q = supabase.from("observacoes").select(CAMPOS);
    if (filtro.colaboradorId) q = q.eq("colaborador_id", filtro.colaboradorId);
    else q = q.is("colaborador_id", null);
    if (filtro.data) q = q.eq("data", filtro.data);
    const { data, error } = await q.order("data", { ascending: false }).order("created_at", { ascending: false }).range(offset, offset + 499);
    if (error) throw new Error("Não foi possível carregar as observações.");
    out.push(...(data ?? []));
    if (!data || data.length < 500) break;
  }
  return out;
}

/** Datas que têm observação do dia, para o indicador no cabeçalho. */
export async function datasComObservacao(inicio: string, fim: string): Promise<Set<string>> {
  const { data, error } = await supabase.from("observacoes").select("data").is("colaborador_id", null).gte("data", inicio).lte("data", fim).limit(1000);
  if (error) return new Set();
  return new Set((data ?? []).map((r) => r.data));
}

export async function salvarObservacao(input: unknown, id?: string) {
  const v = novaSchema.parse(input);
  const r = id
    ? await supabase.from("observacoes").update({ texto: v.texto, data: v.data }).eq("id", id)
    : await supabase.from("observacoes").insert(v);
  if (r.error) throw new Error("Não foi possível salvar a observação.");
}

export async function excluirObservacao(id: string) {
  const { error } = await supabase.from("observacoes").delete().eq("id", z.string().uuid().parse(id));
  if (error) throw new Error("Não foi possível excluir a observação.");
}
