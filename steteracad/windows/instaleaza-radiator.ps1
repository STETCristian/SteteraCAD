# SteteraCAD - instalare comanda Radiator in QCAD / SteteraCAD (Windows)
#
# Copiaza add-on-ul scripts\Draw\Radiator in dosarul programului
# (implicit C:\Program Files\QCAD\scripts\Draw\Radiator) si ruleaza testul automat.
#
# Utilizare (PowerShell ca Administrator):
#   powershell -ExecutionPolicy Bypass -File instaleaza-radiator.ps1 [-QcadDir "C:\Program Files\QCAD"] [-NoTest]

param(
    [string]$QcadDir = "",
    [switch]$NoTest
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
$source = Join-Path $repoRoot "scripts\Draw\Radiator"
if (-not (Test-Path (Join-Path $source "RadiatorInit.js"))) {
    throw "Nu gasesc comanda Radiator in: $source"
}

if (-not $QcadDir) { $QcadDir = Find-QcadDir }
if (-not $QcadDir -or -not (Test-Path (Join-Path $QcadDir "qcad.exe"))) {
    throw "Nu gasesc programul QCAD/SteteraCAD (qcad.exe). Folositi -QcadDir ""C:\cale\catre\QCAD""."
}
Write-Host "Program gasit: $QcadDir"

$target = Join-Path $QcadDir "scripts\Draw\Radiator"
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Path (Join-Path $source "*") -Destination $target -Recurse -Force
Write-Host "Comanda Radiator copiata in: $target"

if (-not $NoTest) {
    $cmd = Join-Path $QcadDir "qcadcmd.com"
    if (Test-Path $cmd) {
        $out = Join-Path $env:TEMP "steteracad-radiator-test.dxf"
        Write-Host ""
        Write-Host "Test automat:"
        Push-Location $QcadDir
        & $cmd -no-gui -autostart "scripts\Draw\Radiator\Tests\RadiatorSelfTest.js" $out
        Pop-Location
    }
}

Write-Host ""
Write-Host "Gata. Reporniti programul. Comanda: meniul Desenare > Radiator (sau tastati: rad)."
