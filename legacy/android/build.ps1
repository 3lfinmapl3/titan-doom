# Builds TITAN DOOM as a sideloadable debug APK without Gradle.
# Needs: JDK 17+ and the Android SDK (build-tools 35.0.0, platforms;android-35).
# Usage:  powershell -ExecutionPolicy Bypass -File build.ps1
param(
  [string]$Sdk = "C:\Users\Dell\Android\Sdk",
  [string]$Version = "0.4",
  [int]$VersionCode = 1
)
$ErrorActionPreference = 'Stop'
$here  = $PSScriptRoot
$proto = Join-Path $here "..\prototype" | Resolve-Path
$bt    = "$Sdk\build-tools\35.0.0"
$jar   = "$Sdk\platforms\android-35\android.jar"
$out   = "$here\build"
if (-not $env:JAVA_HOME) { $env:JAVA_HOME = Split-Path (Split-Path (Get-Command javac).Source) }
$jbin  = "$env:JAVA_HOME\bin"

function Run($exe, [string[]]$a) { & $exe @a; if ($LASTEXITCODE) { throw "$exe failed ($LASTEXITCODE)" } }

Remove-Item $out -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force "$out\gen","$out\classes","$out\dex","$out\res","$out\apkroot\assets\www" | Out-Null

# 1. Game files -> assets/www (no test files)
Copy-Item "$proto\index.html","$proto\data.js","$proto\art.js","$proto\game.js","$proto\ui.js" "$out\apkroot\assets\www"
Copy-Item "$proto\assets" "$out\apkroot\assets\www\assets" -Recurse

# 2. Launcher icons from the Alien Tech crystal
Copy-Item "$here\res\*" "$out\res" -Recurse
Add-Type -AssemblyName System.Drawing
$icon = [System.Drawing.Image]::FromFile("$proto\assets\icon_512.png")
function Save-Icon($path, $size, $frac, $bg, $round) {
  New-Item -ItemType Directory -Force (Split-Path $path) | Out-Null
  $b = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($b)
  $g.SmoothingMode = 'AntiAlias'; $g.InterpolationMode = 'HighQualityBicubic'
  if ($bg) {
    $br = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#0b0f24'))
    $r = [int]($size * $round); $gp = New-Object System.Drawing.Drawing2D.GraphicsPath
    $gp.AddArc(0,0,$r,$r,180,90); $gp.AddArc($size-$r-1,0,$r,$r,270,90); $gp.AddArc($size-$r-1,$size-$r-1,$r,$r,0,90); $gp.AddArc(0,$size-$r-1,$r,$r,90,90); $gp.CloseFigure()
    $g.FillPath($br, $gp)
  }
  $s = [int]($size * $frac); $o = [int](($size - $s) / 2)
  $g.DrawImage($icon, $o, $o, $s, $s)
  $b.Save($path, [System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $b.Dispose()
}
$dens = @{mdpi=1; hdpi=1.5; xhdpi=2; xxhdpi=3; xxxhdpi=4}
foreach ($d in $dens.Keys) {
  Save-Icon "$out\res\mipmap-$d\ic_launcher.png" ([int](48*$dens[$d])) .86 $true .22     # legacy (Android 7 and older)
  Save-Icon "$out\res\mipmap-$d\ic_launcher_fg.png" ([int](108*$dens[$d])) .62 $false 0  # adaptive foreground (safe zone)
}
$icon.Dispose()

# 3. Resources + manifest -> base apk
Run "$bt\aapt2.exe" @('compile', '--dir', "$out\res", '-o', "$out\res.zip")
Run "$bt\aapt2.exe" @('link', '-o', "$out\base.apk", '-I', $jar, '--manifest', "$here\AndroidManifest.xml",
  '--java', "$out\gen", '--min-sdk-version', '24', '--target-sdk-version', '35',
  '--version-code', "$VersionCode", '--version-name', $Version, "$out\res.zip")

# 4. Java -> dex
$srcs = @(Get-ChildItem "$here\src","$out\gen" -Recurse -Filter *.java | ForEach-Object FullName)
Run "$jbin\javac.exe" (@('--release', '11', '-nowarn', '-classpath', $jar, '-d', "$out\classes") + $srcs)
$classes = @(Get-ChildItem "$out\classes" -Recurse -Filter *.class | ForEach-Object FullName)
Run "$bt\d8.bat" (@('--release', '--lib', $jar, '--min-api', '24', '--output', "$out\dex") + $classes)

# 5. Add dex, align, sign
Push-Location "$out\dex"; Run "$bt\aapt.exe" @('add', "$out\base.apk", 'classes.dex') | Out-Null; Pop-Location
# game files: added with forward-slash paths (aapt2 -A on Windows stores backslashes, which Android can't find)
Push-Location "$out\apkroot"
$rel = @(Get-ChildItem assets -Recurse -File | ForEach-Object { (Resolve-Path -Relative $_.FullName).Substring(2).Replace('\', '/') })
Run "$bt\aapt.exe" (@('add', "$out\base.apk") + $rel) | Out-Null
Pop-Location
Run "$bt\zipalign.exe" @('-p', '-f', '4', "$out\base.apk", "$out\aligned.apk")
$ks = "$here\debug.keystore"
if (-not (Test-Path $ks)) {
  Run "$jbin\keytool.exe" @('-genkeypair', '-keystore', $ks, '-storepass', 'android', '-keypass', 'android', '-alias', 'androiddebugkey',
    '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000', '-dname', 'CN=TITAN DOOM Debug,O=Prototype,C=US')
}
$apk = "$here\TITAN-DOOM-v$Version-debug.apk"
Run "$bt\apksigner.bat" @('sign', '--ks', $ks, '--ks-pass', 'pass:android', '--key-pass', 'pass:android', '--out', $apk, "$out\aligned.apk")
Run "$bt\apksigner.bat" @('verify', '--print-certs', $apk) | Select-Object -First 1
"Built: $apk  ($([math]::Round((Get-Item $apk).Length/1MB,2)) MB)"
