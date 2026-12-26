@echo off
setlocal
title MUSIC PARTY
cd /d "%~dp0"
set "PY="

if not exist "music_party.py" goto comprimido

if exist "runtime\python.exe" set "PY=runtime\python.exe"
if defined PY goto arrancar

py -3 -c "import sys;sys.exit(sys.version_info<(3,9))" >nul 2>nul
if not errorlevel 1 set "PY=py -3"
if defined PY goto arrancar

python -c "import sys;sys.exit(sys.version_info<(3,9))" >nul 2>nul
if not errorlevel 1 set "PY=python"
if defined PY goto arrancar

echo.
echo   MUSIC PARTY necesita Python y no lo encuentro en este ordenador.
echo.
echo   Puedo descargar la version oficial portatil (14 MB) dentro de esta
echo   carpeta. No se instala nada en Windows ni hacen falta permisos:
echo   si borras la carpeta, desaparece.
echo.
choice /c SN /m "  Lo descargo"
if errorlevel 2 goto sinpython

echo.
echo   Descargando...
powershell -NoProfile -ExecutionPolicy Bypass -File "herramientas\descargar_python.ps1"
if errorlevel 1 goto fallo
if not exist "runtime\python.exe" goto fallo
set "PY=runtime\python.exe"

:arrancar
%PY% music_party.py
if errorlevel 1 goto error
exit /b 0

:comprimido
echo.
echo   Primero descomprime el ZIP entero (boton derecho, Extraer todo)
echo   y abre INICIAR.bat desde la carpeta descomprimida.
pause
exit /b 1

:sinpython
echo.
echo   De acuerdo. Tambien puedes instalarlo tu desde https://www.python.org/downloads/
echo   y volver a abrir INICIAR.bat.
pause
exit /b 1

:fallo
echo.
echo   No se ha podido descargar. Comprueba Internet y vuelve a intentarlo,
echo   o instala Python desde https://www.python.org/downloads/
pause
exit /b 1

:error
echo.
echo   MUSIC PARTY se ha cerrado con un error. Haz una foto de esta ventana.
pause
exit /b 1
