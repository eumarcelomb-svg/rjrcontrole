import type { Database } from "@/integrations/supabase/types";
import { padCpf, type Colaborador } from "./frequencia";

type Linha = Database["public"]["Tables"]["colaboradores"]["Row"];

export function colaboradorDaNuvem(x: Linha): Colaborador {
  return { id: x.id, nome: x.nome, cpf: x.cpf, funcao: x.funcao, ativo: x.ativo,
    salario: x.salario, chave_pix: x.chave_pix, recebeExtra: x.recebe_extra,
    tipoRecebimento: x.tipo_recebimento === "diaria" ? "diaria" : "quinzena", valorDiaria: x.valor_diaria,
    dataAdmissao: (x as any).data_admissao ?? null };
}

export function colaboradorParaNuvem(c: Colaborador) {
  if (c.valorDiaria != null && (!Number.isFinite(c.valorDiaria) || c.valorDiaria < 0)) throw new Error("Informe um valor de diária válido.");
  return { id: c.id, nome: c.nome, cpf: padCpf(c.cpf), funcao: c.funcao, ativo: c.ativo,
    salario: c.salario ?? null, chave_pix: c.chave_pix?.trim() || null, recebe_extra: c.recebeExtra ?? true,
    tipo_recebimento: c.tipoRecebimento ?? "quinzena", valor_diaria: c.valorDiaria ?? null,
    data_admissao: c.dataAdmissao || null };
}