"use client";

import { useState } from "react";
import { useApi } from "@/lib/hooks";
import { useToast } from "@/components/ui/Toast";
import { downloadFile } from "@/lib/api/client";
import { formatDate, titleCase } from "@/lib/format";
import { Badge, Card, EmptyState, ErrorState, Icon, IconButton, Input, LoadingSkeleton, PageHeader, Spinner } from "@/components/ui/Primitives";

interface Material {
  id: number;
  title: string;
  description?: string;
  document_type?: string;
  original_filename?: string;
  mime_type?: string;
  file_size?: number;
  version?: string;
  status: string;
  created_at: string;
  module?: { title: string };
  phase?: { name: string };
  program?: { name: string };
}

export default function TraineeMaterialsPage() {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [downloading, setDownloading] = useState<number | null>(null);
  const [viewingPdf, setViewingPdf] = useState<{ id: number; url: string } | null>(null);

  const { data, loading, error, refetch } = useApi<{ materials: Material[] }>("/api/v1/my/materials");

  const materials = (data?.materials ?? []).filter((material) => {
    if (!search) return true;
    const haystack = `${material.title} ${material.description ?? ""} ${material.module?.title ?? ""}`.toLowerCase();
    return haystack.includes(search.toLowerCase());
  });

  async function download(material: Material) {
    setDownloading(material.id);

    try {
      await downloadFile(`/api/v1/materials/${material.id}/download`, material.original_filename ?? `${material.title}.pdf`);
    } catch (err) {
      toast.notify(err instanceof Error ? err.message : "Unable to download material.", "error");
    } finally {
      setDownloading(null);
    }
  }

  function sizeLabel(bytes?: number): string {
    if (!bytes) return "—";
    if (bytes > 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.round(bytes / 1024)} KB`;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Learning Materials"
        description="Reference documents, manuals and presentations assigned to your onboarding program."
        breadcrumb="My Onboarding"
      />

      <Card>
        <div className="mb-4">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search materials..." className="max-w-sm" />
        </div>

        {loading && <LoadingSkeleton rows={4} />}
        {error && <ErrorState message={error} onRetry={refetch} />}
        {!loading && materials.length === 0 && (
          <EmptyState icon="materials" title="No materials available" description="Your trainer has not published learning materials for your program yet." />
        )}

        <ul className="divide-y divide-line">
          {materials.map((material) => (
            <li key={material.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
              <div className="max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-ink">{material.title}</p>
                  {material.document_type && <Badge status="scheduled">{titleCase(material.document_type)}</Badge>}
                  {material.version && <span className="text-xs text-faint">v{material.version}</span>}
                </div>
                {material.description && <p className="mt-1 text-sm text-ink-soft">{material.description}</p>}
                <p className="mt-1 text-xs text-faint">
                  {[material.module?.title, material.phase?.name, material.program?.name].filter(Boolean).join(" · ")}
                  {" · "}{sizeLabel(material.file_size)} · Added {formatDate(material.created_at)}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {material.original_filename !== undefined && material.mime_type !== undefined && material.mime_type?.includes("pdf") && material.original_filename !== "" && (
                  <IconButton
                    label="View PDF"
                    variant="secondary"
                    onClick={() => setViewingPdf({ id: material.id, url: `/api/v1/materials/${material.id}/view` })}
                    >
                    <Icon name="view" className="h-4 w-4" />
                  </IconButton>
                )}
                <IconButton
                  label="Download material"
                  variant="secondary"
                  onClick={() => download(material)}
                  disabled={downloading === material.id}
                  aria-busy={downloading === material.id || undefined}
                >
                  {downloading === material.id ? <Spinner /> : <Icon name="download" className="h-4 w-4" />}
                </IconButton>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      {viewingPdf && (
        <div className="fixed z-[9999] overflow-y-auto inset-0 bg-black/70 backdrop-blur-full">
          <iframe
            className="absolute top-0 left-0 w-full h-full"
            src={viewingPdf.url}
            title="PDF document"
            style={{ border: "none" }}
            allow="fullscreen"
          />
          <button
            className="absolute top-2 left-2 bg-black/70 text-white p-2 rounded-md hover:bg-black/90 focus:outline-none focus:ring-2 focus:ring-black/50"
            onClick={() => setViewingPdf(null)}
            aria-label="Close PDF viewer"
          >
            <Icon name="close" className="h-5 w-5 text-white" />
          </button>
        </div>
      )}
    </div>
  );
}