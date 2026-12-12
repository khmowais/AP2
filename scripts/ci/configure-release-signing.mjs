#!/usr/bin/env node
/**
 * Patches the prebuild-generated `android/app/build.gradle` so release builds
 * are signed with the project keystore instead of the debug key.
 *
 * Required environment variables:
 *   AP2_KEYSTORE_PATH, AP2_KEYSTORE_PASSWORD, AP2_KEY_ALIAS, AP2_KEY_PASSWORD
 *
 * Signing with a stable keystore matters: Android refuses to update an installed
 * app whose signature changed.
 *
 * Usage: node scripts/ci/configure-release-signing.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const GRADLE_FILE = resolve(ROOT, 'android/app/build.gradle');

const required = [
  'AP2_KEYSTORE_PATH',
  'AP2_KEYSTORE_PASSWORD',
  'AP2_KEY_ALIAS',
  'AP2_KEY_PASSWORD',
];

for (const name of required) {
  if (!process.env[name]) {
    console.error(`Missing required environment variable: ${name}`);
    process.exit(1);
  }
}

let gradle = readFileSync(GRADLE_FILE, 'utf8');

if (gradle.includes('signingConfigs.release')) {
  console.log('Release signing already configured; nothing to do.');
  process.exit(0);
}

// 1. Point the release build type at the new signing config. Anchor on
//    `buildTypes` so the signingConfigs block above can never match.
const switched = gradle.replace(
  /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
  '$1signingConfig signingConfigs.release',
);

if (switched === gradle) {
  console.error('Could not find the release buildType signingConfig in android/app/build.gradle.');
  process.exit(1);
}
gradle = switched;

// 2. Add the release signing config next to the generated debug config.
const signingBlock = /signingConfigs\s*\{[\s\S]*?\n {4}\}/;
if (!signingBlock.test(gradle)) {
  console.error('Could not find the signingConfigs block in android/app/build.gradle.');
  process.exit(1);
}

gradle = gradle.replace(signingBlock, (block) => {
  const closingIndex = block.lastIndexOf('\n    }');
  const releaseConfig = `
        release {
            storeFile file(System.getenv("AP2_KEYSTORE_PATH"))
            storePassword System.getenv("AP2_KEYSTORE_PASSWORD")
            keyAlias System.getenv("AP2_KEY_ALIAS")
            keyPassword System.getenv("AP2_KEY_PASSWORD")
        }`;

  return `${block.slice(0, closingIndex)}${releaseConfig}${block.slice(closingIndex)}`;
});

if (!gradle.includes('signingConfig signingConfigs.release')) {
  console.error('Failed to apply the release signing configuration.');
  process.exit(1);
}

writeFileSync(GRADLE_FILE, gradle);
console.log('Configured release signing from environment variables.');
