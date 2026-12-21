<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('programme_phases') && ! Schema::hasColumn('programme_phases', 'deleted_at')) {
            Schema::table('programme_phases', function (Blueprint $table) {
                $table->softDeletes();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('programme_phases') && Schema::hasColumn('programme_phases', 'deleted_at')) {
            Schema::table('programme_phases', function (Blueprint $table) {
                $table->dropSoftDeletes();
            });
        }
    }
};
