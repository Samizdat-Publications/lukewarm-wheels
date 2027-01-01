// setup.mjs - one page of the game in a headless browser, served from disk, for the playtest robots.
// Needs Playwright; offline, LOOK_VENDOR points at a folder with node_modules/three and rapier (see look.mjs).
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
export let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright')); }
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
