@echo off
rem SteteraCAD - instalare comanda Radiator. Dublu-clic pe acest fisier.
rem Cere drepturi de administrator (pentru a scrie in C:\Program Files).
net session >nul 2>&1
if %errorlevel% neq 0 (
    powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instaleaza-radiator.ps1" %*
pause
