import JSZip from 'jszip';
import { FolderDesign, VirtualFolder } from '../types/folder';
import { loadImageCached, renderFolderToCanvas } from './folderRenderer';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'folder-icon';
}

export async function renderDesignToPngBlob(design: FolderDesign, size = 256): Promise<Blob> {
  const canvas = document.createElement('canvas');
  let customCoverImage: HTMLImageElement | null = null;
  if (design.cover?.customDataUrl) {
    try {
      customCoverImage = await loadImageCached(design.cover.customDataUrl);
    } catch {
      customCoverImage = null;
    }
  }
  renderFolderToCanvas(canvas, design, size, { customCoverImage, dpr: 1 });
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG'));
    }, 'image/png');
  });
}

/**
 * Encodes a multi-size PNG-in-ICO binary buffer compatible with Windows Vista/7/8/10/11.
 */
export async function renderDesignToIcoBlob(
  design: FolderDesign,
  sizes: number[] = [256, 128, 64, 48, 32, 16]
): Promise<Blob> {
  const payloads: Array<{ size: number; bytes: Uint8Array }> = [];

  for (const size of sizes) {
    const pngBlob = await renderDesignToPngBlob(design, size);
    const buffer = await pngBlob.arrayBuffer();
    payloads.push({ size, bytes: new Uint8Array(buffer) });
  }

  const headerSize = 6;
  const entrySize = 16;
  let offset = headerSize + entrySize * payloads.length;
  const totalBytes = offset + payloads.reduce((acc, p) => acc + p.bytes.length, 0);

  const output = new Uint8Array(totalBytes);
  const view = new DataView(output.buffer);

  // ICONDIR header
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type = 1 (icon)
  view.setUint16(4, payloads.length, true); // image count

  payloads.forEach((p, idx) => {
    const e = headerSize + idx * entrySize;
    output[e + 0] = p.size >= 256 ? 0 : p.size; // width
    output[e + 1] = p.size >= 256 ? 0 : p.size; // height
    output[e + 2] = 0; // palette colors
    output[e + 3] = 0; // reserved
    view.setUint16(e + 4, 1, true); // color planes
    view.setUint16(e + 6, 32, true); // bits per pixel
    view.setUint32(e + 8, p.bytes.length, true); // size in bytes
    view.setUint32(e + 12, offset, true); // offset

    output.set(p.bytes, offset);
    offset += p.bytes.length;
  });

  return new Blob([output], { type: 'image/x-icon' });
}

function makeDesktopIni(iconFilename: string): string {
  return `[.ShellClassInfo]\r\nIconResource=${iconFilename},0\r\n[ViewState]\r\nMode=\r\nVid=\r\nFolderType=Generic\r\n`;
}

function makeApplyBat(iconFilename: string, applyToSubfolders: boolean): string {
  if (applyToSubfolders) {
    return [
      '@echo off',
      'echo Applying FolderIco Colours icon to this folder and subfolders...',
      `attrib +h "${iconFilename}"`,
      'attrib +h +s desktop.ini',
      'attrib +r "%~dp0."',
      'for /d /r "%~dp0." %%D in (*) do (',
      `  copy /y "%~dp0${iconFilename}" "%%D\\${iconFilename}" >nul`,
      '  copy /y "%~dp0desktop.ini" "%%D\\desktop.ini" >nul',
      `  attrib +h "%%D\\${iconFilename}"`,
      '  attrib +h +s "%%D\\desktop.ini"',
      '  attrib +r "%%D"',
      ')',
      'ie4uinit.exe -show',
      'echo Done! Refresh Windows Explorer (F5) if the icon does not update immediately.',
      'pause',
    ].join('\r\n');
  }

  return [
    '@echo off',
    'echo Applying FolderIco Colours icon to this folder...',
    `attrib +h "${iconFilename}"`,
    'attrib +h +s desktop.ini',
    'attrib +r "%~dp0."',
    'ie4uinit.exe -show',
    'echo Done! Refresh Windows Explorer (F5) if the icon does not update immediately.',
    'pause',
  ].join('\r\n');
}

function makeRestoreBat(iconFilename: string): string {
  return [
    '@echo off',
    'echo Restoring default Windows folder icon...',
    'attrib -h -s desktop.ini 2>nul',
    `attrib -h "${iconFilename}" 2>nul`,
    'del /f /q desktop.ini 2>nul',
    `del /f /q "${iconFilename}" 2>nul`,
    'attrib -r "%~dp0."',
    'ie4uinit.exe -show',
    'echo Default folder icon restored.',
    'pause',
  ].join('\r\n');
}

function makeReadme(folderName: string, iconFilename: string): string {
  return [
    `FolderIco Colours — Icon Package for "${folderName}"`,
    '====================================================',
    '',
    'WINDOWS 10 / 11 (Automatic):',
    '1. Copy all files from this ZIP directly into the target folder.',
    '2. Double-click "Apply-Folder-Icon.bat".',
    '3. Press F5 in File Explorer to see your new colored folder icon.',
    '',
    'WINDOWS 10 / 11 (Manual):',
    '1. Right-click your folder -> Properties -> Customize -> Change Icon...',
    `2. Browse and select "${iconFilename}".`,
    '3. Click OK -> Apply.',
    '',
    'macOS (Finder):',
    '1. Open the included high-res PNG in Preview.',
    '2. Press Cmd+A then Cmd+C to copy it.',
    '3. Right-click your folder -> Get Info (Cmd+I).',
    '4. Click the tiny folder icon at the top-left and press Cmd+V.',
    '',
    'To revert on Windows, run "Restore-Default.bat".',
  ].join('\r\n');
}

export async function downloadIco(design: FolderDesign, name: string) {
  const filename = `${sanitizeFileName(name)}.ico`;
  const blob = await renderDesignToIcoBlob(design);
  triggerDownload(blob, filename);
  return filename;
}

export async function downloadPng(design: FolderDesign, name: string, size = 512) {
  const filename = `${sanitizeFileName(name)}-${size}px.png`;
  const blob = await renderDesignToPngBlob(design, size);
  triggerDownload(blob, filename);
  return filename;
}

export async function downloadWindowsBundleZip(
  design: FolderDesign,
  folderName: string,
  applyToSubfolders = false
) {
  const slug = sanitizeFileName(folderName);
  const iconFilename = `${slug}.ico`;
  const zip = new JSZip();

  const [icoBlob, pngBlob] = await Promise.all([
    renderDesignToIcoBlob(design),
    renderDesignToPngBlob(design, 512),
  ]);

  zip.file(iconFilename, icoBlob);
  zip.file(`${slug}-macos-512px.png`, pngBlob);
  zip.file('desktop.ini', makeDesktopIni(iconFilename));
  zip.file('Apply-Folder-Icon.bat', makeApplyBat(iconFilename, applyToSubfolders));
  zip.file('Restore-Default.bat', makeRestoreBat(iconFilename));
  zip.file('README.txt', makeReadme(folderName, iconFilename));

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const filename = `${slug}-folderico-bundle.zip`;
  triggerDownload(zipBlob, filename);
  return filename;
}

export async function downloadBatchFoldersZip(folders: VirtualFolder[]) {
  const zip = new JSZip();
  for (const folder of folders) {
    const slug = sanitizeFileName(folder.name);
    const dir = zip.folder(slug);
    if (!dir) continue;
    const iconFilename = `${slug}.ico`;
    const [icoBlob, pngBlob] = await Promise.all([
      renderDesignToIcoBlob(folder.design),
      renderDesignToPngBlob(folder.design, 256),
    ]);
    dir.file(iconFilename, icoBlob);
    dir.file(`${slug}.png`, pngBlob);
    dir.file('desktop.ini', makeDesktopIni(iconFilename));
    dir.file('Apply-Folder-Icon.bat', makeApplyBat(iconFilename, folder.applyToSubfolders));
    dir.file('Restore-Default.bat', makeRestoreBat(iconFilename));
  }
  zip.file(
    'README.txt',
    [
      'FolderIco Colours — Batch Folder Icon Pack',
      `Exported ${folders.length} custom folders.`,
      '',
      'Open any subfolder inside this archive, copy its contents into your matching',
      'Windows folder, and run "Apply-Folder-Icon.bat".',
    ].join('\r\n')
  );
  const blob = await zip.generateAsync({ type: 'blob' });
  const filename = `folderico-colours-pack-${folders.length}-folders.zip`;
  triggerDownload(blob, filename);
  return filename;
}
