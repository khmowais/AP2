#!/usr/bin/env node
/**
 * Adds per-ABI APK splits to the prebuild-generated Android project.
 *
 * Split APKs keep each download and installation small: one APK contains only
 * arm64-v8a native libraries, the other only armeabi-v7a. The app's update
 * checker selects the matching asset for the device.
 *
 * Usage: node scripts/ci/configure-abi-splits.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const GRADLE_FILE = resolve(ROOT, 'android/app/build.gradle');

let gradle = readFileSync(GRADLE_FILE, 'utf8');

if (gradle.includes('splits {') && gradle.includes('universalApk false')) {
  console.log('ABI splits already configured; nothing to do.');
  process.exit(0);
}

const androidBlock = /android\s*\{\n/;
if (!androidBlock.test(gradle)) {
  console.error('Could not find the android block in android/app/build.gradle.');
  process.exit(1);
}

const splits = `android {
    splits {
        abi {
            enable true
            reset()
            include "arm64-v8a", "armeabi-v7a"
            universalApk false
        }
    }
`;

gradle = gradle.replace(androidBlock, splits);
writeFileSync(GRADLE_FILE, gradle);
console.log('Configured per-ABI APK splits (arm64-v8a, armeabi-v7a).');
