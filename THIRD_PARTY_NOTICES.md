<!-- SPDX-License-Identifier: MPL-2.0 -->

# Third-party notices

This file is the repository-level source of truth for third-party material
copied, adapted, generated into, or bundled with distributed Fennevia artifacts.
The review baseline is project commit `24cfc814f833030b05f82bc665d1574c439d173c`
on 2026-08-16 for issue #18.

Fennevia's original material is licensed under MPL-2.0; see `LICENSE` and
`docs/licensing-and-provenance.md`. Third-party material remains under the terms
identified below. This inventory is not a substitute for the complete license
text preserved at the named notice path.

## Project-owned and generated documentation media

### Owner runtime captures and generated customization hero

- Owning decision and review: direct repository-owner request, reviewed
  2026-08-28 by Codex; no separate issue number was supplied.
- Classification: six owner-provided runtime captures copied without raster
  modification, plus one independently generated README hero created from a
  blank canvas with a project-authored prompt.
- Source: project-owner attachments supplied for this repository. The hero was
  created with OpenAI's built-in image-generation tool without an image input;
  no exact model/version identifier was exposed and no external design asset
  was supplied.
- Service terms/rights basis: OpenAI Terms of Use effective 2026-01-01,
  <https://openai.com/policies/terms-of-use/>. As between the user and OpenAI
  and to the extent permitted by law, the user owns Output and receives any
  OpenAI interest in it. This is a service-provenance record, not a bundled
  OpenAI software license.
- Project paths, exact SHA-256 values, complete final prompt, privacy/security
  review, modifications, and update/removal procedure:
  `docs/media/PROVENANCE.md`.
- License/notice treatment: the repository owner intentionally contributed the
  captures and requested the generated output under Fennevia's MPL-2.0 inbound
  rule. Incidental product UI visible inside the captures is not extracted or
  shipped as a standalone reusable logo or asset; the hero contains original
  abstract browser-chrome forms. No font file, source code, separately
  downloaded raster, runtime dependency, or release-package dependency is
  added.

## Material included in the distributed runtime

The native installer's small geometric F icon is original project material,
generated deterministically by `installer/scripts/generate-icon.mjs` under
MPL-2.0. No external image, font or icon library is used. Reproduction and
provenance are recorded in `docs/media/PROVENANCE.md`; this does not add a
separate trademark license.

### Svelte 5.63.0 runtime subset

Both frontends bundle compiler-selected modules from
[`svelte@5.63.0`](https://github.com/sveltejs/svelte/tree/cd687687b668404ffce62be97e1887e1e3521ed1/packages/svelte).
The release tag `svelte@5.63.0` resolves to that commit.
The [registry tarball](https://registry.npmjs.org/svelte/-/svelte-5.63.0.tgz)
has integrity
`sha512-tCXMsu5zRW6DY8VEoHUhC+FQrrq9zNWW0/TijEaP4RJVYildSl2M5MwWtYyE+NPBS45/sI571jeT6OGDH5Ts5Q==`.

- License: MIT. The package's `LICENSE.md` preserves
  `Copyright (c) 2016-2026 Svelte Contributors`.
- Vite and Rolldown bundle and minify the selected runtime modules. The
  Firefox build also replaces reviewed diagnostic URLs with local error codes
  in `profile/chrome/fennevia/content/shell/ShellApp.js`.
- The Firefox package includes the license in
  `profile/chrome/fennevia/content/shell/THIRD_PARTY_NOTICES.txt`. The
  installer includes it in `INSTALLER-NOTICES.txt`.

The [December toolchain review](docs/dependency-reviews/2026-12-toolchain.md)
records the review and update procedure for both frontend packages.

## Native installer dependencies

The installer frontend also bundles the imported modules from
[`@tauri-apps/api@2.13.0`](https://github.com/tauri-apps/tauri/tree/fa3ee9f3994658b4c3553fbae2a992ea2ee8fe30/packages/api)
in `FenneviaSetup.exe`. The release tag `@tauri-apps/api-v2.13.0` resolves to
that commit. The [registry tarball](https://registry.npmjs.org/@tauri-apps/api/-/api-2.13.0.tgz)
has integrity
`sha512-O0uLpOZcFxbHMtkSv8sE6WNTuoUu4pOHtKQn0R6GPAFNJaOgaFa+LrR3emw1jRWA9ebVC8PZUS3Q2p881yFNrA==`.
The package declares `Apache-2.0 OR MIT`. The installer preserves
`LICENSE-APACHE-2.0` and `LICENSE-MIT`, including
`Copyright (c) 2017 - Present Tauri Apps Contributors`, in `INSTALLER-NOTICES.txt`.

The native installer uses separate Cargo and Bun locks. Its binaries
contain selected Tauri, Windows bindings, serialization, hashing and other crate
code; the embedded frontend contains Svelte and Tauri API code. These are bundled
components, not Firefox runtime dependencies. Exact published-source revisions,
checksums, licenses, license-file hashes and review limitations are in
`docs/dependency-reviews/tauri-installer-2026-11-09.md` and
`docs/dependency-reviews/tauri-installer-lock-inventory.json`.
`installer/scripts/notices.mjs` assembles `INSTALLER-NOTICES.txt` with native
crate notices, Rust bundled-library notices, frontend licenses and the Microsoft
WebView2 SDK notice. Source links identify exact crate versions and the Fennevia
commit for modified source. Supplements in `installer/licenses/` preserve
upstream license text omitted from published crate archives.

`installer/vendor/webview2-com` adapts the MIT-licensed crate 0.39.1 from
`wravery/webview2-rs` commit `edc2caf886175ccaebe86078c9cfe1ae2a187328`,
Copyright (c) 2021 Bill Avery. Fennevia enables custom crash reporting by
default to prevent uploads to Microsoft and checks the COM arrays used for
custom scheme registrations. The original copyright and MIT license remain.
[Patch details](installer/vendor/webview2-com/FENNEVIA-PATCH.md) include
the upstream revision and removal conditions.

New Windows packages bundle Microsoft WebView2 Fixed Version Runtime
158.0.4370.61 x64, unmodified. `installer/runtime/webview2.json` pins the official
CAB URL, SHA-256 and every distributed file. `WEBVIEW2-LICENSE.txt` accompanies
the package; the runtime is redistributed only with this application under those
Microsoft terms, not relicensed as MPL. Its upstream third-party credits remain
available through its included credits launcher. The statically linked WebView2
SDK loader is 1.0.3800.47, covered by the bundled BSD-3-Clause Microsoft license
and SDK third-party notice. Provenance and hashes are in the dependency review.

## Build-only dependencies

[Bun 1.5.0 and its TypeScript declarations](docs/dependency-reviews/bun-1.5.0.md)
are used only on development and CI hosts. Neither the Bun executable nor
its tooling, shims or declaration packages ship in either product.

The [December toolchain review](docs/dependency-reviews/2026-12-toolchain.md)
covers TypeScript 7.1.2, Svelte's content mapper, Biome 2.6.12, Vite,
Rolldown and the native installer dependency updates. The two-bar
pause mark is original project geometry. No Mozilla asset was bundled.

The remaining resolved npm packages execute only on development and CI hosts;
they are not copied into the installed Firefox package. Their exact versions,
integrities, licenses, native/platform payloads, lifecycle behavior, source
correspondence, and removal procedure are recorded in:

- `docs/dependency-reviews/frontend-toolchain-2026-08-15.md`;
- `docs/dependency-reviews/frontend-toolchain-lock-inventory.json`.

Build-only classification does not relicense those packages. If a future
artifact includes any of their code or assets, this file and the generated
artifact notice must be updated before distribution.

## Research and design references not included

Mozilla Firefox source, compatibility canaries, Firefox derivatives, and
`yutinglia/my-firefox-custom` were consulted as documented evidence or broad
design references. The issue #18 audit identified no copied/adapted
implementation, selector, event/timer structure, native-DOM strategy, visual
asset, icon, font, or Firefox binary from those sources in Fennevia. They are
therefore not bundled third-party material and are not relicensed here.

## Adding or changing third-party material

Before merge, add one record using the fields in
`docs/licensing-and-provenance.md`: source repository, source file or published
source unit, exact commit/tag and integrity when applicable, license and
file-level notice, copied/adapted/generated/bundled classification, project
paths, modifications, required attribution/source availability, reviewer/date,
update/removal strategy, and owning issue.

Code or assets with an unclear or absent reusable license must not be included.
