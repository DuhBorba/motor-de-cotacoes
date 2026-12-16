import { defineConfig } from "@playwright/test";

/**
 * Testes de navegador contra o Supabase LOCAL. Antes: `npm run db:start`,
 * `npm run env:local`, `npm run db:seed` e `npm run usuarios:teste`.
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    // Na máquina local usa o Edge já instalado; na CI, o Chromium do Playwright.
    channel: process.env.CI ? undefined : "msedge",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "node e2e/fipe-de-mentira.mjs",
      url: "http://127.0.0.1:4010/cars/brands",
      reuseExistingServer: true,
    },
    {
      command: "npm run build && npm run start",
      url: "http://localhost:3000/entrar",
      reuseExistingServer: true,
      timeout: 180_000,
      // O manual mostra a FIPE de verdade. Os testes não dependem dela nem gastam a cota.
      env: { FIPE_URL: process.env.MANUAL ? "" : "http://127.0.0.1:4010" },
    },
  ],
});
