// Score repeated column counts, ignoring separators and newlines inside quoted fields.
// Prefer comma on ties so existing CSV exports keep their original interpretation.
function separator(text) {
  const counts = new Map([",", ";", "\t"].map(char => [char, new Map()]));
  let quoted = false;
  let widths = new Map();
  let rows = 0;
  for (let i = 0; i < text.length && i < 65536 && rows < 25; i++) {
    const char = text[i];
    if (char === '"') quoted = !quoted;
    if (quoted) continue;
    if (counts.has(char)) widths.set(char, (widths.get(char) || 0) + 1);
    if (char !== "\n") continue;
    for (const [delimiter, width] of widths) {
      const frequency = counts.get(delimiter);
      frequency.set(width, (frequency.get(width) || 0) + 1);
    }
    widths = new Map();
    rows++;
  }
  let best = ",";
  let score = 0;
  for (const [char, frequency] of counts) {
    for (const [width, n] of frequency) {
      if (width >= 2 && n > score) {
        score = n;
        best = char;
      }
    }
  }
  return best;
}

export function csvRows(text, delimiter) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const input = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n") + "\n";
  const marker = input.match(/^sep=([,;\t])\n/i);
  const split = delimiter || marker?.[1] || separator(input);
  for (let i = marker?.[0].length || 0; i < input.length; i++) {
    const char = input[i];
    if (char === '"') {
      if (quoted && input[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && (char === split || char === "\n")) {
      row.push(cell);
      cell = "";
      if (char === "\n") { rows.push(row); row = []; }
    } else cell += char;
  }
  if (quoted) throw Error("Unclosed CSV field");
  return rows;
}

export async function parseImportFile(file) {
  if (file.size > 10 * 1024 * 1024) throw Error("File too large");
  if (/\.tsv$/i.test(file.name)) return { rows: csvRows(await file.text(), "\t") };
  if (/\.csv$/i.test(file.name)) return { rows: csvRows(await file.text()) };
  if (!/\.xlsx?$/i.test(file.name)) throw Error("Unknown format");
  const { read, sheetRows } = await import("./spreadsheet");
  const workbook = read(await file.arrayBuffer(), { type: "array", sheets: 0 });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = sheetRows(sheet, { header: 1, defval: "", raw: true });
  return { rows, date1904: Boolean(workbook.Workbook?.WBProps?.date1904) };
}
