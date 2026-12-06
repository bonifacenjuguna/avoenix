# Avoenix Public Release Distribution

## Purpose

Avoenix's Android source repository may eventually become private, while installed app versions must continue checking for updates and downloading signed APKs without embedding a GitHub access token in the application.

The public repository `bonifacenjuguna/Avoenix-Releases` is the distribution endpoint. It must contain release metadata and downloadable release assets only; application source code and signing credentials do not belong there.

## Current state

- Public distribution repository: `bonifacenjuguna/Avoenix-Releases`.
- Its root README has been created.
- The source repository has an Actions secret named `RELEASES_REPO_TOKEN` (added by the repository owner).
- The token is intended to be a fine-grained token restricted to `Avoenix-Releases`, with Contents read/write permission.
- The existing source release pipeline is `.github/workflows/release.yml`.
- The existing release record of truth is `releases/releases.json`; the release tool generates `releases/latest.json`, checksums, README sections, and website release metadata.
- The current app updater is implemented in `app/src/main/java/com/avoenix/app/update/UpdateRules.kt`.
- The current v0.0.3 updater trusts only the original `Avoenix` repository URLs.

The workflow and updater integration are implemented on the `feat/public-release-distribution` branch. The initial distribution must be bootstrapped from the latest published stable source release; at the time of this change that is v0.0.3. No future version is required or hardcoded.

## Intended distribution contract

### Public manifest

Publish a root-level `version.json` in `Avoenix-Releases`:

```text
https://raw.githubusercontent.com/bonifacenjuguna/Avoenix-Releases/main/version.json
```

It should preserve the fields required by the existing update parser and release verification:

- app and package
- version and versionCode
- date, minimum Android version, and target SDK
- APK filename and byte size
- SHA-256 checksum
- public APK download URL
- signing certificate SHA-1 and SHA-256
- permissions when available

The manifest is generated from the already-validated source release metadata. Do not manually type or independently calculate values that the existing release tool already produces.

### Rolling APK download

Use one rolling GitHub Release in `Avoenix-Releases`, with the stable tag `current`.

- Keep exactly one APK asset in that release.
- Give the APK a versioned filename, for example `Avoenix_v0.0.4.apk`.
- On each successful publication, upload the new APK and remove the previous APK asset.
- Keep the manifest's download URL pointed at the `current` release asset.
- Do not commit APK binaries to the repository's Git history.

The intended download URL pattern is:

```text
https://github.com/bonifacenjuguna/Avoenix-Releases/releases/download/current/Avoenix_vX.Y.Z.apk
```

## Release workflow integration

Extend the existing `.github/workflows/release.yml`; do not create a parallel release pipeline.

The existing pipeline must remain responsible for:

1. Downloading the APK attached to the source release.
2. Validating the package, version, APK structure, and release signing certificate.
3. Calculating SHA-256 and checking GitHub's reported digest.
4. Updating `releases/releases.json`, `releases/latest.json`, checksums, README content, and website release metadata.
5. Running the existing consistency and release verification checks.

Only after those checks succeed, the workflow's distribution step:

1. Uses `RELEASES_REPO_TOKEN` only inside GitHub Actions; never expose it to app code, logs, artifacts, or repository files.
2. Publishes the already-validated APK to the `current` release in `Avoenix-Releases`.
3. Replaces the previous APK asset so only the current version remains.
4. Generates and publishes `version.json` from the verified source metadata, with the public distribution download URL.
5. Verifies that the public asset exists, its size and SHA-256 match the source release record, and the public manifest points to that asset.

A failed validation or failed distribution step must fail the workflow. Do not publish an unverified APK or update the public manifest before its matching asset is available.

## App updater migration

For the first app version that supports the new distribution repository (v0.0.4, when it is eventually released):

- Change `UpdateRules.MANIFEST_URL` to the public `Avoenix-Releases/main/version.json` raw URL.
- Change `UpdateRules.RELEASE_PREFIX` to the `Avoenix-Releases/releases/download/current/` URL prefix.
- Update `RELEASES_PAGE` to the public distribution repository's releases page.
- Keep strict URL allow-listing, package validation, version validation, SHA-256 validation, and signing-certificate validation.
- Update and extend `UpdateRulesTest.kt` to accept the new trusted host/path and reject unrelated hosts, paths, file types, traversal, and malformed manifests.

Do not weaken validation to accept arbitrary GitHub URLs.

## Critical v0.0.3 migration rule

v0.0.3 has hardcoded URLs pointing to the original `Avoenix` repository. It cannot read the new manifest or download from `Avoenix-Releases`, even if that public manifest exists.

Therefore:

1. Keep the source repository public while the migration is in progress.
2. Publish v0.0.4 to the original `Avoenix` release as usual, so v0.0.3 can discover and install it.
3. In the same successful release workflow, mirror the validated v0.0.4 APK and manifest to `Avoenix-Releases`.
4. v0.0.4 then uses `Avoenix-Releases` for subsequent updates.
5. Do not make the source repository private while users who still depend on the v0.0.3 updater need access to its manifest and release assets. Making it private will strand those installations from automatic updates.

The repository owner must decide when legacy v0.0.3 support can be retired. A new public distribution repository does not retroactively change URLs embedded in already-installed APKs.

## Initial bootstrap and ongoing releases

After this change is merged into `main`, the existing `push` trigger on `.github/workflows/release.yml` resolves the newest published non-draft, non-prerelease release automatically. Since v0.0.3 is currently the newest release, it seeds `Avoenix-Releases` with `Avoenix_v0.0.3.apk` and a matching root `version.json`. No v0.0.4 release or manual version edit is required. A manual workflow dispatch can also leave `tag` blank to select the latest stable release, or provide a specific tag for an intentional re-record.

Every later published stable release is mirrored through the same workflow. The manifest is built from `releases/latest.json`, the APK is uploaded before the manifest is changed, the public asset digest and size are checked, and only then are older APK assets removed. The app's new updater accepts only the exact `Avoenix-Releases` rolling-release URL prefix.

## Required verification before merging

- Existing release workflow validation and source release bookkeeping still pass.
- Distribution uses the Actions secret and no token is embedded in the APK or committed files.
- The public release contains exactly one APK asset with a versioned filename.
- The public `version.json` matches the validated source release's version, versionCode, size, SHA-256, package, and signing certificate.
- Downloading the public APK produces the same SHA-256 as the source release.
- Unit tests accept the new trusted distribution URLs and reject untrusted URLs.
- A v0.0.3 installation can still discover the v0.0.4 source-repository release.
- A v0.0.4 installation can fetch the public manifest and download the next update from `Avoenix-Releases`.

## Implementation status

The integration branch contains the workflow publishing step, latest-stable tag resolution, updater endpoint migration, strict APK asset-path allow-listing, regression tests, and this operating guide. The changes are grouped for a single squash merge with the message:

```text
feat(release): publish updates through public distribution repository
```

The initial v0.0.3 APK is not copied manually or committed to Git. After the integration reaches `main`, the existing workflow push trigger will resolve and publish the latest stable release automatically.
