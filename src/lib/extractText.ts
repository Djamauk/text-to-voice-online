const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** Reads the text out of a .txt, .docx or .pdf file inside the browser. */
export async function extractText(file: File): Promise<string> {
  if (file.size > MAX_FILE_BYTES) throw new Error("The file is larger than 10 MB.");
  const name = file.name.toLowerCase();

  if (name.endsWith(".txt") || name.endsWith(".md")) return (await file.text()).trim();

  if (name.endsWith(".docx")) {
    const mammoth = (await import("mammoth")).default;
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return result.value.replace(/\n{3,}/g, "\n\n").trim();
  }

  if (name.endsWith(".pdf")) {
    const pdfjs = await import("pdfjs-dist");
    const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages: string[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const content = await (await pdf.getPage(n)).getTextContent();
      pages.push(content.items.map((i: any) => (i.str ?? "") + (i.hasEOL ? "\n" : "")).join(""));
    }
    const text = pages.join("\n").trim();
    if (!text) throw new Error("No text found. Scanned PDFs are not supported.");
    return text;
  }

  throw new Error("Please choose a PDF, Word (.docx) or text file.");
}
