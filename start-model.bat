@echo off
chcp 65001 >nul
title 甄嬛模型服务 (llama-server :8000)

echo ================================================
echo   启动本地推理服务
echo   模型: zhenhuan-q4_k_m.gguf
echo   端口: 8000
echo ================================================
echo.

cd /d D:\tools\llama.cpp

if not exist "D:\models\zhenhuan\zhenhuan-q4_k_m.gguf" (
    echo [错误] 找不到模型文件: D:\models\zhenhuan\zhenhuan-q4_k_m.gguf
    echo.
    pause
    exit /b 1
)

if not exist "llama-server.exe" (
    echo [错误] 找不到 llama-server.exe，当前目录: %CD%
    echo.
    pause
    exit /b 1
)

echo 正在加载模型，看到 "listening on http://127.0.0.1:8000" 即成功。
echo 这个窗口不要关，关掉服务就停了。
echo.

llama-server.exe -m D:\models\zhenhuan\zhenhuan-q4_k_m.gguf ^
  --host 127.0.0.1 --port 8000 ^
  -c 4096 --parallel 1 -ngl 99 ^
  --jinja --reasoning-budget 0 ^
  -a qwen-zhenhuan

echo.
echo 服务已退出。
pause
