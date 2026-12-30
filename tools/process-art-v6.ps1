<#
  Turns the paintings in ClaudeAssets/art_v6 into game-ready files in
  public/assets/v6: the Commander's deck, the gallery, the Hammer made of scrap
  and everything of mission 3.

  Usage:  powershell -ExecutionPolicy Bypass -File tools/process-art-v6.ps1 [-Source <dir>]
#>
param(
  [string]$Source = (Join-Path $PSScriptRoot '..\..\art_v6'),
  [string]$Dest = (Join-Path $PSScriptRoot '..\public\assets\v6')
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'art-lib.ps1')
New-Item -ItemType Directory -Force $Dest | Out-Null

Write-Host 'Scenes'
foreach ($name in 'barrow_upright', 'deck_hub', 'deck_barrow', 'deck_table', 'deck_ship', 'deck_wall', 'deck_recorder',
  'gallery_hub', 'gallery_glass', 'gallery_gate', 'gallery_little', 'sable_seat', 'sable_buckle') {
  $b = Open-Art $name; Save-Whole $b 1536 1024 "$name.jpg"; $b.Dispose()
}
Write-Host 'Portraits'
foreach ($name in 'watch', 'hauler', 'little') { $b = Open-Art "${name}_portrait"; Save-Whole $b 512 512 "portrait_$name.jpg"; $b.Dispose() }
Write-Host 'Cutouts'
foreach ($cut in @(@('ship_hammer_scrap', 256), @('wrecker_trophy', 512), @('sable_tail', 384), @('lamp_violet', 384))) {
  $b = Open-Art $cut[0]; Save-Pieces $b 1 1 $cut[1] "$($cut[0]).png"; $b.Dispose()
}
$b = Open-Art 'sable_pass'; Save-Trimmed $b 1200 'sable_pass.png'; $b.Dispose()
