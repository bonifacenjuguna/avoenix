#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const get = (name) => {
  const i = args.indexOf('--' + name);
  return i < 0 ? null : args[i + 1];
};
for (const name of ['manifest', 'output']) {
  if (!get(name)) throw new Error('Missing --' + name);
}

const manifest = JSON.parse(readFileSync(get('manifest'), 'utf8'));
const version = String(manifest.version ?? '');
const file = String(manifest.file ?? '');
const url = String(manifest.url ?? '');
if (!/^\d+\.\d+\.\d+$/.test(version) || !file.endsWith('.apk') ||
    !url.startsWith('https://github.com/bonifacenjuguna/Avoenix-Releases/releases/download/current/')) {
  throw new Error('Invalid verified distribution manifest');
}

const releaseUrl = 'https://github.com/bonifacenjuguna/Avoenix-Releases/releases/tag/current';
const sourceUrl = 'https://github.com/bonifacenjuguna/Avoenix';
const readme = `# Avoenix

Official Android application.

## Latest stable release · v${version}

[**Download Avoenix v${version}**](${url})

[Release notes, APK details and verification information](${releaseUrl})

---

- [All release information](${releaseUrl})
- [Source repository](${sourceUrl})
- [Machine-readable update manifest](https://raw.githubusercontent.com/bonifacenjuguna/Avoenix-Releases/main/version.json)

This repository distributes the latest stable APK. The release page contains the APK and its matching release notes. This page is updated automatically whenever a new stable version is published.
`;
writeFileSync(get('output'), readme);
console.log('Generated concise distribution README for v' + version);
