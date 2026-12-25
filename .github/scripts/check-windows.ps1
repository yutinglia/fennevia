#requires -Version 7.0
# SPDX-License-Identifier: MPL-2.0

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath "$PSScriptRoot\..\..").Path
$checks = 'pwsh.exe', 'powershell.exe' | ForEach-Object -Parallel {
    $ErrorActionPreference = 'Stop'
    Set-Location -LiteralPath $using:root
    # Bun writes passing test results to stderr. Check the process exit code.
    & $_ -NoProfile -NonInteractive -ExecutionPolicy Bypass -File .\tests\run-static-powershell-tests.ps1 2>&1
    if ($LASTEXITCODE -ne 0) { throw "$_ tests failed." }
} -AsJob

# The actual Rust tests share a per-user settings lock with PowerShell.
# Only compile them here. CI runs them after both hosts exit and the rebuild passes.
try {
    Push-Location -LiteralPath (Join-Path $root 'installer')
    try {
        $members = @()
        if ($env:CI_SCOPE -ne 'browser') {
            $members = @('--workspace')
            cargo fmt --all --check
            if ($LASTEXITCODE -ne 0) { throw 'Rust formatting failed.' }
            cargo clippy --locked --workspace --all-targets -- -D warnings
            if ($LASTEXITCODE -ne 0) { throw 'Rust lint failed.' }
        }
        cargo test --locked @members --no-run
        if ($LASTEXITCODE -ne 0) { throw 'Rust test compilation failed.' }
    } finally {
        Pop-Location
    }
    $checks | Receive-Job -Wait -ErrorAction Stop
    if ($checks.State -ne 'Completed') { throw 'PowerShell tests failed.' }
} finally {
    # Let the fixtures finish their own cleanup even when Cargo fails first.
    $checks | Wait-Job | Remove-Job
}
