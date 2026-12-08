# Release distribution

How an Avoenix APK gets from "I published a release" to "it is on someone's phone", and why the source code can be private while updates keep working.

> **In one sentence:** you publish a release in the source repository `Avoenix`; the **Release data** workflow checks the APK, records it, and mirrors it to the public repository `Avoenix-Releases`; installed apps only ever read from `Avoenix-Releases`.

## 1. The picture

```mermaid
flowchart LR
    A[You: publish release vX.Y.Z<br/>with ONE signed APK] --> B

    subgraph SRC["Avoenix  (source, can be private)"]
      B[Release data workflow] --> C{APK checks}
      C -->|wrong package, version<br/>or signing key| X[Stop: nothing changes]
      C -->|passes| D[Record: releases.json, latest.json,<br/>SHA256SUMS, README, website data]
      D --> E[Consistency check + verify against GitHub]
    end

    E --> F

    subgraph DIST["Avoenix-Releases  (public, data only)"]
      F[Upload APK + .sha256 to the rolling release 'current'] --> G{Download it back:<br/>SHA-256 and size match?}
      G -->|no| Y[Stop: version.json NOT touched]
      G -->|yes| H[Write version.json, then README]
      H --> I[Delete older APKs]
      I --> J[Check the public link answers 200<br/>and exactly one APK remains]
    end

    J --> K[Phone: Settings, Check for updates<br/>reads version.json, downloads, verifies, installs]
```

Why this order matters: the manifest (`version.json`) is what phones trust, so it is only written **after** the public copy of the APK has been downloaded back and proven identical to the verified file. Older APKs are removed **last**, so there is never a moment when the manifest points at nothing.

## 2. One-time setup

1. **`Avoenix-Releases` must be public**, with default branch `main`. It holds no source code and no secrets, only `README.md`, `version.json` and the rolling release.
2. **Create a token** (GitHub → Settings → Developer settings → Fine-grained tokens):
   - Resource owner: your account. Repository access: **Only select repositories → `Avoenix-Releases`**.
   - Permissions: **Contents: Read and write**. Nothing else. Set an expiry you will remember (put it in your calendar).
3. **Save it as an Actions secret** in the source repo `Avoenix`: Settings → Secrets and variables → Actions → *New repository secret* → name **`RELEASES_REPO_TOKEN`**.
4. Merge this change into `main`. The workflow file itself is a trigger, so it runs once for the newest stable release and seeds `Avoenix-Releases` (it is safe to repeat: identical files are not rewritten).
5. Check the run's **summary page**: it lists the version, SHA-256, download link and manifest link.

The workflow checks 1 to 3 in its first seconds (the *Preflight* step) and stops with a plain message before it records anything if one of them is wrong.

## 3. Every release

1. Add a `## [x.y.z]` section to `CHANGELOG.md` (its first paragraph becomes the summary).
2. Raise `versionName` and `versionCode` in `app/build.gradle.kts`.
3. `./gradlew assembleRelease`, rename the APK to `Avoenix_vx.y.z.apk`.
4. On GitHub create a release tagged `vx.y.z`, attach **that one APK**, publish.

Everything else is automatic. A pre-release is ignored on purpose.

## 4. What lives where

| Thing | Where | Who writes it |
|---|---|---|
| Source code, signing config | `Avoenix` (private or public) | you |
| Truth about every release | `Avoenix/releases/releases.json` | workflow (from the APK itself) |
| Public manifest phones read | `Avoenix-Releases/version.json` | workflow |
| Download | `Avoenix-Releases` release **`current`**, exactly one `.apk` plus its `.sha256` | workflow |
| Download page for people | `Avoenix-Releases/README.md` | workflow (`tools/release/distribution.mjs`) |
| Update rules in the app | `app/.../update/UpdateRules.kt` | you, rarely |

`version.json` is `releases/latest.json` plus three fields: the new download `url`, `distributionRepository`, `distributionTag`.

## 5. What the app trusts

The app reads `https://raw.githubusercontent.com/bonifacenjuguna/Avoenix-Releases/main/version.json` only when you tap *Check for updates*, and accepts a download only if **all** of these hold:

- package is `com.avoenix.app`; version looks like `1.2.3`; SHA-256 is 64 hex characters;
- the link starts exactly with `https://github.com/bonifacenjuguna/Avoenix-Releases/releases/download/current/`, then one file name ending in `.apk` (no folders, no `..`, no query string);
- after downloading: the SHA-256 and size match, the package and version match, and the APK is signed with **the same certificate as the installed app** (and the one named in the manifest).

A leaked token cannot make a phone install something: a swapped APK would have to be signed with your release key, which never leaves your machine.

## 6. Making the source repository private (read this first)

> **Do not switch `Avoenix` to private until nobody depends on the old updater.**

Builds up to **v0.0.3** have the *source* repository's URLs written into them. They cannot read `Avoenix-Releases`, ever. If the source repository becomes private they get an error on *Check for updates* and are stranded.

Safe order:

1. Publish **v0.0.4** (the first version that reads `Avoenix-Releases`) while `Avoenix` is still **public**. Phones on v0.0.3 find it there, as before.
2. The same workflow run mirrors it to `Avoenix-Releases`.
3. Install v0.0.4 on every phone you care about (or wait until others have). From now on those phones update from `Avoenix-Releases`.
4. Only then make `Avoenix` private. The workflow keeps working (it runs inside the repository with its own token), and so do updates.

Anyone still on v0.0.3 after step 4 must install a newer APK by hand from `Avoenix-Releases`.

## 7. Safety nets

| Net | What it does |
|---|---|
| Preflight | token present, repo public, writable, branch is `main`; fails before anything is committed |
| APK checks | package, version = tag, valid signature, pinned release key, SHA-256 vs GitHub's digest |
| Download-back check | public copy hashed again before the manifest is allowed to change |
| Never roll back | re-recording an older tag does not touch the public download |
| One APK only | verified after publishing; older ones removed last |
| Weekly audit | `Release audit` compares the public mirror with `releases/latest.json` and re-hashes the public APK; a red run emails you |
| Unit tests | `UpdateRulesTest` (updater URL rules), `tools/release/release.test.mjs` (release tool and README generator) |

## 8. Troubleshooting

| Message | Meaning and fix |
|---|---|
| `RELEASES_REPO_TOKEN is not set` | Step 3 of the setup. |
| `The token cannot see Avoenix-Releases` | The token was not created for that repository, or it expired. Make a new one. |
| `can only read` | Token has Contents: Read only. Give it Read and write. |
| `is private` | Make `Avoenix-Releases` public. Phones download without signing in. |
| `default branch '...'` | The app reads `.../main/version.json`. Rename the branch to `main`. |
| `public APK has SHA-256 ...` | Upload was corrupted. Re-run the workflow; the manifest was not changed. |
| `not the newest recorded release` | A notice, not an error: an older tag was re-recorded. |
| Check for updates says "up to date" right after a release | `raw.githubusercontent.com` caches for a few minutes. Wait and try again. |

Re-run any time: **Actions → Release data → Run workflow** (leave *tag* blank for the newest stable release).

## 9. Rotating or revoking the token

Create the new token, replace the `RELEASES_REPO_TOKEN` secret, delete the old token. Nothing in the app changes. If you ever suspect the token leaked, revoke it first: the worst it could do is edit files in a repository that holds only public download data.
