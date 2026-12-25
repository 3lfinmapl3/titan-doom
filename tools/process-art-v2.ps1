<#
  Turns the raw paintings in ClaudeAssets/art_v2 into game-ready files in
  public/assets/v2. Uses only .NET's System.Drawing (no downloads).

  - Sheets: cut into their six pieces (3 columns, 2 rows); a green background
    is keyed out and its spill removed.
  - Ground textures and decals: power-of-two sizes, so the GPU can shrink them
    smoothly towards the horizon (see src/render/film/HullPlane.ts).
  - Suits and portraits: cropped and resized.

  Usage:  powershell -ExecutionPolicy Bypass -File tools/process-art-v2.ps1 [-Source <dir>]
#>
param(
  [string]$Source = (Join-Path $PSScriptRoot '..\..\art_v2'),
  [string]$Dest = (Join-Path $PSScriptRoot '..\public\assets\v2')
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class ArtOps2 {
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

  /** More light on a dark painting, so it reads against dark space. */
  public static void Brighten(Bitmap b, double gain) {
    BitmapData d; var px = Read(b, out d);
    for (int i = 0; i < px.Length; i++) if (i % 4 != 3) px[i] = (byte)Math.Min(255, px[i] * gain);
    Marshal.Copy(px, 0, d.Scan0, px.Length);
    b.UnlockBits(d);
  }

  /** Lets the lowest part of what is painted inside the box fade out, so it can stand in the ground. */
  public static void FadeFoot(Bitmap b, int[] box, double share) {
    BitmapData d; var px = Read(b, out d);
    double from = box[1] + box[3] * (1 - share * 2), to = box[1] + box[3] * (1 - share);
    for (int y = (int)from; y < box[1] + box[3]; y++) {
      double k = Math.Max(0, 1 - (y - from) / (to - from));
      for (int x = box[0]; x < box[0] + box[2]; x++) px[y * d.Stride + x * 4 + 3] = (byte)(px[y * d.Stride + x * 4 + 3] * k);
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

function Open-Art([string]$name) {
  $img = [System.Drawing.Image]::FromFile((Join-Path $Source "$name.png"))
  $bmp = New-Object System.Drawing.Bitmap $img.Width, $img.Height, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.DrawImage($img, 0, 0, $img.Width, $img.Height)
  $g.Dispose(); $img.Dispose()
  return $bmp
}

function Save-Art($bmp, [System.Drawing.Rectangle]$src, [int]$w, [int]$h, [string]$file, [double]$turn = 0) {
  $jpg = $file.EndsWith('.jpg')
  $format = if ($jpg) { [System.Drawing.Imaging.PixelFormat]::Format24bppRgb } else { [System.Drawing.Imaging.PixelFormat]::Format32bppArgb }
  $out = New-Object System.Drawing.Bitmap $w, $h, $format
  $g = [System.Drawing.Graphics]::FromImage($out)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
  if ($turn) { $g.TranslateTransform($w / 2, $h / 2); $g.RotateTransform($turn); $g.TranslateTransform(-$w / 2, -$h / 2) }
  # Mirrored edges: the resampler must not blend a repeating texture with nothing.
  $attr = New-Object System.Drawing.Imaging.ImageAttributes
  if ($jpg) { $attr.SetWrapMode([System.Drawing.Drawing2D.WrapMode]::TileFlipXY) }
  $g.DrawImage($bmp, (New-Object System.Drawing.Rectangle 0, 0, $w, $h), $src.X, $src.Y, $src.Width, $src.Height, [System.Drawing.GraphicsUnit]::Pixel, $attr)
  $g.Dispose()
  $path = Join-Path $Dest $file
  if ($jpg) {
    $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
    $params = New-Object System.Drawing.Imaging.EncoderParameters 1
    $params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), 88L
    $out.Save($path, $codec, $params)
  } else { $out.Save($path, [System.Drawing.Imaging.ImageFormat]::Png) }
  $out.Dispose()
  Write-Host ('  {0} {1}x{2} {3:N0} KB' -f $file, $w, $h, ((Get-Item $path).Length / 1KB))
}

# Crops to what is painted inside the rectangle and centres it on a square.
function Save-Square($bmp, [int]$x, [int]$y, [int]$w, [int]$h, [int]$size, [string]$file, [double]$turn = 0) {
  $r = [ArtOps2]::Bounds($bmp, $x, $y, $w, $h, 24)
  $side = [int]([Math]::Max($r[2], $r[3]) * 1.03)
  $src = New-Object System.Drawing.Rectangle ([int]($r[0] + $r[2] / 2 - $side / 2)), ([int]($r[1] + $r[3] / 2 - $side / 2)), $side, $side
  # Neighbours in the sheet may reach into the square, so the piece is lifted out first.
  $cell = New-Object System.Drawing.Bitmap $bmp.Width, $bmp.Height, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($cell)
  $box = New-Object System.Drawing.Rectangle $r[0], $r[1], $r[2], $r[3]
  $g.DrawImage($bmp, $box, $box, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose()
  Save-Art $cell $src $size $size $file $turn
  $cell.Dispose()
}

# $names: a file name per cell, row by row; $null leaves a cell out.
function Convert-Sheet([string]$name, [string[]]$names, [int]$size, [bool]$green, [double]$gain = 1, [hashtable]$turns = @{}) {
  $b = Open-Art $name
  if ($green) { [ArtOps2]::KeyGreen($b) }
  if ($gain -ne 1) { [ArtOps2]::Brighten($b, $gain) }
  $cw = [int]($b.Width / 3); $ch = [int]($b.Height / 2)
  for ($i = 0; $i -lt 6; $i++) {
    if ($names[$i]) { Save-Square $b (($i % 3) * $cw) ([Math]::Floor($i / 3) * $ch) $cw $ch $size "$($names[$i]).png" ([double]$turns[$names[$i]]) }
  }
  $b.Dispose()
}

function Convert-Whole([string]$name, [int]$w, [int]$h, [string]$file) {
  $b = Open-Art $name
  Save-Art $b (New-Object System.Drawing.Rectangle 0, 0, $b.Width, $b.Height) $w $h $file
  $b.Dispose()
}

New-Item -ItemType Directory -Force $Dest | Out-Null

Write-Host 'Titan and station'
Convert-Whole 'titan_hull' 1024 1024 'titan_hull.jpg'
Convert-Whole 'station_hull' 1024 1024 'station_hull.jpg'
Convert-Whole 'titan_wound' 1024 1024 'titan_wound.png'
Convert-Whole 'station_bay' 1024 2048 'station_bay.png'
Convert-Whole 'titan_full' 1672 941 'titan_full.png'
Convert-Sheet 'station_traffic' @('traffic_0', 'traffic_1', 'traffic_2', 'traffic_3', 'traffic_4', 'traffic_5') 256 $false

Write-Host 'Debris and traps'
# Pieces 0-4 drift in the battlefield; the long thin sixth is left for scenes.
Convert-Sheet 'debris_titan' @('titan_0', $null, 'titan_1', 'titan_2', 'titan_3', 'titan_4') 256 $true 1.3
Convert-Sheet 'debris_asteroids' @('asteroid_0', $null, 'asteroid_1', 'asteroid_2', 'asteroid_3', 'asteroid_4') 256 $true 1.4
Convert-Sheet 'debris_comets' @('ice_0', 'ice_1', 'ice_2', 'ice_3', $null, 'ice_4') 256 $true
Convert-Sheet 'debris_station' @('yard_0', 'yard_1', 'yard_2', 'yard_3', $null, 'yard_4') 256 $false
$b = Open-Art 'debris_titan'; [ArtOps2]::KeyGreen($b); [ArtOps2]::FadeFoot($b, [ArtOps2]::Bounds($b, 512, 0, 512, 512, 24), 0.12); Save-Square $b 512 0 512 512 512 'titan_tower.png'; $b.Dispose()
# The game's guns point right.
Convert-Sheet 'traps' @('fuel', 'mine', 'wire', 'well', 'turret', $null) 192 $false 1.15 @{ turret = 90 }

Write-Host 'Suits'
foreach ($i in 1..3) {
  $b = Open-Art "suit_hero_$i"
  $r = [ArtOps2]::Bounds($b, 0, 0, $b.Width, $b.Height, 24)
  Save-Art $b (New-Object System.Drawing.Rectangle $r[0], $r[1], $r[2], $r[3]) ([int](720 * $r[2] / $r[3])) 720 "suit_hero_$i.png"
  $b.Dispose()
}
$b = Open-Art 'suit_voss'
Save-Square $b 0 0 $b.Width $b.Height 640 'suit_voss.png'
$b.Dispose()
foreach ($who in 'hero_1', 'voss') { Convert-Whole "suit_${who}_portrait" 640 640 "portrait_$who.jpg" }
Write-Host 'Done.'
