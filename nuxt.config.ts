import tailwindcss from '@tailwindcss/vite'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',

  // Admin app behind a demo login: no SEO needs, so ship an SPA and keep Worker CPU for /api.
  ssr: false,

  devtools: { enabled: true },

  modules: [
    '@nuxt/eslint',
    '@nuxt/fonts',
    '@nuxtjs/color-mode',
    '@nuxtjs/i18n',
    '@pinia/nuxt',
    '@vueuse/nuxt',
    'shadcn-nuxt',
  ],

  css: ['~/assets/css/main.css'],

  // Components are named by file (AppSidebar, PageHeader, …), not by folder.
  // ui/ is registered by shadcn-nuxt (Button, Sidebar, …), so it is skipped here.
  components: [{ path: '~/components', pathPrefix: false, ignore: ['ui/**'] }],

  vite: {
    plugins: [tailwindcss()],
  },

  app: {
    head: {
      title: 'Sharabat Admin',
      htmlAttrs: { lang: 'ar-SA', dir: 'rtl' },
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/brand/sharabat-icon.svg' }],
      meta: [{ name: 'theme-color', content: '#1C2E45' }],
      script: [
        {
          // Set lang/dir from the locale cookie before first paint (no LTR/RTL flash in the SPA shell).
          // Keep in sync with app/plugins/locale-persist.client.ts.
          innerHTML: `(function(){var en=/(?:^|; )sharabat_locale=(%22)?en/.test(document.cookie);var h=document.documentElement;h.lang=en?'en-SA':'ar-SA';h.dir=en?'ltr':'rtl'})()`,
          tagPosition: 'head',
        },
      ],
    },
  },

  runtimeConfig: {
    // Artificial /api latency in ms (server/middleware/02.latency.ts). NUXT_MOCK_LATENCY_MAX=0 disables it.
    mockLatencyMin: 150,
    mockLatencyMax: 450,
    public: {
      // '/api' = Nitro mock routes. Point at the ASP.NET Core API later; no page changes.
      apiBase: '/api',
    },
  },

  shadcn: {
    prefix: '',
    componentDir: '@/components/ui',
  },

  colorMode: {
    classSuffix: '',
    preference: 'system',
    fallback: 'light',
    storageKey: 'sharabat-color-mode',
  },

  fonts: {
    defaults: {
      weights: [400, 500, 600, 700],
      styles: ['normal'],
      subsets: ['latin', 'arabic'],
    },
    families: [
      // No generated metric fallbacks for Outfit: they are local system fonts (Segoe UI, Arial…)
      // that contain Arabic glyphs and would win over IBM Plex Sans Arabic for Arabic text.
      { name: 'Outfit', provider: 'google', fallbacks: [] },
      // Second in the stack, so @nuxt/fonts won't pick it up from CSS on its own: `global` emits its
      // @font-face rules. Arabic subset only; Outfit covers Latin.
      { name: 'IBM Plex Sans Arabic', provider: 'google', global: true, subsets: ['arabic'], fallbacks: [] },
    ],
  },

  i18n: {
    defaultLocale: 'ar',
    strategy: 'no_prefix',
    locales: [
      { code: 'ar', language: 'ar-SA', dir: 'rtl', name: 'العربية', file: 'ar.json' },
      { code: 'en', language: 'en-SA', dir: 'ltr', name: 'English', file: 'en.json' },
    ],
    // Arabic is the default for everyone; the user's explicit choice is persisted by
    // app/plugins/locale-persist.client.ts (browser-language detection would override 'ar').
    detectBrowserLanguage: false,
    // Locale files are precompiled at build time, so the runtime message compiler is not shipped.
    bundle: { dropMessageCompiler: true },
  },

  eslint: {
    config: {
      stylistic: false,
    },
  },

  nitro: {
    preset: 'cloudflare_module',
    // /api errors leave as RFC 7807 ProblemDetails.
    errorHandler: '~~/server/error.ts',
    cloudflare: {
      nodeCompat: true,
      deployConfig: false,
    },
  },

  typescript: {
    strict: true,
  },
})
