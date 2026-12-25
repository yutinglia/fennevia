# Fennevia

[繁體中文](README.zh-Hant.md)

![Fennevia — Browse Your Way, beside a modular four-edge browser chrome blueprint](docs/media/fennevia-customize-hero.png)

_An original brand illustration of Fennevia's modular browser chrome. The screenshots below show the 0.18 layout._

Fennevia is an experimental, content-first interface for **stock Firefox**. It
keeps the web page in the foreground and places browser controls in four
floating edge panels that stay hidden until you need them.

> [!WARNING]
> Fennevia is **prerelease software**. It runs privileged code and depends on
> unsupported Firefox internals. Automated checks target Firefox **162**.
> Firefox **153**, **154**, **157** and **159** retain historical
> evidence. Later Firefox versions may break the shell. If you confirm install
> on a newer version, there is **no
> promise** that everything will work. Use a dedicated Firefox profile, and
> keep the downloaded release archive so you can disable or remove it later.
> Fennevia follows the current stock Firefox **Release** channel. It does not
> plan to maintain compatibility with every historical Firefox version, and it
> does not target ESR, Beta, or Nightly.

[Fennevia 0.23.0-beta.1](https://github.com/yutinglia/fennevia/releases/tag/v0.23.0-beta.1)
brings Firefox's page actions and tab search to the `Ctrl+L` popup. Preview
folded groups, edit them in Firefox, drag a tab into a group or move a split
pair between windows. The [new controls](#new-controls-in-023) also include
keyboard shortcuts for opening addresses and reordering tabs.
See the [release record](docs/research/firefox-162-0.23.0-beta.1-release-validation.md)
and [personal prerelease checklist](docs/testing-and-recovery.md#personal-prereleases).

## What Fennevia changes

Use **Customize → Local extensions** to add a Firefox-compatible
folder or XPI/ZIP, review access, and keep a managed copy restored after restart.
Enable, disable, update and remove it from the same page. This feature
uses native temporary installation, with lifecycle and same-ID concurrency limits.
See the [guide](docs/local-extensions.md) and
[focused Firefox 159 validation](docs/research/firefox-159-local-extension-implementation.md).

The [Tauri installer](installer/README.md) scans and remembers Firefox/profile
locations, previews changes, and implements install, update, repair, disable,
enable and uninstall with rollback and a separate UAC worker. The release
bundles a fixed offline WebView2 runtime. The PowerShell console remains an
independent backup and shares the explicitly saved locations. Manual UAC,
clean-machine and accessibility checks remain incomplete. See the
[validation record](docs/research/firefox-162-0.23.0-beta.1-release-validation.md).

At rest, Firefox mostly shows the current page. Move the pointer to an edge, or
use the keyboard, to reveal:

- **Top:** the always-enabled primary panel. Its explicit default Row contains
  Back, Forward, Reload/Stop, Home, Trust, an empty Expanded region, Firefox
  handoffs, Customize, and project-owned window controls.
- **Left (default):** a Column containing a standard-padded address/status Row,
  expanded vertical tabs with integrated New Tab, and a Separator—with a
  bounded pinned area above the independently scrolling regular tabs. It is a
  general widget panel and can be disabled.
- **Right (default):** a Column containing bookmarks with cached site favicons.
  It is independently configurable and can be disabled.
- **Bottom:** a general Row centering anonymous download progress/status in the
  available width by default. Downloads status is a movable widget; Bottom can
  be disabled even after that widget moves elsewhere.
- **Centre:** an address/search popup opened from the launcher or with
  <kbd>Ctrl</kbd>+<kbd>L</kbd>. Its accessible
  result list comes from Firefox's own enabled Urlbar providers and search
  suggestions; Fennevia does not add a search engine or suggestion service.
  The launcher keeps Firefox's compact committed value, while a freshly
  focused editor restores Firefox's retained full value, including a trimmed
  `https://` prefix.

## Make the browser yours

Full customization is one of Fennevia's main product features—not just a list
of buttons you can reorder. Nearly every visible part is a widget: navigation,
the address launcher, Tabs, Bookmarks, download status, Firefox tools,
extension buttons, the private indicator, window controls, and more. Drag them
between Top, Left, Right, and Bottom to build the browser layout that fits you.

- **Compose real layouts.** Nest Row and Column groups, center a control, add
  padding or separators, and use Expanded or Flexible space only where you
  want the remaining room to go. Children otherwise stay naturally sized and
  ordered from the start. A selected Row or Column can also apply one standard
  content-padding preset to align compact controls with larger widgets.
- **Turn major features.** Tabs, Bookmarks, Downloads, and the address launcher
  adapt to horizontal or vertical placement. For example, keep vertical Tabs
  on the left, or build a horizontal tab strip in Top or Bottom.
- **Reuse the controls that make sense.** With multiple placement enabled, safe
  controls such as window buttons can appear in both Top and Left. Structural
  Row, Column, Center, Expanded, Padding, Separator, Space, and Flexible space
  widgets are always repeatable. Stateful feature areas remain singletons.
- **Choose useful variants.** The address launcher can include the Trust/site
  status action, and Tabs can include New Tab directly after the final tab.
- **Shape how panels meet.** Choose one or several panels at once, then use
  dynamic dodge or stable reserved lanes. Left, Right, and Bottom can be
  disabled independently; Top always remains available.

That makes layouts such as “Bookmarks use the remaining right-panel height,
with a one-row download status underneath” possible: place both in a Column,
wrap Bookmarks with Expanded, and leave the download row naturally sized. You
can also repeat window controls on Top and Left while keeping the address bar
wide only on Top.

Customize mode keeps even an empty enabled panel visible as a full drop target,
shows the exact insertion preview while you drag, and outlines every editable
widget. Selecting a widget opens one floating settings panel at a time, so
move, remove, wrapper, and style controls do not cover the layout with toolbars.
The picker puts large features first and keeps their common actions beside
them—Address with Trust, Tabs with New Tab, Bookmarks with Show Bookmarks, and
Download status with Show Downloads. Its optional Guide explains Rows,
Columns, wrappers, structural spacing, practical recipes, and recovery.
**Clean all panels** asks for confirmation, restores adopted Firefox widgets,
and leaves the required Customize button in Top; **Reset layout** restores the
new Fennevia default. At least one Customize widget must remain on an enabled
panel, and valid saved layouts are never silently replaced.

## Settings backup

In **Customize > Panels > Settings backup**, export a JSON backup or import one
to review and replace all Fennevia layout, panel, appearance, and interaction
settings. The file contains toolbar extension references, without browsing or
extension data. Missing widgets keep their positions; importing does not install
extensions. Cancel leaves settings intact, and a concurrent settings edit
invalidates the preview. The earlier diagnostic layout-only export is not this
versioned all-settings format. This feature has been available since 0.20.

## Screenshot showcase

These owner-supplied runtime captures show the `v0.18.0-beta.1` layout and its
five-part customization workspace. They demonstrate the
interface state shown here; they are not a substitute for the pending complete
real-Firefox validation matrix.

### New four-edge default

![Fennevia 0.18 layout with aligned address and tab content, bookmarks, and download status](docs/media/fennevia-layout-showcase.png)

### Customize the whole shell

| Widgets and exact placement | Layout guide |
| :--------------------------: | :----------: |
| ![Fennevia Widgets customization view](docs/media/fennevia-customize-widgets.png) | ![Fennevia layout Guide view](docs/media/fennevia-customize-guide.png) |

| Panel behavior | Interaction timing |
| :------------: | :----------------: |
| ![Fennevia Panels customization view](docs/media/fennevia-customize-panels.png) | ![Fennevia Interaction customization view](docs/media/fennevia-customize-interaction.png) |

**Appearance**

![Fennevia Appearance customization view](docs/media/fennevia-customize-appearance.png)

## A guarded bridge to Firefox

Fennevia's interface does not let every widget reach directly into privileged
Firefox internals. A small, safety-oriented Firefox API bridge is the single
route between the Svelte UI and Firefox. It checks that required capabilities
exist, validates values crossing the boundary, and gives widgets bounded
snapshots plus narrow actions instead of native Firefox objects.

Firefox therefore remains the real owner of tabs, bookmarks, downloads,
security prompts, permissions, certificates, extension installation, native
menus, and window commands. Fennevia does not replace those security-sensitive
flows. If startup or a required feature fails, the project removes its owned
surface and returns to the retained native Firefox interface. The installed
runtime loads no remote scripts, analytics, or telemetry.

This design reduces the amount of privileged code each feature can touch and
makes failures easier to contain and clean up. It is still experimental code
using unsupported Firefox internals—not a sandbox or a completed independent
security audit.

Right-click works across all four edge panels. It offers a useful action for
that edge plus available Fennevia/Firefox customization and original-toolbar
access; tab rows keep Firefox's complete translated tab menu, bookmark rows
offer bounded open/folder/Library actions, middle-click opens a bookmark in a
new tab, and the actual dragged tab follows
the pointer inside its strip while neighboring tabs move aside to preview the
final order. The top and bottom of the list use larger magnetic landing zones,
and the owned New Tab region also accepts a drop at the list end. Entering
another same-kind
Fennevia window also reveals and holds that window's tab strip; the tab can be
dropped at an insertion point there, dropped on that window's browser area to
append it, or released outside Firefox to let Firefox detach it into a window.
The target strip reserves the prospective row in real layout, avoiding a false
scrollbar when it contains only a few tabs, and tab dragging keeps Firefox's
ordinary cursor. The transfer contains no text/URL flavor, and window-level
drag cleanup plus source-tab reconciliation releases the tab panel after every
terminal path.

The thin top and bottom activity lights are independently configurable as page
loading, aggregate downloads, or off. Their defaults remain loading on top and
downloads on the bottom. Firefox's native corner status label keeps its native
content and lifecycle but uses a compact, theme-aware capsule while Fennevia is
active.

Firefox still owns security prompts, permissions, certificates, extension
installation, download safety, DevTools, the full native address bar, and the
window commands behind the custom caption buttons. Native caption nodes stay in
place for fail-open recovery. Fennevia can reveal the complete native Firefox
interface when a feature is unsupported or recovery is needed.
Firefox may reveal its complete native interface for an extension installation
prompt. This preserves access to Firefox's security controls.

## Windows x64 prerelease

For **[`v0.23.0-beta.1`](https://github.com/yutinglia/fennevia/releases/tag/v0.23.0-beta.1)**, the
[release record](docs/research/firefox-162-0.23.0-beta.1-release-validation.md)
covers the automated checks and remaining limitations.

| Requirement      | Tested value                                         |
| ---------------- | ---------------------------------------------------- |
| Operating system | Windows x64                                          |
| Firefox          | Stock Firefox 162.0.2, release channel                |
| Firefox Build ID | `20261218144139`                                     |
| Package          | `fennevia-0.23.0-beta.1-windows.zip`                   |

Firefox 153.0.4, 154.0, 154.0.1, 157.0 and 159.0.1 have historical validation.
Their full matrices were not rerun for this package.

Install, update, repair and re-enable require Firefox 153 or newer. The
installer warns that validation records cover majors 153, 154, 157, 159
and 162. Later versions may break the shell. Disable and uninstall remain
available for recovery. Linux, macOS, Firefox ESR, Beta and Nightly are
outside the scope of this release.

Fennevia is developed against the latest stock Firefox stable release available
at implementation time. The table identifies the build used for automated
checks. A future stable update may require a new Fennevia build.

The prebuilt release runs without Bun or any development tools. You do not
need to build Firefox from source.

## Current progress

The [current status](docs/current-status.md) summarizes the latest checks,
known limitations and priorities. The Firefox 162 checks cover
[page actions and navigation](docs/research/firefox-162-native-workflows.md)
and [tab groups and split views](docs/research/firefox-162-tab-groups.md).

## Install

### 1. Prepare Firefox

1. Open `about:profiles` in Firefox.
2. Create or choose a **dedicated profile** for Fennevia.
3. Note that profile's **Root Directory**. The profile must be registered with
   Firefox; a profile created through `about:profiles` satisfies this.
4. Locate the `firefox.exe` you intend to use. A common path is
   `C:\Program Files\Mozilla Firefox\firefox.exe`.
5. Close all Firefox windows, Browser Console and Browser Toolbox. The native
   installer checks for any running `firefox.exe`, including other copies.

Open Fennevia Setup as a regular user. It refuses to start with administrator
privileges.

### 2. Download and verify the release

Download both files from the same release.

- [`fennevia-0.23.0-beta.1-windows.zip`](https://github.com/yutinglia/fennevia/releases/download/v0.23.0-beta.1/fennevia-0.23.0-beta.1-windows.zip)
- [`fennevia-0.23.0-beta.1-windows.zip.sha256`](https://github.com/yutinglia/fennevia/releases/download/v0.23.0-beta.1/fennevia-0.23.0-beta.1-windows.zip.sha256)

Before extracting the ZIP, run this in PowerShell from the download directory:

```powershell
$expected = (Get-Content -Raw .\fennevia-0.23.0-beta.1-windows.zip.sha256).Split()[0]
$actual = (Get-FileHash -Algorithm SHA256 .\fennevia-0.23.0-beta.1-windows.zip).Hash.ToLowerInvariant()
if ($actual -cne $expected) { throw "Fennevia release checksum mismatch." }
```

Do not continue if the checksum does not match.

**Upgrading from 0.22?** Keep the old ZIP for recovery. Extract the new
ZIP into a separate empty folder. With Firefox closed, run the new
`FenneviaSetup.exe` as a regular user, choose the same Firefox and profile,
and review **Update** before confirming.

### 3. Preview the installation

Extract the ZIP and double-click `FenneviaSetup.exe` in the extracted Fennevia
directory. Select `firefox.exe` and one registered profile **by name**. Fennevia
never preselects Firefox's default profile. Review the compatibility warning
and the relative paths in the preview. Using a default profile requires a
separate confirmation.

Keep the extracted folder. The PowerShell console remains available as an
advanced host:

```powershell
pwsh -NoProfile -File .\scripts\fennevia.ps1
```

Do not post your real profile path in an issue or public log. The scripted
equivalent is:

```powershell
$firefox = '<FIREFOX_PROGRAM>\firefox.exe'
$profile = '<FIREFOX_PROFILE>'

pwsh -NoProfile -File .\scripts\fennevia-package.ps1 Install `
  -FirefoxPath $firefox -ProfilePath $profile `
  -ProfileMode Registered -WhatIf
```

The examples in this README use PowerShell 7 (`pwsh`). The package is also
validated with Windows PowerShell 5.1. The release's `INSTALL.md` contains the
full update, recovery, and removal instructions.

### 4. Install

Confirm the displayed plan. If Setup reports that it rolled back the changes
because it could not write to the Firefox program folder, choose **Continue
with Windows administrator approval** and approve the Windows prompt with
the same account. Only the worker runs with elevated privileges.

For a scripted install, repeat the command without `-WhatIf`.

```powershell
pwsh -NoProfile -File .\scripts\fennevia-package.ps1 Install `
  -FirefoxPath $firefox -ProfilePath $profile `
  -ProfileMode Registered
```

Start Firefox with the selected profile. **Keep the original ZIP and note
whether you installed or last updated with Setup or PowerShell.** Use that
same tool and package to re-enable Fennevia or repair a missing ownership
record. The two tools can reject each other's [source records](docs/installation.md#4-ownership-and-conflicts).

For update, disable, repair, enable, and uninstall commands, read:

- [Release installation and recovery guide](release/INSTALL.md)
- [Complete package lifecycle reference](docs/installation.md)

## Everyday use and recovery

Move the pointer to the corresponding window edge to reveal a panel.
<kbd>Ctrl</kbd>+<kbd>L</kbd> opens Fennevia's centred address/search popup when
the shell is healthy. Use **Open Firefox address bar** when you need the
complete native address bar, a rich/unsupported provider row, search one-offs,
extension actions, or Firefox panels.

If the custom interface becomes unusable while Firefox is running, press
<kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>F12</kbd> to request the
built-in native Firefox fallback. If that does not work, close Firefox and use
the package's `Disable` action from the same release archive. Do not manually
delete unknown files from the Firefox program or profile.

### New controls in 0.23

- **Address bar.** Press `Ctrl+L` and type without selecting a suggestion.
  From a nonempty tab with default Firefox settings, `Alt+Enter` opens a
  foreground tab, `Alt+Shift+Enter` a background tab and `Shift+Enter` a new
  window. Firefox handles `Ctrl+Enter` according to your preferences.
  Suggestions Firefox flags as **Sponsored** carry that label, except when
  switching to an open tab.
- **Current page and tabs.** The popup offers available Firefox commands in
  the active window. Add or edit a bookmark for the loaded page, or use
  **Copy link without tracking** (Firefox 162 or later). Firefox decides which
  parameters to remove. Both actions use the loaded page's address even if
  you edit the text in the popup. **Search tabs** opens Firefox's native
  tab search.
- **Tab groups.** Use a tab's Firefox context menu to create a group. The
  arrow on its heading folds or expands it. Right-click the heading or
  focus it and press `Shift+F10` for Firefox's editor. Rename, recolour,
  ungroup or use the other actions Firefox offers in that window.
- **Preview and organise.** Hover over the preview button beside a folded
  group or press `Enter` on it. Pick a tab from the list, or press `Esc` to
  return to the button. To add one unpinned tab outside a split in the same window,
  drag it onto the centre of the heading and release when highlighted.
  Use either end to reorder. For multiple tabs use Firefox's context menu.
- **Split view.** When Firefox enables split view, choose
  **Add split view** in the popup on a visible, unpinned tab outside a split.
  The paired tabs show their positions and the active pane. Select either
  tab to switch panes, right-click a tab to reverse the pair or choose
  **Exit split view** to separate them. Dragging either side to another
  window of the same kind moves the pair together. Normal and private
  windows stay separate.
- **Tab order.** With focus on a tab, use `Ctrl+Space` to toggle selection or
  `Shift+Arrow` along the strip to select a range. `Ctrl+Shift+Arrow` moves
  one position. `Ctrl+Shift+Home` and `Ctrl+Shift+End` move to the start or
  end of the pinned or regular section, preserving the order of selected
  tabs in that section. A drag preview includes both panes of a selected
  split even when you start dragging from another selected tab.
- **History and VPN.** Right-click an enabled **Back** or **Forward** button
  to open the current tab's history menu in Firefox. If Firefox offers a VPN
  widget, its shield is neutral. Open the Firefox VPN panel to check
  connection status.

### Tab previews and group dragging in source builds

These tab changes are available when you build the current source checkout.
The published `0.23.0-beta.1` ZIP does not include them.

- **Preview a tab.** In a normal window, hover over a background tab or
  give it visible keyboard focus. Press `Esc` to dismiss the preview.
  Fennevia uses Firefox's native preview only when both
  `browser.tabs.hoverPreview.enabled` and `browser.tabs.hoverPreview.showThumbnails`
  are enabled. Firefox decides when it can show a thumbnail. Private windows
  keep text titles.
- **Create a group.** If Firefox allows grouping by drag and drop, drag one
  tab over the centre of another in the same window. Both tabs must be
  unpinned, ungrouped and outside split view. Hold until the target lights
  up after Firefox's configured delay, then release to open the group
  editor. Releasing early can reorder the tabs.
- **Add several tabs to a group.** Select unpinned tabs outside split view
  in the same window. Drag the selection to the centre of a group heading
  and release when it lights up. Choose a group that contains none of the
  selected tabs.
- **Move a whole group.** Drag its heading along the tab strip or onto
  another window's strip. Both windows must be normal or both private.
  The group and its split pairs move together. Ending the drag without a
  drop leaves the group intact.

### Reopen a closed tab with Firefox's History widget

The existing **History** widget is available in **Customize Fennevia → Widgets**.
Select the **Firefox** category, choose any of the four edges under
**Add widgets to**, then click **History**. Close Customize and open
**History → Recently Closed Tabs** on that edge. Choose a tab to restore it.

## Interface language

Fennevia follows the language Firefox uses for its own menus and messages, not
the languages sent to websites. The shell currently ships English and
Traditional Chinese. Fennevia does not add its own language picker.

- Any Chinese Firefox UI language (`zh`, `zh-Hant`, `zh-Hans`, `zh-TW`,
  `zh-CN`, and other `zh-*` tags) currently uses Traditional Chinese. There
  is no Simplified Chinese catalog yet.
- Every other Firefox UI language uses English.

Native Firefox menus, notifications, and toolbar widget names still follow
Firefox itself.

## Important limitations

- Fennevia uses Firefox internals that Mozilla can change without notice.
- A normal Firefox update can move your installation onto an untested build.
  Later versions may break the shell. You may keep using Fennevia after the
  installer warning, or leave it disabled / uninstall it. Confirming install
  is not a support promise.
- There is no automatic updater, code signing, build attestation, or completed
  independent security audit.
- The current release is Windows-only and is not presented as a stable support
  promise.
- Bookmark editing, complete Downloads management, advanced native address-bar
  features, and extension integrations remain available through Firefox's full
  native interface.

## Opinionated structure, bounded customization

Fennevia still follows the author's content-first product direction: four fixed
edge hosts, an always-enabled Top recovery/customize path, hidden-at-rest
behavior, the shared reveal model, native-ownership boundaries, and the overall
interaction hierarchy are deliberate product decisions rather than an
arbitrary extension platform.

The interface is no longer accurately described as non-configurable. Fennevia
customize mode can compose supported project features and Firefox toolbar
widgets across all four edges with bounded Row/Column trees, switch feature
orientation, enable Left/Right/Bottom independently, choose one of four closed
single/multiple plus dynamic/reserved panel policies, and opt into safe multiple
placements. The palette puts paired main features first and includes an
optional Guide for base flows, wrappers, recipes, editing, and recovery.
Selected Address and Tabs instances can choose from their closed
semantic style variants, and the widget palette can be searched and filtered.
It can also adjust a bounded set of profile-local panel/window
backgrounds, text, border, saturation, shadow, motion, reveal timing, shortcut-
tip timing, edge-trigger thickness, and top/bottom activity-light sources. It
is intentionally not a general CSS editor, arbitrary command loader, extension
platform, or unlimited geometry builder.

Mirrored Account, Library, All Tabs, and native menu widgets delegate to their
Firefox owners. Compound Zoom, Edit, and Profiler placements stay grouped but
expose their independently actionable controls; Zoom displays the current
percentage on its reset button.

## Documentation

The root README is intentionally limited to public, user-facing information.
More detailed material is organised by audience:

- [Documentation map](docs/README.md)
- [Current project status](docs/current-status.md)
- [Technical overview and current engineering status](docs/technical-overview.md)
- [Architecture](docs/architecture.md)
- [Testing and recovery](docs/testing-and-recovery.md)
- [Firefox update workflow](docs/firefox-update-workflow.md)
- [Security and privacy](docs/security-and-privacy.md)
- [Contributing](CONTRIBUTING.md)

Historical compatibility and validation records are stored under
[`docs/research/`](docs/research/). They describe the milestone that was tested
at the time and are not rewritten to pretend later features already existed.

## License

Fennevia's original source code, documentation, and project-authored generated
output are licensed under [MPL-2.0](LICENSE).

Third-party material keeps its own licence terms. See
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and the
[licensing and provenance policy](docs/licensing-and-provenance.md).
