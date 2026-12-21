<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\TrainingMaterial;
use App\Services\AuditLogger;
use App\Services\StaffNotifier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Http\UploadedFile;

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

        $data = $request->validate($this->rules($request));

        $material = new TrainingMaterial($data);
        $material->uploaded_by = $request->user()->id;

        if ($request->hasFile('file')) {
            $file = $request->file('file');
            $path = $file->store('training-materials', 'public');
            if ($path === false) {
                return response()->json(['message' => 'Failed to store the uploaded file. Please try again.'], 500);
            }
            $material->file_path = $path;
            $material->original_filename = $file->getClientOriginalName();
            $material->mime_type = $file->getClientMimeType() ?: $file->getMimeType();
            $material->file_size = $file->getSize();
        } elseif ($request->filled('external_url')) {
            // Validate URL
            $validator = Validator::make(['external_url' => $request->external_url], [
                'external_url' => ['required', 'url', 'regex:^(https?://)'],
            ]);
            if ($validator->fails()) {
                return response()->json(['message' => 'Invalid external URL. Must use HTTP or HTTPS.'], 422);
            }
            $material->external_url = $request->external_url;
        }

        $material->save();
        $material->load(['program:id,name', 'phase:id,name', 'module:id,title', 'uploader:id,name']);
        $audit->record($request, 'material.created', 'TrainingMaterial', $material->id, 'Training material uploaded.');

        // Notify trainees assigned to the relevant programme when a published material is created
        if ($material->status === 'published' && $material->programme_id) {
            $notifier = new StaffNotifier();
            $trainees = App\Models\User::whereHas('enrollments', function ($query) use ($material) {
                $query->where('programme_id', $material->programme_id)
                    ->where('status', 'enrolled');
            })->get();

            foreach ($trainees as $trainee) {
                $notifier->notifyUser(
                    $trainee->id,
                    'New Training Material Available',
                    "A new training material, {$material->title}, has been published and is now available in your Learning Materials.",
                    route('trainee.materials.show', ['material' => $material->id]),
                    'info'
                );
            }
        }

        return response()->json(['message' => 'Material saved successfully.', 'material' => $material], 201);
    }

    public function update(Request $request, TrainingMaterial $material, AuditLogger $audit)
    {
        $this->assertNoPhpUploadError($request);

        $data = $request->validate($this->rules($request, $material));

        if ($request->hasFile('file')) {
            $file = $request->file('file');
            $path = $file->store('training-materials', 'public'); // Changed to public disk
            if ($path === false) {
                return response()->json(['message' => 'Failed to store the uploaded file. Please try again.'], 500);
            }

            if ($material->file_path) {
                Storage::disk('public')->delete($material->file_path);
            }

            $data['file_path'] = $path;
            $data['original_filename'] = $file->getClientOriginalName();
            $data['mime_type'] = $file->getClientMimeType() ?: $file->getMimeType();
            $data['file_size'] = $file->getSize();
        } elseif ($request->filled('external_url')) {
            // Validate URL
            $validator = Validator::make(['external_url' => $request->external_url], [
                'external_url' => ['required', 'url', 'regex:^(https?://)'],
            ]);
            if ($validator->fails()) {
                return response()->json(['message' => 'Invalid external URL. Must use HTTP or HTTPS.'], 422);
            }

            $data['external_url'] = $request->external_url;
        }

        $material->update($data);
        $material->load(['program:id,name', 'phase:id,name', 'module:id,title', 'uploader:id,name']);
        $audit->record($request, 'material.updated', 'TrainingMaterial', $material->id, 'Training material updated.');

        return response()->json(['message' => 'Material updated successfully.', 'material' => $material]);
    }

    public function download(TrainingMaterial $material)
    {
        if ($material->file_path) {
            abort_unless(Storage::disk('public')->exists($material->file_path), 404, 'File not found.');
            return Storage::disk('public')->download($material->file_path, $material->original_filename ?? 'document');
        } elseif ($material->external_url) {
            // For external links, redirect to the URL
            return redirect()->away($material->external_url);
        }

        abort(404, 'Material not found or unavailable.');
    }

    public function view(TrainingMaterial $material)
    {
        if ($material->file_path) {
            abort_unless(Storage::disk('public')->exists($material->file_path), 404, 'File not found.');

            $isPdf = str_contains(strtolower($material->mime_type ?? ''), 'pdf')
                || str_ends_with(strtolower($material->original_filename ?? $material->file_path), '.pdf');

            abort_unless($isPdf, 415, 'Only PDF materials can be viewed inline.');

            return Storage::disk('public')->response($material->file_path, $material->original_filename, [
                'Content-Type' => 'application/pdf',
                'Content-Disposition' => 'inline; filename="' . addslashes($material->original_filename ?? 'document.pdf') . '"',
                'X-Content-Type-Options' => 'nosniff',
            ]);
        } elseif ($material->external_url) {
            // For external links, return JSON with the URL for frontend to open
            return response()->json(['external_url' => $material->external_url, 'title' => $material->title]);
        }

        abort(404, 'Material not found or unavailable.');
    }

    public function archive(Request $request, TrainingMaterial $material, AuditLogger $audit)
    {
        // Delete the file if it's an uploaded file
        if ($material->file_path && Storage::disk('public')->exists($material->file_path)) {
            Storage::disk('public')->delete($material->file_path);
        }
        $material->delete();
        $audit->record($request, 'material.archived', 'TrainingMaterial', $material->id, 'Training material archived.');

        return response()->json(['message' => 'Material archived successfully.']);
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

    protected function rules($request, $material = null): array
    {
        // Determine if this is a create or update operation
        $isCreating = !$material instanceof TrainingMaterial;

        return [
            'title' => [$isCreating ? 'required' : 'sometimes', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'programme_id' => [$isCreating ? 'required' : 'sometimes', 'exists:programs,id'],
            'curriculum_phase_id' => ['nullable', 'exists:curriculum_phases,id'],
            'training_module_id' => ['nullable', 'exists:training_modules,id'],
            'document_type' => ['nullable', 'string', 'max:50'],
            'status' => ['nullable', 'in:draft,published,archived'],
            // File upload field - required only when creating or when uploading a file
            'file' => [$isCreating ? 'required' : 'nullable', 'file', 'max:10240', 'mimes:pdf,doc,docx,xls,xlsx,ppt,pptx,png,jpg,jpeg,webp,mp4,txt'],
            // External URL field - optional, for sharing links
            'external_url' => [$isCreating ? 'sometimes' : 'nullable', 'url', 'regex:^(https?://)'],
        ];
    }
}