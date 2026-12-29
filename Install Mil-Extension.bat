@echo off
title Mil-Extension Installer
echo ============================================
echo   Mil-Extension Installer for After Effects
echo ============================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\install.ps1"
echo.
pause
