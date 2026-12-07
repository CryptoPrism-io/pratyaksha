import fs from 'node:fs';
import { defineConfig, devices, firefox, webkit } from '@playwright/test';
import { CHROME, EVIDENCE, WORKERS, preview, reporters } from './tests/support/suite';

/**
 * The classic suite: the unit and server tests, and the classic pages on a matrix of devices.
 * The phone and new desktop suites have their own configs (tests/thumb, tests/desktop).
 *
 * It runs against the production build in `dist/` (`VITE_API_BASE_URL="" npm run build`), served
 * on port 4190 for the run, with every /api call answered by the test itself.
 */
const BASE_URL = 'http://localhost:4190';
const LOCAL = !process.env.CI;

/** The page tests; `unit` is the only project that runs tests/unit and tests/server. */
const PAGES = 'ui/**/*.spec.ts';

/**
 * A phone or tablet. Its descriptor names WebKit, which the Playwright image on CI has. A laptop
 * has only Chrome, so there the same screen size, touch and user agent are emulated in Chrome.
 */
const handheld = (name: string) => ({ ...devices[name], ...(LOCAL ? { defaultBrowserType: 'chromium' as const, ...CHROME } : {}) });

/** True when a browser engine this machine was asked for is not installed; its tests skip and say so. */
const missing = (engine: { executablePath(): string }) => !fs.existsSync(engine.executablePath());

export default defineConfig({
  testDir: './tests',
  testIgnore: ['thumb/**', 'desktop/**'],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: WORKERS,
  reporter: [
    ...reporters('./tests/support/ordered-reporter.ts', 'test-results/results.json'),
    ['html', { outputFolder: 'test-results/html-report', open: 'never' }],
  ],
  outputDir: 'test-results/screenshots',
  use: {
    baseURL: BASE_URL,
    // These tests cover the classic pages, which computers now reach only with ?desktop=classic
    storageState: {
      cookies: [],
      origins: [{ origin: BASE_URL, localStorage: [{ name: 'becoming.desktop', value: 'classic' }] }],
    },
    ...EVIDENCE,
  },
  projects: [
    // Pure logic and the server's routes: no browser, so one run is every run.
    {
      name: 'unit',
      testMatch: ['unit/**/*.spec.ts', 'server/**/*.spec.ts'],
      // A server spec starts one server and its tests change what it holds, so each file runs in order.
      fullyParallel: false,
    },
    // Desktop Chrome also writes the phone report, which opens its own five phone sizes.
    {
      name: 'desktop-chrome',
      testMatch: [PAGES, 'mobile-report.spec.ts'],
      use: { ...devices['Desktop Chrome'], ...CHROME, viewport: { width: 1920, height: 1080 } },
    },
    {
      name: 'desktop-firefox',
      testMatch: PAGES,
      metadata: { missingEngine: missing(firefox) && 'Firefox' },
      use: { ...devices['Desktop Firefox'], viewport: { width: 1920, height: 1080 } },
    },
    {
      name: 'desktop-safari',
      testMatch: PAGES,
      metadata: { missingEngine: missing(webkit) && 'WebKit' },
      use: { ...devices['Desktop Safari'], viewport: { width: 1920, height: 1080 } },
    },
    { name: 'ipad-pro-landscape', testMatch: PAGES, use: handheld('iPad Pro 11 landscape') },
    { name: 'ipad-pro-portrait', testMatch: PAGES, use: handheld('iPad Pro 11') },
    { name: 'ipad-mini', testMatch: PAGES, use: handheld('iPad Mini') },
    { name: 'mobile-iphone-14-pro-max', testMatch: PAGES, use: handheld('iPhone 14 Pro Max') },
    { name: 'mobile-iphone-14', testMatch: PAGES, use: handheld('iPhone 14') },
    { name: 'mobile-iphone-se', testMatch: PAGES, use: handheld('iPhone SE') },
    { name: 'mobile-pixel-7', testMatch: PAGES, use: { ...devices['Pixel 7'], ...CHROME } },
    {
      name: 'mobile-galaxy-s23',
      testMatch: PAGES,
      use: {
        ...CHROME,
        viewport: { width: 360, height: 780 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: preview(4190, '.'),
});
