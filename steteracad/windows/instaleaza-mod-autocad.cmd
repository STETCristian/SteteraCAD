@echo off
rem SteteraCAD - instalare "Mod AutoCAD" (fundal alb, fara grid, Spatiu = Enter, aliasuri AutoCAD).
rem Dublu-clic pe acest fisier. Cere drepturi de administrator (pentru C:\Program Files).
net session >nul 2>&1
if %errorlevel% neq 0 (
    powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instaleaza-mod-autocad.ps1" %*
pause
