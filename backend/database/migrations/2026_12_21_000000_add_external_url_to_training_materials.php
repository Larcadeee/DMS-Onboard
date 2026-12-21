<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('training_materials') && ! Schema::hasColumn('training_materials', 'external_url')) {
            Schema::table('training_materials', function (Blueprint $table) {
                $table->string('external_url', 500)->nullable()->after('document_type');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('training_materials') && Schema::hasColumn('training_materials', 'external_url')) {
            Schema::table('training_materials', function (Blueprint $table) {
                $table->dropColumn('external_url');
            });
        }
    }
};
