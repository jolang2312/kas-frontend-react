# Skrip Deploy Vercel Production
Set-Location $PSScriptRoot

Write-Host "=== [1/2] Build Project (Vite) ===" -ForegroundColor Cyan
npm run build

if ($LASTEXITCODE -eq 0) {
    Write-Host "`n=== [2/2] Deploy ke Vercel Production ===" -ForegroundColor Green
    npx vercel --prod
} else {
    Write-Host "`n[ERROR] Build gagal!" -ForegroundColor Red
}
