@echo off
rem OpoQuest - local mode launcher for Windows. Double-click to start.
chcp 65001 >nul
cd /d "%~dp0"
title OpoQuest
set OPOQUEST_LOCAL=1
set NEXT_TELEMETRY_DISABLED=1

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Falta Node.js. Instal.la'l des de https://nodejs.org ^(versio LTS^) i torna a obrir OpoQuest.
  echo.
  pause
  exit /b 1
)

set OLD_HEAD=
set NEW_HEAD=
if exist .git (
  for /f %%i in ('git rev-parse HEAD 2^>nul') do set OLD_HEAD=%%i
  echo Buscant actualitzacions...
  git pull --ff-only
  for /f %%i in ('git rev-parse HEAD 2^>nul') do set NEW_HEAD=%%i
)

if not exist node_modules (
  echo Instal.lant el que cal ^(nomes la primera vegada, uns minuts^)...
  call npm install --no-audit --no-fund || goto error
) else if not "%OLD_HEAD%"=="%NEW_HEAD%" (
  call npm install --no-audit --no-fund || goto error
)

echo Preparant les dades...
call npm run local:setup || goto error

if not exist .next\BUILD_ID goto build
if not "%OLD_HEAD%"=="%NEW_HEAD%" goto build
goto start

:build
echo Preparant l'aplicacio ^(nomes quan hi ha canvis, uns minuts^)...
call npm run build || goto error

:start
echo.
echo  OpoQuest s'esta obrint al navegador: http://localhost:3000
echo  No tanquis aquesta finestra mentre estudies. Per sortir, tanca-la.
echo.
start "" cmd /c "timeout /t 5 >nul & start http://localhost:3000"
call npm run start -- -p 3000
goto :eof

:error
echo.
echo  Hi ha hagut un error. Fes una foto d'aquesta finestra i envia-la.
pause
exit /b 1
