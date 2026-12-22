import { FolderDesign, FolderStyle } from '../types/folder';
import { getDerivedFolderShades, mixHex, shiftLightness } from './colorMath';

// Simple in-memory cache for uploaded data URLs so redraws stay instant
const imageCache = new Map<string, HTMLImageElement>();

export function loadImageCached(dataUrl: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(dataUrl);
  if (cached && cached.complete) {
    return Promise.resolve(cached);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageCache.set(dataUrl, img);
      resolve(img);
    };
    img.onerror = (err) => reject(err);
    img.src = dataUrl;
  });
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function traceBackPath(ctx: CanvasRenderingContext2D, s: number, style: FolderStyle) {
  const x = s * 0.07;
  const y = s * 0.16;
  const w = s * 0.86;
  const h = s * 0.69;

  ctx.beginPath();
  if (style === 'win10') {
    const r = s * 0.025;
    const tabW = w * 0.36;
    const tabH = s * 0.085;
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + tabW - s * 0.025, y);
    ctx.lineTo(x + tabW + s * 0.03, y + tabH);
    ctx.lineTo(x + w - r, y + tabH);
    ctx.quadraticCurveTo(x + w, y + tabH, x + w, y + tabH + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
  } else if (style === 'macos') {
    const r = s * 0.07;
    const tabW = w * 0.35;
    const tabH = s * 0.07;
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + tabW - s * 0.03, y);
    ctx.bezierCurveTo(x + tabW + s * 0.015, y, x + tabW + s * 0.03, y + tabH, x + tabW + s * 0.07, y + tabH);
    ctx.lineTo(x + w - r, y + tabH);
    ctx.quadraticCurveTo(x + w, y + tabH, x + w, y + tabH + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
  } else {
    // Windows 11 smooth modern folder silhouette
    const r = s * 0.055;
    const tabW = w * 0.34;
    const tabDrop = s * 0.088;
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + tabW, y);
    ctx.bezierCurveTo(x + tabW + s * 0.05, y, x + tabW + s * 0.06, y + tabDrop, x + tabW + s * 0.11, y + tabDrop);
    ctx.lineTo(x + w - r, y + tabDrop);
    ctx.quadraticCurveTo(x + w, y + tabDrop, x + w, y + tabDrop + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
  }
  ctx.closePath();
}

function traceFrontPath(ctx: CanvasRenderingContext2D, s: number, style: FolderStyle) {
  const x = s * 0.07;
  const w = s * 0.86;
  const bottom = s * 0.85;

  ctx.beginPath();
  if (style === 'win10') {
    const topY = s * 0.28;
    const r = s * 0.025;
    ctx.moveTo(x + r, topY);
    ctx.lineTo(x + w - r, topY);
    ctx.quadraticCurveTo(x + w, topY, x + w, topY + r);
    ctx.lineTo(x + w, bottom - r);
    ctx.quadraticCurveTo(x + w, bottom, x + w - r, bottom);
    ctx.lineTo(x + r, bottom);
    ctx.quadraticCurveTo(x, bottom, x, bottom - r);
    ctx.lineTo(x, topY + r);
    ctx.quadraticCurveTo(x, topY, x + r, topY);
  } else if (style === 'macos') {
    const topY = s * 0.27;
    const r = s * 0.068;
    ctx.moveTo(x + r, topY);
    ctx.lineTo(x + w - r, topY);
    ctx.quadraticCurveTo(x + w, topY, x + w, topY + r);
    ctx.lineTo(x + w, bottom - r);
    ctx.quadraticCurveTo(x + w, bottom, x + w - r, bottom);
    ctx.lineTo(x + r, bottom);
    ctx.quadraticCurveTo(x, bottom, x, bottom - r);
    ctx.lineTo(x, topY + r);
    ctx.quadraticCurveTo(x, topY, x + r, topY);
  } else {
    // Windows 11 gentle sloped flap front
    const r = s * 0.055;
    const topLeft = s * 0.295;
    const topRight = s * 0.258;
    const slopeStart = x + w * 0.36;
    const slopeEnd = x + w * 0.48;
    ctx.moveTo(x + r, topLeft);
    ctx.lineTo(slopeStart, topLeft);
    ctx.bezierCurveTo(
      slopeStart + w * 0.05,
      topLeft,
      slopeEnd - w * 0.05,
      topRight,
      slopeEnd,
      topRight
    );
    ctx.lineTo(x + w - r, topRight);
    ctx.quadraticCurveTo(x + w, topRight, x + w, topRight + r);
    ctx.lineTo(x + w, bottom - r);
    ctx.quadraticCurveTo(x + w, bottom, x + w - r, bottom);
    ctx.lineTo(x + r, bottom);
    ctx.quadraticCurveTo(x, bottom, x, bottom - r);
    ctx.lineTo(x, topLeft + r);
    ctx.quadraticCurveTo(x, topLeft, x + r, topLeft);
  }
  ctx.closePath();
}

function makeAngleGradient(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  angleDeg: number,
  startHex: string,
  endHex: string
) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const len = Math.max(w, h) * 0.65;
  const gx0 = cx - Math.cos(rad) * len;
  const gy0 = cy - Math.sin(rad) * len;
  const gx1 = cx + Math.cos(rad) * len;
  const gy1 = cy + Math.sin(rad) * len;
  const grad = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
  grad.addColorStop(0, startHex);
  grad.addColorStop(1, endHex);
  return grad;
}

// High-craft procedural cover artwork renderer (sharp at any ICO size!)
export function drawCoverPreset(
  ctx: CanvasRenderingContext2D,
  presetId: string,
  x: number,
  y: number,
  w: number,
  h: number
) {
  ctx.save();
  ctx.translate(x, y);

  switch (presetId) {
    case 'wave-aurora': {
      // Iconic vivid wave ribbon like the "Personal" folder screenshot
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#4F46E5');
      bg.addColorStop(0.5, '#C026D3');
      bg.addColorStop(1, '#EC4899');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Soft bright cyan swell from left
      const g1 = ctx.createRadialGradient(w * 0.15, h * 0.72, 0, w * 0.15, h * 0.72, w * 0.68);
      g1.addColorStop(0, 'rgba(34, 211, 238, 0.92)');
      g1.addColorStop(0.6, 'rgba(56, 189, 248, 0.35)');
      g1.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, w, h);

      // Flowing wave band 1
      ctx.beginPath();
      ctx.moveTo(0, h * 0.38);
      ctx.bezierCurveTo(w * 0.3, h * 0.08, w * 0.62, h * 0.78, w, h * 0.25);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      const wg1 = ctx.createLinearGradient(0, h * 0.2, w, h * 0.9);
      wg1.addColorStop(0, '#F472B6');
      wg1.addColorStop(0.45, '#A855F7');
      wg1.addColorStop(1, '#2563EB');
      ctx.fillStyle = wg1;
      ctx.fill();

      // Luminous top silk ribbon
      ctx.beginPath();
      ctx.moveTo(0, h * 0.62);
      ctx.bezierCurveTo(w * 0.28, h * 0.24, w * 0.66, h * 0.88, w, h * 0.42);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      const wg2 = ctx.createLinearGradient(0, h * 0.35, w, h);
      wg2.addColorStop(0, 'rgba(255,255,255,0.65)');
      wg2.addColorStop(0.35, 'rgba(56,189,248,0.88)');
      wg2.addColorStop(0.85, 'rgba(79,70,229,0.95)');
      ctx.fillStyle = wg2;
      ctx.fill();

      // Delicate inner cream ribbon
      ctx.beginPath();
      ctx.moveTo(0, h * 0.82);
      ctx.bezierCurveTo(w * 0.38, h * 0.52, w * 0.7, h * 0.96, w, h * 0.68);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fillStyle = 'rgba(253, 242, 248, 0.32)';
      ctx.fill();
      break;
    }

    case 'wave-ocean': {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#0EA5E9');
      bg.addColorStop(1, '#1E3A8A');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.beginPath();
      ctx.moveTo(0, h * 0.45);
      ctx.bezierCurveTo(w * 0.35, h * 0.15, w * 0.65, h * 0.75, w, h * 0.3);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, h * 0.68);
      ctx.bezierCurveTo(w * 0.32, h * 0.42, w * 0.7, h * 0.92, w, h * 0.58);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.48)';
      ctx.fill();
      break;
    }

    case 'wave-sunset': {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#FB7185');
      bg.addColorStop(0.5, '#F97316');
      bg.addColorStop(1, '#FACC15');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.beginPath();
      ctx.moveTo(0, h * 0.5);
      ctx.bezierCurveTo(w * 0.3, h * 0.18, w * 0.72, h * 0.78, w, h * 0.38);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fillStyle = 'rgba(225, 29, 72, 0.45)';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, h * 0.72);
      ctx.bezierCurveTo(w * 0.4, h * 0.46, w * 0.68, h * 0.96, w, h * 0.66);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 247, 237, 0.42)';
      ctx.fill();
      break;
    }

    case 'wave-emerald': {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#047857');
      bg.addColorStop(0.6, '#10B981');
      bg.addColorStop(1, '#5EEAD4');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.beginPath();
      ctx.moveTo(0, h * 0.44);
      ctx.bezierCurveTo(w * 0.34, h * 0.74, w * 0.65, h * 0.14, w, h * 0.48);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fillStyle = 'rgba(167, 243, 208, 0.45)';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, h * 0.7);
      ctx.bezierCurveTo(w * 0.3, h * 0.44, w * 0.74, h * 0.9, w, h * 0.66);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fillStyle = 'rgba(6, 78, 59, 0.38)';
      ctx.fill();
      break;
    }

    case 'dubai-skyline': {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0284C7');
      sky.addColorStop(0.6, '#7DD3FC');
      sky.addColorStop(1, '#E0F2FE');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Soft sun glow
      const sun = ctx.createRadialGradient(w * 0.78, h * 0.25, 0, w * 0.78, h * 0.25, w * 0.3);
      sun.addColorStop(0, 'rgba(255,255,255,0.85)');
      sun.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);

      // Clouds
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(w * 0.22, h * 0.26, w * 0.16, h * 0.06, 0, 0, Math.PI * 2);
      ctx.ellipse(w * 0.33, h * 0.24, w * 0.12, h * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();

      // City skyline silhouette with tapered Burj tower
      const buildings: Array<[number, number, number, string]> = [
        [0.02, 0.1, 0.38, '#1E3A5F'],
        [0.14, 0.08, 0.52, '#2B5B84'],
        [0.24, 0.09, 0.44, '#1E3A5F'],
        [0.35, 0.07, 0.6, '#3B82F6'],
        [0.58, 0.09, 0.48, '#2563EB'],
        [0.69, 0.11, 0.56, '#1E3A5F'],
        [0.82, 0.1, 0.42, '#2B5B84'],
        [0.91, 0.09, 0.34, '#0F172A'],
      ];
      buildings.forEach(([bx, bw, bh, col]) => {
        ctx.fillStyle = col;
        ctx.fillRect(w * bx, h * (1 - bh), w * bw, h * bh);
      });
      // Spire tower in center
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(w * 0.495, h * 0.08);
      ctx.lineTo(w * 0.515, h * 0.45);
      ctx.lineTo(w * 0.545, h);
      ctx.lineTo(w * 0.445, h);
      ctx.lineTo(w * 0.475, h * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.globalAlpha = 0.25;
      ctx.fillRect(w * 0.495, h * 0.08, w * 0.05, h * 0.92);
      ctx.globalAlpha = 1;
      break;
    }

    case 'maldives-sunset': {
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
      sky.addColorStop(0, '#F59E0B');
      sky.addColorStop(0.55, '#FDE68A');
      sky.addColorStop(1, '#FB923C');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Sun
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.arc(w * 0.62, h * 0.48, w * 0.12, 0, Math.PI * 2);
      ctx.fill();

      // Ocean
      const sea = ctx.createLinearGradient(0, h * 0.62, 0, h);
      sea.addColorStop(0, '#0284C7');
      sea.addColorStop(1, '#0F172A');
      ctx.fillStyle = sea;
      ctx.fillRect(0, h * 0.62, w, h * 0.38);

      // Sun reflection
      ctx.fillStyle = 'rgba(253, 224, 71, 0.55)';
      for (let i = 0; i < 6; i++) {
        const rw = w * (0.22 - i * 0.025);
        ctx.fillRect(w * 0.62 - rw / 2, h * (0.65 + i * 0.05), rw, h * 0.02);
      }

      // Sand island left
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.74);
      ctx.quadraticCurveTo(w * 0.25, h * 0.68, w * 0.38, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Palm silhouette
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = w * 0.032;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w * 0.16, h * 0.85);
      ctx.quadraticCurveTo(w * 0.24, h * 0.52, w * 0.36, h * 0.32);
      ctx.stroke();
      const fronds = [-0.6, -0.1, 0.4, 0.9, 1.8, 2.5];
      fronds.forEach((ang) => {
        ctx.beginPath();
        ctx.lineWidth = w * 0.022;
        ctx.moveTo(w * 0.36, h * 0.32);
        ctx.quadraticCurveTo(
          w * 0.36 + Math.cos(ang) * w * 0.15,
          h * 0.32 + Math.sin(ang) * w * 0.11 - h * 0.06,
          w * 0.36 + Math.cos(ang) * w * 0.22,
          h * 0.32 + Math.sin(ang) * w * 0.19
        );
        ctx.stroke();
      });
      break;
    }

    case 'italy-dusk': {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#3B82F6');
      sky.addColorStop(0.6, '#93C5FD');
      sky.addColorStop(1, '#FDE68A');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Colosseum-like warm travertine facade
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.moveTo(w * 0.12, h);
      ctx.lineTo(w * 0.18, h * 0.28);
      ctx.quadraticCurveTo(w * 0.52, h * 0.16, w * 0.84, h * 0.4);
      ctx.lineTo(w * 0.92, h);
      ctx.closePath();
      ctx.fill();

      // Lighter front stone
      ctx.fillStyle = '#FCD34D';
      ctx.beginPath();
      ctx.moveTo(w * 0.22, h);
      ctx.lineTo(w * 0.26, h * 0.33);
      ctx.quadraticCurveTo(w * 0.52, h * 0.24, w * 0.78, h * 0.44);
      ctx.lineTo(w * 0.84, h);
      ctx.closePath();
      ctx.fill();

      // Arches
      ctx.fillStyle = '#78350F';
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 5; col++) {
          const ax = w * (0.28 + col * 0.1);
          const ay = h * (0.44 + row * 0.18);
          if (col === 4 && row === 0) continue;
          ctx.beginPath();
          ctx.arc(ax, ay, w * 0.028, Math.PI, 0);
          ctx.lineTo(ax + w * 0.028, ay + h * 0.09);
          ctx.lineTo(ax - w * 0.028, ay + h * 0.09);
          ctx.closePath();
          ctx.fill();
        }
      }
      break;
    }

    case 'turkey-balloons': {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#60A5FA');
      sky.addColorStop(0.55, '#FBCFE8');
      sky.addColorStop(1, '#FDBA74');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Hills
      ctx.fillStyle = '#9A3412';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.74);
      ctx.quadraticCurveTo(w * 0.25, h * 0.58, w * 0.5, h * 0.76);
      ctx.quadraticCurveTo(w * 0.78, h * 0.62, w, h * 0.78);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#C2410C';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.85);
      ctx.quadraticCurveTo(w * 0.32, h * 0.72, w * 0.65, h * 0.88);
      ctx.quadraticCurveTo(w * 0.85, h * 0.78, w, h * 0.88);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Hot air balloons
      const balloons: Array<[number, number, number, string]> = [
        [0.24, 0.36, 0.11, '#EA580C'],
        [0.52, 0.26, 0.085, '#E11D48'],
        [0.74, 0.42, 0.075, '#0284C7'],
        [0.39, 0.5, 0.055, '#F59E0B'],
        [0.64, 0.18, 0.045, '#7C3AED'],
      ];
      balloons.forEach(([bx, by, br, col]) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(w * bx, h * by, w * br, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF3C7';
        ctx.fillRect(w * bx - w * br * 0.18, h * by + w * br * 0.92, w * br * 0.36, w * br * 0.28);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(w * bx, h * by, w * br * 0.32, w * br * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }

    case 'winter-slopes': {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#1D4ED8');
      sky.addColorStop(0.55, '#93C5FD');
      sky.addColorStop(1, '#F8FAFC');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Distant snowy ridge
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.58);
      ctx.lineTo(w * 0.28, h * 0.32);
      ctx.lineTo(w * 0.56, h * 0.52);
      ctx.lineTo(w * 0.82, h * 0.28);
      ctx.lineTo(w, h * 0.48);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Foreground bright snow slope
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.45);
      ctx.quadraticCurveTo(w * 0.48, h * 0.65, w, h * 0.82);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Subtle snowflakes
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      [
        [0.14, 0.2], [0.35, 0.16], [0.68, 0.24], [0.86, 0.18], [0.48, 0.35], [0.22, 0.4],
      ].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.arc(w * sx, h * sy, w * 0.015, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }

    case 'summer-pool': {
      const water = ctx.createLinearGradient(0, 0, w, h);
      water.addColorStop(0, '#06B6D4');
      water.addColorStop(0.5, '#22D3EE');
      water.addColorStop(1, '#0891B2');
      ctx.fillStyle = water;
      ctx.fillRect(0, 0, w, h);

      // Caustic ripples
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = w * 0.018;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(w * (0.25 + i * 0.2), h * (0.35 + (i % 2) * 0.35), w * 0.16, 0, Math.PI * 1.4);
        ctx.stroke();
      }
      // Pink float ring
      ctx.strokeStyle = '#EC4899';
      ctx.lineWidth = w * 0.11;
      ctx.beginPath();
      ctx.arc(w * 0.56, h * 0.56, w * 0.17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = w * 0.025;
      ctx.beginPath();
      ctx.arc(w * 0.56, h * 0.56, w * 0.19, Math.PI * 1.1, Math.PI * 1.65);
      ctx.stroke();
      break;
    }

    case 'alpine-peaks': {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0F172A');
      sky.addColorStop(0.55, '#475569');
      sky.addColorStop(1, '#94A3B8');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Back peak
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(w * 0.28, h * 0.26);
      ctx.lineTo(w * 0.62, h);
      ctx.closePath();
      ctx.fill();

      // Main peak
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(w * 0.25, h);
      ctx.lineTo(w * 0.66, h * 0.2);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Snow caps
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(w * 0.66, h * 0.2);
      ctx.lineTo(w * 0.54, h * 0.43);
      ctx.lineTo(w * 0.62, h * 0.39);
      ctx.lineTo(w * 0.68, h * 0.46);
      ctx.lineTo(w * 0.77, h * 0.43);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w * 0.28, h * 0.26);
      ctx.lineTo(w * 0.19, h * 0.45);
      ctx.lineTo(w * 0.28, h * 0.41);
      ctx.lineTo(w * 0.37, h * 0.45);
      ctx.closePath();
      ctx.fill();

      // Calm lake reflection
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.fillRect(0, h * 0.78, w, h * 0.22);
      break;
    }

    case 'midnight-aurora': {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#020617');
      sky.addColorStop(0.6, '#0F172A');
      sky.addColorStop(1, '#1E293B');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Glowing green-cyan aurora curtains
      const au = ctx.createLinearGradient(0, h * 0.1, w, h * 0.68);
      au.addColorStop(0, 'rgba(16, 185, 129, 0.05)');
      au.addColorStop(0.35, 'rgba(52, 211, 153, 0.85)');
      au.addColorStop(0.65, 'rgba(56, 189, 248, 0.72)');
      au.addColorStop(1, 'rgba(168, 85, 247, 0.55)');
      ctx.fillStyle = au;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.55);
      ctx.bezierCurveTo(w * 0.25, h * 0.1, w * 0.6, h * 0.68, w, h * 0.2);
      ctx.lineTo(w, h * 0.52);
      ctx.bezierCurveTo(w * 0.6, h * 0.85, w * 0.3, h * 0.32, 0, h * 0.72);
      ctx.closePath();
      ctx.fill();

      // Stars
      ctx.fillStyle = '#FFFFFF';
      [[0.12, 0.18], [0.28, 0.12], [0.56, 0.2], [0.76, 0.12], [0.9, 0.28], [0.42, 0.15]].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.arc(w * sx, h * sy, w * 0.01, 0, Math.PI * 2);
        ctx.fill();
      });

      // Pine tree horizon
      ctx.fillStyle = '#020617';
      ctx.fillRect(0, h * 0.84, w, h * 0.16);
      for (let i = 0; i < 12; i++) {
        const tx = (i / 11) * w;
        const th = h * (0.14 + ((i * 37) % 10) * 0.012);
        ctx.beginPath();
        ctx.moveTo(tx, h * 0.84 - th);
        ctx.lineTo(tx + w * 0.045, h * 0.86);
        ctx.lineTo(tx - w * 0.045, h * 0.86);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'desert-dunes': {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#FDBA74');
      sky.addColorStop(0.5, '#FB923C');
      sky.addColorStop(1, '#EA580C');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#FFF7ED';
      ctx.beginPath();
      ctx.arc(w * 0.76, h * 0.28, w * 0.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#C2410C';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.56);
      ctx.quadraticCurveTo(w * 0.35, h * 0.38, w * 0.68, h * 0.68);
      ctx.lineTo(w, h * 0.55);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#9A3412';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.74);
      ctx.quadraticCurveTo(w * 0.45, h * 0.58, w, h * 0.8);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'bauhaus-studio': {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(0, 0, w * 0.45, h * 0.58);
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(w * 0.72, h * 0.36, w * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(w * 0.35, h * 0.58, w * 0.65, h * 0.42);
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(w * 0.35, h * 0.58);
      ctx.lineTo(w * 0.35, h);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'blueprint-grid': {
      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = Math.max(1, w * 0.008);
      const step = w / 10;
      for (let gx = step; gx < w; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = step; gy < h; gy += step) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = Math.max(1.5, w * 0.016);
      ctx.strokeRect(w * 0.22, h * 0.22, w * 0.56, h * 0.56);
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, w * 0.18, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'soft-linen':
    default: {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#F5F5F4');
      bg.addColorStop(1, '#D6D3D1');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(120,113,108,0.14)';
      ctx.lineWidth = Math.max(1, w * 0.006);
      for (let i = 0; i < h; i += w * 0.045) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
      break;
    }
  }

  ctx.restore();
}

// Vector icon glyph drawing helper (normalized inside a [-1, 1] unit box scaled to `r`)
export function drawVectorBadgeGlyph(
  ctx: CanvasRenderingContext2D,
  id: string,
  cx: number,
  cy: number,
  r: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, r * 0.19);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawStar = (sx: number, sy: number, outerR: number) => {
    const innerR = outerR * 0.44;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? outerR : innerR;
      const ang = (Math.PI / 5) * i - Math.PI / 2;
      const px = sx + Math.cos(ang) * rad;
      const py = sy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  };

  switch (id) {
    case 'check':
      ctx.beginPath();
      ctx.moveTo(-r * 0.56, r * 0.04);
      ctx.lineTo(-r * 0.16, r * 0.44);
      ctx.lineTo(r * 0.6, -r * 0.42);
      ctx.stroke();
      break;
    case 'cross':
      ctx.beginPath();
      ctx.moveTo(-r * 0.46, -r * 0.46);
      ctx.lineTo(r * 0.46, r * 0.46);
      ctx.moveTo(r * 0.46, -r * 0.46);
      ctx.lineTo(-r * 0.46, r * 0.46);
      ctx.stroke();
      break;
    case 'download':
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.58);
      ctx.lineTo(0, r * 0.28);
      ctx.moveTo(-r * 0.42, -r * 0.08);
      ctx.lineTo(0, r * 0.34);
      ctx.lineTo(r * 0.42, -r * 0.08);
      ctx.moveTo(-r * 0.55, r * 0.58);
      ctx.lineTo(r * 0.55, r * 0.58);
      ctx.stroke();
      break;
    case 'star-1':
      drawStar(0, 0, r * 0.68);
      break;
    case 'star-2':
      drawStar(-r * 0.4, 0, r * 0.38);
      drawStar(r * 0.4, 0, r * 0.38);
      break;
    case 'star-3':
      drawStar(0, -r * 0.34, r * 0.32);
      drawStar(-r * 0.42, r * 0.28, r * 0.32);
      drawStar(r * 0.42, r * 0.28, r * 0.32);
      break;
    case 'exclamation':
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.6);
      ctx.lineTo(0, r * 0.14);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, r * 0.52, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'lock':
      roundedRectPath(ctx, -r * 0.5, -r * 0.08, r * 1.0, r * 0.72, r * 0.16);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -r * 0.12, r * 0.3, Math.PI, 0);
      ctx.stroke();
      break;
    case 'heart':
      ctx.beginPath();
      ctx.moveTo(0, r * 0.62);
      ctx.bezierCurveTo(-r * 0.85, r * 0.06, -r * 0.82, -r * 0.66, 0, -r * 0.22);
      ctx.bezierCurveTo(r * 0.82, -r * 0.66, r * 0.85, r * 0.06, 0, r * 0.62);
      ctx.fill();
      break;
    case 'music':
      ctx.beginPath();
      ctx.arc(-r * 0.32, r * 0.42, r * 0.22, 0, Math.PI * 2);
      ctx.arc(r * 0.38, r * 0.28, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = r * 0.15;
      ctx.beginPath();
      ctx.moveTo(-r * 0.14, r * 0.42);
      ctx.lineTo(-r * 0.14, -r * 0.42);
      ctx.lineTo(r * 0.56, -r * 0.56);
      ctx.lineTo(r * 0.56, r * 0.28);
      ctx.stroke();
      break;
    case 'home':
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, r * 0.04);
      ctx.lineTo(0, -r * 0.56);
      ctx.lineTo(r * 0.62, r * 0.04);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, r * 0.02);
      ctx.lineTo(-r * 0.42, r * 0.56);
      ctx.lineTo(r * 0.42, r * 0.56);
      ctx.lineTo(r * 0.42, r * 0.02);
      ctx.stroke();
      break;
    case 'briefcase':
      roundedRectPath(ctx, -r * 0.58, -r * 0.26, r * 1.16, r * 0.82, r * 0.14);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.26, -r * 0.26);
      ctx.lineTo(-r * 0.26, -r * 0.5);
      ctx.lineTo(r * 0.26, -r * 0.5);
      ctx.lineTo(r * 0.26, -r * 0.26);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.56, r * 0.08);
      ctx.lineTo(r * 0.56, r * 0.08);
      ctx.stroke();
      break;
    case 'gear': {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = r * 0.2;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.48, Math.sin(a) * r * 0.48);
        ctx.lineTo(Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66);
        ctx.stroke();
      }
      break;
    }
    case 'gamepad':
      roundedRectPath(ctx, -r * 0.68, -r * 0.34, r * 1.36, r * 0.76, r * 0.34);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.36, -r * 0.08);
      ctx.lineTo(-r * 0.36, r * 0.16);
      ctx.moveTo(-r * 0.48, r * 0.04);
      ctx.lineTo(-r * 0.24, r * 0.04);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.34, -r * 0.06, r * 0.08, 0, Math.PI * 2);
      ctx.arc(r * 0.2, r * 0.12, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'code':
      ctx.beginPath();
      ctx.moveTo(-r * 0.34, -r * 0.38);
      ctx.lineTo(-r * 0.64, 0);
      ctx.lineTo(-r * 0.34, r * 0.38);
      ctx.moveTo(r * 0.34, -r * 0.38);
      ctx.lineTo(r * 0.64, 0);
      ctx.lineTo(r * 0.34, r * 0.38);
      ctx.moveTo(r * 0.12, -r * 0.5);
      ctx.lineTo(-r * 0.12, r * 0.5);
      ctx.stroke();
      break;
    case 'book':
      roundedRectPath(ctx, -r * 0.46, -r * 0.56, r * 0.92, r * 1.12, r * 0.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.22, -r * 0.56);
      ctx.lineTo(-r * 0.22, r * 0.56);
      ctx.stroke();
      break;
    case 'mail':
      roundedRectPath(ctx, -r * 0.6, -r * 0.4, r * 1.2, r * 0.82, r * 0.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.56, -r * 0.34);
      ctx.lineTo(0, r * 0.1);
      ctx.lineTo(r * 0.56, -r * 0.34);
      ctx.stroke();
      break;
    case 'camera':
      roundedRectPath(ctx, -r * 0.62, -r * 0.32, r * 1.24, r * 0.86, r * 0.14);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.24, -r * 0.32);
      ctx.lineTo(-r * 0.14, -r * 0.52);
      ctx.lineTo(r * 0.14, -r * 0.52);
      ctx.lineTo(r * 0.24, -r * 0.32);
      ctx.stroke();
      break;
    case 'video':
      roundedRectPath(ctx, -r * 0.64, -r * 0.36, r * 0.88, r * 0.72, r * 0.12);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.26, -r * 0.1);
      ctx.lineTo(r * 0.66, -r * 0.34);
      ctx.lineTo(r * 0.66, r * 0.34);
      ctx.lineTo(r * 0.26, r * 0.1);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'cloud':
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, r * 0.38);
      ctx.arc(-r * 0.36, r * 0.12, r * 0.28, Math.PI * 0.5, Math.PI * 1.5);
      ctx.arc(0, -r * 0.14, r * 0.36, Math.PI * 1.05, Math.PI * 1.92);
      ctx.arc(r * 0.38, r * 0.12, r * 0.26, Math.PI * 1.5, Math.PI * 0.5);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'shield':
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.6);
      ctx.lineTo(r * 0.52, -r * 0.36);
      ctx.lineTo(r * 0.44, r * 0.18);
      ctx.quadraticCurveTo(0, r * 0.64, 0, r * 0.64);
      ctx.quadraticCurveTo(0, r * 0.64, -r * 0.44, r * 0.18);
      ctx.lineTo(-r * 0.52, -r * 0.36);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'flag':
      ctx.beginPath();
      ctx.moveTo(-r * 0.38, r * 0.62);
      ctx.lineTo(-r * 0.38, -r * 0.58);
      ctx.lineTo(r * 0.5, -r * 0.3);
      ctx.lineTo(-r * 0.38, 0);
      ctx.stroke();
      break;
    case 'clock':
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.34);
      ctx.lineTo(0, 0);
      ctx.lineTo(r * 0.26, r * 0.16);
      ctx.stroke();
      break;
    case 'bolt':
      ctx.beginPath();
      ctx.moveTo(r * 0.12, -r * 0.62);
      ctx.lineTo(-r * 0.42, r * 0.08);
      ctx.lineTo(0, r * 0.08);
      ctx.lineTo(-r * 0.14, r * 0.62);
      ctx.lineTo(r * 0.42, -r * 0.1);
      ctx.lineTo(0, -r * 0.1);
      ctx.closePath();
      ctx.fill();
      break;
    case 'flame':
      ctx.beginPath();
      ctx.moveTo(0, r * 0.6);
      ctx.bezierCurveTo(-r * 0.6, r * 0.4, -r * 0.52, -r * 0.18, -r * 0.08, -r * 0.62);
      ctx.bezierCurveTo(r * 0.06, -r * 0.3, r * 0.18, -r * 0.32, r * 0.26, -r * 0.44);
      ctx.bezierCurveTo(r * 0.62, -r * 0.08, r * 0.56, r * 0.45, 0, r * 0.6);
      ctx.fill();
      break;
    case 'pin':
      ctx.beginPath();
      ctx.arc(0, -r * 0.22, r * 0.32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, r * 0.12);
      ctx.lineTo(0, r * 0.62);
      ctx.stroke();
      break;
    case 'dollar':
      ctx.font = `700 ${Math.round(r * 1.45)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, r * 0.05);
      break;
    case 'chart':
      ctx.beginPath();
      ctx.moveTo(-r * 0.46, r * 0.5);
      ctx.lineTo(-r * 0.46, r * 0.1);
      ctx.moveTo(0, r * 0.5);
      ctx.lineTo(0, -r * 0.45);
      ctx.moveTo(r * 0.46, r * 0.5);
      ctx.lineTo(r * 0.46, -r * 0.1);
      ctx.stroke();
      break;
    case 'palette':
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      ctx.stroke();
      [[-0.24, -0.18], [0.06, -0.26], [0.28, -0.02], [-0.14, 0.2]].forEach(([px, py]) => {
        ctx.beginPath();
        ctx.arc(r * px, r * py, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    case 'globe':
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.26, r * 0.56, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.56, 0);
      ctx.lineTo(r * 0.56, 0);
      ctx.stroke();
      break;
    case 'archive':
      roundedRectPath(ctx, -r * 0.62, -r * 0.48, r * 1.24, r * 0.28, r * 0.08);
      ctx.stroke();
      roundedRectPath(ctx, -r * 0.5, -r * 0.2, r * 1.0, r * 0.72, r * 0.08);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.16, r * 0.08);
      ctx.lineTo(r * 0.16, r * 0.08);
      ctx.stroke();
      break;
    case 'trash':
      ctx.beginPath();
      ctx.moveTo(-r * 0.52, -r * 0.34);
      ctx.lineTo(r * 0.52, -r * 0.34);
      ctx.moveTo(-r * 0.2, -r * 0.52);
      ctx.lineTo(r * 0.2, -r * 0.52);
      ctx.stroke();
      roundedRectPath(ctx, -r * 0.4, -r * 0.34, r * 0.8, r * 0.88, r * 0.1);
      ctx.stroke();
      break;
    default:
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.stroke();
      break;
  }
  ctx.restore();
}

export function renderFolderToCanvas(
  canvas: HTMLCanvasElement,
  design: FolderDesign,
  logicalSize: number,
  options?: {
    customCoverImage?: HTMLImageElement | null;
    dpr?: number;
  }
) {
  const dpr = options?.dpr ?? 1;
  const pixelSize = Math.max(16, Math.round(logicalSize * dpr));
  if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
    canvas.width = pixelSize;
    canvas.height = pixelSize;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.clearRect(0, 0, pixelSize, pixelSize);
  ctx.scale(dpr, dpr);

  const s = logicalSize;
  const { color, cover, iconBadge, sticker } = design;
  const style = color.style || 'win11';
  const shades = getDerivedFolderShades(color.hex);
  const tabBase = color.tabHex || shades.backTab;

  // 1. Subtle ground contact shadow
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.20)';
  ctx.shadowBlur = s * 0.055;
  ctx.shadowOffsetY = s * 0.025;
  traceBackPath(ctx, s, style);
  ctx.fillStyle = tabBase;
  ctx.fill();
  ctx.restore();

  // 2. Back plate fill
  ctx.save();
  traceBackPath(ctx, s, style);
  const backGrad = ctx.createLinearGradient(0, s * 0.16, 0, s * 0.45);
  backGrad.addColorStop(0, shiftLightness(tabBase, 5));
  backGrad.addColorStop(1, shiftLightness(tabBase, -8));
  ctx.fillStyle = backGrad;
  ctx.fill();

  // Subtle back outline for crisp separation on white folders
  ctx.strokeStyle = shades.isVeryLight ? 'rgba(148, 163, 184, 0.5)' : 'rgba(15, 23, 42, 0.12)';
  ctx.lineWidth = Math.max(0.75, s * 0.008);
  ctx.stroke();
  ctx.restore();

  // 3. Soft recessed inner paper sliver
  ctx.save();
  roundedRectPath(ctx, s * 0.12, s * 0.228, s * 0.76, s * 0.12, s * 0.025);
  ctx.fillStyle = shades.isVeryDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.68)';
  ctx.fill();
  ctx.restore();

  // 4. Front flap base fill
  ctx.save();
  traceFrontPath(ctx, s, style);
  ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
  ctx.shadowBlur = s * 0.03;
  ctx.shadowOffsetY = -s * 0.008;

  if (color.useGradient && color.gradientEndHex) {
    ctx.fillStyle = makeAngleGradient(
      ctx,
      s * 0.07,
      s * 0.26,
      s * 0.86,
      s * 0.59,
      color.gradientAngle,
      color.hex,
      color.gradientEndHex
    );
  } else {
    const bodyGrad = ctx.createLinearGradient(0, s * 0.26, 0, s * 0.85);
    if (color.finish === 'flat') {
      bodyGrad.addColorStop(0, color.hex);
      bodyGrad.addColorStop(1, color.hex);
    } else {
      bodyGrad.addColorStop(0, shades.highlight);
      bodyGrad.addColorStop(1, shades.edge);
    }
    ctx.fillStyle = bodyGrad;
  }
  ctx.fill();
  ctx.restore();

  // 5. Cover artwork / user uploaded photo clipped neatly inside front flap
  if (cover && (cover.presetId || cover.customDataUrl)) {
    ctx.save();
    traceFrontPath(ctx, s, style);
    ctx.clip();

    const fx = s * 0.07;
    const fy = s * 0.25;
    const fw = s * 0.86;
    const fh = s * 0.61;
    ctx.globalAlpha = Math.max(0.15, Math.min(1, cover.opacity));

    if (cover.customDataUrl && options?.customCoverImage) {
      const img = options.customCoverImage;
      const imgRatio = img.width / img.height;
      const boxRatio = fw / fh;
      let drawW = fw;
      let drawH = fh;
      if (imgRatio > boxRatio) {
        drawH = fh;
        drawW = fh * imgRatio;
      } else {
        drawW = fw;
        drawH = fw / imgRatio;
      }
      drawW *= cover.zoom;
      drawH *= cover.zoom;
      const ox = fx + (fw - drawW) / 2 + (cover.panX / 100) * fw;
      const oy = fy + (fh - drawH) / 2 + (cover.panY / 100) * fh;
      ctx.drawImage(img, ox, oy, drawW, drawH);
    } else if (cover.presetId) {
      ctx.save();
      const cx = fx + fw / 2;
      const cy = fy + fh / 2;
      ctx.translate(cx + (cover.panX / 100) * fw, cy + (cover.panY / 100) * fh);
      ctx.scale(cover.zoom, cover.zoom);
      drawCoverPreset(ctx, cover.presetId, -fw / 2, -fh / 2, fw, fh);
      ctx.restore();
    }

    // Subtle thin bottom fold highlight so it reads unmistakably as a folder
    if (cover.showFrontRim) {
      const bottomShade = ctx.createLinearGradient(0, s * 0.72, 0, s * 0.85);
      bottomShade.addColorStop(0, 'rgba(0,0,0,0)');
      bottomShade.addColorStop(1, 'rgba(15,23,42,0.18)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = bottomShade;
      ctx.fillRect(fx, s * 0.72, fw, s * 0.14);
    }

    ctx.restore();
  }

  // 6. Surface finish lighting (Gloss / Matte / Flat)
  ctx.save();
  traceFrontPath(ctx, s, style);
  ctx.clip();

  if (color.finish === 'gloss') {
    const sheen = ctx.createLinearGradient(0, s * 0.25, 0, s * 0.6);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
    sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0.04)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, s * 0.24, s, s * 0.38);

    const baseRim = ctx.createLinearGradient(0, s * 0.79, 0, s * 0.86);
    baseRim.addColorStop(0, 'rgba(15,23,42,0)');
    baseRim.addColorStop(1, 'rgba(15,23,42,0.16)');
    ctx.fillStyle = baseRim;
    ctx.fillRect(0, s * 0.79, s, s * 0.08);
  } else if (color.finish === 'matte') {
    const matte = ctx.createLinearGradient(0, s * 0.25, 0, s * 0.85);
    matte.addColorStop(0, 'rgba(255,255,255,0.08)');
    matte.addColorStop(1, 'rgba(15,23,42,0.09)');
    ctx.fillStyle = matte;
    ctx.fillRect(0, s * 0.24, s, s * 0.62);
  }

  // Subtle top bevel edge highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = Math.max(0.8, s * 0.012);
  traceFrontPath(ctx, s, style);
  ctx.stroke();

  ctx.restore();

  // Outer crisp hairline stroke for light colors
  ctx.save();
  traceFrontPath(ctx, s, style);
  ctx.strokeStyle = shades.isVeryLight ? 'rgba(100, 116, 139, 0.42)' : mixHex(shades.stroke, '#000000', 0.1) + '28';
  ctx.lineWidth = Math.max(0.75, s * 0.008);
  ctx.stroke();
  ctx.restore();

  // 7. Vector Icon Badge overlay
  if (iconBadge) {
    const bx = s * 0.5 + (iconBadge.offsetX / 100) * s * 0.8;
    const by = s * 0.555 + (iconBadge.offsetY / 100) * s * 0.5;
    const br = s * 0.23 * iconBadge.scale;

    ctx.save();
    if (iconBadge.showBackdrop) {
      ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
      ctx.shadowBlur = s * 0.04;
      ctx.shadowOffsetY = s * 0.015;
      ctx.fillStyle = iconBadge.backdropColor || '#16A34A';
      ctx.beginPath();
      ctx.arc(bx, by, br * 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = 'transparent';
    }
    const glyphColor =
      iconBadge.color === 'default'
        ? iconBadge.showBackdrop
          ? '#FFFFFF'
          : shades.isVeryLight
            ? '#1E293B'
            : '#FFFFFF'
        : iconBadge.color;
    drawVectorBadgeGlyph(ctx, iconBadge.id, bx, by, br * (iconBadge.showBackdrop ? 0.85 : 1), glyphColor);
    ctx.restore();
  }

  // 8. Emoji Sticker overlay
  if (sticker && sticker.emoji) {
    const sx = s * 0.5 + (sticker.offsetX / 100) * s * 0.8;
    const sy = s * 0.56 + (sticker.offsetY / 100) * s * 0.5;
    const sr = s * 0.34 * sticker.scale;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate((sticker.rotation * Math.PI) / 180);

    if (sticker.showCircleBackdrop) {
      ctx.shadowColor = 'rgba(15, 23, 42, 0.18)';
      ctx.shadowBlur = s * 0.04;
      ctx.fillStyle = sticker.circleColor || '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, sr * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = 'transparent';
    }

    if (sticker.shadow) {
      ctx.shadowColor = 'rgba(15, 23, 42, 0.25)';
      ctx.shadowBlur = s * 0.045;
      ctx.shadowOffsetY = s * 0.02;
    }

    ctx.font = `${Math.round(sr)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sticker.emoji, 0, s * 0.015);
    ctx.restore();
  }

  ctx.restore();
}
