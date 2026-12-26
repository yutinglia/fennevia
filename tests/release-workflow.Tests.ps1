#requires -Version 5.1

# SPDX-License-Identifier: MPL-2.0

[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Assert-True {
    param(
        [Parameter(Mandatory)]
        [bool] $Condition,

        [Parameter(Mandatory)]
        [string] $Message
    )

    if (-not $Condition) {
        throw "Assertion failed: $Message"
    }
}

$repositoryRoot = Split-Path -Parent $PSScriptRoot
$workflowPath = Join-Path $repositoryRoot ".github\workflows\release.yml"
Assert-True -Condition (Test-Path -LiteralPath $workflowPath -PathType Leaf) -Message "The release workflow must exist."
$workflow = Get-Content -Raw -LiteralPath $workflowPath

Assert-True -Condition ($workflow -match '(?m)^  push:\r?\n    tags:\r?\n      - "v\*"$') -Message "Release automation must be triggered only through a version tag or explicit manual dispatch."
Assert-True -Condition ($workflow -match '(?ms)workflow_dispatch:.*?publish:.*?default: false.*?type: boolean') -Message "Manual publication must be an explicit boolean opt-in that defaults to rehearsal."
Assert-True -Condition ($workflow -match '(?m)^permissions:\r?\n  contents: read$') -Message "The workflow-wide token must default to read-only contents access."
Assert-True -Condition ($workflow -match '(?ms)^  publish:.*?^    permissions:\r?\n      contents: write$') -Message "Only the gated publication job may receive contents write permission."
Assert-True -Condition ($workflow -match "if: github.event_name == 'push' \|\| inputs.publish == true") -Message "The publication job must be gated by a tag push or explicit manual approval."
Assert-True -Condition (@([regex]::Matches($workflow, 'release-preflight\.ps1')).Count -eq 2) -Message "Verification and publication jobs must independently rerun complete preflight."
Assert-True -Condition (@([regex]::Matches($workflow, '-RequireAnnotatedTag')).Count -eq 2) -Message "Both jobs must require an annotated tag resolving to the checked-out commit."

$checkoutPin = 'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1'
$codeqlWorkflow = './.github/workflows/codeql.yml'
$actions = @([regex]::Matches($workflow, '\buses:\s+(\S+)') | ForEach-Object { $_.Groups[1].Value })
Assert-True -Condition (@($actions -ceq $checkoutPin).Count -eq 3) -Message "Source resolution and both builds must use the reviewed immutable checkout action pin."
Assert-True -Condition (@([regex]::Matches($workflow, 'persist-credentials: false')).Count -eq 3) -Message "None of the three checkouts may persist Git credentials."
Assert-True -Condition ($workflow -notmatch '(?i)uses:\s+actions/(?:upload|download)-artifact@') -Message "Release bytes must be rebuilt in each job instead of crossing an unverified workflow-artifact boundary."
Assert-True -Condition (@($actions -ceq $codeqlWorkflow).Count -eq 1) -Message "Release must call the local CodeQL workflow exactly once."
foreach ($action in $actions) {
    Assert-True -Condition ($action -ceq $codeqlWorkflow -or $action -match '^[^@]+@[0-9a-f]{40}$') -Message "Every release workflow action except the local CodeQL workflow must be pinned to a complete commit SHA."
}

$setupStep = 'run: .\.github\scripts\setup-bun.ps1'
foreach ($job in ($workflow -split '(?m)^  publish:\r?$')) {
    $setupIndex = $job.IndexOf($setupStep, [StringComparison]::Ordinal)
    $preflightIndex = $job.IndexOf('release-preflight.ps1', [StringComparison]::Ordinal)
    Assert-True -Condition ($setupIndex -ge 0 -and $preflightIndex -gt $setupIndex) -Message "Each job must install pinned Bun before its own preflight."
}
$setup = Get-Content -Raw -LiteralPath (Join-Path $repositoryRoot '.github\scripts\setup-bun.ps1')
$version = (Get-Content -Raw -LiteralPath (Join-Path $repositoryRoot '.bun-version')).Trim()
$bunDigest = 'a0d14cdac6a3b97cb232fa0786fd371f2634241067e3e6b7f0ed73dcb3054511'
Assert-True -Condition ($version -ceq '1.5.0' -and $setup.Contains($bunDigest)) -Message "Update the Bun version and reviewed Windows archive digest together."
$hashIndex = $setup.IndexOf('Get-FileHash -LiteralPath $archive -Algorithm SHA256', [StringComparison]::Ordinal)
$extractIndex = $setup.IndexOf('Expand-Archive', [StringComparison]::Ordinal)
$checkIndex = $setup.IndexOf('$actualVersion -cne $version', [StringComparison]::Ordinal)
$pathIndex = $setup.IndexOf('$env:GITHUB_PATH', [StringComparison]::Ordinal)
Assert-True -Condition ($hashIndex -ge 0 -and $extractIndex -gt $hashIndex -and $checkIndex -gt $extractIndex -and $pathIndex -gt $checkIndex) -Message "Verify the archive before extraction and the installed Bun version before use."

$draftIndex = $workflow.IndexOf('"--draft"', [StringComparison]::Ordinal)
$digestIndex = $workflow.IndexOf('$asset.digest', [StringComparison]::Ordinal)
$publishIndex = $workflow.IndexOf('--method PATCH', [StringComparison]::Ordinal)
$downloadIndex = $workflow.IndexOf('gh release download', [StringComparison]::Ordinal)
Assert-True -Condition ($draftIndex -ge 0 -and $digestIndex -gt $draftIndex -and $publishIndex -gt $digestIndex -and $downloadIndex -gt $publishIndex) -Message "The workflow must create a draft, verify remote digests, publish, then download and reverify."
Assert-True -Condition ($workflow.Contains('gh release view')) -Message "Publication must refuse to overwrite or reuse an existing release."
Assert-True -Condition ($workflow.Contains('releases?per_page=100')) -Message "Publication must list releases because GitHub's tag lookup does not expose a draft reliably."
Assert-True -Condition ($workflow.Contains('Get-ReleaseDraftByTag')) -Message "Publication must detect and uniquely identify a private draft before retry or publication."
Assert-True -Condition ($workflow.Contains('for ($attempt = 1; $attempt -le 10; $attempt++)')) -Message "Private-draft discovery must use a statically bounded retry after creation."
Assert-True -Condition ($workflow.Contains('Start-Sleep -Seconds 2')) -Message "Private-draft discovery must allow GitHub's release list a short eventual-consistency interval."
Assert-True -Condition ($workflow.Contains('$matchingReleases.Count -gt 1')) -Message "Private-draft discovery must fail immediately if the tag is no longer unique."
Assert-True -Condition ($workflow.Contains('$candidateAssetCount -gt $expectedAssets.Count')) -Message "Private-draft discovery must never wait through an excess-asset state."
Assert-True -Condition ($workflow.Contains('$remoteRelease.id')) -Message "The verified private draft must be published by its immutable numeric release ID."
Assert-True -Condition ($workflow.Contains('-F draft=false')) -Message "Publication must update only the verified draft ID after digest checks."
Assert-True -Condition ($workflow -notmatch 'releases/tags/\$expectedTag') -Message "Draft validation must not use the tag endpoint that returned 404 for the first real draft."
Assert-True -Condition ($workflow.Contains('"--verify-tag"')) -Message "GitHub release creation must independently verify the remote tag."
Assert-True -Condition ($workflow.Contains('Count -ne $expectedAssets.Count')) -Message "The draft must contain exactly the reviewed asset count."
Assert-True -Condition ($workflow -notmatch '(?i)secrets\.') -Message "The release workflow must not depend on repository secrets."
Assert-True -Condition ($workflow.IndexOf('GH_TOKEN: ${{ github.token }}', [StringComparison]::Ordinal) -gt $workflow.LastIndexOf('release-preflight.ps1', [StringComparison]::Ordinal)) -Message "Only publication after preflight may receive the scoped ephemeral GitHub token."
Assert-True -Condition ($workflow -match '(?m)^  cancel-in-progress: false$') -Message "A running release must not be cancelled into an ambiguous draft state."

# The Ubuntu analysis job uses pwsh. The Windows PowerShell 5.1 pass
# still checks the publication contract above.
if ($PSVersionTable.PSVersion -ge [version]'7.1') {
    $gate = Join-Path $repositoryRoot '.github/scripts/check-codeql.ps1'
    $directory = Join-Path ([IO.Path]::GetTempPath()) ('fennevia-sarif-' + [guid]::NewGuid().ToString('N'))
    $null = New-Item -ItemType Directory -Path $directory
    $file = Join-Path $directory 'test.sarif'
    function Assert-ScanDecision([string] $ExpectedFailure) {
        $failure = ''
        try { $null = & $gate -Directory $directory }
        catch { $failure = $_.Exception.Message }
        Assert-True ($failure -like $ExpectedFailure) "Unexpected CodeQL decision for '$ExpectedFailure'."
    }
    try {
        Assert-ScanDecision 'Missing CodeQL*'
        Set-Content -LiteralPath $file -Value '{'
        Assert-ScanDecision 'Unreadable CodeQL*'
        $rule = @{ id = 'example'; properties = @{ 'security-severity' = '6.9' } }
        $run = @{
            tool = @{ driver = @{ name = 'CodeQL' }; extensions = @(@{ rules = @($rule) }) }
            results = @()
        }
        $report = @{ version = '2.1.0'; runs = @($run) }
        function Test-ScanReport([string] $ExpectedFailure) {
            $report | ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $file
            Assert-ScanDecision $ExpectedFailure
        }
        Test-ScanReport ''
        $result = @{ ruleId = 'example'; level = 'warning' }
        $run.results = @($result)
        Test-ScanReport ''
        $rule.properties.'security-severity' = '7.0'
        Test-ScanReport 'CodeQL found blocking*'
        $rule.properties.'security-severity' = 'invalid'
        Test-ScanReport 'Invalid CodeQL severity*'
        $run.tool = @{ driver = @{ name = 'CodeQL'; rules = @(@{ id = 'example'; defaultConfiguration = @{ level = 'error' } }) } }
        $run.results = @(@{ ruleId = 'example' })
        Test-ScanReport 'CodeQL found blocking*'
        $run.results = @(@{ ruleId = 'unknown' })
        Test-ScanReport 'CodeQL finding has no matching rule*'
        $run.results = @()
        $run.invocations = @(@{ executionSuccessful = $false })
        Test-ScanReport 'CodeQL analysis failed*'
        $run.Remove('results')
        Test-ScanReport 'Incomplete CodeQL*'
    } finally {
        if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file -Force }
        Remove-Item -LiteralPath $directory -Force
    }
}
Write-Output "PASS: least-privilege annotated-tag release rehearsal, draft digest, and publication workflow tests."
