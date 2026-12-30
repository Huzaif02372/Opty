import { RoleDefinition } from '../data/roles';
import { CardTheme, ThemeVariant } from '../data/themes';

export interface CardRenderState {
  name: string;
  role: RoleDefinition;
  theme: CardTheme;
  photoImage: HTMLImageElement | null;
  photoZoom: number; // 1.0 to 2.6
  photoOffsetX: number; // -1.0 to 1.0
  photoOffsetY: number; // -1.0 to 1.0
}

export interface LoadedCardAssets {
  masterOverlay: HTMLImageElement | null;
  ribbonMask: HTMLImageElement | null;
  defaultAvatar: HTMLImageElement | null;
  roleIcons: Record<string, HTMLImageElement | null>;
}

// Exact native dimensions of the final master reference artwork (16:9)
export const MASTER_W = 2688;
export const MASTER_H = 1512;

// Pixel-measured exact geometry inside the 2688x1512 final master artwork
export const AVATAR_CENTER_X = 740.5;
export const AVATAR_CENTER_Y = 730;
export const AVATAR_RADIUS = 440;

const NAME_PLATE_CX = 1918.5;
const NAME_PLATE_CY = 664.5;
const NAME_PLATE_MAX_W = 940;

const RIBBON_CX = 749;
const RIBBON_CY = 1120;

// Non-destructive color grading per theme — layout, typography, and mascot stay 100% locked!
const THEME_OVERLAY_STYLES: Record<
  ThemeVariant,
  { filter: string; wash?: [string, string, number]; stars?: boolean }
> = {
  'golden-celebration': {
    // 100% untouched original final master reference artwork
    filter: 'none',
  },
  'digital-future': {
    filter: 'hue-rotate(-46deg) saturate(1.18) brightness(1.02)',
    wash: ['rgba(36, 204, 255, 0.22)', 'rgba(10, 48, 120, 0.08)', 0.55],
  },
  'neon-night': {
    filter: 'hue-rotate(28deg) saturate(1.36) brightness(1.04)',
    wash: ['rgba(255, 72, 204, 0.22)', 'rgba(98, 22, 134, 0.08)', 0.5],
  },
  galaxy: {
    filter: 'hue-rotate(-24deg) saturate(1.16) brightness(0.97) contrast(1.05)',
    wash: ['rgba(124, 102, 255, 0.22)', 'rgba(18, 16, 72, 0.1)', 0.55],
    stars: true,
  },
  'tech-vision': {
    filter: 'hue-rotate(-16deg) saturate(0.76) contrast(1.08) brightness(1.01)',
    wash: ['rgba(120, 168, 220, 0.14)', 'rgba(12, 24, 42, 0.08)', 0.4],
  },
  'emerald-glow': {
    filter: 'hue-rotate(-96deg) saturate(1.15) brightness(1.02)',
    wash: ['rgba(44, 224, 146, 0.2)', 'rgba(8, 52, 34, 0.08)', 0.5],
  },
  'connected-world': {
    filter: 'hue-rotate(-58deg) saturate(1.24) brightness(1.03)',
    wash: ['rgba(78, 144, 255, 0.24)', 'rgba(12, 32, 92, 0.08)', 0.5],
  },
  'minimal-gold': {
    filter: 'saturate(0.38) contrast(1.08) brightness(0.98)',
    wash: ['rgba(242, 198, 92, 0.12)', 'rgba(10, 9, 8, 0.12)', 0.45],
  },
};

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRectPath(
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
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawRoleRibbonFill(
  ctx: CanvasRenderingContext2D,
  mask: HTMLImageElement | null,
  role: RoleDefinition
) {
  if (!mask) return;

  // Render a 100% solid opaque ribbon fill into the exact curved ribbon mask silhouette
  // (extended 3px underneath the master overlay's golden border for zero hairline gaps).
  const off = document.createElement('canvas');
  off.width = MASTER_W;
  off.height = MASTER_H;
  const octx = off.getContext('2d');
  if (!octx) return;

  // Pass 1: draw exact opaque ribbon silhouette mask
  octx.globalAlpha = 1;
  octx.globalCompositeOperation = 'source-over';
  octx.drawImage(mask, 0, 0, MASTER_W, MASTER_H);

  // Pass 2: solid opaque backing strictly inside mask so ZERO photo/background bleeds through
  octx.globalCompositeOperation = 'source-in';
  octx.fillStyle = role.ribbonBottom;
  octx.fillRect(420, 990, 660, 220);

  // Pass 3: rich glossy opaque gradient inside the existing opaque pixels
  octx.globalCompositeOperation = 'source-atop';
  const grad = octx.createLinearGradient(0, 1016, 0, 1184);
  grad.addColorStop(0, role.ribbonTop);
  grad.addColorStop(0.5, role.ribbonMid);
  grad.addColorStop(1, role.ribbonBottom);
  octx.fillStyle = grad;
  octx.fillRect(420, 990, 660, 220);

  // Subtle center glow strictly inside opaque ribbon pixels
  const sheen = octx.createRadialGradient(RIBBON_CX, 1106, 16, RIBBON_CX, 1118, 290);
  sheen.addColorStop(0, `${role.color}38`);
  sheen.addColorStop(1, 'rgba(0,0,0,0)');
  octx.fillStyle = sheen;
  octx.fillRect(420, 990, 660, 220);

  // Subtle satin top sheen
  const topSheen = octx.createLinearGradient(0, 1016, 0, 1094);
  topSheen.addColorStop(0, 'rgba(255,255,255,0.12)');
  topSheen.addColorStop(1, 'rgba(255,255,255,0)');
  octx.fillStyle = topSheen;
  octx.fillRect(420, 1005, 660, 95);

  octx.globalCompositeOperation = 'source-over';

  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(off, 0, 0, MASTER_W, MASTER_H);
  ctx.restore();
}

function drawRoleRibbonContent(
  ctx: CanvasRenderingContext2D,
  role: RoleDefinition,
  roleIcons: Record<string, HTMLImageElement | null>
) {
  const label = role.name;
  let fontSize = 62;
  if (label.length >= 12) fontSize = 46;
  else if (label.length >= 10) fontSize = 52;

  ctx.save();
  ctx.font = `700 ${fontSize}px "Outfit", system-ui, sans-serif`;
  const textW = ctx.measureText(label).width;

  const dotR = 20;
  const gapDot = 18;
  const sparklesImg = role.sparklesSrc ? roleIcons[`${role.id}-sparkles`] : null;
  const iconImg = role.iconSrc ? roleIcons[role.id] : null;
  const sparklesW = sparklesImg ? 42 : 0;
  const iconW = iconImg ? 44 : 0;
  const sparklesGap = sparklesImg ? 10 : 0;
  const iconGap = iconImg ? 12 : 0;

  const totalW = dotR * 2 + gapDot + textW + sparklesGap + sparklesW + iconGap + iconW;
  let cursorX = RIBBON_CX - totalW / 2;

  // Exact official role dot circle
  ctx.save();
  ctx.shadowColor = role.color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = role.color;
  ctx.beginPath();
  ctx.arc(cursorX + dotR, RIBBON_CY, dotR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.restore();

  cursorX += dotR * 2 + gapDot;

  // Crisp role name text matching reference styling
  ctx.fillStyle = '#fff5dc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.48)';
  ctx.shadowBlur = 8;
  ctx.fillText(label, cursorX, RIBBON_CY + 2);
  ctx.shadowBlur = 0;

  cursorX += textW;

  // Official Real OG golden sparkles
  if (sparklesImg) {
    cursorX += sparklesGap;
    ctx.drawImage(sparklesImg, cursorX, RIBBON_CY - 21, 42, 42);
    cursorX += sparklesW;
  }

  // Official role emoji / badge
  if (iconImg) {
    cursorX += iconGap;
    if (role.iconFramed) {
      drawRoundedRectPath(ctx, cursorX, RIBBON_CY - 22, 44, 44, 6);
      ctx.save();
      ctx.clip();
      ctx.drawImage(iconImg, cursorX, RIBBON_CY - 22, 44, 44);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 1.8;
      drawRoundedRectPath(ctx, cursorX, RIBBON_CY - 22, 44, 44, 6);
      ctx.stroke();
    } else {
      ctx.drawImage(iconImg, cursorX, RIBBON_CY - 22, 44, 44);
    }
  }

  ctx.restore();
}

function drawUserName(ctx: CanvasRenderingContext2D, name: string) {
  const displayName = (name.trim() || 'Your Name').slice(0, 36);
  let fontSize = 94;
  ctx.save();
  ctx.font = `700 ${fontSize}px "Outfit", system-ui, sans-serif`;
  while (ctx.measureText(displayName).width > NAME_PLATE_MAX_W && fontSize > 38) {
    fontSize -= 2;
    ctx.font = `700 ${fontSize}px "Outfit", system-ui, sans-serif`;
  }

  ctx.fillStyle = '#f5ead0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 12;
  ctx.fillText(displayName, NAME_PLATE_CX, NAME_PLATE_CY + 2);
  ctx.restore();
}

function drawThemedOverlay(
  ctx: CanvasRenderingContext2D,
  overlay: HTMLImageElement,
  themeId: ThemeVariant
) {
  const style = THEME_OVERLAY_STYLES[themeId];
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Use offscreen canvas when wash or stars apply so ONLY opaque master artwork pixels
  // are tinted — transparent holes (portrait circle & role ribbon) remain 100% untouched.
  if (style.wash || style.stars) {
    const off = document.createElement('canvas');
    off.width = MASTER_W;
    off.height = MASTER_H;
    const octx = off.getContext('2d');
    if (octx) {
      if (style.filter && style.filter !== 'none') {
        octx.filter = style.filter;
      }
      octx.drawImage(overlay, 0, 0, MASTER_W, MASTER_H);
      octx.filter = 'none';

      if (style.wash) {
        const [topColor, bottomColor, alpha] = style.wash;
        octx.save();
        octx.globalCompositeOperation = 'source-atop';
        const washLayer = document.createElement('canvas');
        washLayer.width = MASTER_W;
        washLayer.height = MASTER_H;
        const wctx = washLayer.getContext('2d');
        if (wctx) {
          const grad = wctx.createRadialGradient(1900, 620, 120, 1344, 756, 1740);
          grad.addColorStop(0, topColor);
          grad.addColorStop(1, bottomColor);
          wctx.fillStyle = grad;
          wctx.fillRect(0, 0, MASTER_W, MASTER_H);
        }
        octx.globalAlpha = alpha;
        octx.drawImage(washLayer, 0, 0);
        octx.restore();
      }

      if (style.stars) {
        octx.save();
        octx.globalCompositeOperation = 'source-atop';
        let s = 4409;
        const rnd = () => {
          s = (s * 1664525 + 1013904223) >>> 0;
          return s / 4294967296;
        };
        for (let i = 0; i < 85; i++) {
          const sx = rnd() * MASTER_W;
          const sy = rnd() * MASTER_H * 0.86;
          const sr = rnd() < 0.22 ? 3.5 : 1.7;
          octx.globalAlpha = 0.35 + rnd() * 0.55;
          octx.fillStyle = i % 3 === 0 ? '#ffeaa0' : '#d8d0ff';
          octx.beginPath();
          octx.arc(sx, sy, sr, 0, Math.PI * 2);
          octx.fill();
        }
        octx.restore();
      }

      ctx.drawImage(off, 0, 0, MASTER_W, MASTER_H);
      ctx.restore();
      return;
    }
  }

  // Golden Celebration (100% untouched original master reference artwork)
  if (style.filter && style.filter !== 'none') {
    ctx.filter = style.filter;
  }
  ctx.drawImage(overlay, 0, 0, MASTER_W, MASTER_H);
  ctx.filter = 'none';
  ctx.restore();
}

export function renderCardToCanvas(
  canvas: HTMLCanvasElement,
  state: CardRenderState,
  assets: LoadedCardAssets,
  outputWidth = 1920,
  outputHeight = 1080
) {
  if (canvas.width !== outputWidth || canvas.height !== outputHeight) {
    canvas.width = outputWidth;
    canvas.height = outputHeight;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.clearRect(0, 0, outputWidth, outputHeight);
  ctx.scale(outputWidth / MASTER_W, outputHeight / MASTER_H);

  // Dark obsidian base matching master card edge
  ctx.fillStyle = '#0e1018';
  ctx.fillRect(0, 0, MASTER_W, MASTER_H);

  // Layer 1: Circular user profile photo (or exact new default Optimum mascot) inside the cutout
  ctx.save();
  ctx.beginPath();
  ctx.arc(AVATAR_CENTER_X, AVATAR_CENTER_Y, AVATAR_RADIUS, 0, Math.PI * 2);
  ctx.clip();

  // Warm golden-amber studio backdrop matching the new master reference lighting
  const avBg = ctx.createRadialGradient(
    AVATAR_CENTER_X,
    AVATAR_CENTER_Y - 30,
    40,
    AVATAR_CENTER_X,
    AVATAR_CENTER_Y,
    AVATAR_RADIUS
  );
  avBg.addColorStop(0, '#f4d39a');
  avBg.addColorStop(0.68, '#b88240');
  avBg.addColorStop(1, '#583718');
  ctx.fillStyle = avBg;
  ctx.fillRect(
    AVATAR_CENTER_X - AVATAR_RADIUS,
    AVATAR_CENTER_Y - AVATAR_RADIUS,
    AVATAR_RADIUS * 2,
    AVATAR_RADIUS * 2
  );

  const sourceImg = state.photoImage || assets.defaultAvatar;
  if (sourceImg && sourceImg.naturalWidth > 0) {
    const iw = sourceImg.naturalWidth;
    const ih = sourceImg.naturalHeight;
    const diameter = AVATAR_RADIUS * 2;
    const coverScale = Math.max(diameter / iw, diameter / ih);
    const scale = coverScale * Math.max(1, state.photoZoom);
    const dw = iw * scale;
    const dh = ih * scale;
    const maxPanX = (dw - diameter) / 2;
    const maxPanY = (dh - diameter) / 2;
    const dx =
      AVATAR_CENTER_X - dw / 2 + state.photoOffsetX * Math.max(maxPanX, diameter * 0.25);
    const dy =
      AVATAR_CENTER_Y - dh / 2 + state.photoOffsetY * Math.max(maxPanY, diameter * 0.25);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sourceImg, dx, dy, dw, dh);
  }
  ctx.restore();

  // Layer 2: 100% opaque role-colored interior for the exact curved Role Ribbon
  drawRoleRibbonFill(ctx, assets.ribbonMask, state.role);

  // Layer 3: Exact final master overlay (Optimum logo, hanging lights, fireworks, Happy New Year 2027,
  // emerald->burgundy name plate, gmum plate, Optimum Community text, waveform, skyline, mascot, gold border)
  if (assets.masterOverlay) {
    drawThemedOverlay(ctx, assets.masterOverlay, state.theme.id);
  }

  // Layer 4: Dynamic Role dot + name + official icon inside the curved role ribbon
  drawRoleRibbonContent(ctx, state.role, assets.roleIcons);

  // Layer 5: Dynamic User Name centered inside the horizontal name plate pill
  drawUserName(ctx, state.name);

  ctx.restore();
}

export async function preloadCardAssets(roles: RoleDefinition[]): Promise<LoadedCardAssets> {
  const [masterOverlay, ribbonMask, defaultAvatar, ...roleResults] = await Promise.all([
    loadImage('/assets/v3-master-overlay.png'),
    loadImage('/assets/v3-ribbon-mask.png'),
    loadImage('/assets/v3-mascot-avatar.png'),
    ...roles.flatMap((role) => {
      const promises: Array<Promise<[string, HTMLImageElement | null]>> = [];
      if (role.iconSrc) {
        promises.push(loadImage(role.iconSrc).then((img) => [role.id, img]));
      }
      if (role.sparklesSrc) {
        promises.push(loadImage(role.sparklesSrc).then((img) => [`${role.id}-sparkles`, img]));
      }
      return promises;
    }),
  ]);

  const roleIcons: Record<string, HTMLImageElement | null> = {};
  (roleResults as Array<[string, HTMLImageElement | null]>).forEach(([key, img]) => {
    roleIcons[key] = img;
  });

  return { masterOverlay, ribbonMask, defaultAvatar, roleIcons };
}

export async function ensureFontsLoaded() {
  if (!document.fonts) return;
  await Promise.allSettled([
    document.fonts.load('700 94px "Outfit"'),
    document.fonts.load('700 62px "Outfit"'),
  ]);
  await document.fonts.ready;
}
