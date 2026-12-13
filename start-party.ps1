param(
  [int]$Port = 3000
)

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

Write-Host ""
Write-Host "  ============================================" -ForegroundColor Yellow
Write-Host "   PARTYBOX - 10-Player Local Party Console" -ForegroundColor Cyan
Write-Host "  ============================================" -ForegroundColor Yellow
Write-Host "  Starting server on port $Port..." -ForegroundColor Gray
Write-Host "  Tip: If Windows Firewall pops up, allow access on Private networks" -ForegroundColor DarkYellow
Write-Host "       so guests' phones on the same Wi-Fi can scan & join." -ForegroundColor DarkYellow
Write-Host "  Press Ctrl+C in this window to stop the party server." -ForegroundColor Gray
Write-Host ""

# Open the TV/laptop host screen once the server responds
$openJob = Start-Job -ScriptBlock {
  param($p)
  for ($i = 0; $i -lt 30; $i++) {
    try {
      $r = Invoke-WebRequest -Uri "http://localhost:$p/" -UseBasicParsing -TimeoutSec 2
      if ($r.StatusCode -eq 200) {
        Start-Process "http://localhost:$p/"
        return
      }
    } catch {}
    Start-Sleep -Milliseconds 300
  }
} -ArgumentList $Port

try {
  node src/cli.js --port $Port --static ./app
} finally {
  Remove-Job $openJob -Force -ErrorAction SilentlyContinue
}
