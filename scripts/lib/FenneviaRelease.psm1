# SPDX-License-Identifier: MPL-2.0

Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot 'NativeDistribution.ps1')

$script:ReleaseSchemaVersion = 1
$script:ReleasePackageId = "fennevia"
$script:ReleaseLicense = "MPL-2.0"
$script:ReleaseRepository = "https://github.com/yutinglia/fennevia"
$script:ReleaseFixedTimestamp = New-Object DateTimeOffset(1980, 1, 1, 0, 0, 0, [TimeSpan]::Zero)
$script:ReleaseTextExtensions = @(
    ".cfg",
    ".cs",
    ".css",
    ".html",
    ".js",
    ".json",
    ".manifest",
    ".md",
    ".mjs",
    ".ps1",
    ".psm1",
    ".txt",
    ".xhtml"
)

function Write-FenneviaReleaseUtf8NoBom {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $Path,

        [Parameter(Mandatory)]
        [AllowEmptyString()]
        [string] $Content
    )

    $encoding = New-Object Text.UTF8Encoding($false)
    [IO.File]::WriteAllText($Path, $Content, $encoding)
}

function ConvertTo-FenneviaReleaseCanonicalPath {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $Path
    )

    if ([string]::IsNullOrWhiteSpace($Path)) {
        throw "A non-empty absolute path is required."
    }
    $expandedPath = [Environment]::ExpandEnvironmentVariables($Path)
    if (-not [IO.Path]::IsPathRooted($expandedPath) -or $expandedPath.IndexOfAny([char[]] "*?") -ge 0) {
        throw "Release paths must be explicit absolute paths without wildcards."
    }
    try {
        $fullPath = [IO.Path]::GetFullPath($expandedPath)
    }
    catch {
        throw "A release path could not be canonicalized."
    }
    $pathRoot = [IO.Path]::GetPathRoot($fullPath)
    if ([string]::Equals($fullPath, $pathRoot, [StringComparison]::OrdinalIgnoreCase)) {
        return $pathRoot
    }
    return $fullPath.TrimEnd("\", "/")
}

function Test-FenneviaReleasePathWithin {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $ChildPath,

        [Parameter(Mandatory)]
        [string] $ParentPath
    )

    $prefix = $ParentPath.TrimEnd("\", "/") + [IO.Path]::DirectorySeparatorChar
    return $ChildPath.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase)
}

function Assert-FenneviaReleaseNoReparseAncestor {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $Path
    )

    $currentPath = $Path
    $pathRoot = [IO.Path]::GetPathRoot($Path)
    while (-not [string]::IsNullOrWhiteSpace($currentPath)) {
        if (Test-Path -LiteralPath $currentPath) {
            $item = Get-Item -Force -LiteralPath $currentPath
            if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
                throw "Release paths must not contain a reparse-point ancestor."
            }
        }
        if ([string]::Equals($currentPath, $pathRoot, [StringComparison]::OrdinalIgnoreCase)) {
            break
        }
        $parentPath = Split-Path -Parent $currentPath
        if ([string]::IsNullOrWhiteSpace($parentPath) -or [string]::Equals($parentPath, $currentPath, [StringComparison]::OrdinalIgnoreCase)) {
            break
        }
        $currentPath = $parentPath
    }
}

function ConvertTo-FenneviaReleaseRelativePath {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $Path
    )

    if ([string]::IsNullOrWhiteSpace($Path)) {
        throw "Release-relative paths must not be empty."
    }
    $normalizedPath = $Path.Replace("\", "/").Trim("/")
    # The fixed Microsoft runtime has this exact directory. Its members still
    # require the pinned native inventory; Firefox/ownership syntax is unchanged.
    $syntaxPath = $normalizedPath.Replace('WebView2/Trust Protection Lists/', 'WebView2/TrustProtectionLists/')
    if (
        [IO.Path]::IsPathRooted($Path) -or
        $normalizedPath -match "(^|/)\.\.?(?:/|$)" -or
        $normalizedPath.Contains(":") -or
        $normalizedPath.Contains("//") -or
        $syntaxPath -notmatch "^[A-Za-z0-9._/-]+$"
    ) {
        throw "Release-relative paths must be normalized ASCII paths without traversal or alternate data streams."
    }
    return $normalizedPath
}

function Join-FenneviaReleaseRootPath {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $Root,

        [Parameter(Mandatory)]
        [string] $RelativePath
    )

    $normalizedPath = ConvertTo-FenneviaReleaseRelativePath -Path $RelativePath
    $nativePath = $normalizedPath.Replace("/", [IO.Path]::DirectorySeparatorChar)
    $fullPath = ConvertTo-FenneviaReleaseCanonicalPath -Path (Join-Path $Root $nativePath)
    if (-not (Test-FenneviaReleasePathWithin -ChildPath $fullPath -ParentPath $Root)) {
        throw "A release-relative path escaped its selected root."
    }
    return $fullPath
}

function Get-FenneviaReleaseSha256 {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $Path
    )

    return (Get-FileHash -Algorithm SHA256 -LiteralPath $Path).Hash.ToLowerInvariant()
}

function Test-FenneviaReleaseChecksum {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $ArchivePath,

        [Parameter(Mandatory)]
        [string] $ChecksumPath
    )

    $canonicalArchive = ConvertTo-FenneviaReleaseCanonicalPath -Path $ArchivePath
    $canonicalChecksum = ConvertTo-FenneviaReleaseCanonicalPath -Path $ChecksumPath
    if (
        -not (Test-Path -LiteralPath $canonicalArchive -PathType Leaf) -or
        -not (Test-Path -LiteralPath $canonicalChecksum -PathType Leaf)
    ) {
        throw "The release archive or checksum file is missing."
    }
    Assert-FenneviaReleaseNoReparseAncestor -Path $canonicalArchive
    Assert-FenneviaReleaseNoReparseAncestor -Path $canonicalChecksum
    $checksumText = Get-Content -Raw -LiteralPath $canonicalChecksum
    if ($checksumText -cnotmatch "^(?<hash>[0-9a-f]{64})  (?<name>[A-Za-z0-9._-]+\.zip)\r?\n?$") {
        throw "The release checksum file has an invalid format."
    }
    $archiveName = [IO.Path]::GetFileName($canonicalArchive)
    $expectedHash = $Matches["hash"]
    if ($Matches["name"] -cne $archiveName) {
        throw "The release checksum names a different archive."
    }
    $actualHash = Get-FenneviaReleaseSha256 -Path $canonicalArchive
    if ($actualHash -cne $expectedHash) {
        throw "The release archive does not match its SHA-256 checksum."
    }
    return [pscustomobject]@{
        Passed = $true
        Archive = $archiveName
        Sha256 = $actualHash
    }
}

function Assert-FenneviaReleaseHash {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $Hash
    )

    if ($Hash -cnotmatch "^[0-9a-f]{64}$") {
        throw "A release SHA-256 value is invalid."
    }
}

function Assert-FenneviaReleaseExactProperties {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [object] $InputObject,

        [Parameter(Mandatory)]
        [string[]] $Properties,

        [Parameter(Mandatory)]
        [string] $Description
    )

    if ($null -eq $InputObject) {
        throw "$Description is empty."
    }
    $actual = @($InputObject.PSObject.Properties.Name | Sort-Object)
    $expected = @($Properties | Sort-Object)
    if ($actual.Count -ne $expected.Count) {
        throw "$Description contains unsupported or missing properties."
    }
    for ($index = 0; $index -lt $actual.Count; $index++) {
        if ($actual[$index] -cne $expected[$index]) {
            throw "$Description contains unsupported or missing properties."
        }
    }
}

function Read-FenneviaReleaseJson {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $Path,

        [Parameter(Mandatory)]
        [string] $Description,
        [ref] $Sha256
    )

    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        throw "$Description is missing."
    }
    Assert-FenneviaReleaseNoReparseAncestor -Path $Path
    try {
        $bytes = [IO.File]::ReadAllBytes($Path)
        $utf8 = New-Object Text.UTF8Encoding($false, $true)
        $value = $utf8.GetString($bytes).TrimStart([char] 0xFEFF) | ConvertFrom-Json
        if ($null -ne $Sha256) {
            $algorithm = [Security.Cryptography.SHA256]::Create()
            try {
                $Sha256.Value = [BitConverter]::ToString($algorithm.ComputeHash($bytes)).Replace("-", "").ToLowerInvariant()
            }
            finally { $algorithm.Dispose() }
        }
    }
    catch {
        throw "$Description is not valid JSON."
    }
    if ($null -eq $value) {
        throw "$Description is empty."
    }
    return $value
}

function Test-FenneviaReleaseVersion {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $Version
    )

    return $Version -cmatch "^(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)(?:-(?:alpha|beta|rc)\.(?:0|[1-9][0-9]*))?$"
}

function Get-FenneviaReleasePackageVersion {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $RepositoryRoot
    )

    $packagePath = Join-FenneviaReleaseRootPath -Root $RepositoryRoot -RelativePath "package.json"
    $package = Read-FenneviaReleaseJson -Path $packagePath -Description "package.json"
    $version = [string] $package.version
    if (-not (Test-FenneviaReleaseVersion -Version $version)) {
        throw "package.json must contain a stable or alpha/beta/rc release version without build metadata."
    }
    return $version
}

function Get-FenneviaReleaseSourceCommit {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $RepositoryRoot,

        [string] $SourceCommit = "",

        [switch] $TestAllowDirtySource
    )

    $gitOutput = @(& git -C $RepositoryRoot rev-parse HEAD 2>$null)
    if ($LASTEXITCODE -ne 0 -or $gitOutput.Count -ne 1) {
        throw "The source commit could not be resolved from Git."
    }
    $headCommit = ([string] $gitOutput[0]).Trim().ToLowerInvariant()
    if ($headCommit -cnotmatch "^[0-9a-f]{40}$") {
        throw "Git did not return a complete source commit."
    }

    $commit = $SourceCommit.Trim().ToLowerInvariant()
    if ([string]::IsNullOrWhiteSpace($commit)) {
        $commit = $headCommit
    }
    if ($commit -cnotmatch "^[0-9a-f]{40}$") {
        throw "The source commit must be a complete 40-character Git object ID."
    }
    if (-not $TestAllowDirtySource -and $commit -cne $headCommit) {
        throw "The requested source commit does not match the checked-out Git HEAD."
    }
    if (-not $TestAllowDirtySource) {
        $status = @(& git -C $RepositoryRoot status --porcelain=v1 --untracked-files=all 2>$null)
        if ($LASTEXITCODE -ne 0) {
            throw "The source working-tree state could not be read from Git."
        }
        if (@($status | Where-Object { -not [string]::IsNullOrWhiteSpace([string] $_) }).Count -ne 0) {
            throw "Release staging requires a clean Git working tree."
        }
    }
    return $commit
}

function Get-FenneviaReleaseConfiguration {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $RepositoryRoot
    )

    $configPath = Join-FenneviaReleaseRootPath -Root $RepositoryRoot -RelativePath "release/release-config.json"
    $config = Read-FenneviaReleaseJson -Path $configPath -Description "The release configuration"
    Assert-FenneviaReleaseExactProperties -InputObject $config -Properties @(
        "schemaVersion",
        "packageId",
        "sourceRepository",
        "supportedOperatingSystems",
        "testedArchitecture",
        "firefoxCompatibility",
        "compatibilityRecord",
        "knownLimitations"
    ) -Description "The release configuration"

    if (
        [int] $config.schemaVersion -ne $script:ReleaseSchemaVersion -or
        [string] $config.packageId -cne $script:ReleasePackageId -or
        [string] $config.sourceRepository -cne $script:ReleaseRepository
    ) {
        throw "The release configuration identity is unsupported."
    }
    $platforms = @($config.supportedOperatingSystems)
    if ($platforms.Count -ne 1 -or [string] $platforms[0] -cne "windows" -or [string] $config.testedArchitecture -cne "x64") {
        throw "The first release configuration must explicitly target only Windows x64."
    }
    $compatibility = @($config.firefoxCompatibility)
    if ($compatibility.Count -eq 0) {
        throw "The release configuration must contain at least one exact Firefox compatibility record."
    }
    $compatibilityKeys = New-Object "Collections.Generic.HashSet[string]" ([StringComparer]::Ordinal)
    foreach ($record in $compatibility) {
        Assert-FenneviaReleaseExactProperties -InputObject $record -Properties @("version", "buildId", "channel") -Description "A Firefox compatibility record"
        $version = [string] $record.version
        $buildId = [string] $record.buildId
        $channel = [string] $record.channel
        if ($version -cnotmatch "^[0-9]+(?:\.[0-9]+){1,3}$" -or $buildId -cnotmatch "^[0-9]{14}$" -or $channel -cne "release") {
            throw "A Firefox compatibility record must identify an exact stock release version and BuildID."
        }
        if (-not $compatibilityKeys.Add("$version`:$buildId")) {
            throw "The Firefox compatibility allowlist contains a duplicate record."
        }
    }
    $recordPath = ConvertTo-FenneviaReleaseRelativePath -Path ([string] $config.compatibilityRecord)
    if (-not $recordPath.StartsWith("docs/research/", [StringComparison]::Ordinal) -or -not $recordPath.EndsWith(".md", [StringComparison]::Ordinal)) {
        throw "The compatibility evidence must identify a repository research record."
    }
    $recordSource = Join-FenneviaReleaseRootPath -Root $RepositoryRoot -RelativePath $recordPath
    if (-not (Test-Path -LiteralPath $recordSource -PathType Leaf)) {
        throw "The compatibility evidence record is missing from the source tree."
    }
    $limitations = @($config.knownLimitations)
    if ($limitations.Count -eq 0 -or @($limitations | Where-Object { [string]::IsNullOrWhiteSpace([string] $_) }).Count -gt 0) {
        throw "The release configuration must state its known limitations."
    }
    return $config
}

function Get-FenneviaReleaseSourceEntries {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $RepositoryRoot,

        [Parameter(Mandatory)]
        [object] $PackageManifest
    )

    $entries = New-Object "Collections.Generic.List[object]"
    foreach ($mapping in @(
        [pscustomobject]@{ Source = "package-manifest.json"; Destination = "package-manifest.json" },
        [pscustomobject]@{ Source = "release/INSTALL.md"; Destination = "INSTALL.md" },
        [pscustomobject]@{ Source = "LICENSE"; Destination = "LICENSE" },
        [pscustomobject]@{ Source = "THIRD_PARTY_NOTICES.md"; Destination = "THIRD_PARTY_NOTICES.md" },
        [pscustomobject]@{ Source = "scripts/fennevia.ps1"; Destination = "scripts/fennevia.ps1" },
        [pscustomobject]@{ Source = "scripts/fennevia-gui.ps1"; Destination = "scripts/fennevia-gui.ps1" },
        [pscustomobject]@{ Source = "scripts/fennevia-package.ps1"; Destination = "scripts/fennevia-package.ps1" },
        [pscustomobject]@{ Source = "scripts/verify-release.ps1"; Destination = "scripts/verify-release.ps1" },
        [pscustomobject]@{ Source = "scripts/gui/FenneviaSetup.cs"; Destination = "scripts/gui/FenneviaSetup.cs" },
        [pscustomobject]@{ Source = "scripts/lib/FenneviaConsole.psm1"; Destination = "scripts/lib/FenneviaConsole.psm1" },
        [pscustomobject]@{ Source = "scripts/lib/FenneviaLocations.psm1"; Destination = "scripts/lib/FenneviaLocations.psm1" },
        [pscustomobject]@{ Source = "scripts/lib/ConsoleLocations.ps1"; Destination = "scripts/lib/ConsoleLocations.ps1" },
        [pscustomobject]@{ Source = "scripts/lib/NativeDistribution.ps1"; Destination = "scripts/lib/NativeDistribution.ps1" },
        [pscustomobject]@{ Source = "scripts/lib/FenneviaGui.psm1"; Destination = "scripts/lib/FenneviaGui.psm1" },
        [pscustomobject]@{ Source = "scripts/lib/FenneviaTui.psm1"; Destination = "scripts/lib/FenneviaTui.psm1" },
        [pscustomobject]@{ Source = "scripts/lib/FenneviaInstaller.psm1"; Destination = "scripts/lib/FenneviaInstaller.psm1" },
        [pscustomobject]@{ Source = "scripts/lib/installer/Common.ps1"; Destination = "scripts/lib/installer/Common.ps1" },
        [pscustomobject]@{ Source = "scripts/lib/installer/Discovery.ps1"; Destination = "scripts/lib/installer/Discovery.ps1" },
        [pscustomobject]@{ Source = "scripts/lib/installer/Ownership.ps1"; Destination = "scripts/lib/installer/Ownership.ps1" },
        [pscustomobject]@{ Source = "scripts/lib/installer/Planning.ps1"; Destination = "scripts/lib/installer/Planning.ps1" },
        [pscustomobject]@{ Source = "scripts/lib/installer/Transaction.ps1"; Destination = "scripts/lib/installer/Transaction.ps1" },
        [pscustomobject]@{ Source = "scripts/lib/installer/Public.ps1"; Destination = "scripts/lib/installer/Public.ps1" },
        [pscustomobject]@{ Source = "scripts/lib/FenneviaRelease.psm1"; Destination = "scripts/lib/FenneviaRelease.psm1" },
        [pscustomobject]@{ Source = "scripts/lib/SecurityChecks.psm1"; Destination = "scripts/lib/SecurityChecks.psm1" }
    )) {
        $sourcePath = Join-FenneviaReleaseRootPath -Root $RepositoryRoot -RelativePath $mapping.Source
        if (-not (Test-Path -LiteralPath $sourcePath -PathType Leaf)) {
            throw "A required release source file is missing: $($mapping.Source)"
        }
        Assert-FenneviaReleaseNoReparseAncestor -Path $sourcePath
        $entries.Add([pscustomobject]@{
            SourcePath = $sourcePath
            DestinationPath = ConvertTo-FenneviaReleaseRelativePath -Path $mapping.Destination
        })
    }

    foreach ($file in @($PackageManifest.files)) {
        Assert-FenneviaReleaseExactProperties -InputObject $file -Properties @("scope", "path", "sha256") -Description "A package-manifest file record"
        $scope = [string] $file.scope
        if ($scope -notin @("program", "profile")) {
            throw "The package manifest contains an unsupported file scope."
        }
        $relativePath = ConvertTo-FenneviaReleaseRelativePath -Path ([string] $file.path)
        $destinationPath = "$scope/$relativePath"
        $sourcePath = Join-FenneviaReleaseRootPath -Root $RepositoryRoot -RelativePath $destinationPath
        if (-not (Test-Path -LiteralPath $sourcePath -PathType Leaf)) {
            throw "A package-manifest source file is missing."
        }
        Assert-FenneviaReleaseHash -Hash ([string] $file.sha256)
        if ((Get-FenneviaReleaseSha256 -Path $sourcePath) -cne [string] $file.sha256) {
            throw "A package-manifest source file does not match its recorded SHA-256."
        }
        $entries.Add([pscustomobject]@{
            SourcePath = $sourcePath
            DestinationPath = $destinationPath
        })
    }

    $keys = New-Object "Collections.Generic.HashSet[string]" ([StringComparer]::OrdinalIgnoreCase)
    foreach ($entry in $entries) {
        if (-not $keys.Add($entry.DestinationPath)) {
            throw "The release source inventory contains duplicate destination paths."
        }
    }
    return @($entries | Sort-Object DestinationPath)
}

function Get-FenneviaReleaseTreeFiles {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $PackageRoot
    )

    $files = New-Object "Collections.Generic.Dictionary[string,object]" ([StringComparer]::Ordinal)
    $pending = New-Object "Collections.Generic.Queue[string]"
    $pending.Enqueue($PackageRoot)
    while ($pending.Count -gt 0) {
        $directory = $pending.Dequeue()
        foreach ($child in @(Get-ChildItem -Force -LiteralPath $directory | Sort-Object Name)) {
            if (($child.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
                throw "The release tree contains a reparse point."
            }
            if ($child.PSIsContainer) {
                $pending.Enqueue($child.FullName)
                continue
            }
            $relativePath = $child.FullName.Substring($PackageRoot.Length).TrimStart("\", "/").Replace("\", "/")
            $files.Add($relativePath, [pscustomobject]@{
                Item = $child
                RelativePath = ConvertTo-FenneviaReleaseRelativePath -Path $relativePath
            })
        }
    }
    $orderedPaths = [string[]] @($files.Keys)
    [Array]::Sort($orderedPaths, [StringComparer]::Ordinal)
    return @($orderedPaths | ForEach-Object { $files[$_] })
}

function Assert-FenneviaReleaseTextPolicy {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [object[]] $Files
    )

    $credentialNamePattern = '(?i)(^|/)(?:\.env(?:\.|$)|id_(?:rsa|dsa|ecdsa|ed25519)(?:\.pub)?$|credentials?(?:\.json)?$|secrets?(?:\.|$)|[^/]+\.(?:pfx|p12|pem|key)$)'
    $privateKeyPattern = '(?i)-----BEGIN [A-Z0-9 ]*PRIVATE' + ' KEY-----'
    $githubTokenPattern = '(?i)(?:github' + '_pat_[A-Za-z0-9_]{20,}|gh[pousr]_[A-Za-z0-9]{20,})'
    $patterns = @(
        $privateKeyPattern,
        $githubTokenPattern,
        '(?i)AKIA[0-9A-Z]{16}',
        '(?i)\b[A-Z]:[\\/](?:Users|works)[\\/]'
    )

    foreach ($file in $Files) {
        if ($file.RelativePath -match $credentialNamePattern) {
            throw "The release tree contains a credential-like file name."
        }
        $extension = [IO.Path]::GetExtension($file.RelativePath).ToLowerInvariant()
        if ($extension -notin $script:ReleaseTextExtensions -and $file.RelativePath -notin @("LICENSE")) {
            continue
        }
        if ($file.Item.Length -gt 16MB) {
            throw "A release text file exceeds the scanner size limit."
        }
        try {
            $content = Get-Content -Raw -LiteralPath $file.Item.FullName
        }
        catch {
            throw "A release text file could not be scanned."
        }
        foreach ($pattern in $patterns) {
            if ($content -match $pattern) {
                throw "The release tree contains a high-confidence secret or local-machine path pattern."
            }
        }
    }
}

function Read-FenneviaReleasePackageManifest {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $PackageRoot
    )

    $manifestPath = Join-FenneviaReleaseRootPath -Root $PackageRoot -RelativePath "package-manifest.json"
    $manifest = Read-FenneviaReleaseJson -Path $manifestPath -Description "The package manifest"
    Assert-FenneviaReleaseExactProperties -InputObject $manifest -Properties @(
        "schemaVersion", "packageId", "packageVersion", "expectedFiles", "files"
    ) -Description "The package manifest"
    if ([int] $manifest.schemaVersion -ne 1 -or [string] $manifest.packageId -cne $script:ReleasePackageId) {
        throw "The package manifest identity is unsupported."
    }
    if (-not (Test-FenneviaReleaseVersion -Version ([string] $manifest.packageVersion))) {
        throw "The package manifest does not contain a release version."
    }

    $expectedFiles = @(
        @($manifest.expectedFiles) |
            ForEach-Object { ConvertTo-FenneviaReleaseRelativePath -Path ([string] $_) }
    )
    if ($expectedFiles.Count -eq 0) {
        throw "The package manifest profile inventory is empty."
    }
    $expectedSet = New-Object "Collections.Generic.HashSet[string]" ([StringComparer]::OrdinalIgnoreCase)
    foreach ($expectedFile in $expectedFiles) {
        if (-not $expectedSet.Add($expectedFile)) {
            throw "The package manifest profile inventory contains a duplicate path."
        }
    }

    $logicalKeys = New-Object "Collections.Generic.HashSet[string]" ([StringComparer]::OrdinalIgnoreCase)
    $profileInventory = New-Object "Collections.Generic.List[string]"
    foreach ($file in @($manifest.files)) {
        Assert-FenneviaReleaseExactProperties -InputObject $file -Properties @("scope", "path", "sha256") -Description "A package-manifest file record"
        $scope = [string] $file.scope
        if ($scope -notin @("program", "profile")) {
            throw "The package manifest contains an unsupported file scope."
        }
        $relativePath = ConvertTo-FenneviaReleaseRelativePath -Path ([string] $file.path)
        $hash = ([string] $file.sha256).ToLowerInvariant()
        Assert-FenneviaReleaseHash -Hash $hash
        if (-not $logicalKeys.Add("$scope`:$relativePath")) {
            throw "The package manifest contains a duplicate install target."
        }
        $sourcePath = Join-FenneviaReleaseRootPath -Root $PackageRoot -RelativePath "$scope/$relativePath"
        if (-not (Test-Path -LiteralPath $sourcePath -PathType Leaf) -or (Get-FenneviaReleaseSha256 -Path $sourcePath) -cne $hash) {
            throw "An installable package file is missing or differs from package-manifest.json."
        }
        if ($scope -eq "profile") {
            if (-not $relativePath.StartsWith("chrome/fennevia/", [StringComparison]::Ordinal)) {
                throw "A profile package path is outside the fixed Fennevia package root."
            }
            $profileInventory.Add($relativePath.Substring("chrome/fennevia/".Length))
        }
    }
    foreach ($requiredKey in @(
        "program:defaults/pref/fennevia.js",
        "program:fennevia.cfg",
        "profile:chrome/fennevia/chrome.manifest",
        "profile:chrome/fennevia/content/Bootstrap.sys.mjs"
    )) {
        if (-not $logicalKeys.Contains($requiredKey)) {
            throw "The package manifest is missing a required bootstrap artifact."
        }
    }
    $sortedExpected = @($expectedFiles | Sort-Object)
    $sortedProfile = @($profileInventory | Sort-Object)
    if ($sortedExpected.Count -ne $sortedProfile.Count) {
        throw "The package manifest profile inventory is inconsistent."
    }
    for ($index = 0; $index -lt $sortedExpected.Count; $index++) {
        if ($sortedExpected[$index] -cne $sortedProfile[$index]) {
            throw "The package manifest profile inventory is inconsistent."
        }
    }
    return $manifest
}

function Test-FenneviaReleaseTree {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $PackageRoot
    )

    $canonicalRoot = ConvertTo-FenneviaReleaseCanonicalPath -Path $PackageRoot
    if (-not (Test-Path -LiteralPath $canonicalRoot -PathType Container)) {
        throw "The release package root does not exist."
    }
    if ([string]::Equals($canonicalRoot, [IO.Path]::GetPathRoot($canonicalRoot), [StringComparison]::OrdinalIgnoreCase)) {
        throw "The release package root must not be a filesystem root."
    }
    Assert-FenneviaReleaseNoReparseAncestor -Path $canonicalRoot

    $releaseManifestPath = Join-FenneviaReleaseRootPath -Root $canonicalRoot -RelativePath "RELEASE-MANIFEST.json"
    $releaseHash = ""
    $releaseManifest = Read-FenneviaReleaseJson -Path $releaseManifestPath -Description "The release manifest" -Sha256 ([ref] $releaseHash)
    Assert-FenneviaReleaseExactProperties -InputObject $releaseManifest -Properties @(
        "schemaVersion",
        "packageId",
        "license",
        "version",
        "tag",
        "prerelease",
        "source",
        "release",
        "packageManifestSha256",
        "firefoxCompatibility",
        "compatibilityRecord",
        "knownLimitations",
        "files"
    ) -Description "The release manifest"
    if (
        [int] $releaseManifest.schemaVersion -ne $script:ReleaseSchemaVersion -or
        [string] $releaseManifest.packageId -cne $script:ReleasePackageId -or
        [string] $releaseManifest.license -cne $script:ReleaseLicense
    ) {
        throw "The release manifest identity is unsupported."
    }

    $version = [string] $releaseManifest.version
    if (-not (Test-FenneviaReleaseVersion -Version $version) -or [string] $releaseManifest.tag -cne "v$version") {
        throw "The release manifest version and tag are inconsistent."
    }
    $expectedPrerelease = $version.Contains("-")
    if ($releaseManifest.prerelease -isnot [bool] -or [bool] $releaseManifest.prerelease -ne $expectedPrerelease) {
        throw "The release manifest prerelease flag is inconsistent with its version."
    }

    Assert-FenneviaReleaseExactProperties -InputObject $releaseManifest.source -Properties @("repository", "commit", "archive") -Description "The release source record"
    $sourceCommit = [string] $releaseManifest.source.commit
    if (
        [string] $releaseManifest.source.repository -cne $script:ReleaseRepository -or
        $sourceCommit -cnotmatch "^[0-9a-f]{40}$" -or
        [string] $releaseManifest.source.archive -cne "$($script:ReleaseRepository)/archive/refs/tags/v$version.zip"
    ) {
        throw "The release source record is invalid."
    }

    Assert-FenneviaReleaseExactProperties -InputObject $releaseManifest.release -Properties @("archive", "checksum", "platform", "testedArchitecture") -Description "The release artifact record"
    $archiveName = "fennevia-$version-windows.zip"
    if (
        [string] $releaseManifest.release.archive -cne $archiveName -or
        [string] $releaseManifest.release.checksum -cne "$archiveName.sha256" -or
        [string] $releaseManifest.release.platform -cne "windows" -or
        [string] $releaseManifest.release.testedArchitecture -cne "x64"
    ) {
        throw "The release artifact record is invalid."
    }

    $packageManifest = Read-FenneviaReleasePackageManifest -PackageRoot $canonicalRoot
    if ([string] $packageManifest.packageVersion -cne $version) {
        throw "The release and package manifest versions differ."
    }
    $packageManifestHash = Get-FenneviaReleaseSha256 -Path (Join-FenneviaReleaseRootPath -Root $canonicalRoot -RelativePath "package-manifest.json")
    Assert-FenneviaReleaseHash -Hash ([string] $releaseManifest.packageManifestSha256)
    if ([string] $releaseManifest.packageManifestSha256 -cne $packageManifestHash) {
        throw "The release manifest does not match package-manifest.json."
    }

    $compatibility = @($releaseManifest.firefoxCompatibility)
    if ($compatibility.Count -eq 0) {
        throw "The release manifest has no Firefox compatibility record."
    }
    $compatibilityKeys = New-Object "Collections.Generic.HashSet[string]" ([StringComparer]::Ordinal)
    foreach ($record in $compatibility) {
        Assert-FenneviaReleaseExactProperties -InputObject $record -Properties @("version", "buildId", "channel") -Description "A release Firefox compatibility record"
        if (
            [string] $record.version -cnotmatch "^[0-9]+(?:\.[0-9]+){1,3}$" -or
            [string] $record.buildId -cnotmatch "^[0-9]{14}$" -or
            [string] $record.channel -cne "release" -or
            -not $compatibilityKeys.Add("$([string] $record.version)`:$([string] $record.buildId)")
        ) {
            throw "A release Firefox compatibility record is invalid or duplicated."
        }
    }
    $compatibilityRecord = ConvertTo-FenneviaReleaseRelativePath -Path ([string] $releaseManifest.compatibilityRecord)
    if (-not $compatibilityRecord.StartsWith("docs/research/", [StringComparison]::Ordinal) -or -not $compatibilityRecord.EndsWith(".md", [StringComparison]::Ordinal)) {
        throw "The release compatibility evidence record is invalid."
    }
    if (@($releaseManifest.knownLimitations).Count -eq 0) {
        throw "The release manifest must state known limitations."
    }

    $expectedStaticPaths = @(
        "INSTALL.md",
        "LICENSE",
        "THIRD_PARTY_NOTICES.md",
        "FenneviaSetup.exe",
        "package-manifest.json",
        "scripts/fennevia.ps1",
        "scripts/fennevia-gui.ps1",
        "scripts/fennevia-package.ps1",
        "scripts/verify-release.ps1",
        "scripts/gui/FenneviaSetup.cs",
        "scripts/lib/FenneviaConsole.psm1",
        "scripts/lib/FenneviaLocations.psm1",
        "scripts/lib/ConsoleLocations.ps1",
        "scripts/lib/NativeDistribution.ps1",
        "scripts/lib/FenneviaGui.psm1",
        "scripts/lib/FenneviaTui.psm1",
        "scripts/lib/FenneviaInstaller.psm1",
        "scripts/lib/installer/Common.ps1",
        "scripts/lib/installer/Discovery.ps1",
        "scripts/lib/installer/Ownership.ps1",
        "scripts/lib/installer/Planning.ps1",
        "scripts/lib/installer/Transaction.ps1",
        "scripts/lib/installer/Public.ps1",
        "scripts/lib/FenneviaRelease.psm1",
        "scripts/lib/SecurityChecks.psm1"
    )
    $expectedPaths = New-Object "Collections.Generic.HashSet[string]" ([StringComparer]::OrdinalIgnoreCase)
    foreach ($path in $expectedStaticPaths) {
        [void] $expectedPaths.Add($path)
    }
    $native = New-Object 'Collections.Generic.Dictionary[string,object]' ([StringComparer]::Ordinal)
    if (Test-Path -LiteralPath (Join-Path $canonicalRoot 'INSTALLER-MANIFEST.json')) {
        foreach ($path in @(Get-FenneviaNativeDistributionPaths -Root $canonicalRoot -VerifiedFiles $native)) { [void] $expectedPaths.Add($path) }
    }
    foreach ($file in @($packageManifest.files)) {
        $scope = [string] $file.scope
        if ($scope -notin @("program", "profile")) {
            throw "The package manifest contains an unsupported release scope."
        }
        $path = ConvertTo-FenneviaReleaseRelativePath -Path ([string] $file.path)
        if (-not $expectedPaths.Add("$scope/$path")) {
            throw "The package manifest maps duplicate release paths."
        }
    }

    $recordedPaths = New-Object "Collections.Generic.HashSet[string]" ([StringComparer]::OrdinalIgnoreCase)
    $recordedFiles = @($releaseManifest.files)
    if ($recordedFiles.Count -ne $expectedPaths.Count) {
        throw "The release manifest file inventory has an unexpected size."
    }
    foreach ($file in $recordedFiles) {
        Assert-FenneviaReleaseExactProperties -InputObject $file -Properties @("path", "sha256", "size") -Description "A release file record"
        $path = ConvertTo-FenneviaReleaseRelativePath -Path ([string] $file.path)
        $hash = ([string] $file.sha256).ToLowerInvariant()
        Assert-FenneviaReleaseHash -Hash $hash
        try {
            $size = [long] $file.size
        }
        catch {
            throw "A release file size is invalid."
        }
        if ($size -lt 0 -or -not $expectedPaths.Contains($path) -or -not $recordedPaths.Add($path)) {
            throw "The release manifest contains an unexpected or duplicate file record."
        }
        $filePath = Join-FenneviaReleaseRootPath -Root $canonicalRoot -RelativePath $path
        if (-not (Test-Path -LiteralPath $filePath -PathType Leaf)) {
            throw "A release manifest file is missing."
        }
        $item = Get-Item -Force -LiteralPath $filePath
        # Reuse native file checks only within this validation pass. The outer
        # manifest must independently agree on both the exact size and digest.
        if ($native.ContainsKey($path)) {
            $verified = $native[$path]
            if ($item.Length -ne $size -or [long] $verified.size -ne $size -or $verified.sha256 -cne $hash) {
                throw "The release and native installer inventories disagree."
            }
        }
        elseif ($item.Length -ne $size -or (Get-FenneviaReleaseSha256 -Path $filePath) -cne $hash) {
            throw "A release file does not match its recorded size and SHA-256."
        }
    }

    $treeFiles = @(Get-FenneviaReleaseTreeFiles -PackageRoot $canonicalRoot)
    if ($treeFiles.Count -ne ($expectedPaths.Count + 1)) {
        throw "The release tree contains an unexpected or missing file."
    }
    foreach ($file in $treeFiles) {
        if ($file.RelativePath -ceq "RELEASE-MANIFEST.json") {
            continue
        }
        if (-not $recordedPaths.Contains($file.RelativePath)) {
            throw "The release tree contains a file outside the strict inventory."
        }
    }
    Assert-FenneviaReleaseTextPolicy -Files $treeFiles

    return [pscustomobject]@{
        SchemaVersion = $script:ReleaseSchemaVersion
        Passed = $true
        PackageRoot = "<RELEASE_ROOT>"
        Version = $version
        Tag = "v$version"
        ArchiveName = $archiveName
        PackageManifestSha256 = $packageManifestHash
        ReleaseManifestSha256 = $releaseHash
        FileCount = $treeFiles.Count
        Manifest = $releaseManifest
    }
}

function Get-FenneviaFirefoxMajorVersion {
    [CmdletBinding()]
    param(
        [string] $Version
    )

    if ([string]::IsNullOrWhiteSpace($Version)) {
        return $null
    }
    $match = [regex]::Match([string] $Version, "^([0-9]+)")
    if (-not $match.Success) {
        return $null
    }
    return [int] $match.Groups[1].Value
}

function ConvertTo-FenneviaReleaseTestedFirefoxText {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [AllowEmptyCollection()]
        [int[]] $Majors
    )

    $list = @($Majors | Sort-Object -Unique)
    if ($list.Count -eq 0) {
        return ""
    }
    if ($list.Count -eq 1) {
        return [string] $list[0]
    }
    if ($list.Count -eq 2) {
        return "$($list[0]) and $($list[1])"
    }
    $head = $list[0..($list.Count - 2)] -join ", "
    return "$head, and $($list[-1])"
}

function Get-FenneviaReleaseFirefoxCompatibility {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [object] $ReleaseManifest,

        [Parameter(Mandatory)]
        [string] $FirefoxVersion,

        [Parameter(Mandatory)]
        [string] $FirefoxBuildId
    )

    $majorMap = @{}
    $exactMatch = $false
    foreach ($record in @($ReleaseManifest.firefoxCompatibility)) {
        $recordMajor = Get-FenneviaFirefoxMajorVersion -Version ([string] $record.version)
        if ($null -ne $recordMajor) {
            $majorMap["$recordMajor"] = $true
        }
        if (
            [string] $record.version -ceq $FirefoxVersion -and
            [string] $record.buildId -ceq $FirefoxBuildId -and
            [string] $record.channel -ceq "release"
        ) {
            $exactMatch = $true
        }
    }
    $testedMajors = @($majorMap.Keys | ForEach-Object { [int] $_ } | Sort-Object)
    if ($testedMajors.Count -eq 0) {
        throw "The release manifest has no Firefox compatibility record."
    }

    $minimumMajor = [int] $testedMajors[0]
    $maximumTestedMajor = [int] $testedMajors[$testedMajors.Count - 1]
    $testedText = ConvertTo-FenneviaReleaseTestedFirefoxText -Majors $testedMajors
    $warning = "Fennevia is only tested on Firefox $testedText. Later Firefox versions may break the shell. Confirming install does not promise that everything will work."
    $firefoxMajor = Get-FenneviaFirefoxMajorVersion -Version $FirefoxVersion
    if ($null -eq $firefoxMajor) {
        return [pscustomobject]@{
            Allowed = $false
            Kind = "invalid"
            ExactMatch = $false
            FirefoxMajor = $null
            MinimumMajor = $minimumMajor
            MaximumTestedMajor = $maximumTestedMajor
            TestedMajors = $testedMajors
            TestedFirefoxText = $testedText
            Warning = $warning
        }
    }

    $kind = "unsupported-older"
    $allowed = $false
    if ([int] $firefoxMajor -lt $minimumMajor) {
        $kind = "unsupported-older"
        $allowed = $false
    }
    elseif ($majorMap.ContainsKey("$firefoxMajor")) {
        $kind = "tested"
        $allowed = $true
    }
    else {
        $kind = "untested-newer"
        $allowed = $true
    }

    return [pscustomobject]@{
        Allowed = $allowed
        Kind = $kind
        ExactMatch = $exactMatch
        FirefoxMajor = [int] $firefoxMajor
        MinimumMajor = $minimumMajor
        MaximumTestedMajor = $maximumTestedMajor
        TestedMajors = $testedMajors
        TestedFirefoxText = $testedText
        Warning = $warning
    }
}

function Test-FenneviaReleaseFirefoxCompatibility {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [object] $ReleaseManifest,

        [Parameter(Mandatory)]
        [string] $FirefoxVersion,

        [Parameter(Mandatory)]
        [string] $FirefoxBuildId
    )

    $compatibility = Get-FenneviaReleaseFirefoxCompatibility `
        -ReleaseManifest $ReleaseManifest `
        -FirefoxVersion $FirefoxVersion `
        -FirefoxBuildId $FirefoxBuildId
    return [bool] $compatibility.Allowed
}

function New-FenneviaDeterministicZip {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $PackageRoot,

        [Parameter(Mandatory)]
        [string] $ArchivePath
    )

    Add-Type -AssemblyName System.IO.Compression
    $archiveParent = Split-Path -Parent $ArchivePath
    if (-not (Test-Path -LiteralPath $archiveParent -PathType Container)) {
        throw "The release archive parent directory does not exist."
    }
    if (Test-Path -LiteralPath $ArchivePath) {
        throw "The release archive destination already exists."
    }

    $treeName = Split-Path -Leaf $PackageRoot
    $files = @(Get-FenneviaReleaseTreeFiles -PackageRoot $PackageRoot)
    $entryRecords = @(
        $files |
            ForEach-Object {
                [pscustomobject]@{
                    SourcePath = $_.Item.FullName
                    EntryName = "$treeName/$($_.RelativePath)"
                }
            }
    )
    $fileStream = New-Object IO.FileStream(
        $ArchivePath,
        [IO.FileMode]::CreateNew,
        [IO.FileAccess]::ReadWrite,
        [IO.FileShare]::None
    )
    $archive = $null
    try {
        $archive = New-Object IO.Compression.ZipArchive(
            $fileStream,
            [IO.Compression.ZipArchiveMode]::Create,
            $false,
            [Text.Encoding]::UTF8
        )
        foreach ($record in $entryRecords) {
            $entry = $archive.CreateEntry($record.EntryName, [IO.Compression.CompressionLevel]::NoCompression)
            $entry.LastWriteTime = $script:ReleaseFixedTimestamp
            $sourceStream = New-Object IO.FileStream(
                $record.SourcePath,
                [IO.FileMode]::Open,
                [IO.FileAccess]::Read,
                [IO.FileShare]::Read
            )
            $entryStream = $null
            try {
                $entryStream = $entry.Open()
                $sourceStream.CopyTo($entryStream)
            }
            finally {
                if ($null -ne $entryStream) {
                    $entryStream.Dispose()
                }
                $sourceStream.Dispose()
            }
        }
    }
    finally {
        if ($null -ne $archive) {
            $archive.Dispose()
        }
        $fileStream.Dispose()
    }
}

function Get-FenneviaRoslynCscPath {
    [CmdletBinding()]
    param()

    $vswhere = Join-Path ${env:ProgramFiles(x86)} "Microsoft Visual Studio\Installer\vswhere.exe"
    if (Test-Path -LiteralPath $vswhere -PathType Leaf) {
        $found = @(
            & $vswhere -latest -products * -prerelease -requires Microsoft.Component.MSBuild -find "MSBuild\**\Bin\Roslyn\csc.exe" |
                Where-Object { -not [string]::IsNullOrWhiteSpace($_) }
        )
        if ($found.Count -gt 0) {
            $candidate = [IO.Path]::GetFullPath([string] $found[0])
            if (Test-Path -LiteralPath $candidate -PathType Leaf) {
                return $candidate
            }
        }
    }

    $editions = @("Enterprise", "Professional", "Community", "BuildTools")
    foreach ($edition in $editions) {
        $candidate = Join-Path $env:ProgramFiles "Microsoft Visual Studio\2022\$edition\MSBuild\Current\Bin\Roslyn\csc.exe"
        if (Test-Path -LiteralPath $candidate -PathType Leaf) {
            return [IO.Path]::GetFullPath($candidate)
        }
    }

    $sdkRoot = Join-Path $env:ProgramFiles "dotnet\sdk"
    if (Test-Path -LiteralPath $sdkRoot -PathType Container) {
        $sdkCsc = @(
            Get-ChildItem -LiteralPath $sdkRoot -Filter "csc.exe" -Recurse -ErrorAction SilentlyContinue |
                Where-Object { $_.FullName -match "[\\/]Roslyn[\\/]csc\.exe$" } |
                Sort-Object FullName -Descending
        )
        if ($sdkCsc.Count -gt 0) {
            return $sdkCsc[0].FullName
        }
    }
    return $null
}

function Convert-FenneviaPeRvaToOffset {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [byte[]] $Bytes,

        [Parameter(Mandatory)]
        [uint32] $Rva
    )

    $lfanew = [BitConverter]::ToInt32($Bytes, 0x3C)
    $sectionCount = [BitConverter]::ToUInt16($Bytes, $lfanew + 6)
    $optionalSize = [BitConverter]::ToUInt16($Bytes, $lfanew + 20)
    $sectionStart = $lfanew + 24 + $optionalSize
    for ($index = 0; $index -lt $sectionCount; $index++) {
        $section = $sectionStart + ($index * 40)
        $virtualSize = [BitConverter]::ToUInt32($Bytes, $section + 8)
        $virtualAddress = [BitConverter]::ToUInt32($Bytes, $section + 12)
        $rawSize = [BitConverter]::ToUInt32($Bytes, $section + 16)
        $rawPointer = [BitConverter]::ToUInt32($Bytes, $section + 20)
        $span = $virtualSize
        if ($rawSize -gt $span) {
            $span = $rawSize
        }
        if ($Rva -ge $virtualAddress -and $Rva -lt ($virtualAddress + $span)) {
            return [int] (($Rva - $virtualAddress) + $rawPointer)
        }
    }
    throw "A PE relative virtual address is outside the image sections."
}

function Complete-FenneviaSetupDeterministicImage {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $ExecutablePath,

        [Parameter(Mandatory)]
        [string] $SourcePath
    )

    $bytes = [IO.File]::ReadAllBytes($ExecutablePath)
    if ($bytes.Length -lt 64 -or $bytes[0] -ne 0x4D -or $bytes[1] -ne 0x5A) {
        throw "FenneviaSetup.exe is not a PE image."
    }

    $lfanew = [BitConverter]::ToInt32($bytes, 0x3C)
    $timestamp = [BitConverter]::GetBytes([uint32] 315532800)
    [Array]::Copy($timestamp, 0, $bytes, $lfanew + 8, 4)

    $magic = [BitConverter]::ToUInt16($bytes, $lfanew + 24)
    if ($magic -eq 0x10B) {
        $directoryStart = $lfanew + 24 + 96
    }
    elseif ($magic -eq 0x20B) {
        $directoryStart = $lfanew + 24 + 112
    }
    else {
        throw "FenneviaSetup.exe uses an unsupported PE optional header."
    }
    $comRva = [BitConverter]::ToUInt32($bytes, $directoryStart + (14 * 8))
    if ($comRva -eq 0) {
        throw "FenneviaSetup.exe is missing a CLR header."
    }
    $comOffset = Convert-FenneviaPeRvaToOffset -Bytes $bytes -Rva $comRva
    $metadataRva = [BitConverter]::ToUInt32($bytes, $comOffset + 8)
    $metadataOffset = Convert-FenneviaPeRvaToOffset -Bytes $bytes -Rva $metadataRva
    if ([BitConverter]::ToUInt32($bytes, $metadataOffset) -ne 0x424A5342) {
        throw "FenneviaSetup.exe metadata signature is invalid."
    }
    $versionLength = [BitConverter]::ToUInt32($bytes, $metadataOffset + 12)
    $streamCount = [BitConverter]::ToUInt16($bytes, $metadataOffset + 16 + $versionLength + 2)
    $cursor = $metadataOffset + 16 + $versionLength + 4
    $guidOffset = -1
    for ($index = 0; $index -lt $streamCount; $index++) {
        $streamOffset = [BitConverter]::ToUInt32($bytes, $cursor)
        $nameStart = $cursor + 8
        $nameChars = New-Object "Collections.Generic.List[char]"
        $nameIndex = $nameStart
        while ($nameIndex -lt $bytes.Length -and $bytes[$nameIndex] -ne 0) {
            $nameChars.Add([char] $bytes[$nameIndex])
            $nameIndex++
        }
        $nameBytes = ($nameIndex - $nameStart) + 1
        $padded = [int][Math]::Ceiling($nameBytes / 4.0) * 4
        $cursor = $nameStart + $padded
        if ((-join $nameChars) -eq "#GUID") {
            $guidOffset = $metadataOffset + [int] $streamOffset
            break
        }
    }
    if ($guidOffset -lt 0) {
        throw "FenneviaSetup.exe is missing a #GUID metadata heap."
    }

    $sourceHash = Get-FenneviaReleaseSha256 -Path $SourcePath
    $mvid = New-Object byte[] 16
    for ($index = 0; $index -lt 16; $index++) {
        $mvid[$index] = [Convert]::ToByte($sourceHash.Substring($index * 2, 2), 16)
    }
    [Array]::Copy($mvid, 0, $bytes, $guidOffset, 16)
    [IO.File]::WriteAllBytes($ExecutablePath, $bytes)
}

function New-FenneviaSetupExecutable {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $SourcePath,

        [Parameter(Mandatory)]
        [string] $OutputPath
    )

    $canonicalSourceFile = ConvertTo-FenneviaReleaseCanonicalPath -Path $SourcePath
    if (-not (Test-Path -LiteralPath $canonicalSourceFile -PathType Leaf)) {
        throw "The Fennevia Setup source file is missing."
    }
    $canonicalSourceDir = ConvertTo-FenneviaReleaseCanonicalPath -Path (Split-Path -Parent $canonicalSourceFile)
    $canonicalOutput = [IO.Path]::GetFullPath($OutputPath)
    $frameworkDir = Join-Path $env:WINDIR "Microsoft.NET\Framework64\v4.0.30319"
    $mscorlib = Join-Path $frameworkDir "mscorlib.dll"
    if (-not (Test-Path -LiteralPath $mscorlib -PathType Leaf)) {
        throw "The .NET Framework 4 reference assemblies were not found."
    }

    $csc = Get-FenneviaRoslynCscPath
    $useRoslyn = -not [string]::IsNullOrWhiteSpace($csc)
    if (-not $useRoslyn) {
        $csc = Join-Path $frameworkDir "csc.exe"
        if (-not (Test-Path -LiteralPath $csc -PathType Leaf)) {
            throw "A C# compiler was not found. FenneviaSetup.exe requires Visual Studio 2022 Roslyn or .NET Framework csc.exe."
        }
    }

    $arguments = New-Object "Collections.Generic.List[string]"
    [void] $arguments.Add("/nologo")
    [void] $arguments.Add("/noconfig")
    [void] $arguments.Add("/nostdlib+")
    [void] $arguments.Add("/optimize+")
    [void] $arguments.Add("/debug-")
    [void] $arguments.Add("/target:winexe")
    [void] $arguments.Add("/platform:anycpu")
    [void] $arguments.Add("/filealign:512")
    [void] $arguments.Add("/highentropyva+")
    if ($useRoslyn) {
        [void] $arguments.Add("/deterministic+")
        [void] $arguments.Add("/utf8output")
        [void] $arguments.Add("/pathmap:$canonicalSourceDir=src")
    }
    [void] $arguments.Add("/out:$canonicalOutput")
    [void] $arguments.Add("/reference:$mscorlib")
    [void] $arguments.Add("/reference:$(Join-Path $frameworkDir 'System.dll')")
    [void] $arguments.Add("/reference:$(Join-Path $frameworkDir 'System.Windows.Forms.dll')")
    [void] $arguments.Add("/reference:$(Join-Path $frameworkDir 'System.Drawing.dll')")
    [void] $arguments.Add($canonicalSourceFile)

    $null = & $csc @($arguments) 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "FenneviaSetup.exe compile failed."
    }
    if (-not (Test-Path -LiteralPath $canonicalOutput -PathType Leaf)) {
        throw "FenneviaSetup.exe was not produced."
    }
    if (-not $useRoslyn) {
        Complete-FenneviaSetupDeterministicImage -ExecutablePath $canonicalOutput -SourcePath $canonicalSourceFile
    }
}

function New-FenneviaReleaseArtifacts {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $RepositoryRoot,

        [Parameter(Mandatory)]
        [string] $OutputDirectory,

        [string] $SourceCommit = "",

        [string] $ExpectedTag = "",

        [string] $NativeInstallerDirectory = "",

        [switch] $TestAllowDirtySource
    )

    $canonicalRepository = ConvertTo-FenneviaReleaseCanonicalPath -Path $RepositoryRoot
    if (-not (Test-Path -LiteralPath $canonicalRepository -PathType Container)) {
        throw "The release source repository does not exist."
    }
    Assert-FenneviaReleaseNoReparseAncestor -Path $canonicalRepository

    $version = Get-FenneviaReleasePackageVersion -RepositoryRoot $canonicalRepository
    $tag = "v$version"
    if (-not [string]::IsNullOrWhiteSpace($ExpectedTag) -and $ExpectedTag -cne $tag) {
        throw "The requested release tag does not match package.json."
    }
    $commit = Get-FenneviaReleaseSourceCommit `
        -RepositoryRoot $canonicalRepository `
        -SourceCommit $SourceCommit `
        -TestAllowDirtySource:$TestAllowDirtySource
    $config = Get-FenneviaReleaseConfiguration -RepositoryRoot $canonicalRepository
    $packageManifest = Read-FenneviaReleasePackageManifest -PackageRoot $canonicalRepository
    if (
        [int] $packageManifest.schemaVersion -ne 1 -or
        [string] $packageManifest.packageId -cne $script:ReleasePackageId -or
        [string] $packageManifest.packageVersion -cne $version
    ) {
        throw "The source package manifest is not synchronized with the release version."
    }

    $canonicalOutput = ConvertTo-FenneviaReleaseCanonicalPath -Path $OutputDirectory
    if ([string]::Equals($canonicalOutput, [IO.Path]::GetPathRoot($canonicalOutput), [StringComparison]::OrdinalIgnoreCase)) {
        throw "The release output directory must not be a filesystem root."
    }
    Assert-FenneviaReleaseNoReparseAncestor -Path $canonicalOutput
    if (Test-Path -LiteralPath $canonicalOutput) {
        if (-not (Test-Path -LiteralPath $canonicalOutput -PathType Container)) {
            throw "The release output destination is not a directory."
        }
        if (@(Get-ChildItem -Force -LiteralPath $canonicalOutput).Count -ne 0) {
            throw "The release output directory must be empty to prevent stale artifact publication."
        }
    }
    else {
        New-Item -ItemType Directory -Path $canonicalOutput | Out-Null
    }

    $treeName = "fennevia-$version"
    $treeRoot = Join-Path $canonicalOutput $treeName
    New-Item -ItemType Directory -Path $treeRoot | Out-Null
    $entries = @(Get-FenneviaReleaseSourceEntries -RepositoryRoot $canonicalRepository -PackageManifest $packageManifest)
    foreach ($entry in $entries) {
        $destinationPath = Join-FenneviaReleaseRootPath -Root $treeRoot -RelativePath $entry.DestinationPath
        $destinationParent = Split-Path -Parent $destinationPath
        if (-not (Test-Path -LiteralPath $destinationParent -PathType Container)) {
            New-Item -ItemType Directory -Path $destinationParent -Force | Out-Null
        }
        Copy-Item -LiteralPath $entry.SourcePath -Destination $destinationPath
    }

    if ([string]::IsNullOrWhiteSpace($NativeInstallerDirectory)) {
        # Retained for legacy fixtures and explicit PowerShell-only package builds.
        New-FenneviaSetupExecutable `
            -SourcePath (Join-FenneviaReleaseRootPath -Root $treeRoot -RelativePath "scripts/gui/FenneviaSetup.cs") `
            -OutputPath (Join-FenneviaReleaseRootPath -Root $treeRoot -RelativePath "FenneviaSetup.exe")
    } else {
        $nativeRoot = ConvertTo-FenneviaReleaseCanonicalPath $NativeInstallerDirectory
        $nativePaths = @(Get-FenneviaNativeDistributionPaths -Root $nativeRoot)
        if (@(Get-FenneviaReleaseTreeFiles -PackageRoot $nativeRoot).Count -ne $nativePaths.Count) { throw 'The native installer input has extra files.' }
        foreach ($path in $nativePaths) {
            $target = Join-FenneviaReleaseRootPath -Root $treeRoot -RelativePath $path
            [void] [IO.Directory]::CreateDirectory((Split-Path -Parent $target))
            Copy-Item -LiteralPath (Join-FenneviaReleaseRootPath -Root $nativeRoot -RelativePath $path) -Destination $target
        }
    }

    $releaseFiles = @(
        Get-FenneviaReleaseTreeFiles -PackageRoot $treeRoot |
            ForEach-Object {
                [ordered]@{
                    path = $_.RelativePath
                    sha256 = Get-FenneviaReleaseSha256 -Path $_.Item.FullName
                    size = [long] $_.Item.Length
                }
            }
    )
    $archiveName = "fennevia-$version-windows.zip"
    $manifest = [ordered]@{
        schemaVersion = $script:ReleaseSchemaVersion
        packageId = $script:ReleasePackageId
        license = $script:ReleaseLicense
        version = $version
        tag = $tag
        prerelease = $version.Contains("-")
        source = [ordered]@{
            repository = $script:ReleaseRepository
            commit = $commit
            archive = "$($script:ReleaseRepository)/archive/refs/tags/$tag.zip"
        }
        release = [ordered]@{
            archive = $archiveName
            checksum = "$archiveName.sha256"
            platform = "windows"
            testedArchitecture = [string] $config.testedArchitecture
        }
        packageManifestSha256 = Get-FenneviaReleaseSha256 -Path (Join-FenneviaReleaseRootPath -Root $treeRoot -RelativePath "package-manifest.json")
        firefoxCompatibility = @(
            @($config.firefoxCompatibility) |
                ForEach-Object {
                    [ordered]@{
                        version = [string] $_.version
                        buildId = [string] $_.buildId
                        channel = [string] $_.channel
                    }
                }
        )
        compatibilityRecord = [string] $config.compatibilityRecord
        knownLimitations = @($config.knownLimitations | ForEach-Object { [string] $_ })
        files = $releaseFiles
    }
    $releaseManifestPath = Join-FenneviaReleaseRootPath -Root $treeRoot -RelativePath "RELEASE-MANIFEST.json"
    Write-FenneviaReleaseUtf8NoBom -Path $releaseManifestPath -Content (($manifest | ConvertTo-Json -Depth 10) + "`n")
    $validation = Test-FenneviaReleaseTree -PackageRoot $treeRoot

    $archivePath = Join-Path $canonicalOutput $archiveName
    New-FenneviaDeterministicZip -PackageRoot $treeRoot -ArchivePath $archivePath
    $archiveHash = Get-FenneviaReleaseSha256 -Path $archivePath
    $checksumPath = "$archivePath.sha256"
    Write-FenneviaReleaseUtf8NoBom -Path $checksumPath -Content "$archiveHash  $archiveName`n"
    [void] (Test-FenneviaReleaseChecksum -ArchivePath $archivePath -ChecksumPath $checksumPath)

    return [pscustomobject]@{
        SchemaVersion = $script:ReleaseSchemaVersion
        Version = $version
        Tag = $tag
        Prerelease = $version.Contains("-")
        SourceCommit = $commit
        PackageRoot = $treeRoot
        ManifestPath = $releaseManifestPath
        ArchivePath = $archivePath
        ArchiveName = $archiveName
        ArchiveSha256 = $archiveHash
        ChecksumPath = $checksumPath
        FileCount = $validation.FileCount
    }
}

Export-ModuleMember -Function @(
    "Get-FenneviaReleaseFirefoxCompatibility",
    "Get-FenneviaRoslynCscPath",
    "New-FenneviaReleaseArtifacts",
    "New-FenneviaSetupExecutable",
    "Test-FenneviaReleaseChecksum",
    "Test-FenneviaReleaseFirefoxCompatibility",
    "Test-FenneviaReleaseTree"
)
