function offset(table, id) {
  return String(table[id]).padStart(10, "0");
}

const objects = [
  "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
  "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
  "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
  "4 0 obj\n<< /Length 73 >>\nstream\nBT /F1 24 Tf 72 720 Td (Sheetpress letter page) Tj ET\nendstream\nendobj\n",
  "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
];

let body = "%PDF-1.4\n";
const offsets = [0];
for (const object of objects) {
  offsets.push(Buffer.byteLength(body, "latin1"));
  body += object;
}

const xrefStart = Buffer.byteLength(body, "latin1");
let xref = `xref\n0 6\n0000000000 65535 f \n`;
for (let i = 1; i <= 5; i += 1) {
  xref += `${offset(offsets, i)} 00000 n \n`;
}

body += xref;
body += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

await import("node:fs/promises").then(({ mkdir, writeFile }) =>
  mkdir("public", { recursive: true }).then(() =>
    writeFile("public/sample-letter.pdf", body, "latin1"),
  ),
);

console.log("Wrote public/sample-letter.pdf");
