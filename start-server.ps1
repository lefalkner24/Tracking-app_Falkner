<#
.SYNOPSIS
Startet einen lokalen HTTP-Server für die Essentracker PWA
#>

param(
    [int]$Port = 8000,
    [string]$Path = "."
)

Write-Host "🚀 Essentracker PWA Server" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""

# Check if Python is available
if (Get-Command python -ErrorAction SilentlyContinue) {
    Write-Host "🐍 Python gefunden - starte Server..." -ForegroundColor Green
    python -m http.server $Port
}
elseif (Get-Command python3 -ErrorAction SilentlyContinue) {
    Write-Host "🐍 Python3 gefunden - starte Server..." -ForegroundColor Green
    python3 -m http.server $Port
}
elseif (Get-Command npx -ErrorAction SilentlyContinue) {
    Write-Host "📦 Node.js/npx gefunden - starte Server..." -ForegroundColor Green
    npx serve $Path -p $Port
}
elseif (Get-Command php -ErrorAction SilentlyContinue) {
    Write-Host "🐘 PHP gefunden - starte Server..." -ForegroundColor Green
    php -S localhost:$Port -t $Path
}
else {
    Write-Host "❌ Kein HTTP-Server gefunden!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Installiere eine der folgenden Optionen:" -ForegroundColor Yellow
    Write-Host "  • Python:   https://python.org/downloads"
    Write-Host "  • Node.js:  https://nodejs.org (dann: npm install -g serve)"
    Write-Host "  • PHP:      https://windows.php.net/download"
    exit 1
}