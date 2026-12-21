<!DOCTYPE html><html lang="en"><head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Activity Details — ETC Onboarding</title>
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
          <a href="../onboarding-dashboard/OnboardingDashboard.html" class="flex items-center justify-between px-gutter-md py-gutter-sm rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change">
            <span class="flex items-center gap-gutter-sm">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">dashboard</span>
              <span data-design-text-token="label-lg" class="font-label text-label-lg">Dashboard</span>
            </span>
          </a>

          <a href="../training-programme/TrainingProgramme.html" class="flex items-center justify-between px-gutter-md py-gutter-sm rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change">
            <span class="flex items-center gap-gutter-sm">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">school</span>
              <span data-design-text-token="label-lg" class="font-label text-label-lg">Training Programme</span>
            </span>
          </a>

          <a href="#activity-details" aria-current="page" class="flex items-center justify-between px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary transition-colors duration-state-change">
            <span class="flex items-center gap-gutter-sm">
              <span class="material-symbols-outlined text-[20px]" style="font-variation-settings: &#39;FILL&#39; 1;" aria-hidden="true">assignment</span>
              <span data-design-text-token="label-lg" class="font-label text-label-lg">Activity Details</span>
            </span>
          </a>

          <a href="../daily-journals/DailyJournals.html" class="flex items-center justify-between px-gutter-md py-gutter-sm rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change">
            <span class="flex items-center gap-gutter-sm">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">edit_note</span>
              <span data-design-text-token="label-lg" class="font-label text-label-lg">Daily Journals</span>
            </span>
            <!-- COMPONENT: badge-numeric -->
            <span data-component-id="badge-numeric" data-component-type="badge" data-component-variant="numeric" role="status" aria-label="1 due today" class="inline-flex items-center justify-center min-w-6 h-6 px-gutter-sm rounded-full bg-light-secondary-container text-light-on-secondary-container tabular-nums">
              <span data-design-text-token="label-md" class="font-label text-label-md">1</span>
            </span>
          </a>

          <a href="../assessments/Assessments.html" class="flex items-center justify-between px-gutter-md py-gutter-sm rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change">
            <span class="flex items-center gap-gutter-sm">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">quiz</span>
              <span data-design-text-token="label-lg" class="font-label text-label-lg">Assessments</span>
            </span>
            <!-- COMPONENT: badge-numeric -->
            <span data-component-id="badge-numeric" data-component-type="badge" data-component-variant="numeric" role="status" aria-label="2 pending" class="inline-flex items-center justify-center min-w-6 h-6 px-gutter-sm rounded-full bg-light-surface-container text-light-on-surface-variant tabular-nums">
              <span data-design-text-token="label-md" class="font-label text-label-md">2</span>
            </span>
          </a>

          <a href="../evaluation/Evaluation.html" class="flex items-center justify-between px-gutter-md py-gutter-sm rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change">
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
            <h1 data-design-text-token="headline-md" class="font-headline text-headline-md text-light-on-surface">Activity Details</h1>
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

        <!-- Breadcrumb & Title -->
        <section class="flex flex-col gap-gutter-sm">
          <div class="flex items-center gap-gutter-xs text-light-on-surface-variant">
            <a href="../training-programme/TrainingProgramme.html" class="hover:underline">
              <span data-design-text-token="body-sm" class="font-body text-body-sm">Training Programme</span>
            </a>
            <span data-design-text-token="body-sm" class="font-body text-body-sm">/</span>
            <span data-design-text-token="mono-sm" class="font-mono text-mono-sm text-light-primary">ETC-104</span>
            <span data-design-text-token="body-sm" class="font-body text-body-sm">/</span>
            <span data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface">Activity 15</span>
          </div>

          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div class="flex flex-col gap-gutter-xs">
              <div class="flex flex-wrap items-center gap-gutter-sm">
                <h2 data-design-text-token="headline-lg" class="font-headline text-headline-lg text-light-on-surface text-balance">Lockout/Tagout Field Verification</h2>
                <span id="activity-status-pill" data-component-id="badge-warning" data-component-type="badge" data-component-variant="warning" role="status" class="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container">
                  <span class="material-symbols-outlined text-[14px]" aria-hidden="true">schedule</span>
                  <span data-design-text-token="label-md" class="font-label text-label-md">Due Soon</span>
                </span>
              </div>
              <p data-design-text-token="body-md" class="font-body text-body-md text-light-on-surface-variant tabular-nums">
                Module ETC-104: Substation &amp; Grid Safety · Practical · Est. 90 mins
              </p>
            </div>

            <div class="flex items-center gap-gutter-sm">
              <!-- COMPONENT: button-with-icon -->
              <button id="submit-signoff-btn" data-component-id="button-with-icon" data-component-type="button" data-component-variant="with-icon" type="button" class="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary">
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">task_alt</span>
                <span data-design-text-token="label-lg" class="font-label text-label-lg">Request Mentor Sign-Off</span>
              </button>
            </div>
          </div>
        </section>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">

          <!-- Left 8 Cols: Brief & Verification Checklist -->
          <div class="lg:col-span-8 flex flex-col gap-gutter-lg">

            <!-- Activity Brief -->
            <!-- COMPONENT: card-elevated -->
            <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <header>
                <h3 data-design-text-token="headline-md" class="font-headline text-headline-md text-light-on-surface">Activity Brief &amp; Objectives</h3>
              </header>
              <p data-design-text-token="body-md" class="font-body text-body-md text-light-on-surface-variant text-pretty max-w-prose">
                Demonstrate the full 3-point electrical isolation and lockout/tagout (LOTO) sequence on Substation Bay 4 under mentor observation. You must verify the isolation permit, apply personal lock hardware, test for zero energy, and log relay readings before work clearance is granted.
              </p>
            </article>

            <!-- Interactive Verification Checklist -->
            <!-- COMPONENT: card-elevated -->
            <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <header class="flex items-center justify-between gap-gutter-sm">
                <div class="flex flex-col gap-gutter-xs">
                  <h3 data-design-text-token="headline-md" class="font-headline text-headline-md text-light-on-surface">Field Verification Steps</h3>
                  <p data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant">
                    Check off each procedure step as completed on site.
                  </p>
                </div>
                <span id="checklist-counter" data-design-text-token="label-md" class="font-label text-label-md text-light-primary tabular-nums">2 / 4 verified</span>
              </header>

              <div class="flex flex-col divide-y divide-light-outline-variant border border-light-outline-variant rounded-md">
                <label class="flex items-start gap-gutter-md p-gutter-md hover:bg-light-surface-container-low cursor-pointer transition-colors duration-state-change">
                  <input type="checkbox" checked class="loto-step mt-1 rounded-sm border-light-outline text-light-primary focus:ring-light-primary">
                  <div class="flex flex-col gap-gutter-xs">
                    <span data-design-text-token="label-lg" class="font-label text-label-lg text-light-on-surface">1. Verify Isolation Permit &amp; Breaker ID</span>
                    <span data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant">Cross-check Bay 4 schematic against active switching order SW-409.</span>
                  </div>
                </label>

                <label class="flex items-start gap-gutter-md p-gutter-md hover:bg-light-surface-container-low cursor-pointer transition-colors duration-state-change">
                  <input type="checkbox" checked class="loto-step mt-1 rounded-sm border-light-outline text-light-primary focus:ring-light-primary">
                  <div class="flex flex-col gap-gutter-xs">
                    <span data-design-text-token="label-lg" class="font-label text-label-lg text-light-on-surface">2. Apply Personal Padlock &amp; Tagout Card</span>
                    <span data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant">Attach numbered lock and signed LOTO tag to primary disconnect handle.</span>
                  </div>
                </label>

                <label class="flex items-start gap-gutter-md p-gutter-md hover:bg-light-surface-container-low cursor-pointer transition-colors duration-state-change">
                  <input type="checkbox" class="loto-step mt-1 rounded-sm border-light-outline text-light-primary focus:ring-light-primary">
                  <div class="flex flex-col gap-gutter-xs">
                    <span data-design-text-token="label-lg" class="font-label text-label-lg text-light-on-surface">3. Confirm Zero-Energy Voltage Test</span>
                    <span data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant">Perform live-dead-live check using calibrated CAT IV voltage tester.</span>
                  </div>
                </label>

                <label class="flex items-start gap-gutter-md p-gutter-md hover:bg-light-surface-container-low cursor-pointer transition-colors duration-state-change">
                  <input type="checkbox" class="loto-step mt-1 rounded-sm border-light-outline text-light-primary focus:ring-light-primary">
                  <div class="flex flex-col gap-gutter-xs">
                    <span data-design-text-token="label-lg" class="font-label text-label-lg text-light-on-surface">4. Record Relay Readings in Field Log</span>
                    <span data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant">Log timestamp and relay IDs in today&#39;s Daily Journal before mentor sign-off.</span>
                  </div>
                </label>
              </div>
            </article>

          </div>

          <!-- Right 4 Cols: Metadata & Resources -->
          <div class="lg:col-span-4 flex flex-col gap-gutter-lg">

            <!-- Metadata Card -->
            <!-- COMPONENT: card-elevated -->
            <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <header>
                <h3 data-design-text-token="title-md" class="font-title text-title-md text-light-on-surface">Activity Summary</h3>
              </header>

              <dl class="flex flex-col gap-gutter-sm divide-y divide-light-outline-variant">
                <div class="flex items-center justify-between pt-gutter-xs">
                  <dt data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant">Due Date</dt>
                  <dd data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface tabular-nums">17 Dec 2026</dd>
                </div>
                <div class="flex items-center justify-between pt-gutter-sm">
                  <dt data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant">Supervisor</dt>
                  <dd data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface">Elena Rostova</dd>
                </div>
                <div class="flex items-center justify-between pt-gutter-sm">
                  <dt data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant">Location</dt>
                  <dd data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface">Substation Bay 4</dd>
                </div>
                <div class="flex items-center justify-between pt-gutter-sm">
                  <dt data-design-text-token="body-sm" class="font-body text-body-sm text-light-on-surface-variant">Verification</dt>
                  <dd data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface">On-site Sign-off</dd>
                </div>
              </dl>
            </article>

            <!-- Reference Materials -->
            <!-- COMPONENT: card-elevated -->
            <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" class="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <header>
                <h3 data-design-text-token="title-md" class="font-title text-title-md text-light-on-surface">Reference Documents</h3>
              </header>

              <div class="flex flex-col gap-gutter-sm">
                <a href="#sop-loto" class="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary flex items-center justify-between gap-gutter-sm transition-colors duration-state-change">
                  <span class="flex items-center gap-gutter-sm">
                    <span class="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">description</span>
                    <span data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface">SOP-LOTO-2026</span>
                  </span>
                  <span class="material-symbols-outlined text-[16px] text-light-on-surface-variant" aria-hidden="true">open_in_new</span>
                </a>

                <a href="#bay4-diagram" class="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary flex items-center justify-between gap-gutter-sm transition-colors duration-state-change">
                  <span class="flex items-center gap-gutter-sm">
                    <span class="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">schema</span>
                    <span data-design-text-token="label-md" class="font-label text-label-md text-light-on-surface">Bay 4 Single-Line Diagram</span>
                  </span>
                  <span class="material-symbols-outlined text-[16px] text-light-on-surface-variant" aria-hidden="true">open_in_new</span>
                </a>
              </div>
            </article>

          </div>
        </div>
      </main>
    </div>
  </div>

  <script>
    (function () {
      var checkboxes = document.querySelectorAll('.loto-step');
      var counter = document.getElementById('checklist-counter');
      function updateCount() {
        var checked = document.querySelectorAll('.loto-step:checked').length;
        if (counter) counter.textContent = checked + ' / ' + checkboxes.length + ' verified';
      }
      checkboxes.forEach(function (cb) {
        cb.addEventListener('change', updateCount);
      });

      var signoffBtn = document.getElementById('submit-signoff-btn');
      var statusPill = document.getElementById('activity-status-pill');
      if (signoffBtn && statusPill) {
        signoffBtn.addEventListener('click', function () {
          statusPill.className = 'inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-tertiary-container text-light-on-tertiary-container';
          statusPill.innerHTML = '<span class="material-symbols-outlined text-[14px]" aria-hidden="true">check_circle</span><span data-design-text-token="label-md" class="font-label text-label-md">Sign-off Requested</span>';
        });
      }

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
    })();
  </script>


</body></html>