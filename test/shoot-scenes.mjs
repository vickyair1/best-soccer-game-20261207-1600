// Renders the entry screenshots from the game's own code in headless Chromium:
// each ?shot= scene stages a real match moment, then the canvas is captured.

import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/.airdrop-agent/ase/node_modules/playwright');

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
mkdirSync(join(root, 'screenshots'), { recursive: true });

const server = spawn('node', [join(root, 'serve.ts')], {
  env: { ...process.env, PORT: '8099' },
  stdio: 'ignore',
});
await new Promise((resolve) => setTimeout(resolve, 1200));

const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (error) => console.log('PAGE ERROR', error.message));
page.on('console', (message) => {
  if (message.type() === 'error') console.log('CONSOLE', message.text());
});

for (const shot of shots) {
  await page.goto(`http://localhost:8099/${shot.query}`, { waitUntil: 'load' });
  await page.waitForTimeout(900);
  await page.screenshot({ path: join(root, 'screenshots', shot.name), type: 'jpeg', quality: 82 });
  console.log('shot', shot.name);
}

await browser.close();
server.kill();
console.log('SCREENSHOTS DONE');
