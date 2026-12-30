// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';

// Redirect stubs and utility pages stay out of the sitemap. Keep in sync with
// the noindex flags on /founding-member/success, /ds, /status and /unsubscribe.
const SITEMAP_EXCLUDE = new Set([
  '/docs/integrations/figma',
  '/features/coverage',
  '/features/prop-consistency',
  '/integrations/storybook',
  '/unsubscribe',
  '/founding-member/success',
  '/ds',
  '/ds.astro',
  '/status',
]);

// https://astro.build/config
export default defineConfig({
  site: 'https://buoy.design',
  adapter: cloudflare(),
  // Replaced by src/middleware.ts, which applies the same cross-site form
  // check but lets one-click unsubscribe (POST /api/unsubscribe) through.
  security: { checkOrigin: false },
  // /pitch was taken down on 2026-10-13; old links land on the homepage.
  redirects: {
    '/pitch': { status: 301, destination: '/' },
    '/hall-of-shame': { status: 301, destination: '/hardcoded-color-patterns' },
    // Crawlers often guess /sitemap.xml; the generator emits sitemap-index.xml.
    '/sitemap.xml': { status: 301, destination: '/sitemap-index.xml' },
  },
  integrations: [
    react(),
    // Indexable pages only: no API routes, downloads, on-demand scan results,
    // 404, redirect stubs, or utility pages that carry noindex.
    sitemap({
      filter: (page) => {
        if (/\/(api|downloads)\//.test(page) || /\/scan\/[^/]+\/[^/]+/.test(page) || page.endsWith('/404/')) {
          return false;
        }
        const path = new URL(page).pathname.replace(/\/$/, '') || '/';
        return !SITEMAP_EXCLUDE.has(path);
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()]
  }
});