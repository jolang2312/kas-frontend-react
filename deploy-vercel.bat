@echo off
echo ==========================================
echo   DEPLOY KAS FRONTEND REACT KE VERCEL
echo ==========================================
echo.
cd /d "%~dp0"

echo [1/2] Melakukan Build Project (Vite)...
call npm run build
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [ERROR] Build gagal! Periksa error di atas.
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo [2/2] Menjalankan Deploy ke Vercel Production...
call npx vercel --prod

echo.
echo ==========================================
echo   SELESAI! Web sudah online di Vercel.
echo ==========================================
pause
