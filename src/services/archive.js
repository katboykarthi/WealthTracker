import { ImportFileError, maxImportBytes } from "./importErrors";

export async function archiveText(file, password) {
  const { BlobReader, ZipReader, ERR_INVALID_PASSWORD, ERR_UNSUPPORTED_ENCRYPTION,
    ERR_ENCRYPTED_CENTRAL_DIRECTORY } = await import("@zip.js/zip.js/index-native.js");
  const reader = new ZipReader(new BlobReader(file), { useWebWorkers: false });
  try {
    let entry;
    for await (const candidate of reader.getEntriesGenerator()) {
      if (candidate.directory) continue;
      if (entry || !/\.(csv|tsv)$/i.test(candidate.filename)) throw new ImportFileError("archive");
      entry = candidate;
    }
    if (!entry) throw new ImportFileError("archive");
    if (entry.uncompressedSize > maxImportBytes) throw new ImportFileError("large");
    if (entry.encrypted && !password) throw new ImportFileError("password");
    // Bound the actual bytes as well as the size declared by the archive.
    const parts = [];
    let size = 0;
    await entry.getData(new WritableStream({
      write(chunk) {
        size += chunk.byteLength;
        if (size > maxImportBytes) throw new ImportFileError("large");
        parts.push(chunk);
      },
    }), { password, checkSignature: true });
    return { text: await new Blob(parts).text(), type: /\.tsv$/i.test(entry.filename) ? "TSV" : "CSV" };
  } catch (error) {
    if (error instanceof ImportFileError) throw error;
    if (error.message === ERR_INVALID_PASSWORD) throw new ImportFileError("incorrect");
    if ([ERR_UNSUPPORTED_ENCRYPTION, ERR_ENCRYPTED_CENTRAL_DIRECTORY].includes(error.message)) {
      throw new ImportFileError("protection");
    }
    throw new ImportFileError("damaged");
  } finally {
    await reader.close();
  }
}
