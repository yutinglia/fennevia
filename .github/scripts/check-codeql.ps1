#requires -Version 7.1
# SPDX-License-Identifier: MPL-2.0

[CmdletBinding()]
param([Parameter(Mandatory)][string] $Directory)

$ErrorActionPreference = 'Stop'

# Successful analysis and upload alone do not mean that the scan was clean.
# Inspect this matrix job's local output, never a previous branch analysis.
$reports = @(Get-ChildItem -LiteralPath $Directory -File -Filter '*.sarif')
if (!$reports.Count) { throw 'Missing CodeQL SARIF output.' }

$blocking = 0
$total = 0
foreach ($file in $reports) {
    try {
        $report = Get-Content -LiteralPath $file.FullName -Raw | ConvertFrom-Json -AsHashtable
    } catch {
        throw 'Unreadable CodeQL SARIF output.'
    }
    if ($report.version -cne '2.1.0' -or $report.runs -isnot [array] -or !$report.runs.Count) {
        throw 'Invalid CodeQL SARIF report.'
    }
    foreach ($run in $report.runs) {
        if ($run.tool.driver.name -cne 'CodeQL' -or $run['results'] -isnot [array]) {
            throw 'Incomplete CodeQL analysis.'
        }
        foreach ($invocation in $run['invocations']) {
            if ($invocation.executionSuccessful -ne $true) { throw 'CodeQL analysis failed.' }
        }

        # CodeQL can group rule metadata by query pack under tool.extensions.
        $rules = @{}
        foreach ($component in @($run.tool.driver) + @($run.tool['extensions'])) {
            if (!$component) { continue }
            foreach ($rule in $component['rules']) {
                $rules[$rule.id] = $rule
            }
        }
        if (!$rules.Count) { throw 'CodeQL reported no rules.' }
        foreach ($result in $run.results) {
            $rule = $rules[$result.ruleId]
            if (!$rule) { throw 'CodeQL finding has no matching rule.' }
            $level = $result['level'] ?? $rule['defaultConfiguration']?['level'] ?? 'warning'
            $score = $rule['properties']?['security-severity']
            if ($level -cnotin @('none', 'note', 'warning', 'error') -or
                ($null -ne $score -and $score -notmatch '^(?:[0-9](?:\.[0-9]+)?|10(?:\.0+)?)$')) {
                throw 'Invalid CodeQL severity.'
            }
            $total++
            if ($level -ceq 'error' -or [double]$score -ge 7.0) { $blocking++ }
        }
    }
}
Write-Output "CodeQL findings=$total blocking=$blocking"
if ($blocking) { throw 'CodeQL found blocking errors or high/critical security findings.' }
