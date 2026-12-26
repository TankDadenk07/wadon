@echo off
cd /d "%~dp0"
git add .
git commit -m "Aggiornamento sito"
git push origin v5
pause