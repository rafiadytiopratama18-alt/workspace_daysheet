import { BrowserBuffer } from "./buffer-poly";

export type PdfPaperSize = "A4_PORTRAIT" | "A4_LANDSCAPE" | "F4_LANDSCAPE" | "LETTER_LANDSCAPE";

function escapePdfText(text: string): string {
  return String(text || "")
    .replace(/[^\x20-\x7e]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function buildMinimalPdf(lines: string[]): BrowserBuffer {
  const textOps = lines
    .slice(0, 42)
    .map((line, i) => `BT /F1 ${i === 0 ? 14 : 10} Tf 48 ${770 - i * 17} Td (${escapePdfText(line)}) Tj ET`)
    .join("\n");

  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    `5 0 obj << /Length ${textOps.length} >> stream\n${textOps}\nendstream endobj`,
  ];

  let body = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(body.length);
    body += obj + "\n";
  }
  const xrefPos = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    body += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return BrowserBuffer.from(body, "utf8");
}

export async function buildCorporatePdfBuffer(
  meta: { title?: string; subtitle?: string; companyName?: string },
  sheets: Array<{ name: string; headers: string[]; rows: Array<Array<unknown>> }>,
  _paperSize: PdfPaperSize = "A4_LANDSCAPE",
): Promise<BrowserBuffer> {
  const lines: string[] = [
    meta.title || "CheeseOps Report",
    `${meta.companyName || "Jakarta Cheese Factory"} - ${meta.subtitle || ""}`,
    "------------------------------------------------------------",
  ];
  for (const s of sheets) {
    lines.push(`[${s.name}] (${s.rows.length} baris)`);
    if (s.headers.length) lines.push(s.headers.slice(0, 6).join(" | "));
    for (const row of s.rows.slice(0, 12)) {
      lines.push(row.slice(0, 6).map((c) => String(c ?? "-")).join(" | "));
    }
    lines.push("");
  }
  return buildMinimalPdf(lines);
}

export async function buildShipmentPdfBuffer(shipment: any): Promise<BrowserBuffer> {
  const lines: string[] = [
    `SURAT JALAN - ${shipment?.shipment_no || "SJ"}`,
    `Outlet: ${shipment?.outlet_name || "-"} | Tanggal: ${shipment?.shipment_date || "-"}`,
    `Pengirim: ${shipment?.driver_name || "-"} | Status: ${shipment?.status || "-"}`,
    "------------------------------------------------------------",
    ...(Array.isArray(shipment?.items)
      ? shipment.items.map(
          (it: any, idx: number) =>
            `${idx + 1}. ${it.product_name || it.product_id} - ${it.qty} ${it.unit_snapshot || "Pcs"}`,
        )
      : []),
  ];
  return buildMinimalPdf(lines);
}
