// SPDX-License-Identifier: MPL-2.0
// Cargo does not enable cfg(test) on library dependencies. Compile the same
// core sources in this test binary so the worker exercises the fixture pin
// without a runtime switch, public override or production Cargo feature.
#[cfg(test)]
extern crate self as fennevia_installer_core;
#[cfg(test)]
#[path = "../../installer-core/src/lib.rs"]
mod test_core;
#[cfg(test)]
pub use test_core::*;

#[cfg(windows)]
pub mod firefox;
#[cfg(windows)]
pub mod handles;
#[cfg(windows)]
pub mod preferences;
#[cfg(windows)]
pub mod registry;
#[cfg(windows)]
pub mod security;
#[cfg(windows)]
pub mod transaction;
#[cfg(windows)]
pub mod transport;
#[cfg(windows)]
pub mod worker;
