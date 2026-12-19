import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { observacaoSchema } from "@/lib/observacoes";
const base = { data: "2026-12-14", colaborador_id: null };
describe("observações", () => {
  it("não aceita uma anotação vazia", () => {
    expect(observacaoSchema.safeParse({ ...base, texto: "   " }).success).toBe(false);
  });
  it("preserva a data e permite notas do dia ou de um colaborador", () => {
    expect(observacaoSchema.parse({ ...base, texto: "  Reunião no estaleiro  " })).toEqual({ ...base, texto: "Reunião no estaleiro" });
    const colaborador_id = "c5f00ad0-766f-4f78-9a5f-f33e7aac3650";
    expect(observacaoSchema.parse({ ...base, colaborador_id, texto: "Entregou documento" }).colaborador_id).toBe(colaborador_id);
  });
});
