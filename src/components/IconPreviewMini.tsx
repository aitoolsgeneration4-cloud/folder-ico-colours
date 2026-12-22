import { useEffect, useRef } from 'react';
import { FolderDesign } from '../types/folder';
import { renderFolderToCanvas } from '../utils/folderRenderer';

interface IconPreviewMiniProps {
  baseColorHex: string;
  badgeId: string;
  badgeColor: string;
  showBackdrop: boolean;
  backdropColor: string;
  style: FolderDesign['color']['style'];
  size?: number;
}

export function IconPreviewMini({
  baseColorHex,
  badgeId,
  badgeColor,
  showBackdrop,
  backdropColor,
  style,
  size = 54,
}: IconPreviewMiniProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const design: FolderDesign = {
      color: {
        hex: baseColorHex,
        useGradient: false,
        gradientEndHex: baseColorHex,
        gradientAngle: 145,
        finish: 'gloss',
        style,
      },
      iconBadge: {
        id: badgeId,
        scale: 0.78,
        offsetX: 0,
        offsetY: 6,
        color: badgeColor,
        showBackdrop,
        backdropColor,
      },
      cover: null,
      sticker: null,
    };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderFolderToCanvas(canvas, design, size, { dpr });
  }, [baseColorHex, badgeId, badgeColor, showBackdrop, backdropColor, style, size]);

  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      style={{ width: size, height: size }}
    />
  );
}
