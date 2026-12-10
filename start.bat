@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动拍板本地开发环境...
node dev.mjs
pause
