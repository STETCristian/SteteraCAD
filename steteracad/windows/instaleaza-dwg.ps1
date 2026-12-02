# SteteraCAD - instalare suport DWG in QCAD / SteteraCAD (Windows)
#
# Ce face:
#  1. Copiaza add-on-ul scripts\File\DwgSupport in dosarul programului
#     (implicit C:\Program Files\QCAD\scripts\File\DwgSupport).
#  2. Asociaza fisierele .dwg cu programul (dublu-clic deschide desenul).
#  3. Verifica daca ODA File Converter este instalat.
#
# Utilizare (PowerShell ca Administrator):
#   powershell -ExecutionPolicy Bypass -File instaleaza-dwg.ps1 [-QcadDir "C:\Program Files\QCAD"] [-NoAssociation]

param(
    [string]$QcadDir = "",
    [switch]$NoAssociation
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
    # look in the uninstall registry entries:
    $keys = @(
        "HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*",
        "HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*",
        "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*"
    )
    foreach ($k in $keys) {
        $apps = Get-ItemProperty $k -ErrorAction SilentlyContinue |
            Where-Object { $_.DisplayName -like "*QCAD*" -or $_.DisplayName -like "*SteteraCAD*" }
        foreach ($a in $apps) {
            if ($a.InstallLocation -and (Test-Path (Join-Path $a.InstallLocation "qcad.exe"))) {
                return $a.InstallLocation.TrimEnd("\")
            }
        }
    }
    return $null
}

# source folder: <repo>\scripts\File\DwgSupport (this script lives in <repo>\steteracad\windows)
$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$source = Join-Path $repoRoot "scripts\File\DwgSupport"
if (-not (Test-Path (Join-Path $source "DwgSupportInit.js"))) {
    throw "Nu gasesc add-on-ul DWG in: $source"
}

if (-not $QcadDir) { $QcadDir = Find-QcadDir }
if (-not $QcadDir -or -not (Test-Path (Join-Path $QcadDir "qcad.exe"))) {
    throw "Nu gasesc programul QCAD/SteteraCAD (qcad.exe). Folositi -QcadDir ""C:\cale\catre\QCAD""."
}
$exe = Join-Path $QcadDir "qcad.exe"
Write-Host "Program gasit: $exe"

# 1. copy add-on
$target = Join-Path $QcadDir "scripts\File\DwgSupport"
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Path (Join-Path $source "*") -Destination $target -Recurse -Force
Write-Host "Add-on DWG copiat in: $target"

# 2. file association (current user, no admin rights needed for this part)
if (-not $NoAssociation) {
    $progId = "SteteraCAD.dwg"
    $classes = "HKCU:\Software\Classes"
    New-Item -Force -Path "$classes\$progId" | Out-Null
    Set-Item -Path "$classes\$progId" -Value "Desen DWG (SteteraCAD)"
    New-Item -Force -Path "$classes\$progId\DefaultIcon" | Out-Null
    Set-Item -Path "$classes\$progId\DefaultIcon" -Value """$exe"",0"
    New-Item -Force -Path "$classes\$progId\shell\open\command" | Out-Null
    Set-Item -Path "$classes\$progId\shell\open\command" -Value """$exe"" ""%1"""

    New-Item -Force -Path "$classes\.dwg" | Out-Null
    Set-Item -Path "$classes\.dwg" -Value $progId
    New-Item -Force -Path "$classes\.dwg\OpenWithProgids" | Out-Null
    New-ItemProperty -Force -Path "$classes\.dwg\OpenWithProgids" -Name $progId -Value "" -PropertyType String | Out-Null

    # "Open with" list:
    New-Item -Force -Path "$classes\Applications\qcad.exe\shell\open\command" | Out-Null
    Set-Item -Path "$classes\Applications\qcad.exe\shell\open\command" -Value """$exe"" ""%1"""
    New-Item -Force -Path "$classes\Applications\qcad.exe\SupportedTypes" | Out-Null
    New-ItemProperty -Force -Path "$classes\Applications\qcad.exe\SupportedTypes" -Name ".dwg" -Value "" -PropertyType String | Out-Null
    New-ItemProperty -Force -Path "$classes\Applications\qcad.exe\SupportedTypes" -Name ".dxf" -Value "" -PropertyType String | Out-Null

    # tell Explorer that associations changed:
    $sig = '[DllImport("shell32.dll")] public static extern void SHChangeNotify(int e, int f, IntPtr a, IntPtr b);'
    $shell = Add-Type -MemberDefinition $sig -Name "Shell32Notify" -Namespace "SteteraCAD" -PassThru
    $shell::SHChangeNotify(0x08000000, 0, [IntPtr]::Zero, [IntPtr]::Zero)

    $userChoice = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.dwg\UserChoice"
    if (Test-Path $userChoice) {
        $current = (Get-ItemProperty $userChoice -ErrorAction SilentlyContinue).ProgId
        if ($current -and $current -ne $progId) {
            Write-Host ""
            Write-Host "ATENTIE: Windows deschide acum .dwg cu: $current"
            Write-Host "Pentru a schimba: clic dreapta pe un fisier .dwg > Deschidere cu > Alegeti alta aplicatie >"
            Write-Host "alegeti 'qcad' si bifati 'Utilizati intotdeauna aceasta aplicatie'."
        }
    }
    Write-Host "Asociere .dwg -> $exe facuta."
}

# 3. converter check
$oda = Get-ChildItem -Path "$env:ProgramFiles\ODA", "${env:ProgramFiles(x86)}\ODA" -Filter "ODAFileConverter.exe" -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
if ($oda) {
    Write-Host "ODA File Converter gasit: $($oda.FullName)"
} else {
    Write-Host ""
    Write-Host "ODA File Converter NU este instalat. Descarcati-l gratuit de la:"
    Write-Host "  https://www.opendesign.com/guestfiles/oda_file_converter"
}

Write-Host ""
Write-Host "Gata. Reporniti programul."
