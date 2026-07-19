@echo off
setlocal
title ADN-Studio - Installation
echo ============================================
echo   ADN-Studio - Installation (premiere fois)
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERREUR] Node.js n'est pas installe ou pas dans le PATH.
  echo Installez Node.js version 22 ou plus recente depuis https://nodejs.org
  pause
  exit /b 1
)

if not exist "server\.env" (
  echo Creation du fichier server\.env a partir de l'exemple...
  copy "server\.env.example" "server\.env" >nul
  echo IMPORTANT : ouvrez server\.env et changez ADMIN_ACCESS_CODE et JWT_SECRET.
)

echo.
echo Installation des dependances du serveur...
cd server
call npm install
cd ..

echo.
echo Installation et compilation du frontend...
cd client
call npm install
call npm run build
cd ..

echo.
echo ============================================
echo   Installation terminee !
echo   Lancez "demarrer-windows.bat" pour demarrer ADN-Studio.
echo ============================================
pause
