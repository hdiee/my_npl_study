# 一键启动演示环境：模型服务 + 网页项目 + 打开浏览器
# 用法：双击 demo.bat，或在本目录执行
#       powershell -ExecutionPolicy Bypass -File .\start-demo.ps1

$ErrorActionPreference = 'Stop'

$ProjectDir = 'D:\the_code_study\my_nlp_study'
$LlamaDir   = 'D:\tools\llama.cpp'
$ModelPath  = 'D:\models\zhenhuan\zhenhuan-q4_k_m.gguf'
$ModelName  = 'qwen-zhenhuan'
$ModelPort  = 8000
$AppUrl     = 'http://127.0.0.1:3000'

function Write-Step($text) { Write-Host "`n== $text ==" -ForegroundColor Cyan }
function Write-Ok($text)   { Write-Host "   [OK] $text" -ForegroundColor Green }
function Write-Bad($text)  { Write-Host "   [!]  $text" -ForegroundColor Yellow }

# ---------- 1. 检查依赖文件 ----------
Write-Step '1/5 检查文件'

if (-not (Test-Path "$LlamaDir\llama-server.exe")) {
    Write-Host "找不到 llama-server.exe：$LlamaDir" -ForegroundColor Red; exit 1
}
if (-not (Test-Path $ModelPath)) {
    Write-Host "找不到模型文件：$ModelPath" -ForegroundColor Red; exit 1
}
if (-not (Test-Path "$ProjectDir\package.json")) {
    Write-Host "找不到项目：$ProjectDir" -ForegroundColor Red; exit 1
}
Write-Ok 'llama-server.exe、模型、项目目录都在'

# ---------- 2. 清理残留进程 ----------
Write-Step '2/5 清理残留进程'
Get-Process llama-server -ErrorAction SilentlyContinue | ForEach-Object {
    Write-Bad "结束残留 llama-server (PID $($_.Id))"
    Stop-Process -Id $_.Id -Force
}
Start-Sleep -Seconds 1
Write-Ok '端口已释放'

# ---------- 3. 启动模型服务 ----------
Write-Step '3/5 启动模型服务（首次加载约 20-40 秒）'

$llamaArgs = @(
    '-m', $ModelPath,
    '--host', '127.0.0.1', '--port', "$ModelPort",
    '-c', '4096', '--parallel', '1', '-ngl', '99',
    '--jinja', '--reasoning-budget', '0',
    '-a', $ModelName
)
Start-Process -FilePath "$LlamaDir\llama-server.exe" `
              -ArgumentList $llamaArgs `
              -WorkingDirectory $LlamaDir | Out-Null

$ready = $false
for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Seconds 2
    try {
        $resp = Invoke-RestMethod -Uri "http://127.0.0.1:$ModelPort/v1/models" -TimeoutSec 2
        if ($resp.data) { $ready = $true; break }
    } catch { }
    Write-Host "   等待中... $((($i + 1) * 2)) 秒" -ForegroundColor DarkGray
}

if (-not $ready) {
    Write-Host "模型服务 120 秒内没起来，去看弹出的 llama-server 窗口报错" -ForegroundColor Red
    exit 1
}
Write-Ok "模型服务就绪：http://127.0.0.1:$ModelPort/v1  (模型名 $ModelName)"

# ---------- 4. 检查 .env ----------
Write-Step '4/5 检查 .env'
$envFile = Join-Path $ProjectDir '.env'
if (-not (Test-Path $envFile)) {
    Write-Bad '.env 不存在，复制 .env.example 后填写'
} else {
    $envText = Get-Content $envFile -Raw
    if ($envText -match '127\.0\.0\.1:\d+/v1') {
        Write-Ok '.env 指向本地服务'
    } else {
        Write-Bad '.env 的 QWEN_BASE_URL 不是本地地址，页面可能连到云端'
    }
}

# ---------- 5. 启动网页项目 ----------
Write-Step '5/5 启动网页项目'
Start-Process -FilePath 'cmd.exe' `
              -ArgumentList '/k', 'npm start' `
              -WorkingDirectory $ProjectDir | Out-Null

for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 1
    if (Test-NetConnection -ComputerName 127.0.0.1 -Port 3000 -InformationLevel Quiet -WarningAction SilentlyContinue) {
        Write-Ok '网页服务就绪'
        break
    }
}

Start-Process $AppUrl

Write-Host "`n================================================" -ForegroundColor Green
Write-Host " 演示环境已启动：$AppUrl" -ForegroundColor Green
Write-Host " 注意：模型服务的窗口不要关，关了就 502" -ForegroundColor Yellow
Write-Host "================================================" -ForegroundColor Green
Write-Host "`n按任意键关闭本窗口（不会停止服务）"
$null = $Host.UI.RawUI.ReadKey('NoEcho,IncludeKeyDown')
