// SPDX-License-Identifier: MPL-2.0
use crate::{ownership::Scope, package::Package, paths, release::release_path};
use serde_json::{Value, json};
use std::{fs, path::Path, sync::OnceLock};

// Keep every reviewed WebView2 path and the real CAB metadata. The test binary
// pins deterministic inert bytes independently of the manifests on disk.
pub fn runtime_pin() -> &'static [u8] {
    static PIN: OnceLock<Vec<u8>> = OnceLock::new();
    PIN.get_or_init(|| {
        let mut runtime: Value =
            serde_json::from_slice(include_bytes!("../runtime/webview2.json")).unwrap();
        for file in runtime["files"].as_array_mut().unwrap() {
            let data = format!("Fixture {}", file["path"].as_str().unwrap());
            file["size"] = json!(data.len());
            file["sha256"] = json!(paths::hash(data.as_bytes()));
        }
        serde_json::to_vec(&runtime).unwrap()
    })
}

fn write_native(root: &Path) -> Vec<Value> {
    let runtime: Value = serde_json::from_slice(runtime_pin()).unwrap();
    let mut inventory = runtime["files"].as_array().unwrap().clone();
    for file in &inventory {
        let name = file["path"].as_str().unwrap();
        let path = release_path(root, name).unwrap();
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, format!("Fixture {name}")).unwrap();
    }
    for name in [
        "FenneviaSetup.exe",
        "fennevia-installer-worker.exe",
        "INSTALLER-NOTICES.txt",
        "WEBVIEW2-LICENSE.txt",
        "WEBVIEW2-INVENTORY.json",
    ] {
        let data = if name == "WEBVIEW2-INVENTORY.json" {
            runtime_pin().to_vec()
        } else {
            format!("Fixture {name}").into_bytes()
        };
        fs::write(root.join(name), &data).unwrap();
        inventory.push(json!({"path":name,"sha256":paths::hash(&data),"size":data.len()}));
    }
    let manifest = json!({
        "schemaVersion":1, "platform":"windows", "architecture":"x64",
        "webview2Version":runtime["version"], "files":inventory
    });
    let data = serde_json::to_vec(&manifest).unwrap();
    fs::write(root.join("INSTALLER-MANIFEST.json"), &data).unwrap();
    inventory.push(
        json!({"path":"INSTALLER-MANIFEST.json","sha256":paths::hash(&data),"size":data.len()}),
    );
    inventory
}

pub fn write_release(root: &Path, trusted: Option<&Path>) -> serde_json::Value {
    let source = Path::new(env!("CARGO_MANIFEST_DIR"))
        .ancestors()
        .nth(3)
        .unwrap();
    let package = Package::read(source).unwrap();
    // PowerShell loads its validator beside the trusted installer module.
    // Keep that test copy separate from the release tree under inspection.
    if let Some(trusted) = trusted {
        let harness = "installer/tests/cross-engine.ps1";
        fs::create_dir_all(trusted.join("installer/tests")).unwrap();
        fs::copy(source.join(harness), trusted.join(harness)).unwrap();
    }
    let mut paths_to_copy: Vec<String> = [
        "INSTALL.md",
        "LICENSE",
        "THIRD_PARTY_NOTICES.md",
        "package-manifest.json",
        "scripts/fennevia.ps1",
        "scripts/fennevia-gui.ps1",
        "scripts/fennevia-package.ps1",
        "scripts/verify-release.ps1",
        "scripts/lib/FenneviaConsole.psm1",
        "scripts/lib/FenneviaGui.psm1",
        "scripts/lib/FenneviaTui.psm1",
        "scripts/lib/FenneviaInstaller.psm1",
        "scripts/lib/FenneviaRelease.psm1",
        "scripts/lib/SecurityChecks.psm1",
        "scripts/lib/installer/Common.ps1",
        "scripts/lib/installer/Discovery.ps1",
        "scripts/lib/installer/Ownership.ps1",
        "scripts/lib/installer/Planning.ps1",
        "scripts/lib/installer/Transaction.ps1",
        "scripts/lib/installer/Public.ps1",
        "scripts/lib/FenneviaLocations.psm1",
        "scripts/lib/ConsoleLocations.ps1",
        "scripts/lib/NativeDistribution.ps1",
    ]
    .map(String::from)
    .to_vec();
    for file in &package.manifest.files {
        let scope = if file.scope == Scope::Program {
            "program"
        } else {
            "profile"
        };
        paths_to_copy.push(format!("{scope}/{}", file.path));
    }
    let mut files = write_native(root);
    for path in paths_to_copy {
        let mut bytes = fs::read(source.join(if path == "INSTALL.md" {
            "release/INSTALL.md"
        } else {
            &path
        }))
        .unwrap();
        if path == "scripts/lib/NativeDistribution.ps1" {
            let reviewed = paths::hash(include_bytes!("../runtime/webview2.json"));
            let pin = format!("$inventorySha256 = '{reviewed}'");
            let script = std::str::from_utf8(&bytes).unwrap();
            assert_eq!(script.matches(&pin).count(), 1);
            let replacement = format!("$inventorySha256 = '{}'", paths::hash(runtime_pin()));
            bytes = script.replace(&pin, &replacement).into_bytes();
        }
        if let Some(trusted) = trusted
            && path.starts_with("scripts/lib/")
        {
            let module = trusted.join(&path);
            fs::create_dir_all(module.parent().unwrap()).unwrap();
            fs::write(module, &bytes).unwrap();
        }
        fs::create_dir_all(root.join(&path).parent().unwrap()).unwrap();
        fs::write(root.join(&path), &bytes).unwrap();
        files.push(json!({"path":path,"sha256":paths::hash(&bytes),"size":bytes.len()}));
    }
    let version = package.manifest.package_version;
    let manifest = json!({
        "schemaVersion":1,"packageId":"fennevia","license":"MPL-2.0","version":version,"tag":format!("v{version}"),"prerelease":true,
        "source":{"repository":"https://github.com/yutinglia/fennevia","commit":"1".repeat(40),"archive":format!("https://github.com/yutinglia/fennevia/archive/refs/tags/v{version}.zip")},
        "release":{"archive":format!("fennevia-{version}-windows.zip"),"checksum":format!("fennevia-{version}-windows.zip.sha256"),"platform":"windows","testedArchitecture":"x64"},
        "packageManifestSha256":package.digest,
        "firefoxCompatibility":[{"version":"157.0","buildId":"20260924084938","channel":"release"}],
        "compatibilityRecord":"docs/research/fixture.md","knownLimitations":["test only"],"files":files
    });
    fs::write(
        root.join("RELEASE-MANIFEST.json"),
        serde_json::to_vec(&manifest).unwrap(),
    )
    .unwrap();
    manifest
}
