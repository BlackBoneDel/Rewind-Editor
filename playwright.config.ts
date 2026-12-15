import { defineConfig, devices } from '@playwright/test';

const browser=process.env.REWIND_BROWSER ?? 'chromium';
if(!['chromium','firefox','webkit'].includes(browser))throw new Error('REWIND_BROWSER debe ser chromium, firefox o webkit.');
const profiles={chromium:'Desktop Chrome',firefox:'Desktop Firefox',webkit:'Desktop Safari'} as const;
const kind=browser as keyof typeof profiles;
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45_000,
  fullyParallel: true,
  workers: kind==='webkit' ? 1 : 2,
  reporter: 'list',
  use: {
    ...devices[profiles[kind]],
    browserName:kind,
    baseURL: 'http://127.0.0.1:5174',
    launchOptions: kind==='chromium' && process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    } : undefined,
  },
  webServer: { command: 'npm run dev -- --port 5174 --strictPort', url: 'http://127.0.0.1:5174', reuseExistingServer: true, timeout: 30_000 },
});
