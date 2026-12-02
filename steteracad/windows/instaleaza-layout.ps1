# SteteraCAD - instalare tab-uri Model / Layout in QCAD / SteteraCAD (Windows)
#
# Copiaza in dosarul programului (implicit C:\Program Files\QCAD):
#   scripts\SteteraCAD\Layouts   (tab-urile Model / Layout, viewport-uri)
#   scripts\File\DwgSupport      (suportul DWG, care acum pastreaza layout-urile la salvare)
# Nu modifica alte fisiere ale programului.
#
# Utilizare (PowerShell ca Administrator):
#   powershell -ExecutionPolicy Bypass -File instaleaza-layout.ps1 [-QcadDir "C:\Program Files\QCAD"] [-Test] [-TestFiles "D:\cale\desen.dwg"]

param(
    [string]$QcadDir = "",
    [switch]$Test,
    [string[]]$TestFiles = @()
)

$ErrorActionPreference = "Stop"

function Find-QcadDir {
    $candidates = @(
        "$env:ProgramFiles\SteteraCAD",
        "$env:ProgramFiles\QCAD",
        "${env:ProgramFiles(x86)}\QCAD"
    )
    foreach ($c in $candidates) {
        if ($c -and (Test-Path (Join-Path $c "qcad.exe"))) { return $c }
    }
    return $null
}

$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$sources = @(
    @{ Src = "scripts\SteteraCAD\Layouts"; Check = "LayoutsPostInit.js" },
    @{ Src = "scripts\File\DwgSupport"; Check = "DwgSupportInit.js" }
)
foreach ($s in $sources) {
    $p = Join-Path $repoRoot $s.Src
    if (-not (Test-Path (Join-Path $p $s.Check))) {
        throw "Nu gasesc: $p"
    }
}

if (-not $QcadDir) { $QcadDir = Find-QcadDir }
if (-not $QcadDir -or -not (Test-Path (Join-Path $QcadDir "qcad.exe"))) {
    throw "Nu gasesc programul QCAD/SteteraCAD (qcad.exe). Folositi -QcadDir ""C:\cale\catre\QCAD""."
}
Write-Host "Program gasit: $QcadDir"

$running = Get-Process -Name "qcad" -ErrorAction SilentlyContinue
if ($running) {
    Write-Host "ATENTIE: programul este pornit. Inchideti-l si porniti-l din nou dupa instalare." -ForegroundColor Yellow
}

foreach ($s in $sources) {
    $source = Join-Path $repoRoot $s.Src
    $target = Join-Path $QcadDir $s.Src
    New-Item -ItemType Directory -Force -Path $target | Out-Null
    Copy-Item -Path (Join-Path $source "*") -Destination $target -Recurse -Force
    Write-Host "Copiat: $target"
}

if ($Test) {
    $result = Join-Path $env:TEMP "steteracad-layouts-test.txt"
    $list = Join-Path $env:TEMP "steteracad-layouts-test-files.txt"
    Remove-Item $result -ErrorAction SilentlyContinue
    Remove-Item $list -ErrorAction SilentlyContinue
    if ($TestFiles.Count -gt 0) {
        [System.IO.File]::WriteAllLines($list, $TestFiles, (New-Object System.Text.UTF8Encoding($false)))
    }
    $exe = Join-Path $QcadDir "qcad.exe"
    Write-Host "Pornesc testul automat (programul se deschide si se inchide singur)..."
    $p = Start-Process -FilePath $exe -WorkingDirectory $QcadDir -ArgumentList @("-exec", "scripts\SteteraCAD\Layouts\Tests\LayoutsSelfTest.js") -PassThru
    $p | Wait-Process -Timeout 300 -ErrorAction SilentlyContinue
    if (Test-Path $result) { Get-Content $result -Encoding UTF8 } else { Write-Host "Testul nu a scris rezultatul: $result" -ForegroundColor Yellow }
}

Write-Host ""
Write-Host "Gata. Deschideti un desen DWG: sub desen apar tab-urile Model / Layout."
