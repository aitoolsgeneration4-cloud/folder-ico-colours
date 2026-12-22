import { useEffect, useRef } from 'react';
import { FolderDesign } from '../types/folder';
import { renderFolderToCanvas } from '../utils/folderRenderer';

interface CoverThumbProps {
  presetId: string;
  tabHex: string;
  size?: number;
  className?: string;
}

export function CoverThumb({ presetId, tabHex, size = 76, className = '' }: CoverThumbProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const design: FolderDesign = {
      color: {
        hex: tabHex,
        useGradient: false,
        gradientEndHex: tabHex,
        gradientAngle: 145,
        finish: 'gloss',
        style: 'win11',
      },
      iconBadge: null,
      cover: {
        presetId,
        name: presetId,
        zoom: 1,
        panX: 0,
        panY: 0,
        opacity: 1,
        keepColoredTab: true,
        showFrontRim: true,
      },
      sticker: null,
    };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderFolderToCanvas(canvas, design, size, { dpr });
  }, [presetId, tabHex, size]);

  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={className}
    />
  );
}
