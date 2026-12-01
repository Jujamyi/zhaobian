$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$prdPath = Join-Path $repoRoot 'docs\PRD.md'
$content = [System.IO.File]::ReadAllText($prdPath)

# Keep requirement definitions unique and ensure every requirement has acceptance coverage.
$requirements = [regex]::Matches($content, '(?m)^\| (FR-\d{2}) \|') | ForEach-Object { $_.Groups[1].Value }
if ($requirements.Count -eq 0) { throw 'No requirement definitions found.' }
if (($requirements | Select-Object -Unique).Count -ne $requirements.Count) { throw 'Duplicate requirement IDs.' }
$cases = [regex]::Matches($content, '(?m)^\| (TC-\d{2}) \| ([^|]+) \|')
if ($cases.Count -eq 0) { throw 'No acceptance cases found.' }
$caseIds = @($cases | ForEach-Object { $_.Groups[1].Value })
if (($caseIds | Select-Object -Unique).Count -ne $caseIds.Count) { throw 'Duplicate acceptance case IDs.' }
$covered = @($cases | ForEach-Object {
    [regex]::Matches($_.Groups[2].Value, 'FR-\d{2}') | ForEach-Object { $_.Value }
})
foreach ($requirement in $requirements) {
    if ($requirement -notin $covered) { throw "Missing acceptance coverage: $requirement" }
}
foreach ($reference in $covered) {
    if ($reference -notin $requirements) { throw "Unknown requirement in acceptance case: $reference" }
}

# Catch broken Markdown fences and incomplete or malformed tables.
$lines = $content -split '\r?\n'
$insideFence = $false
$tableColumns = 0
foreach ($line in $lines) {
    if ($line -match '^```') { $insideFence = -not $insideFence; continue }
    if ($insideFence) { continue }
    if ($line -match '^\|') {
        if (-not $line.TrimEnd().EndsWith('|')) { throw "Unclosed table row: $line" }
        $columns = ([regex]::Matches($line, '\|')).Count - 1
        if ($tableColumns -ne 0 -and $columns -ne $tableColumns) { throw "Inconsistent table columns: $line" }
        $tableColumns = $columns
    } else { $tableColumns = 0 }
}
if ($insideFence) { throw 'Unclosed fenced block.' }

# Check repository links without relying on external network availability.
foreach ($link in [regex]::Matches($content, '\]\(([^)]+)\)')) {
    $target = $link.Groups[1].Value
    if ($target -match '^(https?://|#)') { continue }
    $fileTarget = ($target -split '#')[0]
    $resolved = Join-Path (Split-Path -Parent $prdPath) $fileTarget
    if (-not (Test-Path -LiteralPath $resolved)) { throw "Broken local link: $target" }
}
Write-Output "PRD validation passed: $($requirements.Count) requirements, $($cases.Count) acceptance cases; tables, fences and local links checked."
