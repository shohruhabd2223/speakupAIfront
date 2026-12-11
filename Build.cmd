@echo off
chcp 65001 >nul
cd /d "%~dp0"
title SpeakUp AI - build
if exist "%~dp0.node\node.exe" set "PATH=%~dp0.node;%PATH%"
echo Frontend production uchun yig'ilmoqda...
call node_modules\.bin\tsc.cmd -b
if errorlevel 1 ( pause & exit /b 1 )
node node_modules\vite\bin\vite.js build
if errorlevel 1 ( pause & exit /b 1 )
echo.
echo Tayyor: frontend\dist. Endi backendni qayta ishga tushirsangiz, sayt http://127.0.0.1:8010 da ham ochiladi.
echo Kodni o'zgartirsangiz, bu faylni qayta ishga tushiring (yoki ishlab chiqishda http://localhost:5180 dan foydalaning).
pause
