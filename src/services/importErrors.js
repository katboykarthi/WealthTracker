export const maxImportBytes = 10 * 1024 * 1024;

// Only these messages may cross the worker boundary. Parse errors can include file contents.
const messages = {
  password: "This file requires a password.",
  incorrect: "The password did not open this file. Try again.",
  protection: "This protection type is unsupported. Open the file locally and export an unlocked copy.",
  archive: "Choose a ZIP containing exactly one CSV or TSV file.",
  damaged: "Cannot open this ZIP. Check the file or extract the CSV locally.",
  large: "File too large. Choose a file up to 10 MB, including after extraction.",
  empty: "This file is empty. Choose an export with a header and data rows.",
  text: "Cannot read this as CSV or TSV. Export a plain UTF-8 text file or select the original ZIP.",
  timeout: "Import timed out. Try a smaller file.",
};

export class ImportFileError extends Error {
  constructor(code) {
    super(Object.hasOwn(messages, code) ? messages[code] : "Cannot parse import file. Check the format or export it again.");
    this.code = Object.hasOwn(messages, code) ? code : "unknown";
  }
}
