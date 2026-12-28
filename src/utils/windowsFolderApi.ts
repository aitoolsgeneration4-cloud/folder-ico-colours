import { FolderDesign } from '../types/folder';
import { renderDesignToIcoBlob, renderDesignToPngBlob } from './iconExporter';

export interface FSAFileHandleLike {
  name: string;
  kind: 'file';
  createWritable: () => Promise<{
    write: (data: Blob | Uint8Array | string) => Promise<void>;
    close: () => Promise<void>;
  }>;
  getFile?: () => Promise<File>;
}

export interface FSADirectoryHandleLike {
  name: string;
  kind: 'directory';
  queryPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  entries?: () => AsyncIterable<[string, FSADirectoryHandleLike | FSAFileHandleLike]>;
  values?: () => AsyncIterable<FSADirectoryHandleLike | FSAFileHandleLike>;
  getDirectoryHandle?: (name: string, options?: { create?: boolean }) => Promise<FSADirectoryHandleLike>;
  getFileHandle: (name: string, options?: { create?: boolean }) => Promise<FSAFileHandleLike>;
  removeEntry: (name: string) => Promise<void>;
}

export type FSAStartIn = 'desktop' | 'documents' | 'downloads' | 'music' | 'pictures' | 'videos';

declare global {
  interface Window {
    showDirectoryPicker?: (options?: {
      id?: string;
      mode?: 'read' | 'readwrite';
      startIn?: FSAStartIn | FSADirectoryHandleLike;
    }) => Promise<FSADirectoryHandleLike>;
  }
}

export interface CustomUploadedIcon {
  name: string;
  kind: 'ico' | 'image';
  previewDataUrl: string;
  rawIcoBlob?: Blob;
  imageElement?: HTMLImageElement;
}

export interface RecentFolderChange {
  id: string;
  folderName: string;
  iconName: string;
  iconHex: string;
  source: 'color' | 'custom' | 'studio';
  action: 'written' | 'exported' | 'reset';
  statusNote: string;
  timestamp: string;
}

export const ICON_FILENAME = 'foldericon.ico';
export const DESKTOP_INI_FILENAME = 'desktop.ini';
export const APPLY_BAT_FILENAME = 'Apply-Icon.bat';
export const RESTORE_BAT_FILENAME = 'Restore-Default.bat';
export const BATCH_APPLY_BAT_FILENAME = 'Apply-All-Folder-Icons.bat';

export function isFileSystemAccessSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
}

export async function pickWindowsFolder(options?: {
  id?: string;
  startIn?: FSAStartIn;
  mode?: 'read' | 'readwrite';
}): Promise<
  | { status: 'selected'; handle: FSADirectoryHandleLike; permission: 'granted' | 'prompt' | 'denied' }
  | { status: 'cancelled' }
  | { status: 'unsupported' }
  | { status: 'error'; message: string }
> {
  if (!isFileSystemAccessSupported() || !window.showDirectoryPicker) {
    return { status: 'unsupported' };
  }
  try {
    const pickerOpts: {
      id?: string;
      mode?: 'read' | 'readwrite';
      startIn?: FSAStartIn;
    } = {
      id: options?.id || 'folderico-colours-target',
      mode: options?.mode || 'readwrite',
    };
    if (options?.startIn) {
      pickerOpts.startIn = options.startIn;
    }
    const handle = await window.showDirectoryPicker(pickerOpts);
    let permission: 'granted' | 'prompt' | 'denied' = 'granted';
    if (handle.queryPermission) {
      permission = await handle.queryPermission({ mode: 'readwrite' });
    }
    return { status: 'selected', handle, permission };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { status: 'cancelled' };
    }
    const msg =
      err instanceof Error ? err.message : 'Browser denied access to the selected folder.';
    return { status: 'error', message: msg };
  }
}

export async function ensureReadWritePermission(
  handle: FSADirectoryHandleLike
): Promise<boolean> {
  try {
    if (handle.queryPermission) {
      const current = await handle.queryPermission({ mode: 'readwrite' });
      if (current === 'granted') return true;
    }
    if (handle.requestPermission) {
      const next = await handle.requestPermission({ mode: 'readwrite' });
      return next === 'granted';
    }
    return true;
  } catch {
    return false;
  }
}

export function buildDesktopIniContent(iconFile = ICON_FILENAME): string {
  return [
    '[.ShellClassInfo]',
    `IconResource=${iconFile},0`,
    '[ViewState]',
    'Mode=',
    'Vid=',
    'FolderType=Generic',
    '',
  ].join('\r\n');
}

export function buildApplyBatContent(iconFile = ICON_FILENAME): string {
  return [
    '@echo off',
    'title FolderIco Colours - Apply Folder Icon',
    'cd /d "%~dp0"',
    `if not exist "${iconFile}" (`,
    `  echo ERROR: Missing ${iconFile} in this folder.`,
    '  pause',
    '  exit /b 1',
    ')',
    'attrib -h -s desktop.ini >nul 2>&1',
    `attrib -h "${iconFile}" >nul 2>&1`,
    '(',
    '  echo [.ShellClassInfo]',
    `  echo IconResource=${iconFile},0`,
    '  echo [ViewState]',
    '  echo Mode=',
    '  echo Vid=',
    '  echo FolderType=Generic',
    ') > desktop.ini',
    'attrib +h +s desktop.ini',
    `attrib +h "${iconFile}"`,
    'attrib +r .',
    'ie4uinit.exe -show >nul 2>&1',
    'echo.',
    'echo Folder icon activated successfully.',
    'echo Press F5 in Windows File Explorer if the icon does not refresh immediately.',
    'echo.',
    'pause',
  ].join('\r\n');
}

export function buildRestoreBatContent(iconFile = ICON_FILENAME): string {
  return [
    '@echo off',
    'title FolderIco Colours - Restore Original Icon',
    'cd /d "%~dp0"',
    'attrib -h -s desktop.ini >nul 2>&1',
    `attrib -h "${iconFile}" >nul 2>&1`,
    'attrib -h ".folderico.ico" >nul 2>&1',
    'del /f /q desktop.ini >nul 2>&1',
    `del /f /q "${iconFile}" >nul 2>&1`,
    'del /f /q ".folderico.ico" >nul 2>&1',
    `del /f /q "${APPLY_BAT_FILENAME}" >nul 2>&1`,
    'attrib -r .',
    'ie4uinit.exe -show >nul 2>&1',
    'echo.',
    'echo Original Windows folder icon restored.',
    'echo Press F5 in Windows File Explorer if needed.',
    'echo.',
    'pause',
  ].join('\r\n');
}

async function writeFileToHandle(
  handle: FSADirectoryHandleLike,
  filename: string,
  content: Blob | Uint8Array | string
) {
  const fileHandle = await handle.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(content);
  await writable.close();
}

export async function writeIconFilesToFolder(
  handle: FSADirectoryHandleLike,
  icoBlob: Blob
): Promise<{ ok: true; writtenFiles: string[] } | { ok: false; message: string }> {
  const granted = await ensureReadWritePermission(handle);
  if (!granted) {
    return { ok: false, message: 'Write permission was not granted for this folder.' };
  }

  try {
    const writtenFiles: string[] = [];
    await writeFileToHandle(handle, ICON_FILENAME, icoBlob);
    writtenFiles.push(ICON_FILENAME);

    // Note: Do NOT write desktop.ini directly — browsers throw "Name is not allowed".
    // Apply-Icon.bat creates desktop.ini and sets +h +s / +h / +r when double-clicked on Windows.
    await writeFileToHandle(handle, APPLY_BAT_FILENAME, buildApplyBatContent(ICON_FILENAME));
    writtenFiles.push(APPLY_BAT_FILENAME);

    await writeFileToHandle(handle, RESTORE_BAT_FILENAME, buildRestoreBatContent(ICON_FILENAME));
    writtenFiles.push(RESTORE_BAT_FILENAME);

    return { ok: true, writtenFiles };
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : 'Could not write files to this folder. Windows may restrict write access to system folders.';
    return { ok: false, message: msg };
  }
}

export async function resetIconFilesInFolder(
  handle: FSADirectoryHandleLike
): Promise<{ ok: true; removed: string[]; skipped: string[] } | { ok: false; message: string }> {
  const granted = await ensureReadWritePermission(handle);
  if (!granted) {
    return { ok: false, message: 'Write permission was not granted for this folder.' };
  }

  // Only remove browser-allowed entries (desktop.ini is removed by Restore-Default.bat)
  const targets = [ICON_FILENAME, APPLY_BAT_FILENAME];
  const removed: string[] = [];
  const skipped: string[] = [];

  for (const name of targets) {
    try {
      await handle.removeEntry(name);
      removed.push(name);
    } catch {
      skipped.push(name);
    }
  }

  try {
    // Also place a clean Restore-Default.bat so user can clear the Windows +R attribute
    await writeFileToHandle(handle, RESTORE_BAT_FILENAME, buildRestoreBatContent(ICON_FILENAME));
  } catch {
    return {
      ok: false,
      message: 'Could not update the folder. Run Restore-Default.bat directly inside Windows Explorer.',
    };
  }

  return { ok: true, removed, skipped };
}

/**
 * Encodes an arbitrary loaded image element into a multi-size Windows PNG-in-ICO Blob.
 */
export async function imageElementToIcoBlob(
  img: HTMLImageElement,
  sizes: number[] = [256, 128, 64, 48, 32, 16]
): Promise<Blob> {
  const payloads: Array<{ size: number; bytes: Uint8Array }> = [];

  for (const size of sizes) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    ctx.clearRect(0, 0, size, size);
    const scale = Math.min(size / img.width, size / img.height);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const ox = (size - drawW) / 2;
    const oy = (size - drawH) / 2;
    ctx.drawImage(img, ox, oy, drawW, drawH);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))), 'image/png');
    });
    payloads.push({ size, bytes: new Uint8Array(await pngBlob.arrayBuffer()) });
  }

  const headerSize = 6;
  const entrySize = 16;
  let offset = headerSize + entrySize * payloads.length;
  const totalBytes = offset + payloads.reduce((acc, p) => acc + p.bytes.length, 0);
  const output = new Uint8Array(totalBytes);
  const view = new DataView(output.buffer);

  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, payloads.length, true);

  payloads.forEach((p, idx) => {
    const e = headerSize + idx * entrySize;
    output[e + 0] = p.size >= 256 ? 0 : p.size;
    output[e + 1] = p.size >= 256 ? 0 : p.size;
    output[e + 2] = 0;
    output[e + 3] = 0;
    view.setUint16(e + 4, 1, true);
    view.setUint16(e + 6, 32, true);
    view.setUint32(e + 8, p.bytes.length, true);
    view.setUint32(e + 12, offset, true);
    output.set(p.bytes, offset);
    offset += p.bytes.length;
  });

  return new Blob([output], { type: 'image/x-icon' });
}

export async function parseCustomIconFile(file: File): Promise<CustomUploadedIcon> {
  const lower = file.name.toLowerCase();
  const baseName = file.name.replace(/\.[^.]+$/, '');

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === 'string'
        ? resolve(reader.result)
        : reject(new Error('Could not read file'));
    reader.onerror = () => reject(new Error('File read error'));
    reader.readAsDataURL(file);
  });

  if (lower.endsWith('.ico')) {
    const buf = await file.arrayBuffer();
    const rawIcoBlob = new Blob([buf], { type: 'image/x-icon' });
    return {
      name: baseName,
      kind: 'ico',
      previewDataUrl: dataUrl,
      rawIcoBlob,
    };
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
    el.src = dataUrl;
  });

  return {
    name: baseName,
    kind: 'image',
    previewDataUrl: dataUrl,
    imageElement: img,
  };
}

export async function designToIcoAndPreview(design: FolderDesign) {
  const [icoBlob, pngBlob] = await Promise.all([
    renderDesignToIcoBlob(design),
    renderDesignToPngBlob(design, 256),
  ]);
  return { icoBlob, pngBlob };
}

export function triggerFileDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export interface RealFolderEntry {
  name: string;
  handle: FSADirectoryHandleLike;
  hasCustomIconFile: boolean;
  hasDesktopIni: boolean;
  subItemCount: number | null;
}

export async function ensureReadPermission(
  handle: FSADirectoryHandleLike
): Promise<boolean> {
  try {
    if (handle.queryPermission) {
      const current = await handle.queryPermission({ mode: 'read' });
      if (current === 'granted') return true;
    }
    if (handle.requestPermission) {
      const next = await handle.requestPermission({ mode: 'read' });
      return next === 'granted';
    }
    return true;
  } catch {
    return false;
  }
}

export async function queryHandlePermissionState(
  handle: FSADirectoryHandleLike
): Promise<'granted' | 'prompt' | 'denied'> {
  try {
    if (handle.queryPermission) {
      return await handle.queryPermission({ mode: 'readwrite' });
    }
    return 'granted';
  } catch {
    return 'prompt';
  }
}

export async function listSubdirectories(
  dirHandle: FSADirectoryHandleLike
): Promise<
  | { ok: true; folders: RealFolderEntry[]; fileCount: number }
  | { ok: false; message: string }
> {
  try {
    const folders: RealFolderEntry[] = [];
    let fileCount = 0;

    const iterator = dirHandle.entries
      ? async function* () {
          for await (const pair of dirHandle.entries!()) {
            yield pair;
          }
        }
      : dirHandle.values
        ? async function* () {
            for await (const val of dirHandle.values!()) {
              yield [val.name, val] as [string, FSADirectoryHandleLike | FSAFileHandleLike];
            }
          }
        : null;

    if (!iterator) {
      return { ok: false, message: 'This browser does not support enumerating folder contents.' };
    }

    for await (const [name, entry] of iterator()) {
      if (entry.kind === 'file') {
        fileCount += 1;
        continue;
      }
      if (entry.kind === 'directory') {
        // Skip hidden Windows system folders that cannot be styled safely
        if (name === '$RECYCLE.BIN' || name === 'System Volume Information') {
          continue;
        }
        const subHandle = entry as FSADirectoryHandleLike;
        let hasCustomIconFile = false;
        let hasDesktopIni = false;

        try {
          await subHandle.getFileHandle(ICON_FILENAME, { create: false });
          hasCustomIconFile = true;
        } catch {
          // Not customized with FolderIco
        }

        hasDesktopIni = false;

        folders.push({
          name,
          handle: subHandle,
          hasCustomIconFile,
          hasDesktopIni,
          subItemCount: null,
        });
      }
    }

    folders.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
    return { ok: true, folders, fileCount };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Unable to read folders inside this location.';
    return { ok: false, message: msg };
  }
}

export function buildBatchApplyBatContent(relativeFolderPaths: string[]): string {
  const lines = [
    '@echo off',
    'title FolderIco Colours - Activate All Folder Icons',
    'cd /d "%~dp0"',
    'echo Activating custom icons in selected subfolders...',
    'echo.',
  ];

  for (const rel of relativeFolderPaths) {
    const winRel = rel.replace(/\//g, '\\').replace(/"/g, '');
    if (!winRel || winRel === '.') {
      lines.push(`if exist "${ICON_FILENAME}" (`);
      lines.push('  attrib -h -s desktop.ini >nul 2>&1');
      lines.push(`  attrib -h "${ICON_FILENAME}" >nul 2>&1`);
      lines.push('  (');
      lines.push('    echo [.ShellClassInfo]');
      lines.push(`    echo IconResource=${ICON_FILENAME},0`);
      lines.push('    echo [ViewState]');
      lines.push('    echo Mode=');
      lines.push('    echo Vid=');
      lines.push('    echo FolderType=Generic');
      lines.push('  ) > desktop.ini');
      lines.push('  attrib +h +s desktop.ini');
      lines.push(`  attrib +h "${ICON_FILENAME}"`);
      lines.push('  attrib +r .');
      lines.push('  echo   [OK] Root folder');
      lines.push(')');
    } else {
      lines.push(`if exist "${winRel}\\${ICON_FILENAME}" (`);
      lines.push(`  attrib -h -s "${winRel}\\desktop.ini" >nul 2>&1`);
      lines.push(`  attrib -h "${winRel}\\${ICON_FILENAME}" >nul 2>&1`);
      lines.push('  (');
      lines.push('    echo [.ShellClassInfo]');
      lines.push(`    echo IconResource=${ICON_FILENAME},0`);
      lines.push('    echo [ViewState]');
      lines.push('    echo Mode=');
      lines.push('    echo Vid=');
      lines.push('    echo FolderType=Generic');
      lines.push(`  ) > "${winRel}\\desktop.ini"`);
      lines.push(`  attrib +h +s "${winRel}\\desktop.ini"`);
      lines.push(`  attrib +h "${winRel}\\${ICON_FILENAME}"`);
      lines.push(`  attrib +r "${winRel}"`);
      lines.push(`  echo   [OK] ${winRel}`);
      lines.push(')');
    }
  }

  lines.push('echo.');
  lines.push('ie4uinit.exe -show >nul 2>&1');
  lines.push('echo Done! Press F5 in Windows File Explorer to refresh icons.');
  lines.push('echo.');
  lines.push('pause');
  return lines.join('\r\n');
}

export async function writeBatchApplyScriptToFolder(
  dirHandle: FSADirectoryHandleLike,
  relativeFolderPaths: string[]
): Promise<{ ok: true; filename: string } | { ok: false; message: string }> {
  const granted = await ensureReadWritePermission(dirHandle);
  if (!granted) {
    return { ok: false, message: 'Write permission was not granted for this location.' };
  }
  try {
    await writeFileToHandle(
      dirHandle,
      BATCH_APPLY_BAT_FILENAME,
      buildBatchApplyBatContent(relativeFolderPaths)
    );
    return { ok: true, filename: BATCH_APPLY_BAT_FILENAME };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Could not save batch script here.',
    };
  }
}
