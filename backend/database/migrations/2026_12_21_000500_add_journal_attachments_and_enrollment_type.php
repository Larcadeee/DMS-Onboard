<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('daily_journals') && ! Schema::hasColumn('daily_journals', 'enrollment_type')) {
            Schema::table('daily_journals', function (Blueprint $table) {
                $table->string('enrollment_type', 20)->nullable()->after('enrollment_id');
                $table->index(['enrollment_type', 'enrollment_id'], 'daily_journals_enrollment_lookup_idx');
            });
        }

        if (! Schema::hasTable('daily_journal_attachments')) {
            Schema::create('daily_journal_attachments', function (Blueprint $table) {
                $table->id();
                $table->foreignId('daily_journal_id')->constrained('daily_journals')->cascadeOnDelete();
                $table->string('file_path');
                $table->string('original_filename');
                $table->string('mime_type')->nullable();
                $table->unsignedBigInteger('file_size')->nullable();
                $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->index('daily_journal_id');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('daily_journal_attachments');

        if (Schema::hasTable('daily_journals') && Schema::hasColumn('daily_journals', 'enrollment_type')) {
            Schema::table('daily_journals', function (Blueprint $table) {
                $table->dropIndex('daily_journals_enrollment_lookup_idx');
                $table->dropColumn('enrollment_type');
            });
        }
    }
};
