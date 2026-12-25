// SPDX-License-Identifier: MPL-2.0
// Use the same cfg(test) runtime inventory as the cross-engine worker test.
#[path = "../src/lib.rs"]
mod core;
pub use core::*;
use package::Package;
use serde_json::json;
use std::fs;

#[test]
fn setup_executable_alone_cannot_substitute_for_the_native_distribution() {
    let root = std::env::temp_dir().join(format!("fennevia-release-test-{}", uuid::Uuid::new_v4()));
    fs::create_dir(&root).unwrap();
    let mut manifest = release_fixture::write_release(&root, None);
    let package = Package::read(&root).unwrap();
    assert!(release::validate(&package).is_ok());
    // The normal dependency is compiled without cfg(test). Only the
    // in-test copy can accept these synthetic WebView2 files.
    assert!(fennevia_installer_core::distribution::validate(&root).is_err());

    // Recreate the previously accepted launcher-only shape. Removing the
    // matching outer entries as well isolates the required native manifest.
    let native = root.join("INSTALLER-MANIFEST.json");
    let inventory: serde_json::Value = serde_json::from_slice(&fs::read(&native).unwrap()).unwrap();
    let mut remove = std::collections::BTreeSet::from(["INSTALLER-MANIFEST.json"]);
    for item in inventory["files"].as_array().unwrap() {
        let name = item["path"].as_str().unwrap();
        if name != "FenneviaSetup.exe" {
            remove.insert(name);
        }
    }
    for &name in &remove {
        fs::remove_file(release::release_path(&root, name).unwrap()).unwrap();
    }
    manifest["files"]
        .as_array_mut()
        .unwrap()
        .retain(|file| !remove.contains(file["path"].as_str().unwrap()));
    fs::write(
        root.join("RELEASE-MANIFEST.json"),
        serde_json::to_vec(&manifest).unwrap(),
    )
    .unwrap();
    assert!(root.join("FenneviaSetup.exe").is_file());
    assert!(release::validate(&package).is_err());
    fs::remove_dir_all(root).unwrap();
}

#[test]
fn release_inventory_hashes_metadata_and_text_policy_are_enforced() {
    let root = std::env::temp_dir().join(format!("fennevia-release-test-{}", uuid::Uuid::new_v4()));
    fs::create_dir(&root).unwrap();
    let manifest = release_fixture::write_release(&root, None);
    let write = |value: &serde_json::Value| {
        fs::write(
            root.join("RELEASE-MANIFEST.json"),
            serde_json::to_vec(value).unwrap(),
        )
        .unwrap()
    };
    let package = Package::read(&root).unwrap();
    assert!(release::validate(&package).is_ok());
    // An old launcher source cannot extend the exact inventory, even when
    // listed with the correct size and digest in the outer manifest.
    let legacy = "scripts/gui/FenneviaSetup.cs";
    let bytes = b"retired launcher fixture";
    fs::create_dir(root.join("scripts/gui")).unwrap();
    fs::write(root.join(legacy), bytes).unwrap();
    let mut added = manifest.clone();
    added["files"].as_array_mut().unwrap().push(json!({
        "path": legacy,
        "sha256": paths::hash(bytes),
        "size": bytes.len(),
    }));
    write(&added);
    assert!(release::validate(&package).is_err());
    fs::remove_file(root.join(legacy)).unwrap();
    fs::remove_dir(root.join("scripts/gui")).unwrap();
    for (field, value) in [
        ("schemaVersion", json!(2)),
        ("packageManifestSha256", json!("0".repeat(64))),
        ("tag", json!("v0.0.0")),
        ("prerelease", json!(false)),
        ("unknown", json!(true)),
    ] {
        let mut changed = manifest.clone();
        changed[field] = value;
        write(&changed);
        assert!(release::validate(&package).is_err(), "{field}");
    }
    write(&manifest);
    fs::write(root.join("unexpected.txt"), b"extra").unwrap();
    assert!(release::validate(&package).is_err());
    fs::remove_file(root.join("unexpected.txt")).unwrap();
    fs::write(root.join("LICENSE"), b"tampered").unwrap();
    assert!(release::validate(&package).is_err());
    // Even a rehashed release is rejected for leaked machine-specific data.
    let secret = b"C:\\Users\\private-fixture\\profile";
    fs::write(root.join("LICENSE"), secret).unwrap();
    let mut changed = manifest.clone();
    for file in changed["files"].as_array_mut().unwrap() {
        if file["path"] == "LICENSE" {
            file["sha256"] = json!(paths::hash(secret));
            file["size"] = json!(secret.len());
        }
    }
    write(&changed);
    assert!(release::validate(&package).is_err());
    fs::remove_dir_all(root).unwrap();
}
