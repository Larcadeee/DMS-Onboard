<!DOCTYPE html><html lang="en"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ETC Onboarding Dashboard</title>
  <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
  <script id="tailwind-config">/** @type {import('tailwindcss').Config} */
globalThis.tailwind = globalThis.tailwind || {};
globalThis.tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'accent': '#C26D1F',
        'light-primary': '#500640',
        'light-on-primary': '#FFFFFF',
        'light-primary-container': '#6B2158',
        'light-on-primary-container': '#FFECF4',
        'light-secondary': '#924C00',
        'light-on-secondary': '#FFFFFF',
        'light-secondary-container': '#FFEDE3',
        'light-on-secondary-container': '#4E2600',
        'light-tertiary': '#162F00',
        'light-on-tertiary': '#FFFFFF',
        'light-tertiary-container': '#E3F2D4',
        'light-on-tertiary-container': '#1C3700',
        'light-error': '#BA1A1A',
        'light-on-error': '#FFFFFF',
        'light-error-container': '#FFDAD6',
        'light-on-error-container': '#93000A',
        'light-background': '#FAF8FA',
        'light-on-background': '#211A1D',
        'light-surface': '#FAF8FA',
        'light-surface-dim': '#E4D6DC',
        'light-surface-bright': '#FFFFFF',
        'light-surface-container-lowest': '#FFFFFF',
        'light-surface-container-low': '#F7F2F5',
        'light-surface-container': '#F2EBF0',
        'light-surface-container-high': '#EDE3E9',
        'light-surface-container-highest': '#E6DCE2',
        'light-on-surface': '#211A1D',
        'light-surface-variant': '#F2DDE7',
        'light-on-surface-variant': '#51434B',
        'light-outline': '#83727B',
        'light-outline-variant': '#D5C1CB',
        'light-inverse-surface': '#362E32',
        'light-inverse-on-surface': '#FBEDF2',
        'light-inverse-primary': '#FFADE1',
        'light-shadow': '#000000',
        'light-scrim': '#000000',
        'dark-primary': '#FFADE1',
        'dark-on-primary': '#591049',
        'dark-primary-container': '#6B2158',
        'dark-on-primary-container': '#FFECF4',
        'dark-secondary': '#FFB781',
        'dark-on-secondary': '#4E2600',
        'dark-secondary-container': '#A15400',
        'dark-on-secondary-container': '#FFE3D1',
        'dark-tertiary': '#A8D37E',
        'dark-on-tertiary': '#1C3700',
        'dark-tertiary-container': '#254700',
        'dark-on-tertiary-container': '#D2FFA4',
        'dark-error': '#FFB4AB',
        'dark-on-error': '#690005',
        'dark-error-container': '#93000A',
        'dark-on-error-container': '#FFDAD6',
        'dark-background': '#181115',
        'dark-on-background': '#EDDFE4',
        'dark-surface': '#181115',
        'dark-surface-dim': '#181115',
        'dark-surface-bright': '#3F373B',
        'dark-surface-container-lowest': '#130C10',
        'dark-surface-container-low': '#211A1D',
        'dark-surface-container': '#251E21',
        'dark-surface-container-high': '#30282C',
        'dark-surface-container-highest': '#3B3237',
        'dark-on-surface': '#EDDFE4',
        'dark-surface-variant': '#51434B',
        'dark-on-surface-variant': '#D5C1CB',
        'dark-outline': '#9E8C95',
        'dark-outline-variant': '#51434B',
        'dark-inverse-surface': '#EDDFE4',
        'dark-inverse-on-surface': '#362E32',
        'dark-inverse-primary': '#91427A',
        'dark-shadow': '#000000',
        'dark-scrim': '#000000',
      },
      borderRadius: {
        'sm': '4px',
        'DEFAULT': '6px',
        'md': '8px',
        'lg': '12px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '32px',
        'section': '40px',
        'page-margin': '24px',
      },
      fontFamily: {
        'display': ['"Outfit"', 'sans-serif'],
        'headline': ['"Outfit"', 'sans-serif'],
        'title': ['"Outfit"', 'sans-serif'],
        'body': ['"Lato"', 'sans-serif'],
        'label': ['"Lato"', 'sans-serif'],
        'mono': ['"Red Hat Mono"', 'monospace'],
      },
      fontSize: {
        'display-lg': ['36px', { lineHeight: '44px', letterSpacing: '-0.5px', fontWeight: '600' }],
        'display-lg-mobile': ['28px', { lineHeight: '36px', letterSpacing: '-0.25px', fontWeight: '600' }],
        'headline-lg': ['24px', { lineHeight: '32px', letterSpacing: '-0.25px', fontWeight: '600' }],
        'headline-md': ['20px', { lineHeight: '28px', letterSpacing: '0px', fontWeight: '600' }],
        'title-md': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '600' }],
        'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '400' }],
        'body-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '400' }],
        'body-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.1px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '20px', letterSpacing: '0.1px', fontWeight: '700' }],
        'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0.2px', fontWeight: '700' }],
        'label-sm': ['11px', { lineHeight: '14px', letterSpacing: '0.3px', fontWeight: '700' }],
        'mono-sm': ['12px', { lineHeight: '16px', letterSpacing: '0px', fontWeight: '500' }],
      },
      transitionDuration: {
        'state-change': '120ms',
        'surface-enter': '200ms',
        'surface-exit': '140ms',
      },
      transitionDelay: {
        'state-change': '0ms',
        'surface-enter': '0ms',
        'surface-exit': '0ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
};
if (typeof module !== 'undefined') module.exports = globalThis.tailwind.config;
</script>
  <link href="https://fonts.googleapis.com/css2?family=Lato:wght@400;700&amp;family=Outfit:wght@500;600;700&amp;family=Red+Hat+Mono:wght@500&amp;display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet">
  <style>
    .material-symbols-outlined, .material-symbols-rounded, .material-symbols-sharp, .material-icons {
      display: inline-block;
      width: 1em;
      height: 1em;
      line-height: 1 !important;
      box-sizing: content-box;
      overflow: hidden;
      white-space: nowrap;
      direction: ltr;
      vertical-align: middle;
    }
    [hidden] { display: none !important; }
  </style>
</head>
<body class="bg-light-surface text-light-on-surface font-body antialiased">
  <div class="min-h-[1024px] flex bg-light-surface" data-stitch-vh="min-h-[1024px]===min-h-screen">

    <!-- Persistent Left Sidebar -->
    <aside id="sidebar" class="hidden lg:flex lg:flex-col lg:w-60 shrink-0 min-h-[1024px] bg-light-surface-container-lowest border-r border-light-outline-variant justify-between" data-stitch-vh="min-h-[1024px]===min-h-screen">
      <div class="flex flex-col">
        <!-- Brand Header -->
        <div class="h-16 px-gutter-lg flex items-center gap-gutter-sm border-b border-light-outline-variant">
          <div class="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">engineering</span>
          </div>
          <div class="flex flex-col">
            <span data-design-text-token="title-md" class="font-title text-title-md text-light-on-surface leading-tight">ETC Portal</span>
            <span data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant">Onboarding</span>
          </div>
        </div>

        <!-- Primary Navigation -->
        <nav aria-label="Main navigation" class="p-gutter-md flex flex-col gap-gutter-xs">
          <a href="#dashboard" aria-current="page" class="flex items-center justify-between px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary transition-colors duration-state-change">
            <span class="flex items-center gap-gutter-sm">
              <span class="material-symbols-outlined text-[20px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">dashboard</span>
              <span data-design-text-token="label-lg" class="font-label text-label-lg">Dashboard</span>
            </span>
          </a>

          <a href="#training-programme" class="flex items-center justify-between px-gutter-md py-gutter-sm rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change">
            <span class="flex items-center gap-gutter-sm">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">school</span>
              <span data-design-text-token="label-lg" class="font-label text-label-lg">Training Programme</span>
            </span>
          </a>

          <a href="#activity-details" class="flex items-center justify-between px-gutter-md py-gutter-sm rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change">
            <span class="flex items-center gap-gutter-sm">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">assignment</span>
              <span data-design-text-token="label-lg" class="font-label text-label-lg">Activity Details</span>
            </span>
          </a>

          <a href="#daily-journals" class="flex items-center justify-between px-gutter-md py-gutter-sm rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change">
            <span class="flex items-center gap-gutter-sm">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">edit_note</span>
              <span data-design-text-token="label-lg" class="font-label text-label-lg">Daily Journals</span>
            </span>
            <!-- COMPONENT: badge-numeric -->
            <span id="nav-journal-badge" data-component-id="badge-numeric" data-component-type="badge" data-component-variant="numeric" role="status" aria-label="1 due today" class="inline-flex items-center justify-center min-w-6 h-6 px-gutter-sm rounded-full bg-light-secondary-container text-light-on-secondary-container tabular-nums">
              <span data-design-text-token="label-md" class="font-label text-label-md">1</span>
            </span>
          </a>

          <a href="#assessments" class="flex items-center justify-between px-gutter-md py-gutter-sm rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change">
            <span class="flex items-center gap-gutter-sm">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">quiz</span>
              <span data-design-text-token="label-lg" class="font-label text-label-lg">Assessments</span>
            </span>
            <!-- COMPONENT: badge-numeric -->
            <span data-component-id="badge-numeric" data-component-type="badge" data-component-variant="numeric" role="status" aria-label="2 pending" class="inline-flex items-center justify-center min-w-6 h-6 px-gutter-sm rounded-full bg-light-surface-container text-light-on-surface-variant tabular-nums">
              <span data-design-text-token="label-md" class="font-label text-label-md">2</span>
            </span>
          </a>

          <a href="#evaluation" class="flex items-center justify-between px-gutter-md py-gutter-sm rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change">
            <span class="flex items-center gap-gutter-sm">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">fact_check</span>
              <span data-design-text-token="label-lg" class="font-label text-label-lg">Evaluation</span>
            </span>
          </a>
        </nav>
      </div>

      <!-- Cohort / Mentor Footer -->
      <div class="p-gutter-md border-t border-light-outline-variant">
        <div class="p-gutter-md rounded-md bg-light-surface-container-low flex flex-col gap-gutter-xs">
          <span data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface">Cohort 2026-Q4</span>
          <span data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant">Mentor: Elena Rostova</span>
          <span data-design-text-token="mono-sm" class="font-mono text-mono-sm text-light-primary">ROT-1 · INFRA</span>
        </div>
      </div>
    </aside>

    <!-- Main Workspace Column -->
    <div class="flex-1 flex flex-col min-w-0">

      <!-- Top Utility Header -->
      <header class="h-16 bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-lg flex items-center justify-between gap-gutter-md sticky top-0 z-20">
        <div class="flex items-center gap-gutter-md">
          <button type="button" id="mobile-nav-toggle" aria-label="Open navigation menu" class="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low">
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">menu</span>
          </button>
          <div class="flex items-center gap-gutter-sm">
            <h1 data-design-text-token="headline-md" class="font-headline text-headline-md text-light-on-surface">Dashboard</h1>
          </div>
        </div>

        <div class="flex items-center gap-gutter-md">
          <!-- Search Bar -->
          <div class="hidden sm:flex items-center relative w-64">
            <span class="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 pointer-events-none" aria-hidden="true">search</span>
            <input type="search" placeholder="Search activities, modules..." aria-label="Search activities and modules" class="w-full pl-9 pr-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-low text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary focus:bg-light-surface-container-lowest transition-colors duration-state-change">
          </div>

          <!-- Notifications -->
          <div class="relative">
            <!-- COMPONENT: button-icon -->
            <button data-component-id="button-icon" data-component-type="button" data-component-variant="icon" type="button" aria-label="Notifications" class="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">notifications</span>
            </button>
            <!-- COMPONENT: badge-dot -->
            <span data-component-id="badge-dot" data-component-type="badge" data-component-variant="dot" role="status" aria-label="Unread notifications" class="inline-block w-2 h-2 rounded-full bg-accent absolute -top-0.5 -right-0.5"></span>
          </div>

          <!-- User Profile -->
          <div class="flex items-center gap-gutter-sm pl-gutter-sm border-l border-light-outline-variant">
            <div class="w-8 h-8 rounded-full bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
              <span data-design-text-token="label-md" class="font-label text-label-md">PN</span>
            </div>
            <div class="hidden md:flex flex-col">
              <span data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface leading-tight">Priya Nair</span>
              <span data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant leading-tight">ETC Associate</span>
            </div>
          </div>
        </div>
      </header>

      <!-- Main Content -->
      <main class="flex-1 p-page-margin max-w-[1360px] w-full mx-auto flex flex-col gap-gutter-lg">

        <!-- Page Greeting & Primary Action -->
        <section class="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div class="flex flex-col gap-gutter-xs">
            <h2 data-design-text-token="headline-lg" class="font-headline text-headline-lg text-light-on-surface text-balance">Welcome back, Priya</h2>
            <p data-design-text-token="body-md" class="font-body text-body-md text-light-on-surface-variant tabular-nums">
              Rotation 1: Infrastructure · Week 4 of 12 · 16 Dec 2026
            </p>
          </div>
          <div class="flex items-center gap-gutter-sm">
            <!-- COMPONENT: button-secondary -->
            <button data-component-id="button-secondary" data-component-type="button" data-component-variant="secondary" type="button" class="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary">
              <span data-design-text-token="label-lg" class="font-label text-label-lg">View Programme</span>
            </button>
            <!-- COMPONENT: button-with-icon -->
            <button id="open-journal-modal-top" data-component-id="button-with-icon" data-component-type="button" data-component-variant="with-icon" type="button" class="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary">
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">edit_note</span>
              <span data-design-text-token="label-lg" class="font-label text-label-lg">Write Today&#39;s Entry</span>
            </button>
          </div>
        </section>

        <!-- Two-Column Workspace: Focused Task Queue + Sidebar Rail -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">

          <!-- Left Main Column (8 cols) -->
          <div class="lg:col-span-8 flex flex-col gap-gutter-lg">

            <!-- Current Module Progress Banner -->
            <!-- COMPONENT: card-elevated -->
            <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <header class="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
                <div class="flex flex-col gap-gutter-xs">
                  <div class="flex items-center gap-gutter-sm">
                    <span data-design-text-token="mono-sm" class="font-mono text-mono-sm text-light-primary bg-light-surface-variant px-gutter-sm py-gutter-xs rounded-sm">ETC-104</span>
                    <h3 data-design-text-token="title-md" class="font-title text-title-md text-light-on-surface">Substation &amp; Grid Safety</h3>
                  </div>
                  <p data-design-text-token="body-md" class="font-body text-body-md text-light-on-surface-variant">
                    Active training module · Next up: Lockout/Tagout Field Verification
                  </p>
                </div>
                <!-- COMPONENT: button-secondary -->
                <button data-component-id="button-secondary" data-component-type="button" data-component-variant="secondary" type="button" class="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change shrink-0">
                  <span data-design-text-token="label-lg" class="font-label text-label-lg">Resume Activity</span>
                </button>
              </header>

              <!-- Progress Bar -->
              <div class="flex flex-col gap-gutter-xs">
                <div class="flex items-center justify-between">
                  <span data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface-variant">Module completion</span>
                  <span data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface tabular-nums">78% (14 / 18 activities)</span>
                </div>
                <div class="w-full h-2 rounded-full bg-light-surface-container-high overflow-hidden" role="progressbar" aria-valuenow="78" aria-valuemin="0" aria-valuemax="100" aria-label="Module completion 78 percent">
                  <div class="h-full bg-light-primary rounded-full" style="width: 78%;"></div>
                </div>
              </div>

              <!-- Compact Summary Strip -->
              <div class="grid grid-cols-3 gap-gutter-md pt-gutter-md border-t border-light-outline-variant">
                <div class="flex flex-col gap-gutter-xs">
                  <span data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant">Activities</span>
                  <span data-design-text-token="headline-md" class="font-headline text-headline-md text-light-on-surface tabular-nums">14 / 18</span>
                </div>
                <div class="flex flex-col gap-gutter-xs">
                  <span data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant">Daily Journals</span>
                  <span data-design-text-token="headline-md" class="font-headline text-headline-md text-light-on-surface tabular-nums">18 / 20</span>
                </div>
                <div class="flex flex-col gap-gutter-xs">
                  <span data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant">Assessments</span>
                  <span data-design-text-token="headline-md" class="font-headline text-headline-md text-light-on-surface tabular-nums">3 / 5</span>
                </div>
              </div>
            </article>

            <!-- Actionable Task Queue (Tabs + Table) -->
            <!-- COMPONENT: card-elevated -->
            <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <header class="flex items-center justify-between gap-gutter-md">
                <div class="flex flex-col gap-gutter-xs">
                  <h3 data-design-text-token="headline-md" class="font-headline text-headline-md text-light-on-surface">Onboarding Task Queue</h3>
                  <p data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant">
                    Upcoming activities, scheduled assessments, and mentor sign-offs
                  </p>
                </div>
              </header>

              <!-- COMPONENT: tabs-horizontal -->
              <div data-component-id="tabs-horizontal" data-component-type="tabs" data-component-variant="horizontal" class="flex flex-col gap-gutter-md">
                <div role="tablist" aria-label="Filter onboarding tasks" class="flex items-center gap-gutter-lg border-b border-light-outline-variant">
                  <button role="tab" id="tab-all" data-filter="all" aria-selected="true" tabindex="0" class="pb-gutter-sm border-b-2 border-light-primary text-light-primary transition-colors duration-state-change">
                    <span data-design-text-token="label-lg" class="font-label text-label-lg">All Tasks (5)</span>
                  </button>
                  <button role="tab" id="tab-in-progress" data-filter="in-progress" aria-selected="false" tabindex="-1" class="pb-gutter-sm border-b-2 border-transparent text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-state-change">
                    <span data-design-text-token="label-lg" class="font-label text-label-lg">In Progress (2)</span>
                  </button>
                  <button role="tab" id="tab-due-soon" data-filter="due-soon" aria-selected="false" tabindex="-1" class="pb-gutter-sm border-b-2 border-transparent text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-state-change">
                    <span data-design-text-token="label-lg" class="font-label text-label-lg">Due Soon (2)</span>
                  </button>
                </div>

                <!-- Table -->
                <div class="w-full overflow-x-auto border border-light-outline-variant rounded-md">
                  <!-- COMPONENT: table-interactive -->
                  <div data-component-id="table-interactive" data-component-type="table" data-component-variant="interactive">
                    <table class="w-full text-left border-collapse">
                      <thead class="bg-light-surface-container-low border-b border-light-outline-variant">
                        <tr>
                          <th scope="col" class="px-gutter-md py-gutter-sm text-light-on-surface-variant">
                            <span data-design-text-token="label-md" class="font-label text-label-md">Activity / Assessment</span>
                          </th>
                          <th scope="col" class="px-gutter-md py-gutter-sm text-light-on-surface-variant">
                            <span data-design-text-token="label-md" class="font-label text-label-md">Type</span>
                          </th>
                          <th scope="col" aria-sort="ascending" class="px-gutter-md py-gutter-sm text-light-on-surface">
                            <span data-design-text-token="label-md" class="font-label text-label-md">Due Date</span>
                          </th>
                          <th scope="col" class="px-gutter-md py-gutter-sm text-light-on-surface-variant">
                            <span data-design-text-token="label-md" class="font-label text-label-md">Status</span>
                          </th>
                          <th scope="col" class="px-gutter-md py-gutter-sm text-right text-light-on-surface-variant">
                            <span data-design-text-token="label-md" class="font-label text-label-md">Action</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody id="task-table-body" class="divide-y divide-light-outline-variant">
                        <tr data-status="due-soon" class="hover:bg-light-surface-container-low transition-colors duration-state-change">
                          <td class="px-gutter-md py-gutter-sm">
                            <div class="flex flex-col">
                              <span data-design-text-token="label-lg" class="font-label text-label-lg text-light-on-surface">Lockout/Tagout Field Verification</span>
                              <span data-design-text-token="mono-sm" class="font-mono text-mono-sm text-light-on-surface-variant">ETC-104 · Practical</span>
                            </div>
                          </td>
                          <td class="px-gutter-md py-gutter-sm text-light-on-surface-variant">
                            <span data-design-text-token="body-md" class="font-body text-body-md">Activity</span>
                          </td>
                          <td class="px-gutter-md py-gutter-sm text-light-on-surface tabular-nums">
                            <span data-design-text-token="body-md" class="font-body text-body-md">17 Dec 2026</span>
                          </td>
                          <td class="px-gutter-md py-gutter-sm">
                            <!-- COMPONENT: badge-warning -->
                            <span data-component-id="badge-warning" data-component-type="badge" data-component-variant="warning" role="status" class="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container">
                              <span class="material-symbols-outlined text-[14px]" aria-hidden="true">schedule</span>
                              <span data-design-text-token="label-md" class="font-label text-label-md">Due Soon</span>
                            </span>
                          </td>
                          <td class="px-gutter-md py-gutter-sm text-right">
                            <button type="button" class="text-light-primary hover:underline font-label text-label-md">
                              <span data-design-text-token="label-md">Open</span>
                            </button>
                          </td>
                        </tr>

                        <tr data-status="in-progress" class="hover:bg-light-surface-container-low transition-colors duration-state-change">
                          <td class="px-gutter-md py-gutter-sm">
                            <div class="flex flex-col">
                              <span data-design-text-token="label-lg" class="font-label text-label-lg text-light-on-surface">Telemetry Fault Diagnostics Quiz</span>
                              <span data-design-text-token="mono-sm" class="font-mono text-mono-sm text-light-on-surface-variant">ASM-202 · Module 4</span>
                            </div>
                          </td>
                          <td class="px-gutter-md py-gutter-sm text-light-on-surface-variant">
                            <span data-design-text-token="body-md" class="font-body text-body-md">Assessment</span>
                          </td>
                          <td class="px-gutter-md py-gutter-sm text-light-on-surface tabular-nums">
                            <span data-design-text-token="body-md" class="font-body text-body-md">18 Dec 2026</span>
                          </td>
                          <td class="px-gutter-md py-gutter-sm">
                            <!-- COMPONENT: badge-status -->
                            <span data-component-id="badge-status" data-component-type="badge" data-component-variant="status" role="status" class="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface-variant">
                              <span data-design-text-token="label-md" class="font-label text-label-md">In Progress</span>
                            </span>
                          </td>
                          <td class="px-gutter-md py-gutter-sm text-right">
                            <button type="button" class="text-light-primary hover:underline font-label text-label-md">
                              <span data-design-text-token="label-md">Resume</span>
                            </button>
                          </td>
                        </tr>

                        <tr data-status="due-soon" class="hover:bg-light-surface-container-low transition-colors duration-state-change">
                          <td class="px-gutter-md py-gutter-sm">
                            <div class="flex flex-col">
                              <span data-design-text-token="label-lg" class="font-label text-label-lg text-light-on-surface">Peer Review: Telemetry Audit</span>
                              <span data-design-text-token="mono-sm" class="font-mono text-mono-sm text-light-on-surface-variant">ASM-205 · Peer Sign-off</span>
                            </div>
                          </td>
                          <td class="px-gutter-md py-gutter-sm text-light-on-surface-variant">
                            <span data-design-text-token="body-md" class="font-body text-body-md">Assessment</span>
                          </td>
                          <td class="px-gutter-md py-gutter-sm text-light-on-surface tabular-nums">
                            <span data-design-text-token="body-md" class="font-body text-body-md">19 Dec 2026</span>
                          </td>
                          <td class="px-gutter-md py-gutter-sm">
                            <!-- COMPONENT: badge-warning -->
                            <span data-component-id="badge-warning" data-component-type="badge" data-component-variant="warning" role="status" class="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container">
                              <span class="material-symbols-outlined text-[14px]" aria-hidden="true">schedule</span>
                              <span data-design-text-token="label-md" class="font-label text-label-md">Due Soon</span>
                            </span>
                          </td>
                          <td class="px-gutter-md py-gutter-sm text-right">
                            <button type="button" class="text-light-primary hover:underline font-label text-label-md">
                              <span data-design-text-token="label-md">Start</span>
                            </button>
                          </td>
                        </tr>

                        <tr data-status="in-progress" class="hover:bg-light-surface-container-low transition-colors duration-state-change">
                          <td class="px-gutter-md py-gutter-sm">
                            <div class="flex flex-col">
                              <span data-design-text-token="label-lg" class="font-label text-label-lg text-light-on-surface">Mid-Point Competency Self-Review</span>
                              <span data-design-text-token="mono-sm" class="font-mono text-mono-sm text-light-on-surface-variant">EVL-01 · Rotation 1</span>
                            </div>
                          </td>
                          <td class="px-gutter-md py-gutter-sm text-light-on-surface-variant">
                            <span data-design-text-token="body-md" class="font-body text-body-md">Evaluation</span>
                          </td>
                          <td class="px-gutter-md py-gutter-sm text-light-on-surface tabular-nums">
                            <span data-design-text-token="body-md" class="font-body text-body-md">22 Dec 2026</span>
                          </td>
                          <td class="px-gutter-md py-gutter-sm">
                            <!-- COMPONENT: badge-status -->
                            <span data-component-id="badge-status" data-component-type="badge" data-component-variant="status" role="status" class="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface-variant">
                              <span data-design-text-token="label-md" class="font-label text-label-md">In Progress</span>
                            </span>
                          </td>
                          <td class="px-gutter-md py-gutter-sm text-right">
                            <button type="button" class="text-light-primary hover:underline font-label text-label-md">
                              <span data-design-text-token="label-md">Continue</span>
                            </button>
                          </td>
                        </tr>

                        <tr data-status="completed" class="hover:bg-light-surface-container-low transition-colors duration-state-change">
                          <td class="px-gutter-md py-gutter-sm">
                            <div class="flex flex-col">
                              <span data-design-text-token="label-lg" class="font-label text-label-lg text-light-on-surface">High-Voltage PPE &amp; Clearance Briefing</span>
                              <span data-design-text-token="mono-sm" class="font-mono text-mono-sm text-light-on-surface-variant">ETC-103 · Completed</span>
                            </div>
                          </td>
                          <td class="px-gutter-md py-gutter-sm text-light-on-surface-variant">
                            <span data-design-text-token="body-md" class="font-body text-body-md">Activity</span>
                          </td>
                          <td class="px-gutter-md py-gutter-sm text-light-on-surface tabular-nums">
                            <span data-design-text-token="body-md" class="font-body text-body-md">14 Dec 2026</span>
                          </td>
                          <td class="px-gutter-md py-gutter-sm">
                            <!-- COMPONENT: badge-success -->
                            <span data-component-id="badge-success" data-component-type="badge" data-component-variant="success" role="status" class="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-tertiary-container text-light-on-tertiary-container">
                              <span class="material-symbols-outlined text-[14px]" aria-hidden="true">check_circle</span>
                              <span data-design-text-token="label-md" class="font-label text-label-md">Completed</span>
                            </span>
                          </td>
                          <td class="px-gutter-md py-gutter-sm text-right">
                            <button type="button" class="text-light-on-surface-variant hover:text-light-on-surface hover:underline font-label text-label-md">
                              <span data-design-text-token="label-md">Review</span>
                            </button>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </article>
          </div>

          <!-- Right Sidebar Rail (4 cols) -->
          <div class="lg:col-span-4 flex flex-col gap-gutter-lg">

            <!-- Daily Journal Prompt Card -->
            <!-- COMPONENT: card-action -->
            <article data-component-id="card-action" data-component-type="card" data-component-variant="action" class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <header class="flex items-start justify-between gap-gutter-sm">
                <div class="flex flex-col gap-gutter-xs">
                  <h3 data-design-text-token="title-md" class="font-title text-title-md text-light-on-surface">Today&#39;s Daily Journal</h3>
                  <p id="journal-due-text" data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant tabular-nums">Day 19 · Due today before 17:00</p>
                </div>
                <span id="journal-status-pill" data-component-id="badge-warning" data-component-type="badge" data-component-variant="warning" role="status" class="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container shrink-0">
                  <span class="material-symbols-outlined text-[14px]" aria-hidden="true">schedule</span>
                  <span data-design-text-token="label-md" class="font-label text-label-md">Pending</span>
                </span>
              </header>

              <div class="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-xs">
                <span data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface">Reflection prompt</span>
                <p data-design-text-token="body-md" class="font-body text-body-md text-light-on-surface-variant text-pretty">
                  Summarize key safety checks from the substation lockout walkthrough and note any open questions for your mentor.
                </p>
              </div>

              <div class="flex items-center justify-between text-light-on-surface-variant">
                <span data-design-text-token="body-sm" class="font-body text-body-sm">Current streak</span>
                <span data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface tabular-nums">18 consecutive days</span>
              </div>

              <footer class="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                <!-- COMPONENT: button-primary -->
                <button id="open-journal-modal-card" data-component-id="button-primary" data-component-type="button" data-component-variant="primary" type="button" class="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary">
                  <span data-design-text-token="label-lg" class="font-label text-label-lg">Log Daily Journal</span>
                </button>
              </footer>
            </article>

            <!-- Evaluation Readiness Card -->
            <!-- COMPONENT: card-elevated -->
            <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <header class="flex flex-col gap-gutter-xs">
                <div class="flex items-center justify-between gap-gutter-sm">
                  <h3 data-design-text-token="title-md" class="font-title text-title-md text-light-on-surface">Mid-Point Evaluation</h3>
                  <span data-design-text-token="mono-sm" class="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">22 Dec 2026</span>
                </div>
                <p data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant">
                  Reviewer: Elena Rostova · Lead Coordinator
                </p>
              </header>

              <ul class="flex flex-col gap-gutter-sm divide-y divide-light-outline-variant">
                <li class="flex items-center justify-between pt-gutter-xs">
                  <span class="flex items-center gap-gutter-sm">
                    <span class="material-symbols-outlined text-[18px] text-light-tertiary" aria-hidden="true">check_circle</span>
                    <span data-design-text-token="body-md" class="font-body text-body-md text-light-on-surface">Safety &amp; Compliance Labs</span>
                  </span>
                  <span data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface-variant tabular-nums">4 / 4</span>
                </li>
                <li class="flex items-center justify-between pt-gutter-sm">
                  <span class="flex items-center gap-gutter-sm">
                    <span class="material-symbols-outlined text-[18px] text-light-secondary" aria-hidden="true">pending</span>
                    <span data-design-text-token="body-md" class="font-body text-body-md text-light-on-surface">Daily Journal Logs</span>
                  </span>
                  <span data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface-variant tabular-nums">18 / 20</span>
                </li>
                <li class="flex items-center justify-between pt-gutter-sm">
                  <span class="flex items-center gap-gutter-sm">
                    <span class="material-symbols-outlined text-[18px] text-light-secondary" aria-hidden="true">pending</span>
                    <span data-design-text-token="body-md" class="font-body text-body-md text-light-on-surface">Peer Telemetry Audit</span>
                  </span>
                  <span data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface-variant">Pending</span>
                </li>
              </ul>

              <footer class="pt-gutter-sm border-t border-light-outline-variant">
                <!-- COMPONENT: button-secondary -->
                <button data-component-id="button-secondary" data-component-type="button" data-component-variant="secondary" type="button" class="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change">
                  <span data-design-text-token="label-lg" class="font-label text-label-lg">View Evaluation Rubric</span>
                </button>
              </footer>
            </article>

          </div>
        </div>
      </main>
    </div>
  </div>

  <!-- Quick Daily Journal Modal -->
  <div id="journal-modal" hidden role="dialog" aria-modal="true" aria-labelledby="journal-modal-title" class="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/40 p-gutter-md">
    <div class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-lg max-w-lg w-full p-gutter-lg flex flex-col gap-gutter-md">
      <header class="flex items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
        <div class="flex flex-col">
          <h3 id="journal-modal-title" data-design-text-token="headline-md" class="font-headline text-headline-md text-light-on-surface">Log Daily Journal — Day 19</h3>
          <span data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant">16 Dec 2026 · Rotation 1: Infrastructure</span>
        </div>
        <button id="close-journal-modal" type="button" aria-label="Close journal dialog" class="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
        </button>
      </header>

      <form id="journal-form" class="flex flex-col gap-gutter-md">
        <div class="flex flex-col gap-gutter-xs">
          <label for="journal-activity" data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface">Related Activity</label>
          <select id="journal-activity" class="rounded border border-light-outline-variant bg-light-surface-container-lowest text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary">
            <option>ETC-104: Lockout/Tagout Field Verification</option>
            <option>ETC-103: High-Voltage PPE &amp; Clearance Briefing</option>
            <option>ASM-202: Telemetry Fault Diagnostics</option>
          </select>
        </div>

        <div class="flex flex-col gap-gutter-xs">
          <label for="journal-notes" data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface">Daily Reflection &amp; Observations</label>
          <textarea id="journal-notes" rows="4" required placeholder="Document key procedures observed, safety checks completed, and questions for Elena Rostova..." class="rounded border border-light-outline-variant bg-light-surface-container-lowest text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-light-primary"></textarea>
        </div>

        <footer class="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
          <button id="cancel-journal-modal" type="button" class="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low">
            <span data-design-text-token="label-lg" class="font-label text-label-lg">Cancel</span>
          </button>
          <button type="submit" class="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container">
            <span data-design-text-token="label-lg" class="font-label text-label-lg">Save Journal Entry</span>
          </button>
        </footer>
      </form>
    </div>
  </div>

  <script>
    (function () {
      // Tab filtering for Onboarding Task Queue
      var tabButtons = document.querySelectorAll('[role="tab"][data-filter]');
      var tableRows = document.querySelectorAll('#task-table-body tr');

      tabButtons.forEach(function (btn) {
        btn.addEventListener('click', function () {
          var filter = btn.getAttribute('data-filter');
          tabButtons.forEach(function (t) {
            var isSelected = t === btn;
            t.setAttribute('aria-selected', isSelected ? 'true' : 'false');
            t.setAttribute('tabindex', isSelected ? '0' : '-1');
            if (isSelected) {
              t.classList.remove('border-transparent', 'text-light-on-surface-variant');
              t.classList.add('border-light-primary', 'text-light-primary');
            } else {
              t.classList.remove('border-light-primary', 'text-light-primary');
              t.classList.add('border-transparent', 'text-light-on-surface-variant');
            }
          });

          tableRows.forEach(function (row) {
            var status = row.getAttribute('data-status');
            if (filter === 'all' || status === filter) {
              row.classList.remove('hidden');
            } else {
              row.classList.add('hidden');
            }
          });
        });
      });

      // Mobile sidebar toggle
      var mobileToggle = document.getElementById('mobile-nav-toggle');
      var sidebar = document.getElementById('sidebar');
      if (mobileToggle && sidebar) {
        mobileToggle.addEventListener('click', function () {
          sidebar.classList.toggle('hidden');
          sidebar.classList.toggle('flex');
          sidebar.classList.toggle('flex-col');
          sidebar.classList.toggle('fixed');
          sidebar.classList.toggle('inset-y-0');
          sidebar.classList.toggle('left-0');
          sidebar.classList.toggle('z-40');
          sidebar.classList.toggle('w-60');
        });
      }

      // Quick Daily Journal Modal
      var modal = document.getElementById('journal-modal');
      var openTop = document.getElementById('open-journal-modal-top');
      var openCard = document.getElementById('open-journal-modal-card');
      var closeBtn = document.getElementById('close-journal-modal');
      var cancelBtn = document.getElementById('cancel-journal-modal');
      var form = document.getElementById('journal-form');

      function openModal() {
        if (modal) modal.removeAttribute('hidden');
      }
      function closeModal() {
        if (modal) modal.setAttribute('hidden', '');
      }

      if (openTop) openTop.addEventListener('click', openModal);
      if (openCard) openCard.addEventListener('click', openModal);
      if (closeBtn) closeBtn.addEventListener('click', closeModal);
      if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

      if (form) {
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var pill = document.getElementById('journal-status-pill');
          var dueText = document.getElementById('journal-due-text');
          var navBadge = document.getElementById('nav-journal-badge');
          if (pill) {
            pill.className = 'inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-tertiary-container text-light-on-tertiary-container shrink-0';
            pill.innerHTML = '<span class="material-symbols-outlined text-[14px]" aria-hidden="true">check_circle</span><span data-design-text-token="label-md" class="font-label text-label-md">Logged Today</span>';
          }
          if (dueText) dueText.textContent = 'Day 19 · Submitted 16 Dec 2026';
          if (navBadge) navBadge.setAttribute('hidden', '');
          closeModal();
        });
      }
    })();
  </script>


</body></html>