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
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class ArtOps3 {
  static byte[] Read(Bitmap b, out BitmapData d) {
    d = b.LockBits(new Rectangle(0, 0, b.Width, b.Height), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
    var px = new byte[d.Stride * b.Height];
    Marshal.Copy(d.Scan0, px, 0, px.Length);
    return px;
  }

  /** Makes a flat green background transparent and takes the green tinge off the edges. */
  public static void KeyGreen(Bitmap b) {
    BitmapData d; var px = Read(b, out d);
    for (int i = 0; i < px.Length; i += 4) {
      int bl = px[i], g = px[i + 1], r = px[i + 2];
      int other = Math.Max(r, bl), extra = g - other;
      if (extra <= 12) continue;
      double k = Math.Min(1.0, (extra - 12) / 150.0);
      px[i + 3] = (byte)(px[i + 3] * (1 - k));
      px[i + 1] = (byte)other;
    }
    Marshal.Copy(px, 0, d.Scan0, px.Length);
    b.UnlockBits(d);
  }

  /** Pulls an almost black background down to real black, so adding it to a scene adds nothing. */
  public static void Blacken(Bitmap b, int floor) {
    BitmapData d; var px = Read(b, out d);
    for (int i = 0; i < px.Length; i += 4) {
      int top = Math.Max(px[i], Math.Max(px[i + 1], px[i + 2]));
      double k = top <= floor ? 0 : Math.Min(1.0, (top - floor) / (double)(floor * 2));
      for (int c = 0; c < 3; c++) px[i + c] = (byte)(px[i + c] * k);
    }
    Marshal.Copy(px, 0, d.Scan0, px.Length);
    b.UnlockBits(d);
  }

  /** Grey smoke on black becomes white smoke of that thickness on nothing. */
  public static void LightToAlpha(Bitmap b, int floor, double gain) {
    BitmapData d; var px = Read(b, out d);
    for (int i = 0; i < px.Length; i += 4) {
      int top = Math.Max(px[i], Math.Max(px[i + 1], px[i + 2]));
      px[i + 3] = (byte)Math.Max(0, Math.Min(255, (top - floor) * gain));
      px[i] = px[i + 1] = px[i + 2] = 255;
    }
    Marshal.Copy(px, 0, d.Scan0, px.Length);
    b.UnlockBits(d);
  }

  /** Bounding box, inside the rectangle, of pixels with alpha above the threshold. */
  public static int[] Bounds(Bitmap b, int x0, int y0, int w, int h, int alpha) {
    BitmapData d; var px = Read(b, out d);
    int minX = x0 + w, minY = y0 + h, maxX = -1, maxY = -1;
    for (int y = y0; y < y0 + h; y++)
      for (int x = x0; x < x0 + w; x++)
        if (px[y * d.Stride + x * 4 + 3] > alpha) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
    b.UnlockBits(d);
    return new int[] { minX, minY, maxX - minX + 1, maxY - minY + 1 };
  }
}
'@


$argb = [System.Drawing.Imaging.PixelFormat]::Format32bppArgb

function Open-Art([string]$name, [string]$from = $Source) {
  $img = [System.Drawing.Image]::FromFile((Join-Path $from "$name.png"))
  $bmp = New-Object System.Drawing.Bitmap $img.Width, $img.Height, $argb
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.DrawImage($img, 0, 0, $img.Width, $img.Height)
  $g.Dispose(); $img.Dispose()
  return $bmp
}

function Save-Bitmap($bmp, [string]$file, [long]$quality = 86) {
  $path = Join-Path $Dest $file
  if ($file.EndsWith('.jpg')) {
    $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
    $params = New-Object System.Drawing.Imaging.EncoderParameters 1
    $params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), $quality
    $bmp.Save($path, $codec, $params)
  } else { $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png) }
  Write-Host ('  {0} {1}x{2} {3:N0} KB' -f $file, $bmp.Width, $bmp.Height, ((Get-Item $path).Length / 1KB))
}

function New-Canvas([int]$w, [int]$h, [bool]$opaque = $false) {
  $format = if ($opaque) { [System.Drawing.Imaging.PixelFormat]::Format24bppRgb } else { $argb }
  $b = New-Object System.Drawing.Bitmap $w, $h, $format
  $g = [System.Drawing.Graphics]::FromImage($b)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
  return $b, $g
}

function Draw-Part($g, $bmp, [double[]]$to, [int[]]$from) {
  $g.DrawImage($bmp, (New-Object System.Drawing.RectangleF $to[0], $to[1], $to[2], $to[3]), (New-Object System.Drawing.RectangleF $from[0], $from[1], $from[2], $from[3]), [System.Drawing.GraphicsUnit]::Pixel)
}

# The whole picture at another size.
function Save-Whole($bmp, [int]$w, [int]$h, [string]$file) {
  $b, $g = New-Canvas $w $h ($file.EndsWith('.jpg'))
  Draw-Part $g $bmp @(0, 0, $w, $h) @(0, 0, $bmp.Width, $bmp.Height)
  $g.Dispose(); Save-Bitmap $b $file; $b.Dispose()
}

# Every piece of a sheet, centred in a cell of its own and as big as the cell allows.
function Save-Pieces($bmp, [int]$cols, [int]$rows, [int]$cell, [string]$file) {
  $b, $g = New-Canvas ($cols * $cell) ($rows * $cell)
  $cw = [int][Math]::Floor($bmp.Width / $cols); $ch = [int][Math]::Floor($bmp.Height / $rows)
  for ($i = 0; $i -lt $cols * $rows; $i++) {
    $cx = $i % $cols; $cy = [int][Math]::Floor($i / $cols)
    $r = [ArtOps3]::Bounds($bmp, $cx * $cw, $cy * $ch, $cw, $ch, 40)
    $k = ($cell - 6) / [Math]::Max($r[2], $r[3])
    Draw-Part $g $bmp @(($cx * $cell + ($cell - $r[2] * $k) / 2), ($cy * $cell + ($cell - $r[3] * $k) / 2), ($r[2] * $k), ($r[3] * $k)) $r
  }
  $g.Dispose(); Save-Bitmap $b $file; $b.Dispose()
}

# Only what is painted, at a given width.
function Save-Trimmed($bmp, [int]$w, [string]$file) {
  $r = [ArtOps3]::Bounds($bmp, 0, 0, $bmp.Width, $bmp.Height, 24)
  $h = [int]($w * $r[3] / $r[2])
  $b, $g = New-Canvas $w $h
  Draw-Part $g $bmp @(0, 0, $w, $h) $r
  $g.Dispose(); Save-Bitmap $b $file; $b.Dispose()
}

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
