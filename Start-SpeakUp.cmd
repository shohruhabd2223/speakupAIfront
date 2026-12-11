@echo off
chcp 65001 >nul
cd /d "%~dp0"
title SpeakUp AI - frontend

rem 1) Loyiha ichidagi portativ Node.js (.node) ni ishlatamiz
if exist "%~dp0.node\node.exe" (
  set "PATH=%~dp0.node;%PATH%"
) else (
  where npm >nul 2>nul
  if errorlevel 1 (
    echo Node.js topilmadi. https://nodejs.org dan Node.js 20+ ni o'rnating.
    pause
    exit /b 1
  )
)

echo Node versiyasi:
node -v

rem 2) Paketlar (node_modules) bo'lmasa o'rnatamiz
if not exist "node_modules\.bin\vite.cmd" (
  echo Paketlar o'rnatilmoqda...
  call npm install
)

rem 3) Sozlamalar fayli
if not exist .env copy .env.example .env >nul

rem 4) Dev serverni ishga tushiramiz (tayyor bo'lgach brauzer o'zi ochiladi)
echo Server ishga tushmoqda, brauzer o'zi ochiladi. Bu oynani yopmang!
node node_modules\vite\bin\vite.js --open
pause
