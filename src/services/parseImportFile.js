import { ImportFileError, maxImportBytes } from "./importErrors";
import { archiveText } from "./archive";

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

function textRows(text, type) {
  if (!text.trim()) throw new ImportFileError("empty");
  if (text.includes("\0")) throw new ImportFileError("text");
  try { return csvRows(text, type === "TSV" ? "\t" : undefined); }
  catch { throw new ImportFileError("text"); }
}

export async function parseImportFile(file, password) {
  if (file.size > maxImportBytes) throw new ImportFileError("large");
  if (/\.zip$/i.test(file.name)) {
    const { text, type } = await archiveText(file, password);
    return { rows: textRows(text, type), type };
  }
  if (/\.[tc]sv$/i.test(file.name)) return { rows: textRows(await file.text(), file.name.slice(-3).toUpperCase()) };
  if (!/\.xlsx?$/i.test(file.name)) throw Error("Unknown format");
  const { read, sheetRows } = await import("./spreadsheet");
  let workbook;
  try {
    workbook = read(await file.arrayBuffer(), { type: "array", sheets: 0, ...(password && { password }) });
  } catch (error) {
    if (error.message === "File is password-protected") throw new ImportFileError(password ? "protection" : "password");
    if (error.message === "Password is incorrect") throw new ImportFileError("incorrect");
    if (/password|encrypt/i.test(error.message)) throw new ImportFileError("protection");
    throw error;
  }
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = sheetRows(sheet, { header: 1, defval: "", raw: true });
  return { rows, date1904: Boolean(workbook.Workbook?.WBProps?.date1904) };
}
