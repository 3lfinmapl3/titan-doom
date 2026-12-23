<#
  Turns the raw paintings in ClaudeAssets/art_v1 into game-ready files in
  public/assets/v1. Uses only .NET's System.Drawing (no downloads).

  - Sprites: clears the generator's sparkle watermark from the corner,
    crops to the painted area, pads to a square and resizes.
  - Backgrounds: crops the watermark strip off the bottom and saves JPEG.
  - Menu layers, doors and logo: resized to sensible sizes.

  Usage:  powershell -ExecutionPolicy Bypass -File tools/process-art.ps1 [-Source <dir>]
#>
param(
  [string]$Source = (Join-Path $PSScriptRoot '..\..\art_v1'),
  [string]$Dest = (Join-Path $PSScriptRoot '..\public\assets\v1')
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class ArtOps {
  static byte[] Read(Bitmap b, out BitmapData d) {
    d = b.LockBits(new Rectangle(0, 0, b.Width, b.Height), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
    var px = new byte[d.Stride * b.Height];
    Marshal.Copy(d.Scan0, px, 0, px.Length);
    return px;
  }
  static void Write(Bitmap b, BitmapData d, byte[] px) {
    Marshal.Copy(px, 0, d.Scan0, px.Length);
    b.UnlockBits(d);
  }

  /** Makes every pixel inside the rectangle fully transparent. */
  public static void Clear(Bitmap b, int x0, int y0, int x1, int y1) {
    BitmapData d; var px = Read(b, out d);
    for (int y = Math.Max(0, y0); y < Math.Min(b.Height, y1); y++)
      for (int x = Math.Max(0, x0); x < Math.Min(b.Width, x1); x++) px[y * d.Stride + x * 4 + 3] = 0;
    Write(b, d, px);
  }

  /** Covers a rectangle with the mirror image from the other side, feathering its edge. */
  public static void MirrorPatch(Bitmap b, int x0, int y0, int x1, int y1, int feather) {
    BitmapData d; var px = Read(b, out d);
    for (int y = y0; y < y1; y++)
      for (int x = x0; x < x1; x++) {
        int edge = Math.Min(Math.Min(x - x0, x1 - 1 - x), Math.Min(y - y0, y1 - 1 - y));
        double k = Math.Min(1.0, (edge + 1) / (double)feather);
        int to = y * d.Stride + x * 4, from = y * d.Stride + (b.Width - 1 - x) * 4;
        for (int c = 0; c < 3; c++) px[to + c] = (byte)(px[to + c] * (1 - k) + px[from + c] * k);
      }
    Write(b, d, px);
  }

  /** Bounding box of pixels with alpha above the threshold: x, y, w, h. */
  public static int[] Bounds(Bitmap b, int alpha) {
    BitmapData d; var px = Read(b, out d);
    int minX = b.Width, minY = b.Height, maxX = -1, maxY = -1;
    for (int y = 0; y < b.Height; y++)
      for (int x = 0; x < b.Width; x++)
        if (px[y * d.Stride + x * 4 + 3] > alpha) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
    b.UnlockBits(d);
    if (maxX < 0) return new int[] { 0, 0, b.Width, b.Height };
    return new int[] { minX, minY, maxX - minX + 1, maxY - minY + 1 };
  }

  /**
   * Topmost row of the sparkle watermark: light, colourless pixels inside the
   * bottom-right search box. Returns -1 if none found.
   */
  public static int SparkleTop(Bitmap b, int boxW, int boxH) {
    BitmapData d; var px = Read(b, out d);
    int top = -1;
    for (int y = b.Height - boxH; y < b.Height && top < 0; y++) {
      int hits = 0;
      for (int x = b.Width - boxW; x < b.Width; x++) {
        int i = y * d.Stride + x * 4;
        int bl = px[i], g = px[i + 1], r = px[i + 2];
        int mx = Math.Max(r, Math.Max(g, bl)), mn = Math.Min(r, Math.Min(g, bl));
        if (mx > 110 && mx - mn < 18) hits++;
      }
      if (hits >= 3) top = y;
    }
    b.UnlockBits(d);
    return top;
  }
}
'@

function Save-Resized([System.Drawing.Image]$img, [System.Drawing.Rectangle]$src, [int]$w, [int]$h, [string]$path, [string]$kind) {
  $out = New-Object System.Drawing.Bitmap $w, $h, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($out)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.DrawImage($img, (New-Object System.Drawing.Rectangle 0, 0, $w, $h), $src, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose()
  if ($kind -eq 'jpg') {
    $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
    $params = New-Object System.Drawing.Imaging.EncoderParameters 1
    $params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), 86L
    $flat = New-Object System.Drawing.Bitmap $w, $h, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $fg = [System.Drawing.Graphics]::FromImage($flat)
    $fg.Clear([System.Drawing.Color]::FromArgb(255, 5, 6, 15))
    $fg.DrawImage($out, 0, 0, $w, $h)
    $fg.Dispose()
    $flat.Save($path, $codec, $params)
    $flat.Dispose()
  } else {
    $out.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  }
  $out.Dispose()
  Write-Host ('  {0} {1}x{2}' -f (Split-Path $path -Leaf), $w, $h)
}

function Open-Bitmap([string]$name) {
  $img = [System.Drawing.Image]::FromFile((Join-Path $Source $name))
  $bmp = New-Object System.Drawing.Bitmap $img.Width, $img.Height, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.DrawImage($img, 0, 0, $img.Width, $img.Height)
  $g.Dispose(); $img.Dispose()
  return $bmp
}

# A centred sprite: wipe the corner watermark, crop to the art, pad to a square.
function Convert-Sprite([string]$name, [string]$outName, [int]$size, [double]$pad, [double]$cornerX, [double]$cornerY) {
  $b = Open-Bitmap $name
  if ($cornerX -lt 1) { [ArtOps]::Clear($b, [int]($b.Width * $cornerX), [int]($b.Height * $cornerY), $b.Width, $b.Height) }
  $r = [ArtOps]::Bounds($b, 12)
  $side = [int]([Math]::Max($r[2], $r[3]) * (1 + $pad))
  $src = New-Object System.Drawing.Rectangle ([int]($r[0] + $r[2] / 2 - $side / 2)), ([int]($r[1] + $r[3] / 2 - $side / 2)), $side, $side
  Save-Resized $b $src $size $size (Join-Path $Dest $outName) 'png'
  $b.Dispose()
}

# An opaque backdrop: drop the bottom rows that hold the watermark.
function Convert-Backdrop([string]$name, [string]$outName) {
  $b = Open-Bitmap $name
  $top = [ArtOps]::SparkleTop($b, [int]($b.Width * 0.12), [int]($b.Height * 0.3))
  $h = if ($top -gt 0) { $top - 12 } else { $b.Height }
  Save-Resized $b (New-Object System.Drawing.Rectangle 0, 0, $b.Width, $h) $b.Width $h (Join-Path $Dest $outName) 'jpg'
  $b.Dispose()
}

# A UI frame: wipe the corner watermark, crop to the art, keep its aspect.
function Convert-Panel([string]$name, [string]$outName, [int]$width, [double]$cornerX = 0.85, [double]$cornerY = 0.8) {
  $b = Open-Bitmap $name
  [ArtOps]::Clear($b, [int]($b.Width * $cornerX), [int]($b.Height * $cornerY), $b.Width, $b.Height)
  $r = [ArtOps]::Bounds($b, 12)
  $h = [int]($r[3] * $width / $r[2])
  Save-Resized $b (New-Object System.Drawing.Rectangle $r[0], $r[1], $r[2], $r[3]) $width $h (Join-Path $Dest $outName) 'png'
  $b.Dispose()
}

function Convert-Plain([string]$name, [string]$outName, [int]$width, [string]$kind) {
  $b = Open-Bitmap $name
  $h = [int]($b.Height * $width / $b.Width)
  Save-Resized $b (New-Object System.Drawing.Rectangle 0, 0, $b.Width, $b.Height) $width $h (Join-Path $Dest $outName) $kind
  $b.Dispose()
}

# The console wall: two watermarks sit on the art itself, so patch them from the mirrored side.
function Convert-Console([string]$name, [string]$outName, [int]$height) {
  $b = Open-Bitmap $name
  $w = $b.Width; $h = $b.Height
  [ArtOps]::MirrorPatch($b, [int]($w * 0.895), [int]($h * 0.75), [int]($w * 0.945), [int]($h * 0.875), 14)
  [ArtOps]::MirrorPatch($b, [int]($w * 0.94), [int]($h * 0.855), [int]($w * 0.985), [int]($h * 0.965), 10)
  Save-Resized $b (New-Object System.Drawing.Rectangle 0, 0, $w, $h) ([int]($w * $height / $h)) $height (Join-Path $Dest $outName) 'jpg'
  $b.Dispose()
}

New-Item -ItemType Directory -Force $Dest | Out-Null
Write-Host "Source: $Source"

Write-Host 'Sprites'
Convert-Sprite 'alien_juggernaut_shatteredSheild.png' 'alien_juggernaut_cracked.png' 256 0.04 0.8 0.6
Convert-Sprite 'alien_juggernaut_noshield.png' 'alien_juggernaut_bare.png' 256 0.04 0.8 0.6
Convert-Sprite 'boss_hive_queen.png' 'boss_hive_queen.png' 512 0.04 1 1
Convert-Sprite 'boss_leviathan_head.png' 'boss_leviathan_head.png' 384 0.04 1 1
Convert-Sprite 'boss_leviathan_body.png' 'boss_leviathan_body.png' 320 0.04 1 1
Convert-Sprite 'boss_leviathan_tail.png' 'boss_leviathan_tail.png' 320 0.04 1 1

Write-Host 'Backdrops'
# 3 and 4 were replaced (too busy behind the ships) by the two new paintings.
foreach ($i in 1..2) { Convert-Backdrop "bg_battle_${i}_wide.png" "bg_battle_$i.jpg" }
foreach ($i in 1..2) { Convert-Backdrop "new_background_$i.png" "bg_battle_$($i + 2).jpg" }

Write-Host 'Menu, doors, logo'
Convert-Plain 'menu_layer_1.png' 'menu_1.jpg' 1916 'jpg'
Convert-Plain 'menu_layer_2.png' 'menu_2.png' 1100 'png'
Convert-Plain 'menu_layer_3.png' 'menu_3.png' 1600 'png'
Convert-Plain 'menu_layer_4.png' 'menu_4.png' 1600 'png'
Convert-Plain 'door_left.png' 'door_left.jpg' 1354 'jpg'
Convert-Plain 'door_right.png' 'door_right.jpg' 1354 'jpg'
Convert-Plain 'studio_logo.png' 'studio_logo.png' 1200 'png'

Write-Host 'Comm panel, commander'
Convert-Panel 'comm_panel.png' 'comm_panel.png' 1400
Convert-Sprite 'tutorial_sprite.png' 'commander.png' 640 0.03 1 1

Write-Host 'Medals, stats, console'
foreach ($i in 1..8) { Convert-Sprite "medal_$i.png" "medal_$i.png" 512 0.02 0.8 0.75 }
Convert-Sprite 'revive.png' 'revive.png' 128 0.04 1 1
Convert-Panel 'stats_panel.png' 'stats_panel.png' 1200 0.945 0.7
Convert-Panel 'holo_panel.png' 'holo_panel.png' 1400 0.85 0.87
Convert-Console 'console_display.png' 'console_display.jpg' 1080
# The plate is cropped by hand: its background is already clear apart from specks and the watermark.
$b = Open-Bitmap 'button.png'
Save-Resized $b (New-Object System.Drawing.Rectangle 98, 194, 2792, 894) 525 168 (Join-Path $Dest 'button.png') 'png'
$b.Dispose()
Write-Host 'Done.'
