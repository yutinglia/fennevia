# SPDX-License-Identifier: MPL-2.0
# Loaded inside FenneviaRelease; uses its closed-schema and path validators.
function Get-FenneviaNativeDistributionPaths {
    param(
        [Parameter(Mandatory)] [string] $Root,
        [Collections.Generic.Dictionary[string,object]] $VerifiedFiles
    )
    $manifest = Read-FenneviaReleaseJson -Path (Join-FenneviaReleaseRootPath -Root $Root -RelativePath 'INSTALLER-MANIFEST.json') -Description 'The native installer manifest'
    Assert-FenneviaReleaseExactProperties $manifest @('schemaVersion', 'platform', 'architecture', 'webview2Version', 'files') 'The native installer manifest'
    if ($manifest.schemaVersion -ne 1 -or $manifest.platform -cne 'windows' -or $manifest.architecture -cne 'x64' -or $manifest.webview2Version -cne '158.0.4370.61') { throw 'The native installer platform/runtime is unsupported.' }
    # Pin the exact LF bytes of installer/runtime/webview2.json independently
    # of the archive metadata and the file digests supplied by a distribution.
    $inventorySha256 = 'ce33f8761c386c6e291e90d48a7720d864854a2d09aa6859fefcb804fe91ee9a'
    $inventoryHash = ''
    $pin = Read-FenneviaReleaseJson -Path (Join-FenneviaReleaseRootPath -Root $Root -RelativePath 'WEBVIEW2-INVENTORY.json') -Description 'The pinned runtime inventory' -Sha256 ([ref] $inventoryHash)
    if ($inventoryHash -cne $inventorySha256) { throw 'The runtime inventory differs from the reviewed pin.' }
    Assert-FenneviaReleaseExactProperties $pin @('version', 'architecture', 'source', 'sha256', 'files') 'The pinned runtime inventory'
    if ($pin.version -cne $manifest.webview2Version -or $pin.architecture -cne 'x64' -or $pin.sha256 -cne '46f5d06fa2d0709513f0e92df5ece1d95acd22b2748bb17385bd35e8b0514567' -or
        $pin.source -cne 'https://msedge.sf.dl.delivery.mp.microsoft.com/filestreamingservice/files/fb04cb1e-4719-4b6d-adbd-c0733f160944/Microsoft.WebView2.FixedVersionRuntime.158.0.4370.61.x64.cab') { throw 'The native runtime pin is unsupported.' }
    $expected = New-Object 'Collections.Generic.Dictionary[string,object]' ([StringComparer]::Ordinal)
    foreach ($file in @($pin.files)) {
        Assert-FenneviaReleaseExactProperties $file @('path', 'sha256', 'size') 'A pinned runtime file'
        $path = ConvertTo-FenneviaReleaseRelativePath ([string] $file.path)
        if (-not $path.StartsWith('WebView2/', [StringComparison]::Ordinal) -or $expected.ContainsKey($path)) { throw 'The runtime pin contains an invalid or duplicate path.' }
        Assert-FenneviaReleaseHash ([string] $file.sha256)
        $expected.Add($path, $file)
    }
    if ($expected.Count -ne 258) { throw 'The pinned runtime inventory has an unexpected size.' }
    foreach ($path in @('FenneviaSetup.exe', 'fennevia-installer-worker.exe', 'INSTALLER-NOTICES.txt', 'WEBVIEW2-LICENSE.txt', 'WEBVIEW2-INVENTORY.json')) { $expected.Add($path, $null) }
    if (@($manifest.files).Count -ne $expected.Count) { throw 'The native distribution inventory is incomplete.' }
    $seen = New-Object 'Collections.Generic.HashSet[string]' ([StringComparer]::Ordinal)
    foreach ($file in @($manifest.files)) {
        Assert-FenneviaReleaseExactProperties $file @('path', 'sha256', 'size') 'A native installer file'
        $path = ConvertTo-FenneviaReleaseRelativePath ([string] $file.path)
        Assert-FenneviaReleaseHash ([string] $file.sha256)
        if ($path -ceq 'WEBVIEW2-INVENTORY.json' -and $file.sha256 -cne $inventorySha256) { throw 'The native installer manifest disagrees with the runtime inventory pin.' }
        if (-not $expected.ContainsKey($path) -or -not $seen.Add($path) -or [long] $file.size -lt 0 -or [long] $file.size -gt 512MB) { throw 'A native installer file record is invalid.' }
        $pinned = $expected[$path]
        if ($null -ne $pinned -and ($pinned.sha256 -cne $file.sha256 -or $pinned.size -ne $file.size)) { throw 'A native runtime file differs from the pin.' }
        $source = Join-FenneviaReleaseRootPath -Root $Root -RelativePath $path
        Assert-FenneviaReleaseNoReparseAncestor $source
        # Keep the previous non-Force lookup's rejection of hidden payloads.
        $item = [IO.FileInfo]::new($source)
        if (-not $item.Exists -or ($item.Attributes -band [IO.FileAttributes]::Hidden) -or
            $item.Length -ne [long] $file.size -or (Get-FenneviaReleaseSha256 $source) -cne $file.sha256) {
            throw 'A native installer file differs from its recorded size or hash.'
        }
        if ($null -ne $VerifiedFiles) { $VerifiedFiles.Add($path, $file) }
    }
    return @('INSTALLER-MANIFEST.json') + @($seen | Sort-Object)
}
