// SPDX-License-Identifier: MPL-2.0
pub mod discovery;
pub mod distribution;
pub mod error;
pub mod ownership;
pub mod package;
pub mod paths;
pub mod planning;
pub mod release;
pub mod saved;

#[cfg(test)]
#[path = "../../../tests/release_fixture.rs"]
pub mod release_fixture;

pub use error::{Error, Result};
