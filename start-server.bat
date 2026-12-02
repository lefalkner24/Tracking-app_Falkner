@echo off
chcp 65001 >nul
title Essentracker PWA Server

echo  ================================
echo  🚀 Essentracker PWA Server
echo  ================================
echo.

REM Try Python first
where python >nul 2>&1
if %errorlevel% equ 0 (
    echo 🐍 Python gefunden - starte Server auf Port 8000...
    echo.
    echo Drücke STRG+C zum Beenden
    echo.
    python -m http.server 8000
    goto :end
)

where python3 >nul 2>&1
if %errorlevel% equ 0 (
    echo 🐍 Python3 gefunden - starte Server auf Port 8000...
    echo.
    echo Drücke STRG+C zum Beenden
    echo.
    python3 -m http.server 8000
    goto :end
)

REM Try Node.js/npx
where npx >nul 2>&1
if %errorlevel% equ 0 (
    echo 📦 Node.js/npx gefunden - starte Server auf Port 8000...
    echo.
    echo Drücke STRG+C zum Beenden
    echo.
    npx serve . -p 8000
    goto :end
)

REM Try PHP
where php >nul 2>&1
if %errorlevel% equ 0 (
    echo 🐘 PHP gefunden - starte Server auf Port 8000...
    echo.
    echo Drücke STRG+C zum Beenden
    echo.
    php -S localhost:8000
    goto :end
)

echo ❌ Kein HTTP-Server gefunden!
echo.
echo Installiere eine der folgenden Optionen:
echo   • Python:   https://python.org/downloads
echo   • Node.js:  https://nodejs.org (dann: npm install -g serve)
echo   • PHP:      https://windows.php.net/download
echo.
pause

:end