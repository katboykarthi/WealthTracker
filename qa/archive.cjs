const { ZipWriter, Uint8ArrayWriter, TextReader } = require("@zip.js/zip.js");

module.exports = async function archive(names = ["demo.csv"], options = { password: "synthetic test" }) {
  const writer = new ZipWriter(new Uint8ArrayWriter(), { useWebWorkers: false });
  for (const name of names) {
    await writer.add(name, new TextReader("Date,Narration,Amount\n2024-01-01,Bus fare,-15.75"), options);
  }
  return Buffer.from(await writer.close());
};
