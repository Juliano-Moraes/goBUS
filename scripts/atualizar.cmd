@echo off
rem Atualizacao diaria dos horarios. Resultado em dados\atualizacao.log
cd /d "%~dp0.."
echo ==== %date% %time% >> dados\atualizacao.log
"C:\Program Files\nodejs\node.exe" scripts\coletar.ts >> dados\atualizacao.log 2>&1 || exit /b 1
"C:\Program Files\nodejs\node.exe" scripts\montar.ts >> dados\atualizacao.log 2>&1 || exit /b 1
