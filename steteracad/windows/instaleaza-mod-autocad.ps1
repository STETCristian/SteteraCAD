# SteteraCAD - instalare "Mod AutoCAD" in QCAD / SteteraCAD (Windows)
#
# Copiaza add-on-ul scripts\SteteraCAD\AutoCadMode in dosarul programului
# (implicit C:\Program Files\QCAD\scripts\SteteraCAD\AutoCadMode).
# Nu modifica alte fisiere ale programului.
#
# Utilizare (PowerShell ca Administrator):
#   powershell -ExecutionPolicy Bypass -File instaleaza-mod-autocad.ps1 [-QcadDir "C:\Program Files\QCAD"] [-Test]

param(
    [string]$QcadDir = "",
    [switch]$Test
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
$source = Join-Path $repoRoot "scripts\SteteraCAD\AutoCadMode"
if (-not (Test-Path (Join-Path $source "AutoCadModeInit.js"))) {
    throw "Nu gasesc add-on-ul in: $source"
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

$target = Join-Path $QcadDir "scripts\SteteraCAD\AutoCadMode"
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Path (Join-Path $source "*") -Destination $target -Recurse -Force
Write-Host "Mod AutoCAD copiat in: $target"

if ($Test) {
    $result = Join-Path $env:TEMP "steteracad-mod-autocad-test.txt"
    Remove-Item $result -ErrorAction SilentlyContinue
    $exe = Join-Path $QcadDir "qcad.exe"
    Write-Host "Pornesc testul automat (programul se deschide si se inchide singur)..."
    $p = Start-Process -FilePath $exe -WorkingDirectory $QcadDir -ArgumentList @("-exec", "scripts\SteteraCAD\AutoCadMode\Tests\AutoCadModeSelfTest.js") -PassThru
    $p | Wait-Process -Timeout 120 -ErrorAction SilentlyContinue
    if (Test-Path $result) { Get-Content $result } else { Write-Host "Testul nu a scris rezultatul: $result" -ForegroundColor Yellow }
}

Write-Host ""
Write-Host "Gata. Porniti programul: fundal alb, fara grid; scrieti de ex. L + Spatiu pentru linie."
