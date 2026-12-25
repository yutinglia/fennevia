#requires -Version 5.1

# SPDX-License-Identifier: MPL-2.0

# Exercise the full distribution schema and pinned runtime paths offline.
# The tiny stand-ins have their own sizes and hashes and are never executed.
function New-TestNativeDistribution {
    param(
        [Parameter(Mandatory)]
        [string] $TestRoot
    )

    $root = Join-Path $TestRoot 'native distribution'
    New-Item -ItemType Directory -Path $root | Out-Null
    $pinPath = Join-Path $PSScriptRoot '..\installer\runtime\webview2.json'
    $pin = Get-Content -Raw -LiteralPath $pinPath | ConvertFrom-Json
    $encoding = New-Object Text.UTF8Encoding($false)
    foreach ($file in $pin.files) {
        if ($file.path -cnotmatch '^WebView2/(?:[A-Za-z0-9_-][A-Za-z0-9._ -]*/)*[A-Za-z0-9_-][A-Za-z0-9._-]*$') {
            throw 'Unexpected WebView2 fixture path.'
        }
        $path = Join-Path $root $file.path
        [void] [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($path))
        [IO.File]::WriteAllText($path, "Fixture $($file.path)", $encoding)
        $file.sha256 = (Get-FileHash -Algorithm SHA256 -LiteralPath $path).Hash.ToLowerInvariant()
        $file.size = (Get-Item -LiteralPath $path).Length
    }
    $inventory = Join-Path $root 'WEBVIEW2-INVENTORY.json'
    [IO.File]::WriteAllText($inventory, ($pin | ConvertTo-Json -Depth 5), $encoding)

    $files = @($pin.files)
    foreach ($name in @('FenneviaSetup.exe', 'fennevia-installer-worker.exe', 'INSTALLER-NOTICES.txt', 'WEBVIEW2-LICENSE.txt', 'WEBVIEW2-INVENTORY.json')) {
        $path = Join-Path $root $name
        if ($name -ne 'WEBVIEW2-INVENTORY.json') {
            [IO.File]::WriteAllText($path, "Fixture $name", $encoding)
        }
        $files += [ordered]@{
            path = $name
            sha256 = (Get-FileHash -Algorithm SHA256 -LiteralPath $path).Hash.ToLowerInvariant()
            size = (Get-Item -LiteralPath $path).Length
        }
    }
    $manifest = [ordered]@{
        schemaVersion = 1
        platform = 'windows'
        architecture = $pin.architecture
        webview2Version = $pin.version
        files = @($files | Sort-Object path)
    }
    [IO.File]::WriteAllText((Join-Path $root 'INSTALLER-MANIFEST.json'), ($manifest | ConvertTo-Json -Depth 5), $encoding)

    # The installed verifier must always reject these synthetic bytes. Replace
    # only its reviewed digest in a private copy of the trusted test tools.
    $tools = Join-Path $TestRoot 'fixture tools'
    New-Item -ItemType Directory -Path $tools | Out-Null
    $library = Join-Path $PSScriptRoot '..\scripts\lib'
    foreach ($name in @('FenneviaRelease.psm1', 'FenneviaInstaller.psm1', 'SecurityChecks.psm1', 'installer')) {
        Copy-Item -LiteralPath (Join-Path $library $name) -Destination $tools -Recurse
    }
    $policy = [IO.File]::ReadAllText((Join-Path $library 'NativeDistribution.ps1'))
    $reviewedHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $pinPath).Hash.ToLowerInvariant()
    $fixtureHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $inventory).Hash.ToLowerInvariant()
    $line = "`$inventorySha256 = '$reviewedHash'"
    if (-not $policy.Contains($line) -or $policy.IndexOf($line) -ne $policy.LastIndexOf($line) -or $reviewedHash -ceq $fixtureHash) {
        throw 'The production pin must uniquely match installer/runtime/webview2.json and differ from the fixture.'
    }
    $policy = $policy.Replace($line, "`$inventorySha256 = '$fixtureHash'")
    [IO.File]::WriteAllText((Join-Path $tools 'NativeDistribution.ps1'), $policy, $encoding)
    return [pscustomobject]@{ Directory = $root; Tools = $tools }
}
