<#
  Prepares the ship paintings for the 3D ship in the hangar (src/render/ship3d):
  for each ship and tier a 1024 px picture without transparency, and its outline
  as a small mask. The two together are a fifth of the size of one PNG.
  Uses only .NET's System.Drawing (no downloads).

  Usage:  powershell -ExecutionPolicy Bypass -File tools/process-ships-3d.ps1 [-Source <dir>]
#>
param(
  [string]$Source = (Join-Path $PSScriptRoot '..\..'),
  [string]$Dest = (Join-Path $PSScriptRoot '..\public\assets\v2')
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class ShipOps {
  static byte[] Read(Bitmap b, ImageLockMode mode, out BitmapData d) {
    d = b.LockBits(new Rectangle(0, 0, b.Width, b.Height), mode, PixelFormat.Format32bppArgb);
    var px = new byte[d.Stride * b.Height];
    Marshal.Copy(d.Scan0, px, 0, px.Length);
    return px;
  }

  /** White where the ship is, black elsewhere. The generator's mark in the corner is left out. */
  public static Bitmap Mask(Bitmap b, int size) {
    BitmapData d; var px = Read(b, ImageLockMode.ReadOnly, out d); b.UnlockBits(d);
    var m = new Bitmap(size, size, PixelFormat.Format24bppRgb);
    var o = m.LockBits(new Rectangle(0, 0, size, size), ImageLockMode.WriteOnly, PixelFormat.Format24bppRgb);
    var q = new byte[o.Stride * size];
    int k = b.Width / size;
    for (int y = 0; y < size; y++) for (int x = 0; x < size; x++) {
      bool mark = y > size * 0.84 && x > size * 0.78;
      byte a = mark ? (byte)0 : px[(y * k) * d.Stride + (x * k) * 4 + 3];
      byte v = (byte)(a > 150 ? 255 : 0);
      int at = y * o.Stride + x * 3;
      q[at] = q[at + 1] = q[at + 2] = v;
    }
    Marshal.Copy(q, 0, o.Scan0, q.Length);
    m.UnlockBits(o);
    return m;
  }
}
'@
$jpeg = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$quality = New-Object System.Drawing.Imaging.EncoderParameters 1
$quality.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality, [long]86)

function Save-Hull([string]$file, [string]$name) {
  $raw = New-Object System.Drawing.Bitmap $file
  $g = $null
  if ($raw.Width % 512) {
    # The mask counts whole pixels.
    $even = New-Object System.Drawing.Bitmap 1024, 1024, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($even)
    $g.InterpolationMode = 'HighQualityBicubic'
    $g.DrawImage($raw, 0, 0, 1024, 1024)
    $g.Dispose(); $raw.Dispose()
    $raw = $even
  }
  $flat = New-Object System.Drawing.Bitmap 1024, 1024, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $g = [System.Drawing.Graphics]::FromImage($flat)
  $g.InterpolationMode = 'HighQualityBicubic'
  # The colour of the painted outlines, so no edge can shine through.
  $g.Clear([System.Drawing.Color]::FromArgb(18, 20, 26))
  $g.DrawImage($raw, 0, 0, 1024, 1024)
  $g.Dispose()
  $flat.Save((Join-Path $Dest "hull_$name.jpg"), $jpeg, $quality)
  $mask = [ShipOps]::Mask($raw, 512)
  $mask.Save((Join-Path $Dest "hull_${name}_mask.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $mask.Dispose(); $flat.Dispose(); $raw.Dispose()
}

foreach ($ship in 'falcon', 'hammer', 'viper', 'lancer', 'hornet', 'tempest') {
  foreach ($tier in 0..3) { Save-Hull (Join-Path $Source "ship_${ship}_t$tier.png") "${ship}_$tier" }
}
# As she stands in the hangar after the first mission.
Save-Hull (Join-Path $Source 'art_v5\ship_falcon_damaged.png') 'falcon_damaged'
Write-Host "Ships written to $Dest"
