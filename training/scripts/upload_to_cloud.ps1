<#
.SYNOPSIS
    把训练用的数据与脚本传到云主机（AutoDL）。

.EXAMPLE
    .\upload_to_cloud.ps1 -HostName region-xx.autodl.com -Port 12345

.EXAMPLE
    .\upload_to_cloud.ps1 -HostName 1.2.3.4 -Port 22 -RemoteRoot /root/zhenhuan
#>

param(
    [Parameter(Mandatory = $true)][string]$HostName,
    [Parameter(Mandatory = $true)][int]$Port,
    [string]$RemoteRoot = '/root/zhenhuan',
    [string]$User = 'root'
)

$ErrorActionPreference = 'Stop'

$scriptsDir = $PSScriptRoot
$trainingDir = Split-Path -Parent $scriptsDir
$dataDir = Join-Path $trainingDir 'data'

if (-not (Test-Path $dataDir)) {
    throw "找不到数据目录：$dataDir"
}

$target = "${User}@${HostName}"
$dataFiles = Get-ChildItem -Path $dataDir -File
$scriptFiles = Get-ChildItem -Path $scriptsDir -File |
    Where-Object { $_.Extension -in '.py', '.sh' }

Write-Host "远端 $target`:$RemoteRoot" -ForegroundColor Cyan
Write-Host "  数据 $($dataFiles.Count) 个文件，脚本 $($scriptFiles.Count) 个文件"

# 1) 建目录
& ssh -p $Port $target "mkdir -p $RemoteRoot/data $RemoteRoot/scripts $RemoteRoot/output $RemoteRoot/merged"
if ($LASTEXITCODE -ne 0) { throw "ssh 建目录失败，检查主机、端口、密码" }

# 2) 逐个文件传（不依赖 scp 的通配符展开）
foreach ($file in $dataFiles) {
    Write-Host "  ↑ data\$($file.Name)"
    & scp -P $Port $file.FullName "${target}:$RemoteRoot/data/"
    if ($LASTEXITCODE -ne 0) { throw "传输失败：$($file.Name)" }
}

foreach ($file in $scriptFiles) {
    Write-Host "  ↑ scripts\$($file.Name)"
    & scp -P $Port $file.FullName "${target}:$RemoteRoot/scripts/"
    if ($LASTEXITCODE -ne 0) { throw "传输失败：$($file.Name)" }
}

# 3) 远端校验
Write-Host "`n远端校验：" -ForegroundColor Cyan
& ssh -p $Port $target "wc -l $RemoteRoot/data/*.jsonl; ls $RemoteRoot/scripts"

Write-Host "`n完成。训练行数应为 2894 / 362 / 361 / 3617。" -ForegroundColor Green
