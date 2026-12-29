@echo off
title Mil-Extension Uninstaller
echo ==============================================
echo   Mil-Extension Uninstaller for After Effects
echo ==============================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\uninstall.ps1"
echo.
pause
