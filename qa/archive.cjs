const { ZipWriter, Uint8ArrayWriter, TextReader } = require("@zip.js/zip.js");

module.exports = async function archive(names = ["demo.csv"], options = { password: "synthetic test" },
  text = "Date,Narration,Amount\n2024-01-01,Bus fare,-15.75") {
  const writer = new ZipWriter(new Uint8ArrayWriter(), { useWebWorkers: false });
  for (const name of names) {
    await writer.add(name, new TextReader(text), options);
  }
  return Buffer.from(await writer.close());
};
