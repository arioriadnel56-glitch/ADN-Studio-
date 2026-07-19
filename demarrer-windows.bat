@echo off
setlocal
title ADN-Studio - Serveur
echo ============================================
echo   ADN-Studio - Demarrage du serveur
echo ============================================
echo.

if not exist "server\.env" (
  echo [ERREUR] Fichier server\.env introuvable.
  echo Lancez d'abord "installer-windows.bat".
  pause
  exit /b 1
)

if not exist "client\dist" (
  echo [ERREUR] Le frontend n'est pas compile.
  echo Lancez d'abord "installer-windows.bat".
  pause
  exit /b 1
)

echo Le site sera accessible sur http://localhost:4000
echo Espace studio : http://localhost:4000/admin
echo.
echo Laissez cette fenetre ouverte tant que vous utilisez ADN-Studio.
echo Fermez-la (ou Ctrl+C) pour arreter le serveur.
echo.

cd server
call npm start

pause
