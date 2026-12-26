import { reports, words } from "./reports";

// Only release words from this fixed vocabulary. Never include cell values or arbitrary header text.
const vocabulary = new Set([
  ...Object.values(reports).flatMap(fields => fields.flatMap(f => f.aliases.join(" ").split(" "))),
  ..."transaction outgoing incoming paid received purchase sale executed execution security number asset cost gross net entry payment receipt instrument volume unit movement".split(" "),
]);

export function mappingSample(row, report) {
  const columns = row.map((cell, index) => ({
    column: index + 1, hints: words(cell).split(" ").filter(token => vocabulary.has(token)).slice(0, 6),
  }));
  return JSON.stringify({ report, fields: reports[report].map(f => f.id), columns });
}

export async function suggestColumns({ consent, sample, signal, model = globalThis.LanguageModel }) {
  if (!consent || signal.aborted) throw Error("Consent required.");
  if (await model?.availability() !== "available") throw Error("On-device AI is unavailable.");
  signal.throwIfAborted();
  const session = await model.create({ signal });
  try {
    signal.throwIfAborted();
    const answer = await session.prompt(
      "Match report fields to column numbers using the hints. Return just a JSON object mapping field IDs to positive integers. Omit uncertain matches and never reuse a column.\n" + sample,
      { signal });
    signal.throwIfAborted();
    // Accept a single Markdown code block without extracting JSON from surrounding prose.
    const block = answer.trim().match(/^`{3}(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n`{3}$/i);
    const result = JSON.parse(block ? block[1] : answer);
    const { fields, columns } = JSON.parse(sample);
    const used = new Set();
    if (!result || typeof result !== "object" || Array.isArray(result)) throw Error("Invalid mapping.");
    for (const [id, number] of Object.entries(result)) {
      if (!fields.includes(id) || !Number.isInteger(number) || !columns[number - 1]?.hints.length || used.has(number)) {
        throw Error("Invalid mapping.");
      }
      used.add(number);
    }
    return result;
  } finally {
    session.destroy();
  }
}
