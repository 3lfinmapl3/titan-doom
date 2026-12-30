<#
  Turns the paintings in ClaudeAssets/art_v7 into game-ready files in
  public/assets/v7: Barrow and the Commander in several poses, the places they
  stand in, and what is left of Sable's ship.

  The poses keep their whole canvas and stand on the same line, so changing
  from one to the next doesn't make anybody jump.

  Usage:  powershell -ExecutionPolicy Bypass -File tools/process-art-v7.ps1 [-Source <dir>]
#>
param(
  [string]$Source = (Join-Path $PSScriptRoot '..\..\art_v7'),
  [string]$Dest = (Join-Path $PSScriptRoot '..\public\assets\v7')
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'art-lib.ps1')
New-Item -ItemType Directory -Force $Dest | Out-Null

# Where the soles stand in the painting, and where they stand in the game (of 840).
$SOLE = 800
$poses = [ordered]@{
  barrow_relaxed = 1448; barrow_crossed = 1473; barrow_confused = 1452; barrow_laughing = 1469
  barrow_pointing = 1458; barrow_shrug = 1442; barrow_sad = 1478; barrow_kick = 1450
  voss_at_ease = 1446; voss_order = 1450; voss_bowed = 1448; voss_map = 1448
}
Write-Host 'Poses'
foreach ($name in $poses.Keys) {
  $b = Open-Art $name
  $k = 560 / $b.Width
  $out, $g = New-Canvas 560 840
  Draw-Part $g $b @(0, ($SOLE - $poses[$name] * $k), 560, ($b.Height * $k)) @(0, 0, $b.Width, $b.Height)
  $g.Dispose(); Save-Bitmap $out "$name.png"; $out.Dispose(); $b.Dispose()
}
Write-Host 'Scenes'
foreach ($name in 'deck_window', 'hammer_pads_empty', 'sable_pad') { $b = Open-Art $name; Save-Whole $b 1536 1024 "$name.jpg"; $b.Dispose() }
Write-Host 'Cutouts'
$b = Open-Art 'sable_nose_top'; Save-Trimmed $b 300 'sable_nose.png'; $b.Dispose()
