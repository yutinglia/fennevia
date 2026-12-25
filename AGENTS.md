# AGENTS.md

This file applies to every coding, research, review, and documentation agent
working in this repository.

## 1. Start with the task

Fennevia is currently maintained for the owner's own use. A direct request
is enough for routine work. Inspect the affected files, nearby tests and
relevant decisions. Use the current branch for small, related changes.
No issue, plan, separate branch, PR or release report is needed by default.
Respect existing work, explicit blockers and repository protections.

- Consult `plans/000-master-plan.md` for direction and `plans/002-shell-roadmap.md`
  for shell architecture when relevant. Follow linked issues, prior commits
  and research when they help resolve the task.
- For dependency, copied/adapted code, generated artifacts, contributions or
  distribution, follow `docs/licensing-and-provenance.md` and
  `THIRD_PARTY_NOTICES.md`. Keep required reviews and notices.
- Use the newer explicit decision when guidance conflicts. Update affected
  guidance and preserve historical evidence. Ask only for a material unresolved
  decision. Continue independent work.

Safety, privacy, fail-open, native-UI ownership and related privileged-code
rules require explicit project-owner approval recorded in the current
normative documents in the same change before they may be relaxed.
Convenience, earlier exceptions and issue comments do not grant that approval.

## 2. Project identity and support scope

- Fennevia is a custom Chrome package and browser frontend runtime installed on
  **stock Firefox**.
- It is not a general-purpose userscript loader and must not grow arbitrary
  `.uc.js` discovery, metadata parsing, sandbox compatibility, or legacy loader
  behavior.
- Initial support targets the latest Firefox stable available during
  implementation and a Windows-first development environment.
- See `docs/current-status.md` for the current candidate and published version.
  Check the selected package's compatibility records before claiming tested
  support. Installation after a warning does not establish compatibility.
- Do not add branches, polyfills, or compatibility hacks for old Firefox
  versions unless explicitly requested.
- Firefox internal APIs are intentionally used, but those dependencies must be
  concentrated in the runtime and `src/firefox/` bridge layers.
- Do not claim Linux, macOS, ESR, Beta, or Nightly support without real evidence
  on that target.

## 3. Product and architecture invariants

1. AutoConfig must remain a minimal bootstrap that locates the manifest,
   registers the package, imports one privileged entry point, and reports fatal
   errors.
2. Project-owned resources must use dedicated `chrome://fennevia/` and reserved
   `resource://fennevia/` namespaces. Do not expose a mapping merely because the
   namespace exists.
3. The four floating surfaces use the ADR-074 widget model and ADR-084
   defaults. Top stays enabled and defaults to primary browser controls.
   Left defaults to the address launcher and vertical tabs, Right to
   bookmarks and Bottom to download status. Left, Right and Bottom can be
   independently disabled. Users can move widgets between edges. Preserve
   a reachable Customize control and the singleton feature constraints.
   The launcher stays non-editable. The fifth, centered project-owned overlay
   contains the only custom editable address/search input.
4. Every surface is hidden at rest and must reserve no permanent browser-content
   space.
5. Feature modules must consume the shared frame, edge trigger, reveal
   controller, collision policy, glass tokens, accessibility behavior, focus and
   popup holds, and disposer established by #31. Do not create a second edge
   trigger, private hide timer, z-index system, browser-window observer, or
   window-global coordination flag.
6. Hover cannot be the only access path. Each surface needs a documented
   keyboard or focus path, visible focus, and deterministic focus restoration.
7. Svelte components must not directly access `gBrowser`, `Services`,
   `PlacesUtils`, SessionStore, Downloads internals, Firefox-owned DOM, native
   controllers, or principals. Access goes through `src/firefox/` contracts.
8. The frontend framework may manage only XHTML hosts created and owned by this
   project. Never mount into a native container that already owns Firefox
   children.
9. Do not delete, reparent, or replace core `browser.xhtml` DOM, tab-content
   infrastructure, command sets, popup sets, permission UI, or browser-content
   containers.
10. Native visible UI may be collapsed at first paint by the process-scoped
    startup hide sheet. That sheet is scoped to `navigator:browser`,
    self-expires at the health deadline, and yields immediately to `failed`,
    `suspended`, emergency fallback, and safe start. Durable hiding after that
    deadline still requires every required custom surface and recovery path to
    pass health, and remains a reversible per-window `data-fennevia-active`
    gate. Do not delete native DOM.
11. Startup or runtime failure must fail open: native Firefox UI remains visible
    or returns immediately.
12. Every observer, event listener, timer, progress listener, stylesheet,
    mapping, native view, query, framework root, and pending async operation must
    have deterministic cleanup.
13. Do not load JavaScript, CSS, fonts, configuration, templates, analytics,
    telemetry, or executable content from a network endpoint at runtime.
14. Do not introduce unnecessary `eval`, dynamic code generation, remote module
    loading, or runtime update checks.
15. `override chrome://...` is a last resort. Every override requires a dedicated
    issue, architecture decision, upstream source pin, regression tests, update
    procedure, and removal plan.
16. Overriding the complete `browser.xhtml` is prohibited during the initial
    roadmap.
17. Do not copy large parts of an existing loader or customization. First
    identify the upstream Firefox behavior and implement only the minimum
    Fennevia-specific requirement.
18. `yutinglia/my-firefox-custom` is a capability and broad visual reference,
    not an implementation template. Do not copy or adapt its `.uc.js` code,
    selectors, IDs, classes, timers, global flags, numeric values, native-DOM
    mutation strategy, loader assumptions, module layout, or visual composition.
    Any implementation record that consults it must name the exact commit and
    document the independently selected Fennevia design.

## 4. Firefox research when needed

For familiar code, use the existing bridge, tests and internals map.
Ordinary UI, styling, documentation and tooling changes do not need an
upstream investigation.

For a new or changed Firefox dependency, check the relevant source and
record the path or revision. For a runtime failure, reproduce in the
isolated development pair and inspect the first causal error, Browser
Console or Toolbox as appropriate. Keep evidence privacy-safe.
Consult the compatibility canaries when a loader or startup change calls
for them. Use `docs/research-playbook.md` and `docs/firefox-update-workflow.md`
for deeper investigation. Do not turn a routine fix into a full survey.

## 5. Source and evidence priority

Use sources in this order:

1. Reproducible local evidence, Browser Console, and Browser Toolbox.
2. Current Firefox source in Searchfox or the official Firefox repository.
3. Firefox Source Docs, Bugzilla, and upstream commits.
4. Maintained loader and customization repositories.
5. Firefox derivatives such as Floorp, Noraneko, and Zen for frontend patterns,
   while separating fork-only capabilities from stock-Firefox capabilities.
6. Forums, Reddit, and old blog posts only as discovery hints.

Record an upstream commit SHA, source path, or Firefox build when a decision
depends on unstable internals. Never present an assumption as an established
Firefox contract.

Fennevia's original material is MPL-2.0 under the root `LICENSE`. Before copying
external code, follow `docs/licensing-and-provenance.md`, verify the exact
source/file/commit and license, preserve required notices, and update
`THIRD_PARTY_NOTICES.md`. Public visibility alone is not permission to reuse
code, and unclear or unlicensed material remains prohibited.

## 6. Implementation rules

- Keep changes focused. Fix closely related defects in the same pass.
- Prove the smallest spike before building an abstraction around it.
- Create small Firefox adapters that expose ordinary typed data, events,
  actions, and capability states.
- Perform runtime validation at the privileged boundary; TypeScript declarations
  alone are not evidence that a Firefox symbol exists.
- Errors for missing or renamed internals must identify the phase, allowlisted
  symbol or path, Firefox version, and build ID without browsing data.
- Do not swallow exceptions. The outer fail-open boundaries may catch a fatal
  error to preserve native UI, but must still record the privacy-safe first
  causal stack.
- Never assume there is only one browser window. Handle existing windows, later
  windows, private windows according to policy, and window shutdown.
- Build output is generated. Never hand-edit `dist/` or installed generated
  artifacts; every file must be reproducible from source.
- Avoid large service containers, generic Firefox SDK layers, or speculative
  abstractions without a real consumer.
- Keep composition hosts, public facades, CSS barrels, and installer loaders as
  wiring. Put feature implementation in dedicated modules instead of growing
  `App.svelte`, `CustomizePanel.svelte`, or another single file into a catch-all.
  Do not add numeric line-count CI gates for this; extract when a file starts
  owning unrelated feature logic.
- Keep privileged implementation details out of Svelte stores, DOM datasets,
  serializable state, and diagnostics.
- Feature UI must use the #31 edge contract rather than manipulating surface
  classes or timers directly.
- Do not add fake, disabled, or misleading placeholder controls. A placeholder
  surface must state that its feature is unavailable and must not satisfy a
  health requirement intended for the real feature.
- If Tailwind is proposed, create an evidence-based decision first, disable
  Preflight, use a project prefix, and prove no native-style leakage.

## 7. Security and privacy rules

Read `docs/security-and-privacy.md` before adding dependencies, logging,
resource mappings, installers, persistence, native-UI hiding, or code that
handles URLs or user-derived data.

- Treat every installed runtime module and frontend bundle as
  system-principal code.
- Keep the dependency graph small and review dependency upgrades. Use the
  root `.bun-version` for both projects. Keep the root and `installer/`
  `bun.lock` files separate and commit the affected lockfile. Follow the
  [frozen installation instructions](docs/development-setup.md#2-prerequisites).
- Never transmit browsing URLs, history, queries, bookmark contents, download
  metadata, profile paths, or user input to external services.
- Normal logs must not contain complete URLs, page titles, address/search text,
  bookmark or folder titles, bookmark URLs, download filenames, source URLs,
  local paths, byte counts tied to named downloads, history entries, or
  private-window browsing state.
- Do not expose privileged modules or private assets through content-accessible
  mappings.
- Installation and removal scripts must validate paths and fail closed before
  destructive operations.
- Never print secrets, tokens, cookies, session data, principals, headers, or
  certificates.
- Security-sensitive prompts and permission flows remain Firefox-owned unless a
  separately reviewed issue replaces them.

These rules remain in force during rapid development. Updating or relaxing them
requires explicit project-owner approval.

## 8. Choose checks that exercise the change

- For documentation and templates, check changed links, syntax and the diff.
- For small code changes, run the [closest useful tests](docs/development-workflow.md#local-checks).
  Run standalone tools with `bun --no-install --no-env-file <script.mjs>`.
  Rebuild affected installed artifacts with `bun run build`. Run broader
  checks for cross-cutting work.
- Windows CI in `.github/workflows/ci.yml` remains the automated merge gate.
  `bun run verify` covers the root suite. There is no need to duplicate a
  passing run locally. Keep meaningful tests and the existing 80% line and
  function coverage floors. Never add tests only to raise coverage.
- Use copied Firefox and a marker-owned profile for live tests. Verify
  affected fail-open, native access, private-window and recovery behavior.
  Preserve all triggered security reviews and their required checks.
  Dedicated issue and decision requirements for sensitive changes in
  `docs/security-controls.md` and the internals map still apply.

### Personal prereleases

Use [the short checklist](docs/testing-and-recovery.md#personal-prereleases)
for owner-use Windows prereleases, including 0.21.0-beta.1. Use existing
applicable results, verify the package and check affected behavior. Unrun
broad and manual checks need no exception. Stable releases and broader
distribution retain the full matrix. See ADR-100.

## 9. Documentation and decisions

Update only what changed. Keep current guidance in `docs/`, sequencing in
`plans/` and historical evidence in `docs/research/`. A brief note in the
change is enough for a routine decision. Use an ADR for a lasting architectural
tradeoff or required review. Mark superseded decisions and leave the original
record intact.

Update `docs/firefox-internals-map.md` for new or changed Firefox dependencies,
`docs/security-and-privacy.md` for changed privileged flows, dependencies,
installation, persistence or exposure, and `docs/testing-and-recovery.md`
for changed tests or recovery. Sync release metadata and user guidance when
their facts change. There is no routine tracker or version bump chore.

## 10. Git and handoff

Use a separate branch for independent or risky work. Respect the owner's
requested workflow. Keep commits focused. Reference an issue if relevant.
Commit generated artifacts only when required for installation and document
the source command. Do not publish, push a release tag or contact others
without authorization.

## 11. Done

The requested outcome works within the constraints above. Summarize the
change, checks and material gaps briefly. For live evidence include the
Firefox build and environment. Never claim an unrun check, release or new
support scope. Known safety, privacy, recovery or package-integrity failures
block release.
