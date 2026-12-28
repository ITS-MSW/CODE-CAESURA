/**
 * A one-page PDF of plain lines, enough for a receipt a mock can hand out.
 * Written by hand so the template needs no PDF library; a real backend
 * sends its own file instead. Text is WinAnsi, so € and – come through.
 */

const WIN_ANSI: Record<string, number> = { "€": 0x80, "–": 0x96, "—": 0x97, "·": 0xb7, "×": 0xd7 };

/** One character as its WinAnsi byte; anything outside it becomes "?". */
const byteOf = (ch: string) => WIN_ANSI[ch] ?? (ch.charCodeAt(0) < 256 ? ch.charCodeAt(0) : 63);
const escape = (text: string) => text.replace(/[\\()]/g, (c) => `\\${c}`);

export interface PdfLine {
  text: string;
  /** Points from the left edge; 56 by default. */
  x?: number;
  /** Points down from the top edge. */
  y: number;
  size?: number;
  bold?: boolean;
  /** Right-aligns the line so it ends at x. */
  right?: boolean;
}

const font = (name: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
// Helvetica's average advance, close enough to right-align short amounts.
const widthOf = (text: string, size: number) => text.length * size * 0.53;

export function pdfOf(lines: PdfLine[], title: string): Blob {
  const PAGE = { h: 842, w: 595 };
  const content = lines
    .map(({ text, x = 56, y, size = 10, bold, right }) => {
      const left = right ? x - widthOf(text, size) : x;
      return `BT /${bold ? "F2" : "F1"} ${size} Tf ${left.toFixed(1)} ${(PAGE.h - y).toFixed(1)} Td (${escape(text)}) Tj ET`;
    })
    .join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.w} ${PAGE.h}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
    font("Helvetica"),
    font("Helvetica-Bold"),
    `<< /Length ${[...content].length} >>\nstream\n${content}\nendstream`,
    `<< /Title (${escape(title)}) >>`,
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push([...out].length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = [...out].length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([Uint8Array.from([...out], byteOf)], { type: "application/pdf" });
}
