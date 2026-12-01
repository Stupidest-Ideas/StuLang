param(
    [string]$Version = '26.41.1',
    [string]$InstallDir = (Join-Path $env:LOCALAPPDATA 'StuLang'),
    [string]$AssetDirectory,
    [switch]$NoPathUpdate
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$stage = Join-Path ([IO.Path]::GetTempPath()) ('stulang-' + [guid]::NewGuid())
try {
    if (-not [Environment]::Is64BitOperatingSystem) { throw 'StuLang requires 64-bit Windows.' }
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    New-Item -ItemType Directory -Path $stage | Out-Null
    foreach ($name in @('stu.exe', 'SHA256SUMS.txt')) {
        $target = Join-Path $stage $name
        if ($AssetDirectory) {
            Copy-Item -LiteralPath (Join-Path $AssetDirectory $name) -Destination $target
        } else {
            Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/Stupidest-Ideas/StuLang/releases/download/v$Version/$name" -OutFile $target
        }
    }
    $binary = Join-Path $stage 'stu.exe'
    $entry = @(Get-Content (Join-Path $stage 'SHA256SUMS.txt') | Where-Object { $_ -match '^[a-fA-F0-9]{64}\s+\*?stu\.exe$' })
    if ($entry.Count -ne 1) { throw 'Release checksum is missing or invalid.' }
    $expected = ($entry[0] -split '\s+')[0]
    if ((Get-FileHash -LiteralPath $binary -Algorithm SHA256).Hash -ne $expected) { throw 'Download checksum mismatch. Please retry.' }
    $actual = & $binary --version
    if ($LASTEXITCODE -ne 0 -or "$actual".Trim() -ne $Version) { throw "Expected StuLang $Version, received $actual. Installation stopped." }
    New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
    $InstallDir = (Resolve-Path -LiteralPath $InstallDir).Path
    Copy-Item -LiteralPath $binary -Destination (Join-Path $InstallDir 'stu.exe') -Force
    Copy-Item -LiteralPath $binary -Destination (Join-Path $InstallDir 'stulang.exe') -Force
    $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
    $remaining = @($userPath -split ';' | Where-Object { $_ -and $_.TrimEnd('\') -ine $InstallDir.TrimEnd('\') })
    if (-not $NoPathUpdate) {
        [Environment]::SetEnvironmentVariable('Path', (@($InstallDir) + $remaining -join ';'), 'User')
    }
    $env:Path = "$InstallDir;$env:Path"
    Write-Host "Installed StuLang $Version to $InstallDir"
    Write-Host 'Open a NEW terminal, then run: stu --version'
    Write-Host 'Run a program with: stu run your-file.stu'
    $conflicts = @(Get-Command stu -All -ErrorAction SilentlyContinue | Where-Object { $_.Source -and $_.Source -ne (Join-Path $InstallDir 'stu.exe') })
    if ($conflicts.Count) {
        Write-Warning "Older STU commands also exist: $($conflicts.Source -join ', '). If a new terminal reports an old version, use '$InstallDir\stu.exe' or remove the old installation."
    }
} catch {
    Write-Error "Installation failed: $_"
    exit 1
} finally {
    if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage -Recurse -Force }
}
