$ErrorActionPreference = "Stop"

$repo = "nightt5879/china-tts-visual-novel-benchmark"
$sqlFile = Join-Path (Split-Path $PSScriptRoot -Parent) "community\supabase.sql"

Write-Host "视觉小说 TTS 社区累计投票配置" -ForegroundColor Cyan
Write-Host ""
Write-Host "请先在 Supabase SQL Editor 运行这个文件：" -ForegroundColor Yellow
Write-Host $sqlFile
Write-Host ""
Write-Host "如果还没有项目，浏览器将打开 Supabase 项目页。" -ForegroundColor Gray
Start-Process "https://supabase.com/dashboard/projects"
Read-Host "完成建项目并运行 SQL 后，按回车继续"

gh auth status | Out-Null
$url = (Read-Host "粘贴 Project URL（https://xxxx.supabase.co）").Trim().TrimEnd("/")
$secureKey = Read-Host "粘贴 Publishable Key（输入会隐藏）" -AsSecureString
$key = [System.Net.NetworkCredential]::new("", $secureKey).Password.Trim()

if (-not $url.StartsWith("https://")) { throw "Project URL 必须使用 https://" }
if (-not $key.StartsWith("sb_publishable_")) { throw "必须使用 sb_publishable_ 开头的 Publishable Key，不能使用 Secret Key。" }

$url | gh secret set SUPABASE_URL --repo $repo
$key | gh secret set SUPABASE_PUBLISHABLE_KEY --repo $repo
gh workflow run pages.yml --repo $repo

Write-Host ""
Write-Host "配置已保存，并已触发 GitHub Pages 部署。" -ForegroundColor Green
Write-Host "在线页面：https://nightt5879.github.io/china-tts-visual-novel-benchmark/"
