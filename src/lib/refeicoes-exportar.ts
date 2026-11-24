import { filtrarRefeicoes, totalRefeicoes, PRECO_CAFE, PRECO_ALMOCO, type Refeicao } from "./refeicoes";
import { fmtR } from "./frequencia";

const dataBr = (data: string) => data.split("-").reverse().join("/");
const cabecalho = ["Data", "Cafés da manhã", "Valor café (R$)", "Almoços", "Valor almoço (R$)", "Total do dia (R$)"];

export function resumoExportacaoRefeicoes(registros: Refeicao[], inicio: string, fim: string) {
  if (inicio && fim && inicio > fim) throw new Error("Confira o período selecionado.");
  const linhas = filtrarRefeicoes(registros, inicio, fim);
  const periodo = inicio && fim ? `${dataBr(inicio)} a ${dataBr(fim)}` : inicio ? `A partir de ${dataBr(inicio)}` : fim ? `Até ${dataBr(fim)}` : "Todo o histórico";
  return { linhas, totais: totalRefeicoes(linhas), periodo, arquivo: `refeicoes-rjr-${inicio || "inicio"}-${fim || "fim"}` };
}

export async function criarExcelRefeicoes(registros: Refeicao[], inicio: string, fim: string): Promise<Blob> {
  const relatorio = resumoExportacaoRefeicoes(registros, inicio, fim);
  if (!relatorio.linhas.length) throw new Error("Nenhuma refeição registrada neste período.");
  const XLSX = await import("xlsx");
  const dinheiro = '"R$" #,##0.00;("R$" #,##0.00);"-"';
  const formula = (f: string, v: number, moeda = false) => ({ t: "n" as const, f, v, z: moeda ? dinheiro : '#,##0;(#,##0);"-"' });
  const rows = relatorio.linhas.map((r, i) => {
    const n = i + 8;
    const t = totalRefeicoes([r]);
    return [dataBr(r.data), r.cafes, formula(`B${n}*$B$4`, t.valorCafe, true), r.almocos, formula(`D${n}*$B$5`, t.valorAlmoco, true), formula(`C${n}+E${n}`, t.total, true)];
  });
  const ultimo = rows.length + 7;
  const t = relatorio.totais;
  const ws = XLSX.utils.aoa_to_sheet([
    ["RJR CONSTRUÇÃO NAVAL — HISTÓRICO DE REFEIÇÕES"],
    [`Período: ${relatorio.periodo}`], [],
    ["Café por pessoa (R$)", PRECO_CAFE], ["Almoço por pessoa (R$)", PRECO_ALMOCO], [],
    cabecalho, ...rows,
    ["TOTAL DO PERÍODO", formula(`SUM(B8:B${ultimo})`, t.cafes), formula(`SUM(C8:C${ultimo})`, t.valorCafe, true), formula(`SUM(D8:D${ultimo})`, t.almocos), formula(`SUM(E8:E${ultimo})`, t.valorAlmoco, true), formula(`SUM(F8:F${ultimo})`, t.total, true)],
    [], ["Preços: RJR Construção Naval, valores informados para o controle de refeições."],
  ]);
  ws["!cols"] = [{ wch: 28 }, { wch: 20 }, { wch: 23 }, { wch: 15 }, { wch: 23 }, { wch: 25 }];
  ws["!merges"] = [0, 1].map((r) => ({ s: { r, c: 0 }, e: { r, c: 5 } }));
  for (const celula of ["B4", "B5"]) { const c = ws[celula]; if (c) c.z = dinheiro; }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Refeições");
  return new Blob([XLSX.write(wb, { bookType: "xlsx", type: "array" })], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export async function criarPdfRefeicoes(registros: Refeicao[], inicio: string, fim: string): Promise<Blob> {
  const { linhas, totais, periodo } = resumoExportacaoRefeicoes(registros, inicio, fim);
  if (!linhas.length) throw new Error("Nenhuma refeição registrada neste período.");
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  autoTable(doc, {
    startY: 43, margin: { top: 43, bottom: 18, left: 14, right: 14 },
    head: [cabecalho],
    body: linhas.map((r) => { const t = totalRefeicoes([r]); return [dataBr(r.data), r.cafes, fmtR(t.valorCafe), r.almocos, fmtR(t.valorAlmoco), fmtR(t.total)]; }),
    foot: [["TOTAL DO PERÍODO", totais.cafes, fmtR(totais.valorCafe), totais.almocos, fmtR(totais.valorAlmoco), fmtR(totais.total)]],
    showFoot: "lastPage", theme: "grid", rowPageBreak: "avoid",
    styles: { fontSize: 10, cellPadding: 3, halign: "right", textColor: 0, lineColor: 160, lineWidth: 0.2 },
    headStyles: { fillColor: 235, textColor: 0, fontStyle: "bold" },
    footStyles: { fillColor: 235, textColor: 0, fontStyle: "bold" },
    columnStyles: { 0: { halign: "left", cellWidth: 45 } },
    didDrawPage: () => {
      doc.setFont("helvetica", "bold"); doc.setFontSize(15);
      doc.text("RJR CONSTRUÇÃO NAVAL", 14, 17);
      doc.setFontSize(12); doc.text("HISTÓRICO DE REFEIÇÕES", 14, 25);
      doc.setFont("helvetica", "normal"); doc.setFontSize(10);
      doc.text(`Período: ${periodo}`, 14, 33);
      doc.text(`Café por pessoa: ${fmtR(PRECO_CAFE)}   |   Almoço por pessoa: ${fmtR(PRECO_ALMOCO)}`, 14, 39);
    },
  });
  const paginas = doc.getNumberOfPages();
  for (let n = 1; n <= paginas; n++) {
    doc.setPage(n); doc.setFontSize(8);
    doc.text(`RJR Construção Naval · Refeições · ${n}/${paginas}`, 14, 201);
  }
  return doc.output("blob");
}

export async function baixarRelatorioRefeicoes(blob: Blob, arquivo: string) {
  const file = new File([blob], arquivo, { type: blob.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: "Histórico de refeições" }); return; }
    catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = arquivo;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}