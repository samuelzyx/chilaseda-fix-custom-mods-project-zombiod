param(
    [string]$LogsRoot = (Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'Logs'),
    [string]$OutputRoot = (Join-Path (Split-Path -Parent $PSScriptRoot) 'DebugLogs')
)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $LogsRoot -PathType Container)) {
    throw "DebugLog archive directory not found: $LogsRoot"
}
New-Item -ItemType Directory -Path $OutputRoot -Force | Out-Null

$patterns = @(
    'ChilaSeda_GooseAvatarPreview',
    'ChilaSeda_ViewpointGooseModel',
    'ChilaSeda_ViewpointBatteryCharger3D',
    'BatteryCharger3DModel',
    'ChilaSeda_ViewpointBatteryCharger',
    'ChilaSeda_ViewpointTentMenus',
    'ChilaSeda_ViewpointCampfireMenus',
    'resource-pack-missing-or-inactive',
    'Skipped world-object menu fetch',
    'ChilaSeda Error Logs.*Loaded'
)
$regex = $patterns -join '|'
$destination = Join-Path $OutputRoot 'Viewpoint_trace_extract.txt'
$header = @(
    "Extracted: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss zzz')",
    "Source root: $LogsRoot",
    'Scope: goose model, charger model/context menu, tent and campfire context menus',
    ''
)
Set-Content -LiteralPath $destination -Value $header -Encoding utf8
$rg = Get-Command rg -ErrorAction Stop
$lines = & $rg.Source -n -i --no-heading $regex $LogsRoot
if ($LASTEXITCODE -gt 1) { throw "rg failed with exit code $LASTEXITCODE" }
if ($lines) { Add-Content -LiteralPath $destination -Value $lines -Encoding utf8 }
Write-Output "Extracted $($lines.Count) matching diagnostic lines to $destination"
