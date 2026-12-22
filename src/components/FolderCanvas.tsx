import { useEffect, useRef, useState } from 'react';
import { FolderDesign } from '../types/folder';
import { loadImageCached, renderFolderToCanvas } from '../utils/folderRenderer';

interface FolderCanvasProps {
  design: FolderDesign;
  size: number;
  className?: string;
  alt?: string;
}

export function FolderCanvas({ design, size, className = '', alt }: FolderCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loadedCover, setLoadedCover] = useState<{ url: string; img: HTMLImageElement } | null>(null);

  const customUrl = design.cover?.customDataUrl;

  useEffect(() => {
    let active = true;
    if (!customUrl) {
      setLoadedCover(null);
      return;
    }
    loadImageCached(customUrl)
      .then((img) => {
        if (active) setLoadedCover({ url: customUrl, img });
      })
      .catch(() => {
        if (active) setLoadedCover(null);
      });
    return () => {
      active = false;
    };
  }, [customUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderFolderToCanvas(canvas, design, size, {
      customCoverImage: loadedCover && loadedCover.url === customUrl ? loadedCover.img : null,
      dpr,
    });
  }, [design, size, loadedCover, customUrl]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={className}
      role="img"
      aria-label={alt || 'Folder icon preview'}
    />
  );
}
