"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { ResourcePage } from "@/components/ui/ResourcePage";
import { Badge, Icon, IconButton, Input } from "@/components/ui/Primitives";
import { useApi } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { downloadFile } from "@/lib/api/client";
import { formatDate, titleCase } from "@/lib/format";

const PdfViewer = dynamic(() => import("@/components/ui/PdfViewer"), { ssr: false });

export default function MaterialsPage() {
  const { can } = useAuth();
  const programs = useApi<Array<{ id: number; name: string; code: string }>>("/api/v1/lookups/programs");
  const modules = useApi<Array<{ id: number; code: string; title: string }>>("/api/v1/lookups/modules");
  const [viewingPdf, setViewingPdf] = useState<{ id: number; title: string } | null>(null);

  return (
    <>
      <ResourcePage
        title="Training Materials"
        description="Central repository of learning guides, references and training documents."
        breadcrumb="Training Management"
        endpoint="/api/v1/materials"
        summaryEndpoint="/api/v1/materials/summary"
        summaryCards={[
          { key: "total", title: "Total Materials" },
          { key: "published", title: "Published" },
          { key: "draft", title: "Draft" },
          { key: "archived", title: "Archived" },
        ]}
        canManage={can("materials.manage")}
        createLabel="Upload Material"
        searchPlaceholder="Search material title..."
        filters={[
          { key: "status", label: "Status", options: ["draft", "published", "archived"].map((value) => ({ value, label: titleCase(value) })) },
          { key: "document_type", label: "Type", options: ["guide", "manual", "reference", "form", "video"].map((value) => ({ value, label: titleCase(value) })) },
        ]}
        defaults={{ status: "draft", document_type: "guide" }}
        fields={[
          { name: "title", label: "Material Title", required: true, colSpan: 2 },
          { name: "description", label: "Description", type: "textarea", colSpan: 2 },
          {
            name: "programme_id",
            label: "Program",
            type: "select",
            required: true,
            options: programs.data?.map((program) => ({ value: program.id, label: `${program.code} — ${program.name}` })) ?? [],
          },
          {
            name: "training_module_id",
            label: "Module",
            type: "select",
            options: modules.data?.map((module) => ({ value: module.id, label: `${module.code} — ${module.title}` })) ?? [],
          },
          {
            name: "document_type",
            label: "Document Type",
            type: "select",
            options: ["guide", "manual", "reference", "form", "video"].map((value) => ({ value, label: titleCase(value) })),
          },
          {
            name: "status",
            label: "Publication Status",
            type: "select",
            options: ["draft", "published", "archived"].map((value) => ({ value, label: titleCase(value) })),
          },
          // File upload field
          { name: "file", label: "File", type: "file", required: true, accept: ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.mp4,.txt", hint: "PDF, Office documents, images or video up to 20MB.", colSpan: 2 },
          // External URL field (for sharing links)
          { name: "external_url", label: "External URL", type: "text", placeholder: "https://drive.google.com/...", required: false, hint: "Share a document link (Google Drive, OneDrive, etc.)" },
        ]}
        transformForm={(values) => {
          const form = new FormData();
          Object.entries(values).forEach(([key, value]) => {
            if (key === "id" || value === undefined || value === null || value === "") return;
            if (value instanceof File) form.append(key, value);
            else if (typeof value === "boolean") form.append(key, value ? "1" : "0");
            else form.append(key, String(value));
          });
          return form;
        }}
        validateForm={async (values) => {
          const file = values.file;
          if (file) {
            if (!(file instanceof File)) return "Please select a file.";
            if (file.size === 0) return "The selected file is empty.";
            if (file.size > 20 * 1024 * 1024) return "Files must be 20 MB or smaller.";

            if (file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf") {
              try {
                const bytes = new Uint8Array(await file.arrayBuffer());
                const pdfLib = await import("pdf-lib");
                const document = await pdfLib.PDFDocument.load(bytes);
                if (document.getPageCount() < 1) return "The selected PDF has no pages.";
              } catch {
                return "The selected file is not a valid PDF.";
              }
            }
          } else if (!values.external_url) {
            return "Please select a file or enter an external URL.";
          }
          return undefined;
        }}
        formTitle={{ create: "Upload Training Material", edit: "Edit Training Material" }}
        columns={[
          { key: "title", label: "Title" },
          { key: "document_type", label: "Type", render: (row) => titleCase(String(row.document_type)) },
          { key: "program", label: "Program", render: (row) => (row.program as { name?: string } | null)?.name ?? "—" },
          { key: "module", label: "Module", render: (row) => (row.module as { title?: string } | null)?.title ?? "—" },
          { key: "uploader", label: "Uploaded By", render: (row) => (row.uploader as { name?: string } | null)?.name ?? "—" },
          { key: "created_at", label: "Uploaded", render: (row) => formatDate(String(row.created_at)) },
          { key: "status", label: "Status", render: (row) => <Badge status={String(row.status)}>{titleCase(String(row.status))}</Badge> },
        ]}
        rowActions={(row, { edit, remove }) => (
          <>
            {row.source_type === 'file' && row.file_path && (
              <IconButton
                label="Download material"
                variant="secondary"
                onClick={() => downloadFile(`/api/v1/materials/${row.id}/download`, String(row.original_filename ?? "material"))}
              >
                <Icon name="download" className="h-4 w-4" />
              </IconButton>
            )}
            {row.source_type === 'file' && (String(row.mime_type ?? "").toLowerCase().includes("pdf")
              || String(row.original_filename ?? "").toLowerCase().endsWith(".pdf")
              || String(row.file_path ?? "").toLowerCase().endsWith(".pdf")) && (
              <IconButton
                label="View PDF"
                variant="secondary"
                onClick={() => setViewingPdf({ id: Number(row.id), title: String(row.title ?? "Learning material") })}
              >
                <Icon name="view" className="h-4 w-4" />
              </IconButton>
            )}
            {row.source_type === 'link' && row.external_url && (
              <IconButton
                label="Open link"
                variant="secondary"
                onClick={() => window.open(String(row.external_url), "_blank")}
              >
                <Icon name="open-in-new" className="h-4 w-4" />
              </IconButton>
            )}
            {can("materials.manage") && (
              <IconButton label="Edit material" onClick={() => edit(row)}>
                <Icon name="edit" className="h-4 w-4" />
              </IconButton>
            )}
            {can("materials.manage") && (
              <IconButton label="Archive material" variant="danger-ghost" onClick={() => remove(row)}>
                <Icon name="archive" className="h-4 w-4" />
              </IconButton>
            )}
          </>
        )}
      />

      {viewingPdf && (
        <PdfViewer
          title={viewingPdf.title}
          url={`/api/v1/materials/${viewingPdf.id}/view`}
          onClose={() => setViewingPdf(null)}
        />
      )}
    </>
  );
}
