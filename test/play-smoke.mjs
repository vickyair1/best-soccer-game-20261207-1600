// Browser smoke test: loads the game, starts a match from the title menu,
// plays with keyboard input, opens tactics, and fails on any page error.

import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/.airdrop-agent/ase/node_modules/playwright');
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const server = spawn('node', [join(root, 'serve.ts')], {
  env: { ...process.env, PORT: '8098' },
  stdio: 'ignore',
});
await new Promise((resolve) => setTimeout(resolve, 1200));

const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});

await page.goto('http://localhost:8098/', { waitUntil: 'load' });
await page.waitForTimeout(800);
await page.screenshot({ path: '/tmp/emberfall-title.jpg', type: 'jpeg', quality: 80 });
await page.keyboard.press('Enter');
await page.waitForTimeout(2500);
await page.keyboard.down('d');
await page.waitForTimeout(700);
await page.keyboard.up('d');
await page.keyboard.press('x');
await page.waitForTimeout(600);
await page.keyboard.down(' ');
await page.waitForTimeout(450);
await page.keyboard.up(' ');
await page.waitForTimeout(800);
await page.keyboard.press('t');
await page.waitForTimeout(400);
await page.screenshot({ path: '/tmp/emberfall-tactics.jpg', type: 'jpeg', quality: 80 });
await page.keyboard.press('f');
await page.keyboard.press('g');
await page.keyboard.press('t');
await page.waitForTimeout(1500);
await page.screenshot({ path: '/tmp/emberfall-play.jpg', type: 'jpeg', quality: 80 });

await browser.close();
server.kill();
if (errors.length) {
  console.log('SMOKE FAIL', errors.join(' | '));
  process.exit(1);
}
console.log('SMOKE PASS — title, kickoff, pass, charged shot, tactics all ran clean');
