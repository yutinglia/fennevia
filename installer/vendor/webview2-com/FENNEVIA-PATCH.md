# Fennevia changes to webview2-com 0.39.1

Based on [wravery/webview2-rs, crates/webview2-com](https://github.com/wravery/webview2-rs/tree/edc2caf886175ccaebe86078c9cfe1ae2a187328/crates/webview2-com)
at `edc2caf886175ccaebe86078c9cfe1ae2a187328`. The normalized Cargo
manifest and [MIT license](LICENSE) remain unchanged. Copyright (c) 2021
Bill Avery. The installer notice generator includes that license and
identifies the modified source at the Fennevia release commit. The local
implementation and unit test changes are confined to [src/options.rs](src/options.rs).

## Crash reporting

The default for `is_custom_crash_reporting_enabled` is `true`. Under the
[WebView2 option contract](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2environmentoptions3?view=webview2-1.0.3800.47),
this prevents Windows from sending WebView2 crash data to Microsoft.
Fennevia provides no alternate uploader. Keep local crash files out of
issue reports. The tests check the patched default and a separate option
instance with an explicit override.

Wry 0.58.2 constructs these options in `src/webview2/mod.rs`. Tauri 2.13.1
does not expose this setting. Once the stack exposes it, set it explicitly
and retain the installer privacy test before removing the default change.
Do not substitute unsupported Chromium flags.

## Custom scheme registration arrays

Code scanning alert #2 pointed to an unchecked array read in the vendor
round-trip test. The [WebView2 COM contract](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2environmentoptions4?view=webview2-1.0.3800.47)
transfers ownership of both the array and the returned interfaces. The
test now checks the count and both pointers, frees the array with
`CoTaskMemFree` and releases the owned interface through its Rust wrapper.

The getter initializes valid outputs to zero and null. It checks
[`CoTaskMemAlloc`](https://learn.microsoft.com/en-us/windows/win32/api/combaseapi/nf-combaseapi-cotaskmemalloc)
before writing any entry, returns `E_OUTOFMEMORY` on failure and publishes
only an initialized array. The setter rejects a null array with nonzero
count before changing stored registrations. A zero count clears them
without constructing a [Rust slice from a null pointer](https://doc.rust-lang.org/std/slice/fn.from_raw_parts.html#safety).

On upgrade, check the upstream getter, setter and ownership tests before
removing these guards. The installer workspace excludes the vendored crate
from its own unit tests. Run `cargo test --lib` on an isolated copy of this
crate with the pinned Rust toolchain and a disposable target directory.
