import * as THREE from 'three';
import { createNormalMapFromHeightCanvas } from '../textures';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap?: THREE.CanvasTexture;
}

const cache = new Map<string, PbrTextureSet>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not create 2D context for PBR material');
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX !== 1 || repeatY !== 1) tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData['shared'] = true;
  return tex;
}

function finalizeNormal(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const repeat = repeatX > 1 || repeatY > 1;
  const tex = createNormalMapFromHeightCanvas(heightCanvas, strength, repeat);
  if (repeat) tex.repeat.set(repeatX, repeatY);
  tex.userData['shared'] = true;
  return tex;
}

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * 1. Studio Concrete/Asphalt Floor PBR (512x512, repeating 4x4)
 * Breaks up specular glare with micro-aggregate & subtle wet-sheen patches.
 */
export function getStudioFloorPbr(): PbrTextureSet {
  const key = 'studio_floor';
  const hit = cache.get(key);
  if (hit) return hit;

  const s = 512;
  const [ac, actx] = makeCanvas(s, s);
  const [hc, hctx] = makeCanvas(s, s);
  const [rc, rctx] = makeCanvas(s, s);

  actx.fillStyle = '#0e121c';
  actx.fillRect(0, 0, s, s);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#9c9c9c';
  rctx.fillRect(0, 0, s, s);

  // Subtle concrete/tarmac grain
  for (let i = 0; i < 11000; i += 1) {
    const x = Math.floor(hash2d(i, 1) * s);
    const y = Math.floor(hash2d(i, 2) * s);
    const n = hash2d(i, 3);
    const v = 10 + Math.floor(n * 18);
    actx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    actx.fillRect(x, y, 2, 2);

    const hv = 108 + Math.floor(n * 42);
    hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hctx.fillRect(x, y, 2, 2);
  }

  // Subtle wet-sheen patches to break up flat sheen
  for (let i = 0; i < 24; i += 1) {
    const px = hash2d(i, 11) * s;
    const py = hash2d(i, 12) * s;
    const rx = 45 + hash2d(i, 13) * 110;
    const ry = 35 + hash2d(i, 14) * 90;
    const rg = rctx.createRadialGradient(px, py, 6, px, py, Math.max(rx, ry));
    rg.addColorStop(0, 'rgba(60, 60, 64, 0.72)');
    rg.addColorStop(0.7, 'rgba(115, 115, 120, 0.35)');
    rg.addColorStop(1, 'rgba(156, 156, 156, 0)');
    rctx.fillStyle = rg;
    rctx.beginPath();
    rctx.ellipse(px, py, rx, ry, hash2d(i, 15) * Math.PI, 0, Math.PI * 2);
    rctx.fill();
  }

  // Faint architectural expansion seam lines
  actx.strokeStyle = 'rgba(0,0,0,0.45)';
  actx.lineWidth = 2;
  hctx.strokeStyle = '#3c3c3c';
  hctx.lineWidth = 2;
  for (const pos of [256]) {
    actx.beginPath();
    actx.moveTo(pos, 0);
    actx.lineTo(pos, s);
    actx.moveTo(0, pos);
    actx.lineTo(s, pos);
    actx.stroke();
    hctx.beginPath();
    hctx.moveTo(pos, 0);
    hctx.lineTo(pos, s);
    hctx.moveTo(0, pos);
    hctx.lineTo(s, pos);
    hctx.stroke();
  }

  const set: PbrTextureSet = {
    map: finalizeTexture(ac, true, 4, 4),
    normalMap: finalizeNormal(hc, 1.4, 4, 4),
    roughnessMap: finalizeTexture(rc, false, 4, 4),
  };
  cache.set(key, set);
  return set;
}

/**
 * 2. Sport Tire Tread PBR (256x256, repeating)
 * Deep dark rubber with angled V-chevron racing grooves & matte/satin roughness.
 */
export function getTireTreadPbr(): PbrTextureSet {
  const key = 'tire_tread';
  const hit = cache.get(key);
  if (hit) return hit;

  const s = 256;
  const [ac, actx] = makeCanvas(s, s);
  const [hc, hctx] = makeCanvas(s, s);
  const [rc, rctx] = makeCanvas(s, s);

  actx.fillStyle = '#14171e';
  actx.fillRect(0, 0, s, s);
  hctx.fillStyle = '#a8a8a8';
  hctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#d6d6d6';
  rctx.fillRect(0, 0, s, s);

  // Micro rubber stipple
  for (let i = 0; i < 4500; i += 1) {
    const x = Math.floor(hash2d(i, 21) * s);
    const y = Math.floor(hash2d(i, 22) * s);
    const g = 18 + Math.floor(hash2d(i, 23) * 14);
    actx.fillStyle = `rgb(${g},${g + 1},${g + 3})`;
    actx.fillRect(x, y, 2, 2);
  }

  // V-chevron racing tread sipes
  actx.strokeStyle = '#090b10';
  actx.lineWidth = 7;
  hctx.strokeStyle = '#222222';
  hctx.lineWidth = 8;
  rctx.strokeStyle = '#f2f2f2';
  rctx.lineWidth = 8;

  for (let y = -32; y < s + 32; y += 36) {
    for (const c of [actx, hctx, rctx]) {
      c.beginPath();
      c.moveTo(128, y);
      c.lineTo(28, y + 26);
      c.moveTo(128, y + 18);
      c.lineTo(228, y + 44);
      c.stroke();
    }
  }
  // Center rain groove
  actx.fillStyle = '#07090d';
  actx.fillRect(125, 0, 6, s);
  hctx.fillStyle = '#1e1e1e';
  hctx.fillRect(125, 0, 6, s);

  const set: PbrTextureSet = {
    map: finalizeTexture(ac, true, 6, 2),
    normalMap: finalizeNormal(hc, 2.8, 6, 2),
    roughnessMap: finalizeTexture(rc, false, 6, 2),
  };
  cache.set(key, set);
  return set;
}

/**
 * 3. Drilled Brake Disc Rotor PBR (256x256)
 * Brushed concentric stainless steel with drilled cooling vent holes.
 */
export function getBrakeDiscPbr(): PbrTextureSet {
  const key = 'brake_disc';
  const hit = cache.get(key);
  if (hit) return hit;

  const s = 256;
  const [ac, actx] = makeCanvas(s, s);
  const [hc, hctx] = makeCanvas(s, s);
  const [rc, rctx] = makeCanvas(s, s);

  actx.fillStyle = '#cbd5e1';
  actx.fillRect(0, 0, s, s);
  hctx.fillStyle = '#b4b4b4';
  hctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#484848';
  rctx.fillRect(0, 0, s, s);

  // Concentric brushed machining rings
  for (let r = 34; r < 126; r += 3) {
    const shade = 188 + Math.floor(Math.sin(r * 0.65) * 20);
    actx.strokeStyle = `rgb(${shade},${shade + 4},${shade + 8})`;
    actx.lineWidth = 1.6;
    actx.beginPath();
    actx.arc(128, 128, r, 0, Math.PI * 2);
    actx.stroke();

    hctx.strokeStyle = `rgb(${155 + Math.floor(Math.sin(r * 0.8) * 18)},160,160)`;
    hctx.lineWidth = 1.4;
    hctx.beginPath();
    hctx.arc(128, 128, r, 0, Math.PI * 2);
    hctx.stroke();
  }

  // Drilled cooling holes in spiral clusters
  for (let i = 0; i < 18; i += 1) {
    const baseA = (i / 18) * Math.PI * 2;
    for (let k = 0; k < 3; k += 1) {
      const a = baseA + k * 0.08;
      const rad = 76 + k * 17;
      const hx = 128 + Math.cos(a) * rad;
      const hy = 128 + Math.sin(a) * rad;
      actx.fillStyle = '#1e293b';
      actx.beginPath();
      actx.arc(hx, hy, 4.2, 0, Math.PI * 2);
      actx.fill();
      hctx.fillStyle = '#101010';
      hctx.beginPath();
      hctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
      hctx.fill();
      rctx.fillStyle = '#e0e0e0';
      rctx.beginPath();
      rctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
      rctx.fill();
    }
  }

  const set: PbrTextureSet = {
    map: finalizeTexture(ac, true, 1, 1),
    normalMap: finalizeNormal(hc, 2.4, 1, 1),
    roughnessMap: finalizeTexture(rc, false, 1, 1),
  };
  cache.set(key, set);
  return set;
}

/**
 * 4. 2x2 Diagonal Twill Carbon Fiber PBR (256x256, repeating)
 */
export function getCarbonFiberPbr(): PbrTextureSet {
  const key = 'carbon_fiber';
  const hit = cache.get(key);
  if (hit) return hit;

  const s = 256;
  const cell = 16;
  const [ac, actx] = makeCanvas(s, s);
  const [hc, hctx] = makeCanvas(s, s);
  const [rc, rctx] = makeCanvas(s, s);

  for (let y = 0; y < s; y += cell) {
    for (let x = 0; x < s; x += cell) {
      const ix = x / cell;
      const iy = y / cell;
      const isWarp = (ix + iy) % 4 < 2;
      const grad = isWarp
        ? actx.createLinearGradient(x, y, x + cell, y)
        : actx.createLinearGradient(x, y, x, y + cell);
      grad.addColorStop(0, '#0f1218');
      grad.addColorStop(0.5, isWarp ? '#323846' : '#1f2430');
      grad.addColorStop(1, '#0f1218');
      actx.fillStyle = grad;
      actx.fillRect(x, y, cell, cell);

      hctx.fillStyle = isWarp ? '#c6c6c6' : '#646464';
      hctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      rctx.fillStyle = isWarp ? '#424242' : '#787878';
      rctx.fillRect(x, y, cell, cell);
    }
  }

  const set: PbrTextureSet = {
    map: finalizeTexture(ac, true, 3, 3),
    normalMap: finalizeNormal(hc, 2.2, 3, 3),
    roughnessMap: finalizeTexture(rc, false, 3, 3),
  };
  cache.set(key, set);
  return set;
}

/**
 * 5. Brushed / Cast Metal PBR (engine aluminum, bronze clutch covers, steel frames)
 */
export function getBrushedMetalPbr(baseHex: string, grainStrength = 14): PbrTextureSet {
  const key = `metal_${baseHex}_${grainStrength}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const s = 256;
  const [ac, actx] = makeCanvas(s, s);
  const [hc, hctx] = makeCanvas(s, s);
  const [rc, rctx] = makeCanvas(s, s);

  const base = new THREE.Color(baseHex);
  const br = Math.round(base.r * 255);
  const bg = Math.round(base.g * 255);
  const bb = Math.round(base.b * 255);
  actx.fillStyle = `rgb(${br},${bg},${bb})`;
  actx.fillRect(0, 0, s, s);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#686868';
  rctx.fillRect(0, 0, s, s);

  for (let y = 0; y < s; y += 2) {
    const n = (hash2d(y, 44) - 0.5) * grainStrength * 2;
    const r = Math.max(0, Math.min(255, Math.round(br + n)));
    const g = Math.max(0, Math.min(255, Math.round(bg + n)));
    const b = Math.max(0, Math.min(255, Math.round(bb + n)));
    actx.fillStyle = `rgb(${r},${g},${b})`;
    actx.fillRect(0, y, s, 2);

    const hv = Math.max(0, Math.min(255, Math.round(128 + n * 2.2)));
    hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hctx.fillRect(0, y, s, 2);
  }

  // Fine sand-cast pitting micro specks
  for (let i = 0; i < 2000; i += 1) {
    const x = Math.floor(hash2d(i, 51) * s);
    const y = Math.floor(hash2d(i, 52) * s);
    const hv = 100 + Math.floor(hash2d(i, 53) * 56);
    hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hctx.fillRect(x, y, 2, 2);
  }

  const set: PbrTextureSet = {
    map: finalizeTexture(ac, true, 2, 2),
    normalMap: finalizeNormal(hc, 1.5, 2, 2),
    roughnessMap: finalizeTexture(rc, false, 2, 2),
  };
  cache.set(key, set);
  return set;
}

/**
 * 6. Perforated Stitched Leather Seat PBR (256x256, repeating)
 */
export function getStitchedSeatPbr(): PbrTextureSet {
  const key = 'stitched_seat';
  const hit = cache.get(key);
  if (hit) return hit;

  const s = 256;
  const [ac, actx] = makeCanvas(s, s);
  const [hc, hctx] = makeCanvas(s, s);
  const [rc, rctx] = makeCanvas(s, s);

  actx.fillStyle = '#191c24';
  actx.fillRect(0, 0, s, s);
  hctx.fillStyle = '#929292';
  hctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#b4b4b4';
  rctx.fillRect(0, 0, s, s);

  // Pebble leather micro grain
  for (let i = 0; i < 4200; i += 1) {
    const x = Math.floor(hash2d(i, 61) * s);
    const y = Math.floor(hash2d(i, 62) * s);
    const n = hash2d(i, 63);
    const v = 22 + Math.floor(n * 14);
    actx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    actx.fillRect(x, y, 2, 2);
    const hv = 118 + Math.floor(n * 42);
    hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hctx.fillRect(x, y, 2, 2);
  }

  // Ribbed horizontal tuck-and-roll seams
  for (let y = 16; y < s; y += 32) {
    actx.strokeStyle = '#0c0e14';
    actx.lineWidth = 3;
    actx.beginPath();
    actx.moveTo(0, y);
    actx.lineTo(s, y);
    actx.stroke();

    hctx.strokeStyle = '#2d2d2d';
    hctx.lineWidth = 4;
    hctx.beginPath();
    hctx.moveTo(0, y);
    hctx.lineTo(s, y);
    hctx.stroke();

    // Subtle gold/amber contrast stitching
    actx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    actx.lineWidth = 1.6;
    actx.setLineDash([5, 5]);
    actx.beginPath();
    actx.moveTo(0, y + 4);
    actx.lineTo(s, y + 4);
    actx.stroke();
    actx.setLineDash([]);
  }

  const set: PbrTextureSet = {
    map: finalizeTexture(ac, true, 2, 2),
    normalMap: finalizeNormal(hc, 2.2, 2, 2),
    roughnessMap: finalizeTexture(rc, false, 2, 2),
  };
  cache.set(key, set);
  return set;
}

/**
 * 7. Bebek Garuda Fairing PBR (512x512)
 * Metallic crimson flake + crisp panel-line grooves + racing gold/white graphic stripes!
 */
export function getBebekFairingPbr(baseHex: string): PbrTextureSet {
  const key = `bebek_fairing_v2_${baseHex}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const s = 512;
  const [ac, actx] = makeCanvas(s, s);
  const [hc, hctx] = makeCanvas(s, s);
  const [rc, rctx] = makeCanvas(s, s);

  const c = new THREE.Color(baseHex);
  const r0 = Math.round(c.r * 255);
  const g0 = Math.round(c.g * 255);
  const b0 = Math.round(c.b * 255);
  // Automotive clearcoat vertical sheen gradient (brighter shoulder, richer lower edge)
  const bg = actx.createLinearGradient(0, 0, 0, s);
  bg.addColorStop(0, `rgb(${Math.min(255, r0 + 36)},${Math.min(255, g0 + 14)},${Math.min(255, b0 + 14)})`);
  bg.addColorStop(0.45, `rgb(${r0},${g0},${b0})`);
  bg.addColorStop(1, `rgb(${Math.max(0, r0 - 52)},${Math.max(0, g0 - 18)},${Math.max(0, b0 - 18)})`);
  actx.fillStyle = bg;
  actx.fillRect(0, 0, s, s);

  hctx.fillStyle = '#929292';
  hctx.fillRect(0, 0, s, s);
  // Glossy clearcoat base roughness
  rctx.fillStyle = '#2c2c2c';
  rctx.fillRect(0, 0, s, s);

  // Fine metallic paint flake shimmer
  for (let i = 0; i < 8000; i += 1) {
    const x = Math.floor(hash2d(i, 71) * s);
    const y = Math.floor(hash2d(i, 72) * s);
    const bright = hash2d(i, 73) > 0.5;
    actx.fillStyle = bright ? 'rgba(255,225,210,0.09)' : 'rgba(20,0,0,0.09)';
    actx.fillRect(x, y, 2, 2);
  }

  // Razor-sharp diagonal racing gold & pearl-white arrow livery (mapped cleanly [0,1]x[0,1]!)
  actx.fillStyle = '#fbbf24';
  actx.beginPath();
  actx.moveTo(0, 320);
  actx.lineTo(s, 128);
  actx.lineTo(s, 184);
  actx.lineTo(0, 376);
  actx.closePath();
  actx.fill();

  actx.fillStyle = '#f8fafc';
  actx.beginPath();
  actx.moveTo(0, 382);
  actx.lineTo(s, 190);
  actx.lineTo(s, 218);
  actx.lineTo(0, 410);
  actx.closePath();
  actx.fill();

  // Contrasting matte charcoal lower trim band
  actx.fillStyle = '#18181b';
  actx.beginPath();
  actx.moveTo(0, 418);
  actx.lineTo(s, 226);
  actx.lineTo(s, 266);
  actx.lineTo(0, 458);
  actx.closePath();
  actx.fill();
  rctx.fillStyle = '#9e9e9e';
  rctx.beginPath();
  rctx.moveTo(0, 418);
  rctx.lineTo(s, 226);
  rctx.lineTo(s, 266);
  rctx.lineTo(0, 458);
  rctx.closePath();
  rctx.fill();

  // Slightly satin roughness on racing decals so clearcoat contrast pops
  rctx.fillStyle = '#525252';
  rctx.beginPath();
  rctx.moveTo(0, 320);
  rctx.lineTo(s, 128);
  rctx.lineTo(s, 218);
  rctx.lineTo(0, 410);
  rctx.closePath();
  rctx.fill();

  // Precision dark panel-line seams in albedo + Sobel normalMap
  hctx.strokeStyle = '#1c1c1c';
  hctx.lineWidth = 4;
  actx.strokeStyle = 'rgba(0,0,0,0.48)';
  actx.lineWidth = 2.5;
  for (const pen of [hctx, actx]) {
    pen.beginPath();
    pen.moveTo(0, 316);
    pen.lineTo(s, 124);
    pen.moveTo(156, 0);
    pen.lineTo(248, s);
    pen.moveTo(356, 0);
    pen.lineTo(412, s);
    pen.stroke();
  }

  // Miniature recessed Allen fairing bolts
  const bolts: [number, number][] = [
    [136, 92],
    [192, 232],
    [224, 386],
    [340, 88],
    [378, 220],
    [400, 340],
  ];
  for (const [bx, by] of bolts) {
    actx.fillStyle = '#334155';
    actx.beginPath();
    actx.arc(bx, by, 6, 0, Math.PI * 2);
    actx.fill();
    actx.fillStyle = '#cbd5e1';
    actx.beginPath();
    actx.arc(bx, by, 3.6, 0, Math.PI * 2);
    actx.fill();
    actx.fillStyle = '#0f172a';
    actx.beginPath();
    actx.arc(bx, by, 1.5, 0, Math.PI * 2);
    actx.fill();

    hctx.fillStyle = '#202020';
    hctx.beginPath();
    hctx.arc(bx, by, 6.5, 0, Math.PI * 2);
    hctx.fill();
  }

  const set: PbrTextureSet = {
    map: finalizeTexture(ac, true, 1, 1),
    normalMap: finalizeNormal(hc, 2.6, 1, 1),
    roughnessMap: finalizeTexture(rc, false, 1, 1),
  };
  cache.set(key, set);
  return set;
}

/**
 * 11. Brushed Heat-Blued Titanium Racing Exhaust PBR (256x256)
 */
export function getTitaniumExhaustPbr(): PbrTextureSet {
  const key = 'titanium_exhaust';
  const hit = cache.get(key);
  if (hit) return hit;

  const s = 256;
  const [ac, actx] = makeCanvas(s, s);
  const [hc, hctx] = makeCanvas(s, s);
  const [rc, rctx] = makeCanvas(s, s);

  // Brushed stainless-titanium transitioning to heat-blued/gold-purple weld tint near tip (top of cylinder)
  const grad = actx.createLinearGradient(0, 0, 0, s);
  grad.addColorStop(0.0, '#3b82f6');
  grad.addColorStop(0.16, '#7c3aed');
  grad.addColorStop(0.32, '#d97706');
  grad.addColorStop(0.5, '#cbd5e1');
  grad.addColorStop(1.0, '#94a3b8');
  actx.fillStyle = grad;
  actx.fillRect(0, 0, s, s);

  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#404040';
  rctx.fillRect(0, 0, s, s);

  // Circumferential brushed grain
  for (let y = 0; y < s; y += 2) {
    const n = (hash2d(y, 99) - 0.5) * 18;
    actx.fillStyle = n > 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    actx.fillRect(0, y, s, 2);
    const hv = Math.round(128 + n * 2.2);
    hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hctx.fillRect(0, y, s, 2);
  }

  // TIG pie-cut weld rings
  for (const wy of [44, 108, 178]) {
    actx.fillStyle = 'rgba(217, 119, 6, 0.35)';
    actx.fillRect(0, wy - 3, s, 6);
    actx.fillStyle = 'rgba(30, 58, 138, 0.35)';
    actx.fillRect(0, wy - 1, s, 2);
    hctx.fillStyle = '#bcbcbc';
    hctx.fillRect(0, wy - 2, s, 4);
  }

  const set: PbrTextureSet = {
    map: finalizeTexture(ac, true, 1, 1),
    normalMap: finalizeNormal(hc, 2.0, 1, 1),
    roughnessMap: finalizeTexture(rc, false, 1, 1),
  };
  cache.set(key, set);
  return set;
}

/**
 * 8. Bebek Aero Racing Helmet PBR (512x512, u=0.25 front +Z, u=0.75 back -Z)
 */
export function getBebekHelmetPbr(): PbrTextureSet {
  const key = 'bebek_helmet';
  const hit = cache.get(key);
  if (hit) return hit;

  const w = 512;
  const h = 256;
  const [ac, actx] = makeCanvas(w, h);
  const [hc, hctx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);

  // Glossy crimson base
  const grad = actx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#ef4444');
  grad.addColorStop(0.55, '#dc2626');
  grad.addColorStop(1, '#991b1b');
  actx.fillStyle = grad;
  actx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#909090';
  hctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#2d2d2d';
  rctx.fillRect(0, 0, w, h);

  // Sweeping racing center stripe (centered along front u=0.25/x=128 and rear u=0.75/x=384)
  for (const cx of [128, 384]) {
    actx.fillStyle = '#f8fafc';
    actx.fillRect(cx - 18, 0, 36, h);
    actx.fillStyle = '#fbbf24';
    actx.fillRect(cx - 26, 0, 6, h);
    actx.fillRect(cx + 20, 0, 6, h);

    // Side speed chevrons on helmet cheeks
    actx.fillStyle = '#18181b';
    actx.fillRect(cx - 46, 154, 92, 12);
    actx.fillStyle = '#facc15';
    actx.fillRect(cx - 38, 168, 76, 6);
  }

  // Dark aero vent intake recesses on top-front (x=128) & exhaust on rear (x=384)
  for (const vx of [108, 148, 368, 400]) {
    actx.fillStyle = '#111827';
    actx.beginPath();
    actx.roundRect(vx - 10, 42, 20, 26, 6);
    actx.fill();
    hctx.fillStyle = '#242424';
    hctx.beginPath();
    hctx.roundRect(vx - 10, 42, 20, 26, 6);
    hctx.fill();
  }

  // Lower shell panel seam
  hctx.strokeStyle = '#303030';
  hctx.lineWidth = 3;
  hctx.beginPath();
  hctx.moveTo(0, 178);
  hctx.lineTo(w, 178);
  hctx.stroke();

  const set: PbrTextureSet = {
    map: finalizeTexture(ac, true, 1, 1),
    normalMap: finalizeNormal(hc, 2.0, 1, 1),
    roughnessMap: finalizeTexture(rc, false, 1, 1),
  };
  cache.set(key, set);
  return set;
}

/**
 * 9. Bebek Joki Road Race Leather Wearpack PBR (512x512)
 * Mapped cleanly onto buildAthleticTorsoGeo (phiStart = -PI/2):
 * - x = 128 (u = 0.25) = DEAD CENTER FRONT CHEST (+Z)
 * - x = 384 (u = 0.75) = DEAD CENTER BACK (-Z)
 */
export function getBebekWearpackPbr(): PbrTextureSet {
  const key = 'bebek_wearpack';
  const hit = cache.get(key);
  if (hit) return hit;

  const s = 512;
  const [ac, actx] = makeCanvas(s, s);
  const [hc, hctx] = makeCanvas(s, s);
  const [rc, rctx] = makeCanvas(s, s);

  // Rich crimson racing leather base
  actx.fillStyle = '#c81e1e';
  actx.fillRect(0, 0, s, s);
  hctx.fillStyle = '#8c8c8c';
  hctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#626262';
  rctx.fillRect(0, 0, s, s);

  // Subtle leather pebble grain across entire suit
  for (let i = 0; i < 9000; i += 1) {
    const x = Math.floor(hash2d(i, 81) * s);
    const y = Math.floor(hash2d(i, 82) * s);
    const n = hash2d(i, 83);
    actx.fillStyle = n > 0.5 ? 'rgba(255,220,220,0.04)' : 'rgba(0,0,0,0.06)';
    actx.fillRect(x, y, 2, 2);
    const hv = 116 + Math.floor(n * 42);
    hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hctx.fillRect(x, y, 2, 2);
  }

  // Dark slate leather side torso panels (x around 0, 256, 512)
  for (const sx of [0, 212, 468]) {
    actx.fillStyle = '#181b22';
    actx.fillRect(sx, 80, 44, 380);
    rctx.fillStyle = '#888888';
    rctx.fillRect(sx, 80, 44, 380);
  }

  // ---------- FRONT CHEST (centered at x = 128) ----------
  // Bold yellow & white V-chevron chest armor (matches char_var_b_lokal_roadrash.jpg!)
  actx.fillStyle = '#facc15';
  actx.beginPath();
  actx.moveTo(42, 118);
  actx.lineTo(128, 206);
  actx.lineTo(214, 118);
  actx.lineTo(214, 182);
  actx.lineTo(128, 268);
  actx.lineTo(42, 182);
  actx.closePath();
  actx.fill();

  actx.fillStyle = '#f8fafc';
  actx.beginPath();
  actx.moveTo(52, 218);
  actx.lineTo(128, 294);
  actx.lineTo(204, 218);
  actx.lineTo(204, 248);
  actx.lineTo(128, 324);
  actx.lineTo(52, 248);
  actx.closePath();
  actx.fill();

  // Center leather zipper seam + pull tab
  actx.fillStyle = '#11151d';
  actx.fillRect(123, 0, 10, s);
  hctx.fillStyle = '#282828';
  hctx.fillRect(124, 0, 8, s);
  actx.fillStyle = '#cbd5e1';
  actx.fillRect(125, 42, 6, 20);

  // Perforated leather breathability dot matrix on chest
  for (let y = 285; y < 385; y += 10) {
    for (let x = 76; x <= 180; x += 10) {
      if (Math.abs(x - 128) < 12) continue;
      actx.fillStyle = 'rgba(0,0,0,0.35)';
      actx.beginPath();
      actx.arc(x, y, 2, 0, Math.PI * 2);
      actx.fill();
      hctx.fillStyle = '#282828';
      hctx.beginPath();
      hctx.arc(x, y, 2.2, 0, Math.PI * 2);
      hctx.fill();
    }
  }

  // ---------- BACK (centered at x = 384) ----------
  actx.fillStyle = '#facc15';
  actx.beginPath();
  actx.moveTo(298, 124);
  actx.lineTo(384, 178);
  actx.lineTo(470, 124);
  actx.lineTo(470, 176);
  actx.lineTo(384, 228);
  actx.lineTo(298, 176);
  actx.closePath();
  actx.fill();

  actx.fillStyle = '#f8fafc';
  actx.fillRect(306, 240, 156, 22);
  actx.fillStyle = '#181b22';
  actx.beginPath();
  actx.moveTo(384, 268);
  actx.lineTo(428, 314);
  actx.lineTo(384, 360);
  actx.lineTo(340, 314);
  actx.closePath();
  actx.fill();
  actx.strokeStyle = '#fbbf24';
  actx.lineWidth = 4;
  actx.stroke();

  // Crisp racing numeral "01" on back diamond + "GARUDA" accent bar!
  actx.fillStyle = '#f8fafc';
  actx.font = 'bold 42px sans-serif';
  actx.textAlign = 'center';
  actx.textBaseline = 'middle';
  actx.fillText('01', 384, 316);
  actx.fillStyle = '#fbbf24';
  actx.font = 'bold 18px sans-serif';
  actx.fillText('GARUDA', 128, 174);
  actx.fillText('GARUDA', 384, 251);

  // Subtle collarbone & rib leather seam contours
  hctx.strokeStyle = '#2c2c2c';
  hctx.lineWidth = 3;
  actx.strokeStyle = 'rgba(0,0,0,0.32)';
  actx.lineWidth = 2;
  for (const pen of [hctx, actx]) {
    pen.beginPath();
    pen.moveTo(56, 98);
    pen.quadraticCurveTo(128, 134, 200, 98);
    pen.moveTo(312, 100);
    pen.quadraticCurveTo(384, 134, 456, 100);
    pen.stroke();
  }

  // Lower-back ribbed leather accordion stretch panel (front & back waist)
  for (let y = 398; y < 484; y += 11) {
    actx.fillStyle = '#14171f';
    actx.fillRect(58, y, 140, 6);
    actx.fillRect(310, y, 148, 6);
    hctx.fillStyle = '#1d1d1d';
    hctx.fillRect(58, y, 140, 5);
    hctx.fillRect(310, y, 148, 5);
  }

  // Contrast white/gold leather stitching seams around V-panels & side panels
  hctx.strokeStyle = '#383838';
  hctx.lineWidth = 3;
  actx.strokeStyle = 'rgba(255,255,255,0.45)';
  actx.lineWidth = 2;
  actx.setLineDash([6, 4]);
  for (const bx of [42, 212, 298, 468]) {
    actx.beginPath();
    actx.moveTo(bx, 60);
    actx.lineTo(bx, 480);
    actx.stroke();
    hctx.beginPath();
    hctx.moveTo(bx, 60);
    hctx.lineTo(bx, 480);
    hctx.stroke();
  }
  actx.setLineDash([]);

  const set: PbrTextureSet = {
    map: finalizeTexture(ac, true, 1, 1),
    normalMap: finalizeNormal(hc, 2.8, 1, 1),
    roughnessMap: finalizeTexture(rc, false, 1, 1),
  };
  cache.set(key, set);
  return set;
}

/**
 * 10. Matching Stitched Racing Leather Limbs PBR (256x256)
 */
export function getRacingLeatherLimbPbr(variant: 'arm' | 'leg'): PbrTextureSet {
  const key = `racing_limb_${variant}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const s = 256;
  const [ac, actx] = makeCanvas(s, s);
  const [hc, hctx] = makeCanvas(s, s);
  const [rc, rctx] = makeCanvas(s, s);

  actx.fillStyle = variant === 'arm' ? '#b91c1c' : '#181b22';
  actx.fillRect(0, 0, s, s);
  hctx.fillStyle = '#909090';
  hctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#686868';
  rctx.fillRect(0, 0, s, s);

  for (let i = 0; i < 3800; i += 1) {
    const x = Math.floor(hash2d(i, 91) * s);
    const y = Math.floor(hash2d(i, 92) * s);
    const n = hash2d(i, 93);
    actx.fillStyle = n > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    actx.fillRect(x, y, 2, 2);
    const hv = 118 + Math.floor(n * 38);
    hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hctx.fillRect(x, y, 2, 2);
  }

  if (variant === 'arm') {
    actx.fillStyle = '#181b22';
    actx.fillRect(0, 0, s, 60);
    actx.fillStyle = '#facc15';
    actx.fillRect(0, 118, s, 26);
    actx.fillStyle = '#f8fafc';
    actx.fillRect(0, 144, s, 14);
  } else {
    // Crimson & yellow racing thigh stripe matching wearpack
    actx.fillStyle = '#b91c1c';
    actx.fillRect(28, 0, 96, s);
    actx.fillStyle = '#facc15';
    actx.fillRect(124, 0, 18, s);
    actx.fillStyle = '#f8fafc';
    actx.fillRect(142, 0, 10, s);
  }

  // Vertical double stitch seam
  hctx.strokeStyle = '#303030';
  hctx.lineWidth = 3;
  hctx.beginPath();
  hctx.moveTo(128, 0);
  hctx.lineTo(128, s);
  hctx.stroke();

  const set: PbrTextureSet = {
    map: finalizeTexture(ac, true, 1, 1),
    normalMap: finalizeNormal(hc, 2.0, 1, 1),
    roughnessMap: finalizeTexture(rc, false, 1, 1),
  };
  cache.set(key, set);
  return set;
}
