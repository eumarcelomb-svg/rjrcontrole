import { ordenarColaboradores, type Colaborador } from "./frequencia";
import logoAsset from "@/assets/rjr-logo-oficial.png.asset.json";

async function carregarLogo(): Promise<{ src: string; w: number; h: number } | null> {
  try {
    const blob = await fetch(logoAsset.url).then((r) => r.blob());
    const src = await new Promise<string>((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result as string); fr.onerror = rej; fr.readAsDataURL(blob); });
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = src; });
    return { src, w: img.naturalWidth, h: img.naturalHeight };
  } catch { return null; }
}

export async function criarPresencaManual(colaboradores: Colaborador[], data: string): Promise<Blob> {
  if (!colaboradores.length) throw new Error("Nenhum colaborador selecionado.");
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const [ano, mes, dia] = data.split("-");
  const logo = await carregarLogo();
  autoTable(doc, {
    startY: 46,
    head: [["Nome", "Função", "Entrada", "Almoço", "Saída", "Assinatura do colaborador"]],
    body: ordenarColaboradores(colaboradores).map((c) => [c.nome, c.funcao, "", "", "", ""]),
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 3, minCellHeight: 14, textColor: 0, lineColor: 140, lineWidth: 0.2, valign: "middle" },
    headStyles: { fillColor: 235, textColor: 0, fontStyle: "bold" },
    columnStyles: { 0: { cellWidth: 50 }, 1: { cellWidth: 32 }, 2: { cellWidth: 18, halign: "center" }, 3: { cellWidth: 22, halign: "center" }, 4: { cellWidth: 18, halign: "center" }, 5: { cellWidth: 42 } },
    margin: { top: 46, bottom: 20, left: 14, right: 14 },
    rowPageBreak: "avoid",
    didDrawPage: () => {
      if (logo) {
        const h = 16, w = Math.min(60, (logo.w / logo.h) * h);
        doc.addImage(logo.src, "PNG", 14, 10, w, (w / logo.w) * logo.h, "logo", "FAST");
        const ww = 130, wh = (ww / logo.w) * logo.h;
        doc.saveGraphicsState();
        doc.setGState(new (doc as unknown as { GState: new (o: { opacity: number }) => never }).GState({ opacity: 0.07 }));
        doc.addImage(logo.src, "PNG", (210 - ww) / 2, (297 - wh) / 2, ww, wh, "logo", "FAST");
        doc.restoreGraphicsState();
      }
      doc.setFont("helvetica", "bold");
      if (!logo) { doc.setFontSize(15); doc.text("RJR CONSTRUÇÃO NAVAL", 14, 20); }
      doc.setFontSize(12);
      doc.text("FICHA DE PRESENÇA MANUAL", 196, 20, { align: "right" });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(`Data: ${dia}/${mes}/${ano}`, 14, 39);
    },
  });
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.text(`RJR Construção Naval · Presença manual · ${p}/${total}`, 14, 287);
  }
  return doc.output("blob");
}

export async function baixarPresencaManual(blob: Blob, data: string) {
  const filename = `presenca-manual-rjr-${data}.pdf`;
  const file = new File([blob], filename, { type: "application/pdf" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: "Ficha de presença manual" }); return; }
    catch (error) { if (error instanceof DOMException && error.name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}