@echo off
cd /d "%~dp0"
echo Building Ziftycord...
go build -trimpath -ldflags="-H windowsgui" -o Ziftycord.exe .
if errorlevel 1 (echo Build failed, send a screenshot of this.) else (echo Done! Now open Ziftycord.exe)
pause
