<#
  Turns the paintings in ClaudeAssets/art_v4 (see IMAGE_AGENT_2.md) into
  game-ready files in public/assets/v4: the Wreckers, their weapons, the
  commander's visit, Barrow on the wing and the hollow wreck.

  A painting that isn't there yet gets a stand-in made from older art, so the
  game always runs. Run it again when new paintings arrive.

  Usage:  powershell -ExecutionPolicy Bypass -File tools/process-art-v4.ps1 [-Source <dir>]
#>
param(
  [string]$Source = (Join-Path $PSScriptRoot '..\..\art_v4'),
  [string]$Suits = (Join-Path $PSScriptRoot '..\..\art_v2'),
  [string]$Hangar = (Join-Path $PSScriptRoot '..\..\art_v3'),
  [string]$Game = (Join-Path $PSScriptRoot '..\public\assets\v2'),
  [string]$Dest = (Join-Path $PSScriptRoot '..\public\assets\v4')
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'art-lib.ps1')
New-Item -ItemType Directory -Force $Dest | Out-Null

$waiting = @()
function Test-Art([string]$name) {
  if (Test-Path (Join-Path $Source "$name.png")) { return $true }
  $script:waiting += $name
  return $false
}

# A cutout, whatever background it was delivered on.
function Open-Cutout([string]$name) {
  $b = Open-Art $name
  if ($b.GetPixel(2, 2).A -gt 250) { [ArtOps3]::KeyMagenta($b) }
  return $b
}

# ------------------------------------------------------------ stand-ins

$glow = [System.Drawing.Color]::FromArgb(255, 200, 240, 60)
$dark = [System.Drawing.Color]::FromArgb(255, 18, 14, 12)
$rust = [System.Drawing.Color]::FromArgb(255, 112, 76, 54)
$steel = [System.Drawing.Color]::FromArgb(255, 128, 122, 116)

# Older pieces, turned and put together. Each: file, x, y, size, degrees.
function Add-Parts($g, [object[]]$parts) {
  foreach ($p in $parts) {
    $img = Open-Art $p[0] $Game
    $was = $g.Transform
    $g.TranslateTransform($p[1], $p[2]); $g.RotateTransform($p[4])
    $g.DrawImage($img, [single](-$p[3] / 2), [single](-$p[3] / 2), [single]$p[3], [single]$p[3])
    $g.Transform = $was
    $img.Dispose()
  }
}

function Add-Shape($g, [double[]]$xy, $fill, [double]$line = 5) {
  $pts = for ($i = 0; $i -lt $xy.Length; $i += 2) { New-Object System.Drawing.PointF $xy[$i], $xy[$i + 1] }
  $brush = New-Object System.Drawing.SolidBrush $fill
  $pen = New-Object System.Drawing.Pen $dark, $line
  $pen.LineJoin = 'Round'
  $g.FillPolygon($brush, [System.Drawing.PointF[]]$pts); $g.DrawPolygon($pen, [System.Drawing.PointF[]]$pts)
  $brush.Dispose(); $pen.Dispose()
}

function Add-Light($g, [double]$x, [double]$y, [double]$r) {
  $halo = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(110, $glow))
  $core = New-Object System.Drawing.SolidBrush $glow
  $g.FillEllipse($halo, [single]($x - $r * 1.6), [single]($y - $r * 1.6), [single]($r * 3.2), [single]($r * 3.2))
  $g.FillEllipse($core, [single]($x - $r), [single]($y - $r), [single]($r * 2), [single]($r * 2))
  $halo.Dispose(); $core.Dispose()
}

function Add-Saw($g, [double]$x, [double]$y, [double]$r) {
  $xy = @()
  for ($i = 0; $i -lt 28; $i++) {
    $a = $i / 28 * 2 * [Math]::PI + $(if ($i % 2) { 0.1 } else { 0 })
    $k = if ($i % 2) { $r * 0.78 } else { $r }
    $xy += $x + [Math]::Cos($a) * $k; $xy += $y + [Math]::Sin($a) * $k
  }
  Add-Shape $g $xy $steel ([Math]::Max(3, $r * 0.07))
  $hub = New-Object System.Drawing.SolidBrush $rust
  $g.FillEllipse($hub, [single]($x - $r * 0.36), [single]($y - $r * 0.36), [single]($r * 0.72), [single]($r * 0.72))
  $hub.Dispose()
  Add-Light $g $x $y ($r * 0.13)
}

function Add-Hook($g, [double]$x, [double]$y, [double]$s) {
  foreach ($side in -1, 1) {
    Add-Shape $g @($x, ($y + $s * 0.35), ($x + $side * $s * 0.5), ($y + $s * 0.05), ($x + $side * $s * 0.42), ($y - $s * 0.45), ($x + $side * $s * 0.3), ($y - $s * 0.05), $x, ($y + $s * 0.12)) $steel 4
  }
  Add-Shape $g @(($x - $s * 0.1), ($y + $s * 0.5), ($x - $s * 0.08), ($y - $s * 0.2), $x, ($y - $s * 0.52), ($x + $s * 0.08), ($y - $s * 0.2), ($x + $s * 0.1), ($y + $s * 0.5)) $rust 4
}

function Save-StandIn([string]$file, [int]$size, [scriptblock]$draw) {
  $b, $g = New-Canvas 320 320
  $g.SmoothingMode = 'AntiAlias'
  & $draw $g
  $g.Dispose()
  [ArtOps3]::Rust($b)
  Save-Pieces $b 1 1 $size $file
  $b.Dispose()
}

$standIns = @{
  wrecker_ripper = { param($g)
    Add-Parts $g @(, @('yard_2', 140, 205, 200, 90)); Add-Parts $g @(, @('yard_1', 132, 95, 100, 90))
    Add-Shape $g @(160, 120, 215, 85, 224, 100, 168, 142) $rust; Add-Saw $g 238 78 56 }
  wrecker_hookjaw = { param($g)
    Add-Parts $g @(@('yard_2', 85, 225, 150, 90), @('yard_2', 235, 215, 180, 90), @('well', 160, 165, 170, 0)); Add-Hook $g 160 60 105 }
  wrecker_magpie = { param($g)
    Add-Parts $g @(@('yard_2', 115, 245, 110, 90), @('yard_2', 160, 255, 120, 90), @('yard_2', 205, 245, 110, 90), @('yard_3', 125, 140, 170, 80), @('yard_3', 200, 140, 170, 100), @('fuel', 160, 150, 90, 90))
    Add-Shape $g @(110, 70, 90, 20, 120, 38, 128, 78) $steel; Add-Shape $g @(210, 70, 232, 14, 202, 34, 192, 78) $steel; Add-Light $g 160 95 9 }
  wrecker_slinger = { param($g)
    $pen = New-Object System.Drawing.Pen $dark, 66; $g.DrawArc($pen, 65, 50, 190, 190, 335, 230); $pen.Dispose()
    $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 150, 88, 50)), 52; $g.DrawArc($pen, 65, 50, 190, 190, 335, 230); $pen.Dispose()
    Add-Parts $g @(@('yard_1', 110, 230, 130, 20), @('yard_2', 205, 240, 130, 90)); Add-Light $g 70 100 14; Add-Light $g 250 100 14 }
  wrecker_welder = { param($g)
    Add-Parts $g @(@('yard_3', 80, 95, 190, 95), @('yard_1', 150, 190, 230, 90), @('fuel', 245, 185, 130, 90), @('turret', 150, 195, 90, 0)); Add-Light $g 78 22 14 }
  wrecker_crusher = { param($g)
    Add-Parts $g @(@('yard_2', 70, 270, 95, 90), @('yard_2', 130, 280, 110, 90), @('yard_2', 200, 278, 120, 90), @('yard_2', 258, 268, 90, 90), @('yard_1', 90, 190, 170, 90), @('yard_1', 230, 190, 170, 80), @('turret', 160, 200, 150, 0), @('yard_1', 160, 215, 120, 0))
    Add-Shape $g @(22, 60, 150, 14, 156, 40, 146, 60, 157, 80, 146, 100, 156, 122, 40, 150) $rust 7; Add-Shape $g @(298, 66, 166, 14, 160, 40, 170, 60, 159, 80, 170, 100, 160, 122, 282, 150) $steel 7; Add-Light $g 158 126 7 }
  wrecker_crusher_open = { param($g)
    Add-Parts $g @(@('yard_2', 70, 270, 95, 90), @('yard_2', 130, 280, 110, 90), @('yard_2', 200, 278, 120, 90), @('yard_2', 258, 268, 90, 90), @('yard_1', 90, 190, 170, 90), @('yard_1', 230, 190, 170, 80), @('turret', 160, 200, 150, 0), @('yard_1', 160, 215, 120, 0))
    Add-Light $g 160 112 34
    Add-Shape $g @(8, 60, 66, 14, 92, 36, 78, 60, 98, 80, 86, 104, 104, 128, 40, 150) $rust 7; Add-Shape $g @(312, 66, 254, 14, 228, 36, 242, 60, 222, 80, 234, 104, 216, 128, 282, 150) $steel 7 }
}

Write-Host 'Wreckers'
foreach ($name in 'wrecker_ripper', 'wrecker_hookjaw', 'wrecker_magpie', 'wrecker_slinger', 'wrecker_welder', 'wrecker_crusher', 'wrecker_crusher_open') {
  $size = if ($name -like '*crusher*') { 512 } else { 256 }
  if (Test-Art $name) { $b = Open-Cutout $name; Save-Pieces $b 1 1 $size "$name.png"; $b.Dispose() }
  else { Save-StandIn "$name.png" $size $standIns[$name] }
}
if (Test-Art 'wrecker_weapons') {
  $b = Open-Cutout 'wrecker_weapons'; $half = [int]($b.Width / 2)
  foreach ($i in 0, 1) {
    $one = $b.Clone((New-Object System.Drawing.Rectangle ($i * $half), 0, $half, $b.Height), $argb)
    Save-Pieces $one 1 1 128 @('wrecker_saw.png', 'wrecker_hook.png')[$i]; $one.Dispose()
  }
  $b.Dispose()
} else {
  Save-StandIn 'wrecker_saw.png' 128 { param($g) Add-Saw $g 160 160 140 }
  Save-StandIn 'wrecker_hook.png' 128 { param($g) Add-Hook $g 160 160 260 }
}

Write-Host 'Hangar'
if (Test-Art 'voss_hangar') { $b = Open-Art 'voss_hangar'; Save-Whole $b 1536 1024 'voss_hangar.jpg'; $b.Dispose() }
else {
  $b, $g = New-Canvas 1536 1024 $true
  $hall = Open-Art 'hangar_pads' $Hangar; Draw-Part $g $hall @(0, 0, 1536, 1024) @(0, 0, $hall.Width, $hall.Height); $hall.Dispose()
  $shade = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(110, 8, 4, 20)); $g.FillRectangle($shade, 0, 0, 1536, 1024); $shade.Dispose()
  $s = Open-Art 'suit_barrow' $Suits; Draw-Part $g $s @(130, 290, 652, 869) @(0, 0, $s.Width, $s.Height); $s.Dispose()
  $s = Open-Art 'suit_voss' $Suits; Draw-Part $g $s @(500, 150, 869, 1158) @(0, 0, $s.Width, $s.Height); $s.Dispose()
  $g.Dispose(); Save-Bitmap $b 'voss_hangar.jpg'; $b.Dispose()
}
if (Test-Art 'voss_beads') { $b = Open-Art 'voss_beads'; Save-Whole $b 1536 1024 'voss_beads.jpg'; $b.Dispose() }
else {
  $s = Open-Art 'suit_voss_portrait' $Suits; $b, $g = New-Canvas 1536 1024 $true
  Draw-Part $g $s @(0, 0, 1536, 1024) @(345, 780, 710, 473); $s.Dispose()
  $g.Dispose(); Save-Bitmap $b 'voss_beads.jpg'; $b.Dispose()
}
if (Test-Art 'barrow_wing') { $b = Open-Art 'barrow_wing' } else { $b = Open-Art 'barrow_bill' $Hangar }
Save-Whole $b 1536 1024 'barrow_wing.jpg'; $b.Dispose()

Write-Host 'Hollow wreck'
foreach ($i in 1, 2) {
  if (Test-Art "wreck_rib_$i") { $b = Open-Cutout "wreck_rib_$i"; Save-Pieces $b 1 1 768 "wreck_rib_$i.png"; $b.Dispose(); continue }
  $b, $g = New-Canvas 1024 1024
  for ($k = 0; $k -lt 11; $k++) {
    if ($i -eq 2 -and $k -in 9, 10) { continue }
    $a = $k / 11 * 2 * [Math]::PI
    Add-Parts $g @(, @($(if (($k + $i) % 4) { 'yard_3' } else { 'yard_1' }), (512 + [Math]::Cos($a) * 400), (512 + [Math]::Sin($a) * 400), 265, ($a * 180 / [Math]::PI + 90 + ($k * 37 % 24) - 12)))
  }
  $g.Dispose(); Save-Pieces $b 1 1 768 "wreck_rib_$i.png"; $b.Dispose()
}
if (Test-Art 'wreck_mouth') { $b = Open-Cutout 'wreck_mouth'; Save-Trimmed $b 960 'wreck_mouth.png'; $b.Dispose() }
else {
  $b, $g = New-Canvas 1536 1024
  foreach ($ring in @(@(360, 380, 13), @(560, 300, 15))) {
    for ($k = 0; $k -lt $ring[2]; $k++) {
      $a = $k / $ring[2] * 2 * [Math]::PI + $ring[0]
      $wide = if ($ring[0] -gt 400) { 1.05 } else { 1 }
      Add-Parts $g @(, @("titan_$($k % 5)", (768 + [Math]::Cos($a) * $ring[0] * $wide), (512 + [Math]::Sin($a) * [Math]::Min(370, $ring[0])), $ring[1], ($k * 77)))
    }
  }
  $g.Dispose(); Save-Trimmed $b 960 'wreck_mouth.png'; $b.Dispose()
}

if ($waiting.Count) { Write-Host ('Stand-ins used for: ' + ($waiting -join ', ')) } else { Write-Host 'All paintings are in.' }
