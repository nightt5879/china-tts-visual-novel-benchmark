param(
  [string]$ConfigText = "",
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$repo = "nightt5879/china-tts-visual-novel-benchmark"

Write-Host "Community voting configuration" -ForegroundColor Cyan
Write-Host ""

if ([string]::IsNullOrWhiteSpace($ConfigText)) {
  try { $ConfigText = Get-Clipboard -Raw -ErrorAction Stop } catch { $ConfigText = "" }
}

$urlMatch = [regex]::Match($ConfigText, 'https://[a-z0-9-]+\.supabase\.co', 'IgnoreCase')
$keyMatch = [regex]::Match($ConfigText, 'sb_publishable_[A-Za-z0-9_-]+')

if ($urlMatch.Success -and $keyMatch.Success) {
  $url = $urlMatch.Value.TrimEnd("/")
  $key = $keyMatch.Value
  Write-Host "Detected Project URL and Publishable Key from the clipboard." -ForegroundColor Green
} else {
  Write-Host "The clipboard does not contain both Supabase values." -ForegroundColor Yellow
  $url = (Read-Host "Paste Project URL (https://xxxx.supabase.co)").Trim().TrimEnd("/")
  $secureKey = Read-Host "Paste Publishable Key (input is hidden)" -AsSecureString
  $key = [System.Net.NetworkCredential]::new("", $secureKey).Password.Trim()
}

$uri = $null
if (-not [System.Uri]::TryCreate($url, [System.UriKind]::Absolute, [ref]$uri) -or $uri.Scheme -ne "https") {
  throw "Project URL must be a valid HTTPS URL."
}
if (-not $key.StartsWith("sb_publishable_")) {
  throw "Use the sb_publishable_ key. Never use sb_secret_ or service_role."
}

Write-Host "Project: $($uri.Host)"
Write-Host "Key: sb_publishable_...$($key.Substring([Math]::Max(0, $key.Length - 4)))"

if ($DryRun) {
  Write-Host "Dry-run validation passed." -ForegroundColor Green
  exit 0
}

gh auth status | Out-Null
if ($LASTEXITCODE -ne 0) { throw "GitHub CLI is not authenticated. Run: gh auth login" }

$localEnv = Join-Path $root ".community.local.env"
$localLines = @(
  "SUPABASE_URL=$url",
  "SUPABASE_PUBLISHABLE_KEY=$key"
)
[System.IO.File]::WriteAllLines($localEnv, $localLines, [System.Text.UTF8Encoding]::new($false))

$env:SUPABASE_URL = $url
$env:SUPABASE_PUBLISHABLE_KEY = $key
node (Join-Path $PSScriptRoot "write-community-config.mjs")
if ($LASTEXITCODE -ne 0) { throw "Could not write the local browser config." }

$url | gh secret set SUPABASE_URL --repo $repo
if ($LASTEXITCODE -ne 0) { throw "Could not save SUPABASE_URL to GitHub." }
$key | gh secret set SUPABASE_PUBLISHABLE_KEY --repo $repo
if ($LASTEXITCODE -ne 0) { throw "Could not save SUPABASE_PUBLISHABLE_KEY to GitHub." }
gh workflow run pages.yml --repo $repo
if ($LASTEXITCODE -ne 0) { throw "Could not start the GitHub Pages deployment." }

Write-Host ""
Write-Host "Local config written and GitHub Pages deployment started." -ForegroundColor Green
Write-Host "https://nightt5879.github.io/china-tts-visual-novel-benchmark/"
