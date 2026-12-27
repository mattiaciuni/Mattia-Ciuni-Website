export type ProcessedDocument = {
  text: string;
  pages?: number;
  format: string;
  error?: string;
};

export async function processDocument(file: File): Promise<ProcessedDocument> {
  const name = file.name.toLowerCase();
  const size = file.size;

  // Resource-aware limits
  if (size > 10 * 1024 * 1024) {
    return { text: "", format: "unknown", error: "File too large (max 10MB)" };
  }

  try {
    if (name.endsWith(".txt") || name.endsWith(".md") || name.endsWith(".csv") || name.endsWith(".json")) {
      const text = await file.text();
      return { text: text.slice(0, 100000), format: name.split(".").pop() || "text" };
    }

    if (name.endsWith(".pdf")) {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.0.379/build/pdf.worker.min.mjs";
      const buf = await file.arrayBuffer();
      const doc = await pdfjs.getDocument({ data: buf }).promise;
      let text = "";
      for (let i = 1; i <= Math.min(doc.numPages, 100); i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        text += content.items.map((it: any) => it.str).join(" ") + "\n";
      }
      // If no text extracted (scanned PDF), try OCR on first page
      if (text.trim().length < 50) {
        try {
          const page = await doc.getPage(1);
          const viewport = page.getViewport({ scale: 2 });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            await page.render({ canvas, canvasContext: ctx, viewport }).promise;
            const ocrText = await runOCR(canvas);
            text = ocrText;
          }
        } catch {}
      }
      return { text: text.slice(0, 100000), format: "pdf", pages: doc.numPages };
    }

    if (name.endsWith(".docx")) {
      const mammoth = await import("mammoth");
      const buf = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer: buf });
      return { text: result.value.slice(0, 100000), format: "docx" };
    }

    if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
      const XLSX = await import("xlsx");
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      let text = "";
      for (const sheetName of wb.SheetNames) {
        const sheet = wb.Sheets[sheetName];
        text += `Sheet: ${sheetName}\n` + XLSX.utils.sheet_to_csv(sheet) + "\n\n";
      }
      return { text: text.slice(0, 100000), format: "xlsx" };
    }

    if (name.endsWith(".pptx")) {
      // Basic PPTX text extraction via zip
      const JSZip = (await import("jszip")).default;
      const buf = await file.arrayBuffer();
      const zip = await JSZip.loadAsync(buf);
      let text = "";
      const slideFiles = Object.keys(zip.files).filter((f) => f.startsWith("ppt/slides/slide") && f.endsWith(".xml"));
      for (const sf of slideFiles.sort()) {
        const xml = await zip.files[sf].async("text");
        const matches = xml.match(/<a:t[^>]*>([^<]*)<\/a:t>/g) || [];
        text += matches.map((m) => m.replace(/<[^>]+>/g, "")).join(" ") + "\n";
      }
      return { text: text.slice(0, 100000), format: "pptx" };
    }

    if (name.match(/\.(png|jpg|jpeg|gif|webp|bmp)$/)) {
      const img = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const ocrText = await runOCR(canvas);
        return { text: ocrText, format: "image" };
      }
      return { text: "", format: "image", error: "Could not process image" };
    }

    if (name.match(/\.(mp3|wav|ogg|webm|m4a)$/)) {
      return { text: "[Audio file: " + file.name + " - use voice transcription]", format: "audio" };
    }

    return { text: "", format: "unknown", error: "Unsupported format" };
  } catch (e) {
    return { text: "", format: "unknown", error: e instanceof Error ? e.message : String(e) };
  }
}

async function runOCR(canvas: HTMLCanvasElement): Promise<string> {
  try {
    const Tesseract = await import("tesseract.js");
    const result = await Tesseract.recognize(canvas, "eng", { logger: () => {} });
    return result.data.text || "";
  } catch {
    return "[OCR unavailable]";
  }
}