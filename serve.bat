@echo off
echo.
echo  ==========================================
echo   Kids Chores Android - Local Server
echo   http://localhost:8001
echo  ==========================================
echo.
echo  Tablet: open http://YOUR-PC-IP:8001
echo  (run ipconfig to find your PC IP)
echo.
cd /d "%~dp0"
python -m http.server 8001
