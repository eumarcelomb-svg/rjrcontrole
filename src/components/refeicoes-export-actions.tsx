import { useState } from "react";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { baixarRelatorioRefeicoes, criarExcelRefeicoes, criarPdfRefeicoes, resumoExportacaoRefeicoes } from "@/lib/refeicoes-exportar";
import type { Refeicao } from "@/lib/refeicoes";

export function RefeicoesExportActions({ registros, inicio, fim, disabled }: { registros: Refeicao[]; inicio: string; fim: string; disabled: boolean }) {
  const [arquivos, setArquivos] = useState<Partial<Record<"xlsx" | "pdf", Blob>>>({});
  const [gerando, setGerando] = useState<"xlsx" | "pdf" | null>(null);
  async function gerar(tipo: "xlsx" | "pdf") {
    setGerando(tipo);
    try {
      const blob = await (tipo === "xlsx" ? criarExcelRefeicoes : criarPdfRefeicoes)(registros, inicio, fim);
      setArquivos((atuais) => ({ ...atuais, [tipo]: blob }));
    } catch { toast.error("Não foi possível gerar o relatório de refeições. Tente novamente."); }
    finally { setGerando(null); }
  }
  return <div className="flex flex-wrap gap-2" aria-label="Exportar refeições">
    {(["xlsx", "pdf"] as const).map((tipo) => {
      const blob = arquivos[tipo];
      const nome = tipo === "xlsx" ? "Excel" : "PDF";
      return <Button key={tipo} variant="outline" disabled={disabled || gerando !== null} onClick={() => {
        if (blob) {
          const { arquivo } = resumoExportacaoRefeicoes(registros, inicio, fim);
          void baixarRelatorioRefeicoes(blob, `${arquivo}.${tipo}`).catch(() => toast.error("Não foi possível baixar o relatório."));
        } else { void gerar(tipo); }
      }}>{blob ? <Download /> : tipo === "xlsx" ? <FileSpreadsheet /> : <FileText />}{gerando === tipo ? `Gerando ${nome}…` : `${blob ? "Baixar" : "Gerar"} ${nome}`}</Button>;
    })}
  </div>;
}