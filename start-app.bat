@echo off
chcp 65001 >nul
title 甄嬛聊天项目 (localhost:3000)

echo ================================================
echo   启动聊天项目
echo   地址: http://127.0.0.1:3000
echo ================================================
echo.

cd /d D:\the_code_study\my_nlp_study

rem 检查模型服务是否已经在 8000 端口
powershell -NoProfile -Command "if (Test-NetConnection -ComputerName 127.0.0.1 -Port 8000 -InformationLevel Quiet -WarningAction SilentlyContinue) { exit 0 } else { exit 1 }"
if errorlevel 1 (
    echo [提示] 8000 端口没有服务，模型还没启动。
    echo        请先双击 start-model.bat，等它显示 listening 后再运行本脚本。
    echo.
    pause
    exit /b 1
)

echo 模型服务正常，正在启动网页...
echo 按 Ctrl+C 可以停止。
echo.

npm start

echo.
echo 项目已退出。
pause
