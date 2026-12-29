<#
  Turns the paintings in ClaudeAssets/art_v3 into game-ready files in
  public/assets/v3: explosion and wreckage sheets, the buy button, the badge,
  and the pictures of ACT I, mission 2. Uses only .NET's System.Drawing.

  Usage:  powershell -ExecutionPolicy Bypass -File tools/process-art-v3.ps1 [-Source <dir>]
#>
param(
  [string]$Source = (Join-Path $PSScriptRoot '..\..\art_v3'),
  [string]$Suits = (Join-Path $PSScriptRoot '..\..\art_v2'),
  [string]$Dest = (Join-Path $PSScriptRoot '..\public\assets\v3')
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'art-lib.ps1')

New-Item -ItemType Directory -Force $Dest | Out-Null

Write-Host 'Explosions'
$b = Open-Art 'fx_fire'; [ArtOps3]::Blacken($b, 14); Save-Whole $b 768 768 'fx_fire.jpg'; $b.Dispose()
$b = Open-Art 'fx_smoke'; [ArtOps3]::LightToAlpha($b, 14, 1.35); Save-Whole $b 512 512 'fx_smoke.png'; $b.Dispose()
$b = Open-Art 'fx_wreck_small'; [ArtOps3]::KeyGreen($b); Save-Pieces $b 4 4 128 'fx_wreck_small.png'; $b.Dispose()
$b = Open-Art 'fx_wreck_big'; Save-Pieces $b 3 3 192 'fx_wreck_big.png'; $b.Dispose()

Write-Host 'Buttons'
$b = Open-Art 'button_buy'; Save-Trimmed $b 600 'button_buy.png'; $b.Dispose()
$b = Open-Art 'badge_alert'; Save-Trimmed $b 128 'badge_alert.png'; $b.Dispose()

Write-Host 'Mission 2'
foreach ($name in 'hangar_pads', 'hangar_window', 'hangar_cup', 'barrow_working', 'barrow_bill') { $b = Open-Art $name; Save-Whole $b 1536 1024 "$name.jpg"; $b.Dispose() }
$b = Open-Art 'helmet_frame'; Save-Whole $b 1152 768 'helmet_frame.png'; $b.Dispose()
$b = Open-Art 'practice_drones'; 
for ($i = 0; $i -lt 3; $i++) {
  $third = [int]($b.Width / 3)
  $one = $b.Clone((New-Object System.Drawing.Rectangle ($i * $third), 0, $third, $b.Height), $argb)
  Save-Pieces $one 1 1 144 "practice_$i.png"
  $one.Dispose()
}
$b.Dispose()
$b = Open-Art 'yard_gate'; Save-Trimmed $b 512 'yard_gate.png'; $b.Dispose()
$b = Open-Art 'signal_wreck'; Save-Trimmed $b 220 'signal_wreck.png'; $b.Dispose()
$b = Open-Art 'suit_barrow_portrait' $Suits; Save-Whole $b 640 640 'portrait_barrow.jpg'; $b.Dispose()
Write-Host 'Done.'
