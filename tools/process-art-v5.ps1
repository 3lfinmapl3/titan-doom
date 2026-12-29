<#
  Turns the paintings in ClaudeAssets/art_v5 into game-ready files in
  public/assets/v5: Barrow with the drill, and Barrow standing. The damaged
  Falcon goes on the 3D model: tools/process-ships-3d.ps1.

  Usage:  powershell -ExecutionPolicy Bypass -File tools/process-art-v5.ps1 [-Source <dir>]
#>
param(
  [string]$Source = (Join-Path $PSScriptRoot '..\..\art_v5'),
  [string]$Dest = (Join-Path $PSScriptRoot '..\public\assets\v5')
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'art-lib.ps1')
New-Item -ItemType Directory -Force $Dest | Out-Null
foreach ($name in 'barrow_drill', 'barrow_standing') {
  $b = Open-Art $name; Save-Whole $b 1536 1024 "$name.jpg"; $b.Dispose()
}
