import JSZip from 'jszip';
import { triggerFileDownload } from './windowsFolderApi';

export const COMPANION_POWERSHELL_SCRIPT = `# FolderIco Colours — Windows 10 / 11 Companion Desktop App
# Built with native .NET WinForms + System.Drawing (zero external dependencies).
# Actually modifies Windows File Explorer folder icons via desktop.ini, ICO, NTFS attributes, and SHChangeNotify.

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class ShellRefresh {
    [DllImport("shell32.dll", CharSet = CharSet.Auto)]
    public static extern void SHChangeNotify(int wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);
    public static void RefreshExplorer() {
        SHChangeNotify(0x08000000, 0x0000, IntPtr.Zero, IntPtr.Zero);
    }
}
"@

function New-RoundedRectPath {
    param([float]$x, [float]$y, [float]$w, [float]$h, [float]$r)
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $r * 2
    $path.AddArc($x, $y, $d, $d, 180, 90)
    $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    return $path
}

function Shift-Color {
    param([System.Drawing.Color]$c, [int]$delta)
    $r = [Math]::Max(0, [Math]::Min(255, $c.R + $delta))
    $g = [Math]::Max(0, [Math]::Min(255, $c.G + $delta))
    $b = [Math]::Max(0, [Math]::Min(255, $c.B + $delta))
    return [System.Drawing.Color]::FromArgb(255, $r, $g, $b)
}

function New-FolderBitmap {
    param([System.Drawing.Color]$baseColor, [int]$size = 256)
    $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.Clear([System.Drawing.Color]::Transparent)

    $x = [float]($size * 0.07)
    $w = [float]($size * 0.86)
    $topY = [float]($size * 0.16)
    $botY = [float]($size * 0.85)
    $r = [float]($size * 0.055)

    # Back tab
    $backColor = Shift-Color $baseColor -30
    $backPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $tabW = [float]($w * 0.36)
    $tabDrop = [float]($size * 0.085)
    $backPath.AddArc($x, $topY, $r * 2, $r * 2, 180, 90)
    $backPath.AddLine($x + $r, $topY, $x + $tabW, $topY)
    $backPath.AddLine($x + $tabW, $topY, $x + $tabW + $size * 0.075, $topY + $tabDrop)
    $backPath.AddArc($x + $w - $r * 2, $topY + $tabDrop, $r * 2, $r * 2, 270, 90)
    $backPath.AddArc($x + $w - $r * 2, $botY - $r * 2, $r * 2, $r * 2, 0, 90)
    $backPath.AddArc($x, $botY - $r * 2, $r * 2, $r * 2, 90, 90)
    $backPath.CloseFigure()
    $backBrush = New-Object System.Drawing.SolidBrush($backColor)
    $g.FillPath($backBrush, $backPath)

    # Thin inner sheet highlight
    $paperPath = New-RoundedRectPath ($size * 0.12) ($size * 0.23) ($size * 0.76) ($size * 0.10) ($size * 0.025)
    $paperBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(175, 255, 255, 255))
    $g.FillPath($paperBrush, $paperPath)

    # Front flap with glossy gradient
    $frontTop = [float]($size * 0.27)
    $frontPath = New-RoundedRectPath $x $frontTop $w ($botY - $frontTop) $r
    $cLight = Shift-Color $baseColor 22
    $cDark = Shift-Color $baseColor -24
    $gradBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        (New-Object System.Drawing.PointF($x, $frontTop)),
        (New-Object System.Drawing.PointF($x, $botY)),
        $cLight,
        $cDark
    )
    $g.FillPath($gradBrush, $frontPath)

    # Top specular sheen
    $sheenPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(85, 255, 255, 255), [Math]::Max(1, $size * 0.012))
    $g.DrawPath($sheenPen, $frontPath)

    $backBrush.Dispose(); $paperBrush.Dispose(); $gradBrush.Dispose(); $sheenPen.Dispose()
    $backPath.Dispose(); $paperPath.Dispose(); $frontPath.Dispose(); $g.Dispose()
    return $bmp
}

function Write-MultiSizeIco {
    param([string]$outPath, [scriptblock]$bitmapFactory)
    $sizes = @(256, 128, 64, 48, 32, 16)
    $pngList = @()
    foreach ($sz in $sizes) {
        $bmp = & $bitmapFactory $sz
        $ms = New-Object System.IO.MemoryStream
        $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
        $pngList += ,@{ Size = $sz; Bytes = $ms.ToArray() }
        $ms.Dispose()
        $bmp.Dispose()
    }

    $fs = [System.IO.File]::Create($outPath)
    $bw = New-Object System.IO.BinaryWriter($fs)
    # ICONDIR
    $bw.Write([uint16]0)
    $bw.Write([uint16]1)
    $bw.Write([uint16]$pngList.Count)

    $offset = 6 + (16 * $pngList.Count)
    foreach ($entry in $pngList) {
        $bSz = if ($entry.Size -ge 256) { [byte]0 } else { [byte]$entry.Size }
        $bw.Write($bSz)
        $bw.Write($bSz)
        $bw.Write([byte]0)
        $bw.Write([byte]0)
        $bw.Write([uint16]1)
        $bw.Write([uint16]32)
        $bw.Write([uint32]$entry.Bytes.Length)
        $bw.Write([uint32]$offset)
        $offset += $entry.Bytes.Length
    }
    foreach ($entry in $pngList) {
        $bw.Write($entry.Bytes)
    }
    $bw.Flush(); $bw.Close(); $fs.Close()
}

function Apply-FolderIconNative {
    param([string]$folderPath, [string]$customIconFile, [System.Drawing.Color]$folderColor)
    if (-not (Test-Path -LiteralPath $folderPath -PathType Container)) {
        throw "Selected folder does not exist."
    }

    $icoPath = Join-Path $folderPath "foldericon.ico"
    $iniPath = Join-Path $folderPath "desktop.ini"

    # Remove previous flags so files can be overwritten safely
    if (Test-Path -LiteralPath $iniPath) { & attrib -h -s "$iniPath" | Out-Null }
    if (Test-Path -LiteralPath $icoPath) { & attrib -h "$icoPath" | Out-Null }

    if ($customIconFile -and (Test-Path -LiteralPath $customIconFile)) {
        $ext = [System.IO.Path]::GetExtension($customIconFile).ToLower()
        if ($ext -eq ".ico") {
            Copy-Item -LiteralPath $customIconFile -Destination $icoPath -Force
        } else {
            $srcImg = [System.Drawing.Image]::FromFile($customIconFile)
            Write-MultiSizeIco -outPath $icoPath -bitmapFactory {
                param($sz)
                $b = New-Object System.Drawing.Bitmap($sz, $sz, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
                $gr = [System.Drawing.Graphics]::FromImage($b)
                $gr.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                $gr.Clear([System.Drawing.Color]::Transparent)
                $ratio = [Math]::Min($sz / $srcImg.Width, $sz / $srcImg.Height)
                $dw = $srcImg.Width * $ratio; $dh = $srcImg.Height * $ratio
                $gr.DrawImage($srcImg, ($sz - $dw) / 2, ($sz - $dh) / 2, $dw, $dh)
                $gr.Dispose()
                return $b
            }
            $srcImg.Dispose()
        }
    } else {
        Write-MultiSizeIco -outPath $icoPath -bitmapFactory {
            param($sz)
            return New-FolderBitmap -baseColor $folderColor -size $sz
        }
    }

    $iniContent = "[.ShellClassInfo]\`r\`nIconResource=foldericon.ico,0\`r\`n[ViewState]\`r\`nMode=\`r\`nVid=\`r\`nFolderType=Generic\`r\`n"
    [System.IO.File]::WriteAllText($iniPath, $iniContent, [System.Text.Encoding]::Default)

    # Set NTFS attributes required by Windows File Explorer
    & attrib +h "$icoPath" | Out-Null
    & attrib +h +s "$iniPath" | Out-Null
    & attrib +r "$folderPath" | Out-Null

    # Verify files exist and folder Read-Only attribute is set
    $dirInfo = Get-Item -LiteralPath $folderPath -Force
    if (-not (Test-Path -LiteralPath $iniPath) -or -not ($dirInfo.Attributes -band [System.IO.FileAttributes]::ReadOnly)) {
        throw "Windows did not allow setting folder icon attributes."
    }

    [ShellRefresh]::RefreshExplorer()
    Start-Process "ie4uinit.exe" -ArgumentList "-show" -WindowStyle Hidden -ErrorAction SilentlyContinue
}

function Reset-FolderIconNative {
    param([string]$folderPath)
    if (-not (Test-Path -LiteralPath $folderPath -PathType Container)) {
        throw "Selected folder does not exist."
    }
    $icoPath = Join-Path $folderPath "foldericon.ico"
    $legacyIcoPath = Join-Path $folderPath ".folderico.ico"
    $iniPath = Join-Path $folderPath "desktop.ini"
    $applyBat = Join-Path $folderPath "Apply-Icon.bat"

    if (Test-Path -LiteralPath $iniPath) {
        & attrib -h -s "$iniPath" | Out-Null
        Remove-Item -LiteralPath $iniPath -Force -ErrorAction SilentlyContinue
    }
    if (Test-Path -LiteralPath $icoPath) {
        & attrib -h "$icoPath" | Out-Null
        Remove-Item -LiteralPath $icoPath -Force -ErrorAction SilentlyContinue
    }
    if (Test-Path -LiteralPath $legacyIcoPath) {
        & attrib -h "$legacyIcoPath" | Out-Null
        Remove-Item -LiteralPath $legacyIcoPath -Force -ErrorAction SilentlyContinue
    }
    if (Test-Path -LiteralPath $applyBat) {
        Remove-Item -LiteralPath $applyBat -Force -ErrorAction SilentlyContinue
    }
    & attrib -r "$folderPath" | Out-Null

    [ShellRefresh]::RefreshExplorer()
    Start-Process "ie4uinit.exe" -ArgumentList "-show" -WindowStyle Hidden -ErrorAction SilentlyContinue
}

# Build Windows 11-style GUI Form with built-in "This PC" Drives & Folders TreeView
$form = New-Object System.Windows.Forms.Form
$form.Text = "FolderIco Colours — Windows Companion (This PC)"
$form.Size = New-Object System.Drawing.Size(860, 540)
$form.StartPosition = "CenterScreen"
$form.FormBorderStyle = "FixedSingle"
$form.MaximizeBox = $false
$form.BackColor = [System.Drawing.Color]::FromArgb(245, 247, 250)
$form.Font = New-Object System.Drawing.Font("Segoe UI", 9.5)

$titleLabel = New-Object System.Windows.Forms.Label
$titleLabel.Text = "FolderIco Colours — This PC"
$titleLabel.Font = New-Object System.Drawing.Font("Segoe UI", 16, [System.Drawing.FontStyle]::Bold)
$titleLabel.Location = New-Object System.Drawing.Point(22, 14)
$titleLabel.AutoSize = $true
$form.Controls.Add($titleLabel)

$subLabel = New-Object System.Windows.Forms.Label
$subLabel.Text = "Browse your local disks & folders directly and apply real Windows Explorer icons"
$subLabel.ForeColor = [System.Drawing.Color]::FromArgb(100, 116, 139)
$subLabel.Location = New-Object System.Drawing.Point(24, 46)
$subLabel.AutoSize = $true
$form.Controls.Add($subLabel)

# Left panel: Real "This PC" Drives & Folders TreeView
$treeLabel = New-Object System.Windows.Forms.Label
$treeLabel.Text = "This PC (Local Disks & Folders)"
$treeLabel.Font = New-Object System.Drawing.Font("Segoe UI", 9, [System.Drawing.FontStyle]::Bold)
$treeLabel.Location = New-Object System.Drawing.Point(22, 78)
$treeLabel.AutoSize = $true
$form.Controls.Add($treeLabel)

$tree = New-Object System.Windows.Forms.TreeView
$tree.Location = New-Object System.Drawing.Point(22, 100)
$tree.Size = New-Object System.Drawing.Size(288, 344)
$tree.BackColor = [System.Drawing.Color]::White
$tree.BorderStyle = "FixedSingle"
$tree.HideSelection = $false
$form.Controls.Add($tree)

$btnRefreshDrives = New-Object System.Windows.Forms.Button
$btnRefreshDrives.Text = "Refresh Drives"
$btnRefreshDrives.Location = New-Object System.Drawing.Point(22, 452)
$btnRefreshDrives.Size = New-Object System.Drawing.Size(288, 32)
$btnRefreshDrives.BackColor = [System.Drawing.Color]::White
$btnRefreshDrives.FlatStyle = "Flat"
$form.Controls.Add($btnRefreshDrives)

# Folder Selection Row (right side)
$folderBox = New-Object System.Windows.Forms.TextBox
$folderBox.Location = New-Object System.Drawing.Point(328, 100)
$folderBox.Size = New-Object System.Drawing.Size(372, 28)
$folderBox.ReadOnly = $true
$folderBox.BackColor = [System.Drawing.Color]::White
$folderBox.Text = "Click a folder in This PC or Browse..."
$form.Controls.Add($folderBox)

$btnBrowse = New-Object System.Windows.Forms.Button
$btnBrowse.Text = "Browse..."
$btnBrowse.Location = New-Object System.Drawing.Point(710, 98)
$btnBrowse.Size = New-Object System.Drawing.Size(112, 30)
$btnBrowse.BackColor = [System.Drawing.Color]::White
$btnBrowse.FlatStyle = "Flat"
$form.Controls.Add($btnBrowse)

# Preview PictureBox
$previewBox = New-Object System.Windows.Forms.PictureBox
$previewBox.Location = New-Object System.Drawing.Point(328, 148)
$previewBox.Size = New-Object System.Drawing.Size(156, 156)
$previewBox.SizeMode = "Zoom"
$previewBox.BackColor = [System.Drawing.Color]::White
$previewBox.BorderStyle = "FixedSingle"
$form.Controls.Add($previewBox)

# Colors grid
$palette = @(
    @{ Name = "Red"; Hex = "#E53935" },
    @{ Name = "Blue"; Hex = "#1E88E5" },
    @{ Name = "Green"; Hex = "#43A047" },
    @{ Name = "Yellow"; Hex = "#F7CE5B" },
    @{ Name = "Purple"; Hex = "#8E24AA" },
    @{ Name = "Pink"; Hex = "#EC407A" },
    @{ Name = "Black"; Hex = "#27272A" },
    @{ Name = "Orange"; Hex = "#FB8C00" },
    @{ Name = "Gold"; Hex = "#D4AF37" }
)

$state = @{
    Folder = ""
    Color = [System.Drawing.ColorTranslator]::FromHtml("#1E88E5")
    CustomFile = ""
}

function Load-ThisPcDrives {
    $tree.BeginUpdate()
    $tree.Nodes.Clear()
    $rootNode = New-Object System.Windows.Forms.TreeNode("This PC")
    $rootNode.Tag = ""
    foreach ($drv in [System.IO.DriveInfo]::GetDrives()) {
        try {
            if (-not $drv.IsReady) { continue }
            $label = if ($drv.VolumeLabel) { "$($drv.VolumeLabel) ($($drv.Name.TrimEnd('\\')))" } else { "Local Disk ($($drv.Name.TrimEnd('\\')))" }
            $node = New-Object System.Windows.Forms.TreeNode($label)
            $node.Tag = $drv.RootDirectory.FullName
            $node.Nodes.Add("Loading...") | Out-Null
            $rootNode.Nodes.Add($node) | Out-Null
        } catch {}
    }
    $tree.Nodes.Add($rootNode) | Out-Null
    $rootNode.Expand()
    $tree.EndUpdate()
}

$tree.Add_BeforeExpand({
    param($s, $e)
    $node = $e.Node
    if (-not $node.Tag) { return }
    if ($node.Nodes.Count -eq 1 -and $node.Nodes[0].Text -eq "Loading...") {
        $node.Nodes.Clear()
        try {
            $dirs = Get-ChildItem -LiteralPath $node.Tag -Directory -Force -ErrorAction SilentlyContinue | Sort-Object Name
            foreach ($d in $dirs) {
                if ($d.Name -eq '$RECYCLE.BIN' -or $d.Name -eq 'System Volume Information') { continue }
                $sub = New-Object System.Windows.Forms.TreeNode($d.Name)
                $sub.Tag = $d.FullName
                $sub.Nodes.Add("Loading...") | Out-Null
                $node.Nodes.Add($sub) | Out-Null
            }
        } catch {
            # Access denied on system folder
        }
    }
})

$tree.Add_AfterSelect({
    param($s, $e)
    $path = $e.Node.Tag
    if ($path -and (Test-Path -LiteralPath $path -PathType Container)) {
        $state.Folder = $path
        $folderBox.Text = $path
        $statusLabel.Text = "Selected: $path"
        $statusLabel.ForeColor = [System.Drawing.Color]::FromArgb(30, 64, 175)
    }
})

$btnRefreshDrives.Add_Click({
    Load-ThisPcDrives
    $statusLabel.Text = "Local disks refreshed."
    $statusLabel.ForeColor = [System.Drawing.Color]::FromArgb(71, 85, 105)
})

function Update-Preview {
    if ($previewBox.Image) { $previewBox.Image.Dispose() }
    if ($state.CustomFile -and (Test-Path -LiteralPath $state.CustomFile)) {
        $ext = [System.IO.Path]::GetExtension($state.CustomFile).ToLower()
        if ($ext -eq ".ico") {
            $ic = New-Object System.Drawing.Icon($state.CustomFile, 128, 128)
            $previewBox.Image = $ic.ToBitmap()
            $ic.Dispose()
        } else {
            $previewBox.Image = [System.Drawing.Image]::FromFile($state.CustomFile)
        }
    } else {
        $previewBox.Image = New-FolderBitmap -baseColor $state.Color -size 156
    }
}

$colLabel = New-Object System.Windows.Forms.Label
$colLabel.Text = "Folder Colour"
$colLabel.Font = New-Object System.Drawing.Font("Segoe UI", 9.5, [System.Drawing.FontStyle]::Bold)
$colLabel.Location = New-Object System.Drawing.Point(504, 148)
$colLabel.AutoSize = $true
$form.Controls.Add($colLabel)

$i = 0
foreach ($item in $palette) {
    $col = $i % 3
    $row = [Math]::Floor($i / 3)
    $btn = New-Object System.Windows.Forms.Button
    $btn.Text = $item.Name
    $btn.Tag = $item.Hex
    $btn.Size = New-Object System.Drawing.Size(100, 36)
    $btn.Location = New-Object System.Drawing.Point((504 + $col * 108), (176 + $row * 44))
    $btn.BackColor = [System.Drawing.ColorTranslator]::FromHtml($item.Hex)
    $lum = ($btn.BackColor.R * 0.299 + $btn.BackColor.G * 0.587 + $btn.BackColor.B * 0.114)
    $btn.ForeColor = if ($lum -gt 160) { [System.Drawing.Color]::FromArgb(15, 23, 42) } else { [System.Drawing.Color]::White }
    $btn.FlatStyle = "Flat"
    $btn.Add_Click({
        $state.CustomFile = ""
        $state.Color = [System.Drawing.ColorTranslator]::FromHtml($this.Tag)
        Update-Preview
    })
    $form.Controls.Add($btn)
    $i++
}

$btnCustomColor = New-Object System.Windows.Forms.Button
$btnCustomColor.Text = "Custom Colour..."
$btnCustomColor.Location = New-Object System.Drawing.Point(328, 326)
$btnCustomColor.Size = New-Object System.Drawing.Size(240, 34)
$btnCustomColor.FlatStyle = "Flat"
$btnCustomColor.BackColor = [System.Drawing.Color]::White
$btnCustomColor.Add_Click({
    $cd = New-Object System.Windows.Forms.ColorDialog
    $cd.Color = $state.Color
    if ($cd.ShowDialog() -eq "OK") {
        $state.CustomFile = ""
        $state.Color = $cd.Color
        Update-Preview
    }
})
$form.Controls.Add($btnCustomColor)

$btnCustomFile = New-Object System.Windows.Forms.Button
$btnCustomFile.Text = "Pick ICO / PNG..."
$btnCustomFile.Location = New-Object System.Drawing.Point(582, 326)
$btnCustomFile.Size = New-Object System.Drawing.Size(240, 34)
$btnCustomFile.FlatStyle = "Flat"
$btnCustomFile.BackColor = [System.Drawing.Color]::White
$btnCustomFile.Add_Click({
    $ofd = New-Object System.Windows.Forms.OpenFileDialog
    $ofd.Filter = "Icon & Image Files|*.ico;*.png;*.jpg;*.jpeg;*.bmp|All Files|*.*"
    if ($ofd.ShowDialog() -eq "OK") {
        $state.CustomFile = $ofd.FileName
        Update-Preview
    }
})
$form.Controls.Add($btnCustomFile)

$statusLabel = New-Object System.Windows.Forms.Label
$statusLabel.Text = "Ready. Expand any local disk in This PC and pick a folder."
$statusLabel.Location = New-Object System.Drawing.Point(328, 382)
$statusLabel.Size = New-Object System.Drawing.Size(494, 42)
$statusLabel.ForeColor = [System.Drawing.Color]::FromArgb(71, 85, 105)
$form.Controls.Add($statusLabel)

$btnApply = New-Object System.Windows.Forms.Button
$btnApply.Text = "Apply Icon"
$btnApply.Location = New-Object System.Drawing.Point(328, 440)
$btnApply.Size = New-Object System.Drawing.Size(306, 44)
$btnApply.BackColor = [System.Drawing.Color]::FromArgb(37, 99, 235)
$btnApply.ForeColor = [System.Drawing.Color]::White
$btnApply.Font = New-Object System.Drawing.Font("Segoe UI", 10, [System.Drawing.FontStyle]::Bold)
$btnApply.FlatStyle = "Flat"
$form.Controls.Add($btnApply)

$btnReset = New-Object System.Windows.Forms.Button
$btnReset.Text = "Reset Original Icon"
$btnReset.Location = New-Object System.Drawing.Point(646, 440)
$btnReset.Size = New-Object System.Drawing.Size(176, 44)
$btnReset.BackColor = [System.Drawing.Color]::White
$btnReset.FlatStyle = "Flat"
$form.Controls.Add($btnReset)

$btnBrowse.Add_Click({
    $fbd = New-Object System.Windows.Forms.FolderBrowserDialog
    $fbd.Description = "Select a folder whose Windows icon you want to change"
    if ($fbd.ShowDialog() -eq "OK") {
        $state.Folder = $fbd.SelectedPath
        $folderBox.Text = $fbd.SelectedPath
        $statusLabel.Text = "Selected: $($fbd.SelectedPath)"
        $statusLabel.ForeColor = [System.Drawing.Color]::FromArgb(30, 64, 175)
    }
})

$btnApply.Add_Click({
    if (-not $state.Folder) {
        $statusLabel.Text = "Please select a folder from This PC first."
        $statusLabel.ForeColor = [System.Drawing.Color]::FromArgb(185, 28, 28)
        return
    }
    try {
        Apply-FolderIconNative -folderPath $state.Folder -customIconFile $state.CustomFile -folderColor $state.Color
        $statusLabel.Text = "Applied! Windows File Explorer notified. Press F5 if needed."
        $statusLabel.ForeColor = [System.Drawing.Color]::FromArgb(22, 101, 52)
    } catch {
        $statusLabel.Text = "Error: $($_.Exception.Message)"
        $statusLabel.ForeColor = [System.Drawing.Color]::FromArgb(185, 28, 28)
    }
})

$btnReset.Add_Click({
    if (-not $state.Folder) {
        $statusLabel.Text = "Please select a folder from This PC first."
        $statusLabel.ForeColor = [System.Drawing.Color]::FromArgb(185, 28, 28)
        return
    }
    try {
        Reset-FolderIconNative -folderPath $state.Folder
        $statusLabel.Text = "Original Windows folder icon restored."
        $statusLabel.ForeColor = [System.Drawing.Color]::FromArgb(22, 101, 52)
    } catch {
        $statusLabel.Text = "Error: $($_.Exception.Message)"
        $statusLabel.ForeColor = [System.Drawing.Color]::FromArgb(185, 28, 28)
    }
})

Load-ThisPcDrives
Update-Preview
[void]$form.ShowDialog()
`;

export const COMPANION_LAUNCHER_BAT = [
  '@echo off',
  'title Launching FolderIco Colours for Windows...',
  'powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0FolderIcoColours.ps1"',
  'exit /b 0',
].join('\r\n');

export const COMPANION_README_TXT = [
  'FolderIco Colours — Companion Windows Desktop App',
  '==================================================',
  '',
  'Why a companion app?',
  'Web browsers and PWAs cannot silently change Windows NTFS folder attributes',
  '(attrib +r, attrib +h +s desktop.ini) or refresh Windows File Explorer.',
  '',
  'How to run (Windows 10 & Windows 11):',
  '1. Extract this entire ZIP into any folder on your PC.',
  '2. Double-click "Launch-FolderIco-Colours.bat".',
  '3. Click "Select Folder", choose a colour (or pick any .ico / .png file),',
  '   and click "Apply Icon".',
  '4. Your real Windows File Explorer folder icon changes right away!',
  '',
  'Notes:',
  '- Requires zero extra installs (uses built-in Windows .NET + PowerShell).',
  '- Plain readable source code inside FolderIcoColours.ps1.',
  '- Click "Reset Original Icon" anytime to revert back to default yellow.',
  '- System folders inside C:\\Windows or Program Files require Administrator rights.',
].join('\r\n');

export async function downloadWindowsCompanionZip(): Promise<string> {
  const zip = new JSZip();
  zip.file('FolderIcoColours.ps1', COMPANION_POWERSHELL_SCRIPT);
  zip.file('Launch-FolderIco-Colours.bat', COMPANION_LAUNCHER_BAT);
  zip.file('README-WINDOWS.txt', COMPANION_README_TXT);

  const blob = await zip.generateAsync({ type: 'blob' });
  const filename = 'FolderIco-Colours-Windows-App.zip';
  triggerFileDownload(blob, filename);
  return filename;
}
