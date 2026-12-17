"use client";

import { useEffect, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { Button, Card } from "@/components/ui/Primitives";
import { getXsrfHeader } from "@/lib/api/client";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

export default function PdfViewer({ title, url, onClose }: { title: string; url: string; onClose: () => void }) {
  const [file, setFile] = useState<Blob | null>(null);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void fetch(url, { credentials: "include", headers: { Accept: "application/pdf", ...getXsrfHeader() }, signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Unable to open PDF (${response.status}).`);
        setFile(await response.blob());
      })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Unable to open PDF."); });
    return () => controller.abort();
  }, [url]);

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
    <div className="flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-xl">
      <Card title={title} actions={<Button size="sm" variant="secondary" onClick={onClose}>Close</Button>}>
        <div className="flex max-h-[72vh] flex-col items-center gap-3 overflow-auto">
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {!file && !error && <p className="py-16 text-sm text-muted">Loading PDF…</p>}
          {file && <Document file={file} onLoadSuccess={({ numPages }) => setPages(numPages)} onLoadError={(reason) => setError(reason.message)} loading={<p className="py-16 text-sm text-muted">Rendering PDF…</p>}>
            <Page pageNumber={page} width={Math.min(typeof window === "undefined" ? 720 : window.innerWidth - 72, 820)} renderTextLayer={false} renderAnnotationLayer={false} />
          </Document>}
        </div>
        {pages > 1 && <div className="mt-4 flex items-center justify-center gap-3"><Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button><span className="text-sm text-muted">Page {page} of {pages}</span><Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</Button></div>}
      </Card>
    </div>
  </div>;
}
