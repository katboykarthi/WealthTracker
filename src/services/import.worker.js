import { parseImportFile } from "./parseImportFile";

self.onmessage = async ({ data: file }) => {
  try {
    self.postMessage(await parseImportFile(file));
  } catch {
    // Parser errors can contain values from the user's file.
    self.postMessage({ failed: true });
  }
};
