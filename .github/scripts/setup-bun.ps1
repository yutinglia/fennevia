#requires -Version 7.0
# SPDX-License-Identifier: MPL-2.0

$ErrorActionPreference = "Stop"

$version = (Get-Content -Raw -LiteralPath "$PSScriptRoot\..\..\.bun-version").Trim()
if ($version -cnotmatch '^[0-9]+\.[0-9]+\.[0-9]+$') {
    throw "Expected an exact stable Bun version."
}

# Update the reviewed Windows x64 release digest together with .bun-version.
$expectedDigest = "a0d14cdac6a3b97cb232fa0786fd371f2634241067e3e6b7f0ed73dcb3054511"
$root = Join-Path $env:RUNNER_TEMP "fennevia-bun"
New-Item -ItemType Directory -Path $root | Out-Null
$archive = Join-Path $root "bun-windows-x64.zip"
$uri = "https://github.com/oven-sh/bun/releases/download/bun-v$version/bun-windows-x64.zip"
Invoke-WebRequest -Uri $uri -OutFile $archive
if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $expectedDigest) {
    throw "The Bun archive does not match the reviewed SHA-256 digest."
}

Expand-Archive -LiteralPath $archive -DestinationPath $root
$bin = Join-Path $root "bun-windows-x64"
$actualVersion = & (Join-Path $bin "bun.exe") --version
if ($LASTEXITCODE -ne 0 -or $actualVersion -cne $version) {
    throw "The Bun executable does not match .bun-version."
}
Add-Content -LiteralPath $env:GITHUB_PATH -Value $bin -Encoding utf8
