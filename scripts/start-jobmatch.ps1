# Startet Backend und Frontend von JobMatch und oeffnet die App im Browser.
# Beide laufen in eigenen, minimierten Fenstern. Zum Beenden diese Fenster schliessen.
$root = Split-Path $PSScriptRoot -Parent
$api = 'http://localhost:5254/swagger/index.html'
$app = 'http://localhost:5181'

function Test-Page($url, $text) {
    try { return (Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 3).Content -like "*$text*" } catch { return $false }
}
function Test-Port($port) { [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) }
function Stop-WithMessage($text) {
    Write-Host "`n$text" -ForegroundColor Red
    Read-Host 'Mit Enter schliessen'
    exit 1
}

Write-Host 'JobMatch startet ...'

if (-not (Test-Page $api 'swagger')) {
    if (Test-Port 5254) { Stop-WithMessage 'Port 5254 ist von einem anderen Programm belegt.' }
    $env:Frontend__Urls__1 = $app
    Start-Process cmd.exe -ArgumentList '/k title JobMatch Backend && dotnet run --project backend --launch-profile http' -WorkingDirectory $root -WindowStyle Minimized
}
if (-not (Test-Page $app '<title>JobMatch</title>')) {
    if (Test-Port 5181) { Stop-WithMessage 'Port 5181 ist von einem anderen Programm belegt.' }
    Start-Process cmd.exe -ArgumentList '/k title JobMatch Frontend && npm run dev -- --port 5181 --strictPort' -WorkingDirectory "$root\frontend" -WindowStyle Minimized
}

$end = (Get-Date).AddSeconds(120)
while (-not ((Test-Page $api 'swagger') -and (Test-Page $app '<title>JobMatch</title>'))) {
    if ((Get-Date) -gt $end) { Stop-WithMessage 'JobMatch ist nach zwei Minuten nicht erreichbar. Details stehen in den Fenstern "JobMatch Backend" und "JobMatch Frontend".' }
    Start-Sleep -Seconds 1
}
Start-Process $app
