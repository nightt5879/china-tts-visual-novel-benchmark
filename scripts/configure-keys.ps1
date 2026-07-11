$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$target = Join-Path $root ".env.local"

$fields = @(
  @{ Name="MINIMAX_API_KEY"; Label="MiniMax API Key" },
  @{ Name="MIMO_API_KEY"; Label="Xiaomi MiMo API Key" },
  @{ Name="STEP_API_KEY"; Label="StepFun API Key" },
  @{ Name="VOLCENGINE_API_KEY"; Label="Doubao Voice API Key (new console)" },
  @{ Name="DASHSCOPE_API_KEY"; Label="Alibaba DashScope API Key (shared by CosyVoice and Qwen3)" },
  @{ Name="TENCENT_SECRET_ID"; Label="Tencent Cloud Secret ID" },
  @{ Name="TENCENT_SECRET_KEY"; Label="Tencent Cloud Secret Key" },
  @{ Name="BAIDU_API_KEY"; Label="Baidu API Key" },
  @{ Name="BAIDU_SECRET_KEY"; Label="Baidu Secret Key" },
  @{ Name="IFLYTEK_APP_ID"; Label="iFlytek App ID" },
  @{ Name="IFLYTEK_API_PASSWORD"; Label="iFlytek API Password (x-api-key)" }
)

$existing = @{}
if (Test-Path -LiteralPath $target) {
  foreach ($line in Get-Content -LiteralPath $target) {
    if ($line -match '^([A-Z0-9_]+)=(.*)$') {
      $existing[$Matches[1]] = $Matches[2]
    }
  }
}

function Read-HiddenValue([string]$label, [bool]$hasValue) {
  if ($hasValue) { $suffix = "(press Enter to keep existing value)" }
  else { $suffix = "(press Enter to skip)" }
  $secure = Read-Host ("{0} {1}" -f $label, $suffix) -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

Clear-Host
Write-Host "Chinese TTS Benchmark - Local API Key Setup" -ForegroundColor Cyan
Write-Host "Input is hidden. Keys are saved only to the git-ignored .env.local file." -ForegroundColor DarkGray
Write-Host "You may skip providers and run this setup again later.`n"

foreach ($field in $fields) {
  $old = [string]$existing[$field.Name]
  $new = Read-HiddenValue $field.Label (-not [string]::IsNullOrWhiteSpace($old))
  if (-not [string]::IsNullOrWhiteSpace($new)) {
    $existing[$field.Name] = $new
  } elseif (-not $existing.ContainsKey($field.Name)) {
    $existing[$field.Name] = ""
  }
}

$lines = @("# Generated locally. Never send this file or include it in a delivery package.")
foreach ($field in $fields) {
  $lines += ("{0}={1}" -f $field.Name, [string]$existing[$field.Name])
}
[IO.File]::WriteAllLines($target, $lines, (New-Object Text.UTF8Encoding($false)))

Write-Host "`nSaved successfully: .env.local" -ForegroundColor Green
Write-Host "Configured credentials:" -ForegroundColor Cyan
foreach ($field in $fields) {
  if (-not [string]::IsNullOrWhiteSpace([string]$existing[$field.Name])) {
    Write-Host ("  [OK] {0}" -f $field.Label)
  }
}
Write-Host "`nYou can now double-click the MiniMax generation CMD." -ForegroundColor Yellow
