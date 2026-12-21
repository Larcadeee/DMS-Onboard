"use client";

import { useEffect, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { Button, Modal } from "@/components/ui/Primitives";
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

  return (
    <Modal
      open
      wide
      title={title}
      onClose={onClose}
      footer={pages > 1 ? (
        <>
          <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
          <span className="self-center text-sm text-muted">Page {page} of {pages}</span>
          <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</Button>
        </>
      ) : undefined}
    >
      <div className="flex flex-col items-center gap-3">
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {!file && !error && <p className="py-16 text-sm text-muted">Loading PDF…</p>}
        {file && (
          <Document file={file} onLoadSuccess={({ numPages }) => setPages(numPages)} onLoadError={(reason) => setError(reason.message)} loading={<p className="py-16 text-sm text-muted">Rendering PDF…</p>}>
            <Page pageNumber={page} width={Math.min(typeof window === "undefined" ? 720 : window.innerWidth - 72, 820)} renderTextLayer={false} renderAnnotationLayer={false} />
          </Document>
        )}
      </div>
    </Modal>
  );
}
