// Turns an uploaded file into text, page by page.
// PDFs are read locally with unpdf (pdf.js): no API call, no quota.
import { extractText, getDocumentProxy } from "unpdf";
import { MIN_CHARS_PER_PAGE } from "../config.ts";
import { IngestError, type PageText } from "./types.ts";

type SourceType = "pdf" | "text";

/** Extracts the text of an uploaded file, page by page. */
export async function extractPages(
  file: Buffer,
  sourceType: SourceType,
): Promise<PageText[]> {
  if (sourceType === "text") return textToPages(file.toString("utf8"));
  return extractPdfPages(file);
}

/** One entry per PDF page that has text. Throws IngestError for scanned PDFs. */
export async function extractPdfPages(file: Buffer): Promise<PageText[]> {
  const pdf = await openPdf(file);
  try {
    const { totalPages, text } = await extractText(pdf, { mergePages: false });
    const pages = text.map((pageText, i) => ({ page: i + 1, text: cleanText(pageText) }));

    // A scanned PDF is just pictures of pages: almost no text comes out
    const totalChars = pages.reduce((sum, p) => sum + p.text.length, 0);
    if (totalChars / Math.max(totalPages, 1) < MIN_CHARS_PER_PAGE) {
      throw new IngestError(
        "This looks like a scanned PDF. Only PDFs with selectable text are supported.",
      );
    }

    return pages.filter((p) => p.text.length > 0);
  } finally {
    await pdf.cleanup();
  }
}

/** Pasted text has no pages, so it becomes a single "page" with page = null. */
export function textToPages(text: string): PageText[] {
  const cleaned = cleanText(text);
  if (cleaned.length === 0) throw new IngestError("The pasted text is empty.");
  return [{ page: null, text: cleaned }];
}

/** Counts the pages without extracting text (used at upload to reject big files early). */
export async function countPdfPages(file: Buffer): Promise<number> {
  const pdf = await openPdf(file);
  const count = pdf.numPages;
  await pdf.cleanup();
  return count;
}

async function openPdf(file: Buffer) {
  try {
    // Copy the bytes: pdf.js may take ownership of the array it's given
    return await getDocumentProxy(Uint8Array.from(file));
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    if (name === "PasswordException") {
      throw new IngestError("This PDF is password-protected. Remove the password and upload it again.");
    }
    if (name === "InvalidPDFException" || name === "FormatError") {
      throw new IngestError("This file couldn't be read as a PDF.");
    }
    throw err; // anything else is our problem, not the file's: keep the real error
  }
}

/** Tidies extracted text: no NUL characters (Postgres rejects them), no runs of spaces or blank lines. */
function cleanText(text: string): string {
  return text
    .replace(/\u0000/g, "")
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
