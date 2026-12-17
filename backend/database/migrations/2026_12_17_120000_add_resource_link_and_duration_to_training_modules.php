<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('training_modules', function (Blueprint $table) {
            $table->string('resource_link', 200)->nullable()->after('verification_method');
            $table->decimal('duration_hours', 4, 2)->nullable()->after('resource_link');
        });
    }

    public function down(): void
    {
        Schema::table('training_modules', function (Blueprint $table) {
            $table->dropColumn(['resource_link', 'duration_hours']);
        });
    }
};
