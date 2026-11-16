$ErrorActionPreference = 'Stop'
$extensionRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $extensionRoot
try {
    & npm run compile
    if ($LASTEXITCODE -ne 0) { throw 'Extension compile failed' }
    $report = Join-Path $extensionRoot 'reports/host-suite.json'
    if (Test-Path -LiteralPath $report) { Remove-Item -LiteralPath $report }
    $profile = Join-Path $extensionRoot ('.test-host-profiles/' + [Guid]::NewGuid().ToString('N'))
    $launchArguments = @(
        '--new-window', '--disable-extensions', '--skip-welcome', '--skip-release-notes',
        "--user-data-dir=$profile",
        "--extensions-dir=$extensionRoot/.test-extensions",
        "--extensionDevelopmentPath=$extensionRoot",
        "--extensionTestsPath=$extensionRoot/test/allHost.cjs",
        "$extensionRoot/examples"
    )
    & code @launchArguments
    if ($LASTEXITCODE -ne 0) { throw 'VSCode test launcher failed' }
    $deadline = [DateTime]::UtcNow.AddSeconds(60)
    while (-not (Test-Path -LiteralPath $report)) {
        if ([DateTime]::UtcNow -gt $deadline) { throw 'VSCode host suite timed out (60 seconds)' }
        Start-Sleep -Milliseconds 200
    }
    $result = Get-Content -LiteralPath $report -Raw | ConvertFrom-Json
    if (-not $result.passed) { throw ('Host suite failed: ' + $result.error) }
    Write-Output ('VSCode ' + $result.vscode + ': ' + ($result.suites -join ', ') + ' passed')
} finally {
    Pop-Location
}
