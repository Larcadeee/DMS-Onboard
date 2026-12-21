<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\TrainingMaterial;
use App\Services\AuditLogger;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class MaterialController extends Controller
{
    public function index(Request $request)
    {
        $query = TrainingMaterial::with(['program:id,name', 'phase:id,name', 'module:id,title', 'uploader:id,name'])
            ->when($request->filled('search'), fn ($q) => $q->where('title', 'ilike', '%' . $request->search . '%'))
            ->when($request->filled('program_id'), fn ($q) => $q->where('program_id', $request->program_id))
            ->when($request->filled('phase_id'), fn ($q) => $q->where('curriculum_phase_id', $request->phase_id))
            ->when($request->filled('module_id'), fn ($q) => $q->where('training_module_id', $request->module_id))
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->status))
            ->when($request->filled('document_type'), fn ($q) => $q->where('document_type', $request->document_type));

        return $query->orderByDesc('created_at')->paginate(20);
    }

    public function summary()
    {
        return response()->json([
            'total' => TrainingMaterial::count(),
            'published' => TrainingMaterial::where('status', 'published')->count(),
            'draft' => TrainingMaterial::where('status', 'draft')->count(),
            'archived' => TrainingMaterial::where('status', 'archived')->count(),
        ]);
    }

    public function store(Request $request, AuditLogger $audit)
    {
        $this->assertNoPhpUploadError($request);
        $data = $request->validate($this->rules());

        $material = new TrainingMaterial($data);
        $material->uploaded_by = $request->user()->id;

        if ($request->hasFile('file')) {
            $file = $request->file('file');
            $path = $file->store('training-materials', 'local');
            if ($path === false) {
                return response()->json(['message' => 'Failed to store the uploaded file. Please try again.'], 500);
            }
            $material->file_path = $path;
            $material->original_filename = $file->getClientOriginalName();
            $material->mime_type = $file->getClientMimeType() ?: $file->getMimeType();
            $material->file_size = $file->getSize();
        }

        $material->save();
        $material->load(['program:id,name', 'phase:id,name', 'module:id,title', 'uploader:id,name']);
        $audit->record($request, 'material.created', 'TrainingMaterial', $material->id, 'Training material uploaded.');

        return response()->json(['message' => 'Material saved successfully.', 'material' => $material], 201);
    }

    public function update(Request $request, TrainingMaterial $material, AuditLogger $audit)
    {
        $this->assertNoPhpUploadError($request);
        $data = $request->validate($this->rules(false));

        if ($request->hasFile('file')) {
            $file = $request->file('file');
            $path = $file->store('training-materials', 'local');
            if ($path === false) {
                return response()->json(['message' => 'Failed to store the uploaded file. Please try again.'], 500);
            }

            if ($material->file_path) {
                Storage::disk('local')->delete($material->file_path);
            }

            $data['file_path'] = $path;
            $data['original_filename'] = $file->getClientOriginalName();
            $data['mime_type'] = $file->getClientMimeType() ?: $file->getMimeType();
            $data['file_size'] = $file->getSize();
            $data['version'] = $material->version + 1;
        }

        $material->update($data);
        $material->load(['program:id,name', 'phase:id,name', 'module:id,title', 'uploader:id,name']);
        $audit->record($request, 'material.updated', 'TrainingMaterial', $material->id, 'Training material updated.');

        return response()->json(['message' => 'Material updated successfully.', 'material' => $material]);
    }

    public function download(TrainingMaterial $material)
    {
        abort_unless($material->file_path && Storage::disk('local')->exists($material->file_path), 404, 'File not found.');

        return Storage::disk('local')->download($material->file_path, $material->original_filename);
    }

    public function view(TrainingMaterial $material)
    {
        abort_unless($material->file_path && Storage::disk('local')->exists($material->file_path), 404, 'File not found.');

        $isPdf = str_contains(strtolower($material->mime_type ?? ''), 'pdf')
            || str_ends_with(strtolower($material->original_filename ?? $material->file_path), '.pdf');

        abort_unless($isPdf, 415, 'Only PDF materials can be viewed inline.');

        return Storage::disk('local')->response($material->file_path, $material->original_filename, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="' . addslashes($material->original_filename ?? 'document.pdf') . '"',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    protected function assertNoPhpUploadError(Request $request): void
    {
        if (isset($_FILES['file']) && is_array($_FILES['file'])) {
            $err = $_FILES['file']['error'] ?? UPLOAD_ERR_OK;
            if (in_array($err, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)) {
                $limit = ini_get('upload_max_filesize') ?: 'server limit';
                throw \Illuminate\Validation\ValidationException::withMessages([
                    'file' => ["The file exceeds the server upload limit ({$limit}). Please upload a smaller file or increase PHP's upload_max_filesize."],
                ]);
            }
        }
    }

    public function archive(Request $request, TrainingMaterial $material, AuditLogger $audit)
    {
        $material->update(['status' => 'archived']);
        $material->delete();
        $audit->record($request, 'material.archived', 'TrainingMaterial', $material->id, 'Training material archived.');

        return response()->json(['message' => 'Material archived successfully.']);
    }

    protected function rules(bool $creating = true): array
    {
        return [
            'title' => [$creating ? 'required' : 'sometimes', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'program_id' => [$creating ? 'required' : 'sometimes', 'exists:programs,id'],
            'curriculum_phase_id' => ['nullable', 'exists:curriculum_phases,id'],
            'training_module_id' => ['nullable', 'exists:training_modules,id'],
            'document_type' => ['nullable', 'string', 'max:50'],
            'status' => ['nullable', 'in:draft,published,archived'],
            'file' => [$creating ? 'required' : 'nullable', 'file', 'max:20480', 'mimes:pdf,doc,docx,xls,xlsx,ppt,pptx,png,jpg,jpeg,webp,mp4,txt'],
        ];
    }
}
