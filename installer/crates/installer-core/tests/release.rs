// SPDX-License-Identifier: MPL-2.0
use fennevia_installer_core::{package::Package, paths, release};
use serde_json::json;
use std::fs;
#[path = "../../../tests/release_fixture.rs"]
mod release_fixture;

#[test]
fn release_inventory_hashes_metadata_and_text_policy_are_enforced() {
    let root = std::env::temp_dir().join(format!("fennevia-release-test-{}", uuid::Uuid::new_v4()));
    fs::create_dir(&root).unwrap();
    let manifest = release_fixture::write_release(&root);
    let write = |value: &serde_json::Value| {
        fs::write(
            root.join("RELEASE-MANIFEST.json"),
            serde_json::to_vec(value).unwrap(),
        )
        .unwrap()
    };
    let package = Package::read(&root).unwrap();
    assert!(release::validate(&package).is_ok());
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
