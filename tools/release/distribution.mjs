#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const get = (name) => {
  const i = args.indexOf('--' + name);
  return i < 0 ? null : args[i + 1];
};
// --kotlin / --gradle are optional: the workflow reads them from the build files so the badges never go stale.
const kotlinVersion = get('kotlin') || '2.0';
const gradleVersion = get('gradle') || '8';
for (const name of ['manifest', 'output']) {
  if (!get(name)) throw new Error('Missing --' + name);
}

const manifest = JSON.parse(readFileSync(get('manifest'), 'utf8'));
const version = String(manifest.version ?? '');
const file = String(manifest.file ?? '');
const url = String(manifest.url ?? '');
const sha256 = String(manifest.sha256 ?? '');
const releaseUrl = 'https://github.com/bonifacenjuguna/Avoenix-Releases/releases/tag/current';
const sourceUrl = 'https://github.com/bonifacenjuguna/Avoenix';
const manifestUrl = 'https://raw.githubusercontent.com/bonifacenjuguna/Avoenix-Releases/main/version.json';
if (!/^\d+\.\d+\.\d+$/.test(version) || !file.endsWith('.apk') ||
    !url.startsWith('https://github.com/bonifacenjuguna/Avoenix-Releases/releases/download/current/') ||
    !/^[a-f0-9]{64}$/i.test(sha256)) {
  throw new Error('Invalid verified distribution manifest');
}

const summary = String(manifest.summary ?? '').replace(/\s+/g, ' ').trim();
const published = String(manifest.publishedAt ?? '').replace('T', ' ').replace(/:\d\dZ$/, ' UTC') || String(manifest.date ?? '—');
const support = 'njugunaboniface211@gmail.com';
const size = Number(manifest.size);
const sizeLabel = Number.isFinite(size) ? (size / 1024 / 1024).toFixed(1) + ' MB' : '—';
const permissions = Array.isArray(manifest.permissions) ? manifest.permissions : [];
const tick = String.fromCharCode(96);
const abis = Array.isArray(manifest.abis) ? manifest.abis.map((abi) => tick + abi + tick).join(', ') : '—';
const permissionGroups = [
  ['Location', ['ACCESS_BACKGROUND_LOCATION', 'ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION']],
  ['Connectivity', ['ACCESS_NETWORK_STATE', 'BLUETOOTH_CONNECT', 'INTERNET']],
  ['Foreground services', ['FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_MEDIA_PROJECTION', 'FOREGROUND_SERVICE_MICROPHONE', 'FOREGROUND_SERVICE_SPECIAL_USE']],
  ['Media and storage', ['READ_EXTERNAL_STORAGE', 'READ_MEDIA_IMAGES', 'READ_MEDIA_VIDEO', 'WRITE_EXTERNAL_STORAGE']],
  ['Notifications and scheduling', ['POST_NOTIFICATIONS', 'RECEIVE_BOOT_COMPLETED', 'SCHEDULE_EXACT_ALARM']],
  ['Device and system access', ['RECORD_AUDIO', 'REQUEST_INSTALL_PACKAGES', 'SYSTEM_ALERT_WINDOW', 'USE_BIOMETRIC', 'USE_FINGERPRINT', 'VIBRATE', 'WAKE_LOCK']],
  ['App-specific', ['com.avoenix.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION']]
];
const permissionSections = permissionGroups.map(([label, names]) => {
  const matches = permissions.filter((permission) => names.includes(permission.split('.').at(-1)) || names.includes(permission));
  return matches.length
    ? '**' + label + ' (' + matches.length + ')**\n\n' + matches.map((permission) => '- ' + tick + permission + tick).join('\n')
    : null;
}).filter(Boolean).join('\n\n');

const readme = [
  '<div align="center">',
  '',
  '# Avoenix',
  '',
  'Official Android application · Offline-first automation platform.',
  '',
  '[![Android](https://img.shields.io/badge/Android-8.0%2B-18181B?style=flat-square&labelColor=3F3F46&logo=android&logoColor=3DDC84)](#application-information)',
  '[![Kotlin](https://img.shields.io/badge/Kotlin-' + kotlinVersion + '-18181B?style=flat-square&labelColor=3F3F46&logo=kotlin&logoColor=7F52FF)](https://kotlinlang.org/)',
  '[![Jetpack Compose](https://img.shields.io/badge/Jetpack_Compose-Material_3-18181B?style=flat-square&labelColor=3F3F46&logo=jetpackcompose&logoColor=4285F4)](https://developer.android.com/compose)',
  '[![Gradle](https://img.shields.io/badge/Gradle-' + gradleVersion + '-18181B?style=flat-square&labelColor=3F3F46&logo=gradle&logoColor=02303A)](https://gradle.org/)',
  '',
  '[![Latest version](https://img.shields.io/badge/latest-v' + version + '-18181B?style=flat-square&labelColor=3F3F46)](' + releaseUrl + ')',
  '[![Download APK](https://img.shields.io/badge/Download-APK-18181B?style=flat-square&labelColor=3F3F46&logo=android&logoColor=3DDC84)](' + url + ')',
  '[![Release notes](https://img.shields.io/badge/Release-notes-18181B?style=flat-square&labelColor=3F3F46)](' + releaseUrl + ')',
  '[![Source](https://img.shields.io/badge/Source-GitHub-18181B?style=flat-square&labelColor=3F3F46&logo=github&logoColor=white)](' + sourceUrl + ')',
  '[![Manifest](https://img.shields.io/badge/Update-manifest-18181B?style=flat-square&labelColor=3F3F46)](' + manifestUrl + ')',
  '',
  '</div>',
  '',
  '---',
  '',
  '## Latest stable release',
  '',
  '| | Release details |',
  '|---|---|',
  '| **Version** | **v' + version + '** |',
  '| Version code | ' + (manifest.versionCode ?? '—') + ' |',
  '| APK file | [' + file + '](' + url + ') |',
  '| File size | ' + sizeLabel + ' |',
  '| Published | ' + published + ' |',
  '| **Download** | **[Download latest APK](' + url + ')** |',
  '',
  ...(summary ? ['> ' + summary, ''] : []),
  '## SHA-256 checksum',
  '',
  'Copy the complete checksum directly from the code block.',
  '',
  tick + tick + tick + 'text',
  sha256,
  tick + tick + tick,
  '',
  '### Verify the downloaded APK',
  '',
  '**Windows · PowerShell**',
  '',
  tick + tick + tick + 'powershell',
  '(Get-FileHash .\\' + file + ' -Algorithm SHA256).Hash.ToLower()',
  tick + tick + tick,
  '',
  '**Linux**',
  '',
  tick + tick + tick + 'bash',
  'sha256sum ' + file,
  tick + tick + tick,
  '',
  '**macOS**',
  '',
  tick + tick + tick + 'bash',
  'shasum -a 256 ' + file,
  tick + tick + tick,
  '',
  'Compare the result with the checksum above before installing.',
  '',
  '## App information',
  '',
  '| Property | Value |',
  '|---|---|',
  '| Application | ' + (manifest.app ?? 'Avoenix') + ' |',
  '| Package | ' + tick + (manifest.package ?? '—') + tick + ' |',
  '| Minimum Android | ' + (manifest.minAndroid ?? '—') + ' |',
  '| Minimum SDK | ' + (manifest.minSdk ?? 26) + ' |',
  '| Target SDK | ' + (manifest.targetSdk ?? '—') + ' |',
  '| Supported ABIs | ' + abis + ' |',
  '',
  '## Signing certificate',
  '',
  tick + tick + tick + 'text',
  'SHA-1    ' + (manifest.signingCertSha1 ?? '—'),
  'SHA-256  ' + (manifest.signingCertSha256 ?? '—'),
  tick + tick + tick,
  '',
  '## Declared permissions',
  '',
  '<details>',
  '<summary><strong>' + permissions.length + ' permissions · grouped by capability</strong></summary>',
  '',
  permissionSections || 'Not available',
  '',
  '</details>',
  '',
  '## Release notes · v' + version,
  '',
  '[Read the v' + version + ' release notes and changelog](' + releaseUrl + ')',
  '',
  '## Need an older version?',
  '',
  '> [!TIP]',
  '> Only the newest APK is kept here. Looking for a previous release of Avoenix? Older versions may be available on request.',
  '> [Contact the developer](mailto:' + support + ') and include the version you need.',
  '',
  '---',
  '',
  '<div align="center">',
  '',
  '[Source repository](' + sourceUrl + ') · [Latest release](' + releaseUrl + ') · [Update manifest](' + manifestUrl + ')',
  '',
  '© ' + new Date().getUTCFullYear() + ' Boniface Njuguna. All rights reserved.',
  '',
  '</div>',
  ''
].join('\n');

writeFileSync(get('output'), readme);
console.log('Generated latest-release distribution README for v' + version);
