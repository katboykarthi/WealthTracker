export function csvRows(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const input = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n") + "\n";
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (char === '"') {
      if (quoted && input[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && (char === "," || char === "\n")) {
      row.push(cell);
      cell = "";
      if (char === "\n") { rows.push(row); row = []; }
    } else cell += char;
  }
  if (quoted) throw Error("Unclosed CSV field");
  return rows;
}

export async function readImportFile(file) {
  if (file.size > 10 * 1024 * 1024) throw Error("File too large");
  if (/\.csv$/i.test(file.name)) return { rows: csvRows(await file.text()) };
  if (!/\.xlsx?$/i.test(file.name)) throw Error("Unknown format");
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", sheets: 0 });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: true });
  return { rows, date1904: Boolean(workbook.Workbook?.WBProps?.date1904) };
}
