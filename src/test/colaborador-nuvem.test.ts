import { describe, expect, it } from "vitest";
import { colaboradorDaNuvem, colaboradorParaNuvem } from "@/lib/colaborador-nuvem";
import type { TablesInsert } from "@/integrations/supabase/types";

const colaborador = {
  id: "00000000-0000-4000-8000-000000000984",
  nome: "Teste Pix",
  cpf: "00000000984",
  funcao: "Teste",
  ativo: true,
};

describe("gravação de chave Pix", () => {
  it("envia somente campos existentes na tabela de colaboradores", () => {
    const row = colaboradorParaNuvem({ ...colaborador, chave_pix: "teste@example.com" });
    const validRow: TablesInsert<"colaboradores"> = row;
    expect(validRow.chave_pix).toBe("teste@example.com");
    expect(row).not.toHaveProperty("data_admissao");
  });

  it("preserva a chave Pix após gravação e leitura", () => {
    const row = colaboradorParaNuvem({ ...colaborador, chave_pix: "+5592999999999" });
    expect(colaboradorDaNuvem({ ...row, created_at: "", updated_at: "" }).chave_pix).toBe("+5592999999999");
  });

  it("permite remover uma chave Pix", () => {
    expect(colaboradorParaNuvem({ ...colaborador, chave_pix: "" }).chave_pix).toBeNull();
  });
});