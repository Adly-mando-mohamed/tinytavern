#!/usr/bin/env node
'use strict';

// React Native treats the debug variant as Metro-dependent by default.
// A distributable debug APK must include its own JavaScript bundle.
const fs = require('node:fs');
const path = require('node:path');

const gradleFile = path.join(process.cwd(), 'android', 'app', 'build.gradle');
if (!fs.existsSync(gradleFile)) {
  throw new Error('Expected android/app/build.gradle after Expo prebuild.');
}

let source = fs.readFileSync(gradleFile, 'utf8');
const reactBlock = /^react\s*\{/m;
const matches = source.match(reactBlock);
if (!matches) {
  throw new Error('Could not find the React Native react { } configuration in android/app/build.gradle.');
}

if (/^\s*debuggableVariants\s*=\s*\[\s*\]\s*$/m.test(source)) {
  console.log('Debug JS bundling is already enabled (debuggableVariants = []).');
} else if (/^\s*debuggableVariants\s*=/.test(source)) {
  source = source.replace(/^\s*debuggableVariants\s*=.*$/m, '    debuggableVariants = []');
  fs.writeFileSync(gradleFile, source);
  console.log('Updated debuggableVariants to [] so the APK embeds index.android.bundle.');
} else {
  source = source.replace(reactBlock, match => match + '\n    // Include the JS bundle in debug APKs; users should not need Metro.\n    debuggableVariants = []');
  fs.writeFileSync(gradleFile, source);
  console.log('Enabled embedded JavaScript bundle for the debug APK.');
}

const verified = fs.readFileSync(gradleFile, 'utf8');
if (!/^\s*debuggableVariants\s*=\s*\[\s*\]\s*$/m.test(verified)) {
  throw new Error('Failed to verify debuggableVariants = [] in android/app/build.gradle.');
}
