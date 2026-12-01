import { defineConfig, devices } from '@playwright/test';

// Machine partagée : PORT=xxxxx évite de tomber sur le serveur d'un autre jeu (4173 par défaut, comme en CI).
const port = Number(process.env.PORT) || 4173;

export default defineConfig({
  testDir: 'e2e',
  timeout: 240_000,
  retries: 0,
  use: { baseURL: `http://localhost:${port}`, trace: 'off' },
  webServer: { command: `npx vite preview --port ${port} --strictPort`, port, reuseExistingServer: !process.env.PORT },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
});
