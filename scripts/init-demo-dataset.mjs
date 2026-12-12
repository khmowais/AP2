#!/usr/bin/env node
/**
 * Creates a local demo dataset when the private, real dataset is absent.
 *
 * The real operator/repeater data is intentionally not part of the Git
 * repository. A fresh clone gets the clearly-labelled synthetic fixture so the
 * app and tests still run. Running `npm run data:build` with the private source
 * files replaces it locally.
 */
import { copyFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const target = resolve(ROOT, 'src/data/dataset.json');
const demo = resolve(ROOT, 'src/data/dataset.demo.json');

if (existsSync(target)) {
  console.log('Dataset already present; leaving it untouched.');
  process.exit(0);
}

copyFileSync(demo, target);
console.log('Created src/data/dataset.json from the synthetic demo fixture.');
console.log('Run `npm run data:build` with the private source files for the real directory.');
