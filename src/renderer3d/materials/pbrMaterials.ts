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
 * 7. Bebek Road Race Fairing PBR (512x512, v3 — clean automotive color-block)
 * Rich deep metallic crimson clearcoat + fine micro-flake + crisp panel seams & recessed Allen bolts
 * (zero busy smeared diagonal stripes so 3D lofted bodywork silhouettes read razor-sharp!).
 */
export function getBebekFairingPbr(baseHex: string): PbrTextureSet {
  const key = `bebek_fairing_v3_${baseHex}`;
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
  // Rich automotive clearcoat tonal depth (bright shoulder, deep cherry lower crease)
  const bg = actx.createLinearGradient(0, 0, 0, s);
  bg.addColorStop(0, `rgb(${Math.min(255, r0 + 28)},${Math.min(255, g0 + 10)},${Math.min(255, b0 + 10)})`);
  bg.addColorStop(0.5, `rgb(${r0},${g0},${b0})`);
  bg.addColorStop(1, `rgb(${Math.max(0, r0 - 64)},${Math.max(0, g0 - 20)},${Math.max(0, b0 - 20)})`);
  actx.fillStyle = bg;
  actx.fillRect(0, 0, s, s);

  hctx.fillStyle = '#929292';
  hctx.fillRect(0, 0, s, s);
  // Mirror-gloss automotive clearcoat roughness
  rctx.fillStyle = '#242424';
  rctx.fillRect(0, 0, s, s);

  // Fine metallic paint flake shimmer
  for (let i = 0; i < 9500; i += 1) {
    const x = Math.floor(hash2d(i, 71) * s);
    const y = Math.floor(hash2d(i, 72) * s);
    const bright = hash2d(i, 73) > 0.5;
    actx.fillStyle = bright ? 'rgba(255,220,210,0.08)' : 'rgba(25,0,0,0.08)';
    actx.fillRect(x, y, 2, 2);
  }

  // Subtle single silver-white speed accent pinstripe (clean & crisp like Satria FU reference!)
  actx.fillStyle = 'rgba(248, 250, 252, 0.88)';
  actx.beginPath();
  actx.moveTo(0, 314);
  actx.lineTo(s, 174);
  actx.lineTo(s, 186);
  actx.lineTo(0, 326);
  actx.closePath();
  actx.fill();

  actx.fillStyle = 'rgba(251, 191, 36, 0.9)';
  actx.beginPath();
  actx.moveTo(0, 330);
  actx.lineTo(s, 190);
  actx.lineTo(s, 196);
  actx.lineTo(0, 336);
  actx.closePath();
  actx.fill();

  // Precision dark panel-line seams in albedo + Sobel normalMap
  hctx.strokeStyle = '#1e1e1e';
  hctx.lineWidth = 3.2;
  actx.strokeStyle = 'rgba(0,0,0,0.42)';
  actx.lineWidth = 2;
  for (const pen of [hctx, actx]) {
    pen.beginPath();
    pen.moveTo(0, 308);
    pen.lineTo(s, 168);
    pen.moveTo(168, 0);
    pen.lineTo(232, s);
    pen.moveTo(356, 0);
    pen.lineTo(400, s);
    pen.stroke();
  }

  // Tiny recessed stainless Allen fairing bolts
  const bolts: [number, number][] = [
    [146, 98],
    [192, 240],
    [214, 388],
    [344, 92],
    [374, 232],
    [392, 360],
  ];
  for (const [bx, by] of bolts) {
    actx.fillStyle = '#334155';
    actx.beginPath();
    actx.arc(bx, by, 5, 0, Math.PI * 2);
    actx.fill();
    actx.fillStyle = '#cbd5e1';
    actx.beginPath();
    actx.arc(bx, by, 2.8, 0, Math.PI * 2);
    actx.fill();
    actx.fillStyle = '#0f172a';
    actx.beginPath();
    actx.arc(bx, by, 1.2, 0, Math.PI * 2);
    actx.fill();

    hctx.fillStyle = '#242424';
    hctx.beginPath();
    hctx.arc(bx, by, 5.5, 0, Math.PI * 2);
    hctx.fill();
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
 * 8. Bebek Aero Racing Helmet PBR (512x256, v3 — clean glossy crimson like char_var_b_lokal_roadrash.jpg #3)
 * Works seamlessly on Z-loft helmet where u=0.25 is dead-center top ridge (+Y) and u=0.75 is bottom (-Y).
 */
export function getBebekHelmetPbr(): PbrTextureSet {
  const key = 'bebek_helmet_v3';
  const hit = cache.get(key);
  if (hit) return hit;

  const w = 512;
  const h = 256;
  const [ac, actx] = makeCanvas(w, h);
  const [hc, hctx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);

  // Rich glossy crimson shell
  const grad = actx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#c81e1e');
  grad.addColorStop(0.5, '#dc2626');
  grad.addColorStop(1, '#991b1b');
  actx.fillStyle = grad;
  actx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#909090';
  hctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#222222';
  rctx.fillRect(0, 0, w, h);

  // Ultra-subtle metallic pearl shimmer
  for (let i = 0; i < 4200; i += 1) {
    const x = Math.floor(hash2d(i, 74) * w);
    const y = Math.floor(hash2d(i, 75) * h);
    actx.fillStyle = hash2d(i, 76) > 0.5 ? 'rgba(255,220,210,0.06)' : 'rgba(20,0,0,0.06)';
    actx.fillRect(x, y, 2, 2);
  }

  // Sleek narrow pearl-white center ridge stripe + razor gold pinstripes along top crown (x=128)
  actx.fillStyle = 'rgba(248, 250, 252, 0.92)';
  actx.fillRect(122, 0, 12, h);
  actx.fillStyle = 'rgba(251, 191, 36, 0.9)';
  actx.fillRect(117, 0, 3, h);
  actx.fillRect(136, 0, 3, h);

  // Subtle recessed dark aero vent intake shadows flanking the crown ridge
  for (const vx of [100, 156]) {
    actx.fillStyle = '#18181b';
    actx.beginPath();
    actx.roundRect(vx - 6, 138, 12, 34, 5);
    actx.fill();
    hctx.fillStyle = '#2c2c2c';
    hctx.beginPath();
    hctx.roundRect(vx - 6, 138, 12, 34, 5);
    hctx.fill();
    rctx.fillStyle = '#828282';
    rctx.beginPath();
    rctx.roundRect(vx - 6, 138, 12, 34, 5);
    rctx.fill();
  }

  // Subtle thin dark shell crease line down lower jaw flank
  hctx.strokeStyle = '#383838';
  hctx.lineWidth = 2.5;
  actx.strokeStyle = 'rgba(0,0,0,0.22)';
  actx.lineWidth = 2;
  for (const sx of [62, 194]) {
    hctx.beginPath();
    hctx.moveTo(sx, 36);
    hctx.lineTo(sx, 224);
    hctx.stroke();
    actx.beginPath();
    actx.moveTo(sx, 36);
    actx.lineTo(sx, 224);
    actx.stroke();
  }

  const set: PbrTextureSet = {
    map: finalizeTexture(ac, true, 1, 1),
    normalMap: finalizeNormal(hc, 1.8, 1, 1),
    roughnessMap: finalizeTexture(rc, false, 1, 1),
  };
  cache.set(key, set);
  return set;
}

/**
 * 9. Bebek Joki Road Race Leather Wearpack PBR (512x512, v3 — ultra-clean, zero cramped text)
 * Mapped onto vertical Y-loft torso:
 * - x = 128 (u = 0.25) = DEAD CENTER FRONT CHEST (+Z)
 * - x = 384 (u = 0.75) = DEAD CENTER BACK (-Z)
 * Matches char_var_b_lokal_roadrash.jpg #3 precisely!
 */
export function getBebekWearpackPbr(): PbrTextureSet {
  const key = 'bebek_wearpack_v3';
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
  rctx.fillStyle = '#5c5c5c';
  rctx.fillRect(0, 0, s, s);

  // Subtle pebble leather grain
  for (let i = 0; i < 9500; i += 1) {
    const x = Math.floor(hash2d(i, 81) * s);
    const y = Math.floor(hash2d(i, 82) * s);
    const n = hash2d(i, 83);
    actx.fillStyle = n > 0.5 ? 'rgba(255,220,220,0.038)' : 'rgba(0,0,0,0.055)';
    actx.fillRect(x, y, 2, 2);
    const hv = 116 + Math.floor(n * 42);
    hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hctx.fillRect(x, y, 2, 2);
  }

  // Dark slate Kevlar/leather side torso panels (wrapping sides around x=0/512 & x=256)
  for (const [sx, sw] of [
    [0, 52],
    [206, 100],
    [460, 52],
  ] as const) {
    actx.fillStyle = '#181b22';
    actx.fillRect(sx, 72, sw, 440);
    rctx.fillStyle = '#8a8a8a';
    rctx.fillRect(sx, 72, sw, 440);
  }

  // ---------- FRONT CHEST (centered at x = 128) ----------
  // Crisp white shoulder/chest collar edge panels
  actx.fillStyle = '#f1f5f9';
  actx.beginPath();
  actx.moveTo(46, 90);
  actx.lineTo(128, 162);
  actx.lineTo(210, 90);
  actx.lineTo(210, 122);
  actx.lineTo(128, 194);
  actx.lineTo(46, 122);
  actx.closePath();
  actx.fill();

  // Bold iconic yellow V-chevron armor across upper chest
  actx.fillStyle = '#facc15';
  actx.beginPath();
  actx.moveTo(46, 126);
  actx.lineTo(128, 206);
  actx.lineTo(210, 126);
  actx.lineTo(210, 194);
  actx.lineTo(128, 274);
  actx.lineTo(46, 194);
  actx.closePath();
  actx.fill();

  // Clean vertical white abdominal taper stripes flanking the center zipper
  for (const [xTop, xBot] of [
    [68, 86],
    [188, 170],
  ] as const) {
    actx.strokeStyle = '#f8fafc';
    actx.lineWidth = 14;
    actx.beginPath();
    actx.moveTo(xTop, 252);
    actx.lineTo(xBot, 480);
    actx.stroke();
  }

  // Thin dark center zipper seam + metallic slider tab
  actx.fillStyle = '#11151d';
  actx.fillRect(123, 0, 10, s);
  hctx.fillStyle = '#242424';
  hctx.fillRect(124, 0, 8, s);
  actx.fillStyle = '#cbd5e1';
  actx.fillRect(125, 36, 6, 18);

  // Subtle perforated leather dots across sternum
  for (let y = 286; y < 406; y += 10) {
    for (let x = 94; x <= 162; x += 10) {
      if (Math.abs(x - 128) < 10) continue;
      actx.fillStyle = 'rgba(0,0,0,0.32)';
      actx.beginPath();
      actx.arc(x, y, 1.8, 0, Math.PI * 2);
      actx.fill();
      hctx.fillStyle = '#2c2c2c';
      hctx.beginPath();
      hctx.arc(x, y, 2, 0, Math.PI * 2);
      hctx.fill();
    }
  }

  // ---------- BACK (centered at x = 384) ----------
  // Matching crisp white & bold yellow upper-back chevron (clean, NO text!)
  actx.fillStyle = '#f1f5f9';
  actx.beginPath();
  actx.moveTo(304, 96);
  actx.lineTo(384, 152);
  actx.lineTo(464, 96);
  actx.lineTo(464, 126);
  actx.lineTo(384, 182);
  actx.lineTo(304, 126);
  actx.closePath();
  actx.fill();

  actx.fillStyle = '#facc15';
  actx.beginPath();
  actx.moveTo(304, 132);
  actx.lineTo(384, 194);
  actx.lineTo(464, 132);
  actx.lineTo(464, 192);
  actx.lineTo(384, 254);
  actx.lineTo(304, 192);
  actx.closePath();
  actx.fill();

  // Subtle dark central lower-back armor stripe + white flank edges
  actx.fillStyle = '#181b22';
  actx.fillRect(362, 266, 44, 140);
  actx.fillStyle = '#f8fafc';
  actx.fillRect(352, 266, 8, 140);
  actx.fillRect(408, 266, 8, 140);

  // Subtle collarbone & shoulder blade leather seam grooves
  hctx.strokeStyle = '#2c2c2c';
  hctx.lineWidth = 3;
  actx.strokeStyle = 'rgba(0,0,0,0.3)';
  actx.lineWidth = 2;
  for (const pen of [hctx, actx]) {
    pen.beginPath();
    pen.moveTo(52, 88);
    pen.quadraticCurveTo(128, 124, 204, 88);
    pen.moveTo(308, 92);
    pen.quadraticCurveTo(384, 124, 460, 92);
    pen.stroke();
  }

  // Lower-back ribbed accordion stretch panel
  for (let y = 418; y < 492; y += 11) {
    actx.fillStyle = '#14171f';
    actx.fillRect(314, y, 140, 6);
    hctx.fillStyle = '#1f1f1f';
    hctx.fillRect(314, y, 140, 5);
  }

  // Crisp double-stitched white seams flanking side panels
  hctx.strokeStyle = '#383838';
  hctx.lineWidth = 3;
  actx.strokeStyle = 'rgba(255,255,255,0.42)';
  actx.lineWidth = 1.8;
  actx.setLineDash([6, 4]);
  for (const bx of [52, 206, 306, 460]) {
    actx.beginPath();
    actx.moveTo(bx, 72);
    actx.lineTo(bx, 490);
    actx.stroke();
    hctx.beginPath();
    hctx.moveTo(bx, 72);
    hctx.lineTo(bx, 490);
    hctx.stroke();
  }
  actx.setLineDash([]);

  const set: PbrTextureSet = {
    map: finalizeTexture(ac, true, 1, 1),
    normalMap: finalizeNormal(hc, 2.6, 1, 1),
    roughnessMap: finalizeTexture(rc, false, 1, 1),
  };
  cache.set(key, set);
  return set;
}

/**
 * 10. Matching Stitched Racing Leather Limbs PBR (256x256, v3)
 */
export function getRacingLeatherLimbPbr(variant: 'arm' | 'leg'): PbrTextureSet {
  const key = `racing_limb_v3_${variant}`;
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
  rctx.fillStyle = '#646464';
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
    actx.fillRect(0, 0, s, 68);
    actx.fillStyle = '#facc15';
    actx.fillRect(0, 122, s, 22);
    actx.fillStyle = '#f8fafc';
    actx.fillRect(0, 144, s, 12);
  } else {
    // Crisp crimson leather thigh panel with dark slate inner stretch & yellow/white accent
    actx.fillStyle = '#c81e1e';
    actx.fillRect(28, 0, 102, s);
    actx.fillStyle = '#facc15';
    actx.fillRect(130, 0, 14, s);
    actx.fillStyle = '#f8fafc';
    actx.fillRect(144, 0, 9, s);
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

/**
 * 12. Matic Pearl-White Fairing PBR (512x512, v1)
 * Pearlescent satin-gloss white with cool silver-ivory depth, fine pearl sparkle,
 * razor-thin automotive panel seams & tiny recessed fasteners.
 */
export function getMaticPearlWhitePbr(): PbrTextureSet {
  const key = 'matic_pearl_white_v1';
  const hit = cache.get(key);
  if (hit) return hit;

  const s = 512;
  const [ac, actx] = makeCanvas(s, s);
  const [hc, hctx] = makeCanvas(s, s);
  const [rc, rctx] = makeCanvas(s, s);

  const grad = actx.createLinearGradient(0, 0, 0, s);
  grad.addColorStop(0.0, '#ffffff');
  grad.addColorStop(0.55, '#f1f5f9');
  grad.addColorStop(1.0, '#cbd5e1');
  actx.fillStyle = grad;
  actx.fillRect(0, 0, s, s);

  hctx.fillStyle = '#929292';
  hctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#262626';
  rctx.fillRect(0, 0, s, s);

  // Fine pearlescent mica sparkle
  for (let i = 0; i < 8500; i += 1) {
    const x = Math.floor(hash2d(i, 101) * s);
    const y = Math.floor(hash2d(i, 102) * s);
    const bright = hash2d(i, 103) > 0.48;
    actx.fillStyle = bright ? 'rgba(255,255,255,0.22)' : 'rgba(148,163,184,0.12)';
    actx.fillRect(x, y, 2, 2);
  }

  // Subtle cool-cyan & champagne accent pinstripe along upper shoulder
  actx.fillStyle = 'rgba(207, 163, 74, 0.72)';
  actx.beginPath();
  actx.moveTo(0, 322);
  actx.lineTo(s, 212);
  actx.lineTo(s, 222);
  actx.lineTo(0, 332);
  actx.closePath();
  actx.fill();

  // Razor-thin dark automotive panel seams
  hctx.strokeStyle = '#262626';
  hctx.lineWidth = 3;
  actx.strokeStyle = 'rgba(51,65,85,0.34)';
  actx.lineWidth = 1.8;
  for (const pen of [hctx, actx]) {
    pen.beginPath();
    pen.moveTo(0, 316);
    pen.lineTo(s, 206);
    pen.moveTo(180, 0);
    pen.lineTo(240, s);
    pen.moveTo(350, 0);
    pen.lineTo(395, s);
    pen.stroke();
  }

  // Tiny recessed stainless fasteners
  const bolts: [number, number][] = [
    [164, 96],
    [206, 236],
    [226, 392],
    [338, 100],
    [368, 224],
    [388, 354],
  ];
  for (const [bx, by] of bolts) {
    actx.fillStyle = '#64748b';
    actx.beginPath();
    actx.arc(bx, by, 4.5, 0, Math.PI * 2);
    actx.fill();
    actx.fillStyle = '#e2e8f0';
    actx.beginPath();
    actx.arc(bx, by, 2.4, 0, Math.PI * 2);
    actx.fill();
    hctx.fillStyle = '#262626';
    hctx.beginPath();
    hctx.arc(bx, by, 5, 0, Math.PI * 2);
    hctx.fill();
  }

  const set: PbrTextureSet = {
    map: finalizeTexture(ac, true, 1, 1),
    normalMap: finalizeNormal(hc, 2.2, 1, 1),
    roughnessMap: finalizeTexture(rc, false, 1, 1),
  };
  cache.set(key, set);
  return set;
}

/**
 * 13. Matic Champagne-Gold Metallic Trim PBR (512x512, v1)
 * Warm champagne-gold anodized finish with fine brushed shimmer & crisp crease grooves.
 */
export function getMaticChampagnePbr(): PbrTextureSet {
  const key = 'matic_champagne_v1';
  const hit = cache.get(key);
  if (hit) return hit;

  const s = 512;
  const [ac, actx] = makeCanvas(s, s);
  const [hc, hctx] = makeCanvas(s, s);
  const [rc, rctx] = makeCanvas(s, s);

  const grad = actx.createLinearGradient(0, 0, 0, s);
  grad.addColorStop(0.0, '#e3be68');
  grad.addColorStop(0.5, '#cfa34a');
  grad.addColorStop(1.0, '#8d6a27');
  actx.fillStyle = grad;
  actx.fillRect(0, 0, s, s);

  hctx.fillStyle = '#888888';
  hctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#3c3c3c';
  rctx.fillRect(0, 0, s, s);

  // Fine horizontal brushed metallic grain
  for (let y = 0; y < s; y += 2) {
    const n = (hash2d(y, 111) - 0.5) * 18;
    actx.fillStyle = n > 0 ? 'rgba(255,248,214,0.09)' : 'rgba(60,40,10,0.09)';
    actx.fillRect(0, y, s, 2);
    const hv = Math.round(136 + n * 2);
    hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hctx.fillRect(0, y, s, 2);
  }

  // Crisp crease panel grooves
  hctx.strokeStyle = '#282828';
  hctx.lineWidth = 3;
  actx.strokeStyle = 'rgba(55,38,10,0.38)';
  actx.lineWidth = 2;
  for (const pen of [hctx, actx]) {
    pen.beginPath();
    pen.moveTo(0, 268);
    pen.lineTo(s, 188);
    pen.moveTo(212, 0);
    pen.lineTo(256, s);
    pen.stroke();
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
 * 14. Matic Sunmori Turquoise-Cyan Full-Face Helmet PBR (512x256, v1)
 * Clean glossy cyan shell aligned to Z-loft (u=0.25 dead-center top ridge +Y).
 */
export function getMaticHelmetPbr(): PbrTextureSet {
  const key = 'matic_helmet_v1';
  const hit = cache.get(key);
  if (hit) return hit;

  const w = 512;
  const h = 256;
  const [ac, actx] = makeCanvas(w, h);
  const [hc, hctx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);

  const grad = actx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#22d3ee');
  grad.addColorStop(0.52, '#06b6d4');
  grad.addColorStop(1.0, '#0e7490');
  actx.fillStyle = grad;
  actx.fillRect(0, 0, w, h);

  hctx.fillStyle = '#909090';
  hctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#202020';
  rctx.fillRect(0, 0, w, h);

  // Subtle pearl clearcoat flake
  for (let i = 0; i < 4200; i += 1) {
    const x = Math.floor(hash2d(i, 121) * w);
    const y = Math.floor(hash2d(i, 122) * h);
    actx.fillStyle = hash2d(i, 123) > 0.5 ? 'rgba(207,250,254,0.09)' : 'rgba(8,51,68,0.06)';
    actx.fillRect(x, y, 2, 2);
  }

  // Subtle forehead intake vent shadows flanking x=128 (u=0.25 ridge)
  for (const vx of [104, 152]) {
    actx.fillStyle = '#0f172a';
    actx.beginPath();
    actx.roundRect(vx - 6, 134, 12, 30, 5);
    actx.fill();
    hctx.fillStyle = '#2a2a2a';
    hctx.beginPath();
    hctx.roundRect(vx - 6, 134, 12, 30, 5);
    hctx.fill();
    rctx.fillStyle = '#848484';
    rctx.beginPath();
    rctx.roundRect(vx - 6, 134, 12, 30, 5);
    rctx.fill();
  }

  // Subtle lower jaw contour seam
  hctx.strokeStyle = '#383838';
  hctx.lineWidth = 2.4;
  actx.strokeStyle = 'rgba(0,0,0,0.18)';
  actx.lineWidth = 1.8;
  for (const sx of [58, 198]) {
    hctx.beginPath();
    hctx.moveTo(sx, 36);
    hctx.lineTo(sx, 224);
    hctx.stroke();
    actx.beginPath();
    actx.moveTo(sx, 36);
    actx.lineTo(sx, 224);
    actx.stroke();
  }

  const set: PbrTextureSet = {
    map: finalizeTexture(ac, true, 1, 1),
    normalMap: finalizeNormal(hc, 1.8, 1, 1),
    roughnessMap: finalizeTexture(rc, false, 1, 1),
  };
  cache.set(key, set);
  return set;
}

/**
 * 15. Matic Sunmori Techwear Windbreaker PBR (512x512, v1)
 * Deep teal-cyan waterproof ripstop nylon with crisp white chest V-chevron & horizontal panel band,
 * waterproof center zipper (x=128 front +Z, x=384 back -Z) matching char_var_b_lokal_roadrash.jpg #2.
 */
export function getMaticWindbreakerPbr(): PbrTextureSet {
  const key = 'matic_windbreaker_v1';
  const hit = cache.get(key);
  if (hit) return hit;

  const s = 512;
  const [ac, actx] = makeCanvas(s, s);
  const [hc, hctx] = makeCanvas(s, s);
  const [rc, rctx] = makeCanvas(s, s);

  // Teal-cyan ripstop base
  const grad = actx.createLinearGradient(0, 0, 0, s);
  grad.addColorStop(0.0, '#14b8a6');
  grad.addColorStop(0.45, '#0d9488');
  grad.addColorStop(1.0, '#0f766e');
  actx.fillStyle = grad;
  actx.fillRect(0, 0, s, s);

  hctx.fillStyle = '#8e8e8e';
  hctx.fillRect(0, 0, s, s);
  rctx.fillStyle = '#7c7c7c';
  rctx.fillRect(0, 0, s, s);

  // Fine ripstop nylon cross-hatch weave
  hctx.strokeStyle = 'rgba(190,190,190,0.45)';
  hctx.lineWidth = 1;
  for (let p = 0; p < s; p += 16) {
    hctx.beginPath();
    hctx.moveTo(p, 0);
    hctx.lineTo(p, s);
    hctx.moveTo(0, p);
    hctx.lineTo(s, p);
    hctx.stroke();
  }
  for (let i = 0; i < 6500; i += 1) {
    const x = Math.floor(hash2d(i, 131) * s);
    const y = Math.floor(hash2d(i, 132) * s);
    const n = hash2d(i, 133);
    actx.fillStyle = n > 0.5 ? 'rgba(204,251,241,0.045)' : 'rgba(4,47,46,0.06)';
    actx.fillRect(x, y, 2, 2);
  }

  // Dark teal lower hem shading band
  actx.fillStyle = '#115e59';
  actx.fillRect(0, 442, s, 70);

  // ---------- FRONT CHEST (centered at x = 128) ----------
  actx.fillStyle = '#f8fafc';
  actx.beginPath();
  actx.moveTo(28, 178);
  actx.lineTo(128, 224);
  actx.lineTo(228, 178);
  actx.lineTo(228, 246);
  actx.lineTo(128, 292);
  actx.lineTo(28, 246);
  actx.closePath();
  actx.fill();

  // Slightly crisper matte-satin roughness on white panel
  rctx.fillStyle = '#686868';
  rctx.beginPath();
  rctx.moveTo(28, 178);
  rctx.lineTo(128, 224);
  rctx.lineTo(228, 178);
  rctx.lineTo(228, 246);
  rctx.lineTo(128, 292);
  rctx.lineTo(28, 246);
  rctx.closePath();
  rctx.fill();

  // Waterproof dark charcoal center zipper + pull tab
  actx.fillStyle = '#1e293b';
  actx.fillRect(123, 0, 10, s);
  hctx.fillStyle = '#2c2c2c';
  hctx.fillRect(124, 0, 8, s);
  actx.fillStyle = '#cbd5e1';
  actx.fillRect(125, 38, 6, 18);

  // Diagonal front zippered pocket slits
  actx.strokeStyle = '#0f172a';
  actx.lineWidth = 4;
  actx.beginPath();
  actx.moveTo(64, 342);
  actx.lineTo(84, 412);
  actx.moveTo(192, 342);
  actx.lineTo(172, 412);
  actx.stroke();

  // ---------- BACK (centered at x = 384) ----------
  actx.fillStyle = '#f8fafc';
  actx.beginPath();
  actx.moveTo(284, 182);
  actx.lineTo(384, 214);
  actx.lineTo(484, 182);
  actx.lineTo(484, 242);
  actx.lineTo(384, 274);
  actx.lineTo(284, 242);
  actx.closePath();
  actx.fill();

  // Side seam panel wrapping horizontally around waist/flanks
  actx.fillStyle = '#f1f5f9';
  actx.fillRect(0, 196, 30, 58);
  actx.fillRect(226, 196, 60, 58);
  actx.fillRect(482, 196, 30, 58);

  // Subtle drawstring waist cinch fold across lower abdomen & back
  hctx.strokeStyle = '#363636';
  hctx.lineWidth = 4;
  actx.strokeStyle = 'rgba(0,0,0,0.22)';
  actx.lineWidth = 2.5;
  for (const pen of [hctx, actx]) {
    pen.beginPath();
    pen.moveTo(0, 418);
    pen.lineTo(s, 418);
    pen.stroke();
  }

  // Seam grooves flanking white stripe
  hctx.strokeStyle = '#323232';
  hctx.lineWidth = 3;
  hctx.beginPath();
  hctx.moveTo(0, 178);
  hctx.lineTo(s, 178);
  hctx.moveTo(0, 250);
  hctx.lineTo(s, 250);
  hctx.stroke();

  const set: PbrTextureSet = {
    map: finalizeTexture(ac, true, 1, 1),
    normalMap: finalizeNormal(hc, 2.2, 1, 1),
    roughnessMap: finalizeTexture(rc, false, 1, 1),
  };
  cache.set(key, set);
  return set;
}

/**
 * 16. Matic Sunmori Techwear Limbs PBR (256x256, v1)
 */
export function getMaticTechLimbPbr(variant: 'arm' | 'leg'): PbrTextureSet {
  const key = `matic_limb_v1_${variant}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const s = 256;
  const [ac, actx] = makeCanvas(s, s);
  const [hc, hctx] = makeCanvas(s, s);
  const [rc, rctx] = makeCanvas(s, s);

  if (variant === 'arm') {
    actx.fillStyle = '#0d9488';
    actx.fillRect(0, 0, s, s);
    hctx.fillStyle = '#8e8e8e';
    hctx.fillRect(0, 0, s, s);
    rctx.fillStyle = '#7c7c7c';
    rctx.fillRect(0, 0, s, s);

    // Bold crisp white windbreaker sleeve band + dark elastic cuff
    actx.fillStyle = '#f8fafc';
    actx.fillRect(0, 102, s, 54);
    actx.fillStyle = '#115e59';
    actx.fillRect(0, 0, s, 32);
    actx.fillStyle = '#1e293b';
    actx.fillRect(0, 224, s, 32);

    hctx.strokeStyle = '#323232';
    hctx.lineWidth = 3;
    hctx.beginPath();
    hctx.moveTo(0, 102);
    hctx.lineTo(s, 102);
    hctx.moveTo(0, 156);
    hctx.lineTo(s, 156);
    hctx.stroke();
  } else {
    actx.fillStyle = '#181b22';
    actx.fillRect(0, 0, s, s);
    hctx.fillStyle = '#8a8a8a';
    hctx.fillRect(0, 0, s, s);
    rctx.fillStyle = '#a8a8a8';
    rctx.fillRect(0, 0, s, s);

    // Subtle matte charcoal twill grain
    for (let i = 0; i < 4200; i += 1) {
      const x = Math.floor(hash2d(i, 141) * s);
      const y = Math.floor(hash2d(i, 142) * s);
      const n = hash2d(i, 143);
      actx.fillStyle = n > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      actx.fillRect(x, y, 2, 2);
      const hv = 118 + Math.floor(n * 34);
      hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hctx.fillRect(x, y, 2, 2);
    }

    // Subtle stitched tactical knee seam darts
    hctx.strokeStyle = '#343434';
    hctx.lineWidth = 3;
    actx.strokeStyle = 'rgba(255,255,255,0.08)';
    actx.lineWidth = 2;
    for (const py of [118, 140]) {
      hctx.beginPath();
      hctx.moveTo(0, py);
      hctx.lineTo(s, py);
      hctx.stroke();
      actx.beginPath();
      actx.moveTo(0, py);
      actx.lineTo(s, py);
      actx.stroke();
    }
  }

  const set: PbrTextureSet = {
    map: finalizeTexture(ac, true, 1, 1),
    normalMap: finalizeNormal(hc, 2.0, 1, 1),
    roughnessMap: finalizeTexture(rc, false, 1, 1),
  };
  cache.set(key, set);
  return set;
}
