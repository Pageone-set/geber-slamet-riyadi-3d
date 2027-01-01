import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D context for procedural texture.');
  }
  return [canvas, ctx];
}

/**
 * True Tangent-Space Normal Map Generator (3x3 Sobel Height-to-Normal filter).
 * Linear color space (NEVER SRGBColorSpace) for crisp physical PBR lighting!
 */
export function createNormalMapFromHeightCanvas(
  heightCanvas: HTMLCanvasElement,
  strength = 2.2,
  repeat = true,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d');
  if (!hCtx) throw new Error('Missing height context');
  const src = hCtx.getImageData(0, 0, w, h).data;

  const [outCanvas, outCtx] = makeCanvas(w, h);
  const out = outCtx.createImageData(w, h);
  const dst = out.data;

  const sample = (x: number, y: number): number => {
    const cx = (x + w) % w;
    const cy = (y + h) % h;
    return (src[(cy * w + cx) * 4] ?? 128) / 255;
  };

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(out, 0, 0);

  const tex = new THREE.CanvasTexture(outCanvas);
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  return tex;
}

export interface AsphaltTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
}

export function createAsphaltTextures(themeId: 'pagi' | 'senja' | 'malam'): AsphaltTextureSet {
  const isNight = themeId === 'malam';
  const isSenja = themeId === 'senja';
  const size = 512;

  const [c, ctx] = makeCanvas(size, size);
  const [hc, hctx] = makeCanvas(size, size);
  const [rc, rctx] = makeCanvas(size, size);
  const [ac, actx] = makeCanvas(size, size);

  ctx.fillStyle = isNight ? '#151926' : isSenja ? '#262733' : '#313644';
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);

  // Subtle multi-tone aggregate grain (albedo + height)
  for (let i = 0; i < 14000; i += 1) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const base = isNight ? 18 : isSenja ? 34 : 44;
    const v = base + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 7})`;
    ctx.fillRect(x, y, 2, 2);

    const hv = 85 + Math.floor(Math.random() * 90);
    hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hctx.fillRect(x, y, 2, 2);
  }

  // Darker tire-wear tracks along all 4 lanes
  for (const lx of [76, 198, 314, 436]) {
    const g = ctx.createLinearGradient(lx - 26, 0, lx + 26, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, isNight ? 'rgba(0,0,0,0.38)' : 'rgba(0,0,0,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(lx - 26, 0, 52, size);
  }

  // Crisp roughness & alpha mask so THREE.Reflector shines through wet puddles!
  const dryRough = isNight ? 195 : isSenja ? 190 : 215;
  rctx.fillStyle = `rgb(${dryRough},${dryRough},${dryRough})`;
  rctx.fillRect(0, 0, size, size);

  // Alpha: high = opaque asphalt, low = semi-transparent wet puddle revealing planar Reflector!
  const baseAlpha = isNight ? 175 : isSenja ? 215 : 246;
  actx.fillStyle = `rgb(${baseAlpha},${baseAlpha},${baseAlpha})`;
  actx.fillRect(0, 0, size, size);

  if (isNight || isSenja) {
    const puddleCount = isNight ? 60 : 34;
    for (let i = 0; i < puddleCount; i += 1) {
      const px = Math.random() * size;
      const py = Math.random() * size;
      const rx = 28 + Math.random() * 82;
      const ry = 55 + Math.random() * 140;

      const rg = rctx.createRadialGradient(px, py, 6, px, py, Math.max(rx, ry));
      rg.addColorStop(0, 'rgba(18,18,22,0.95)');
      rg.addColorStop(0.65, 'rgba(54,54,62,0.6)');
      rg.addColorStop(1, 'rgba(190,190,190,0)');
      rctx.fillStyle = rg;
      rctx.beginPath();
      rctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      rctx.fill();

      // Puddles let ~54% (night) / ~30% (senja) of the true planar reflection show cleanly!
      const ag = actx.createRadialGradient(px, py, 6, px, py, Math.max(rx, ry));
      ag.addColorStop(0, isNight ? 'rgba(92,92,92,0.92)' : 'rgba(145,145,145,0.82)');
      ag.addColorStop(0.68, isNight ? 'rgba(130,130,130,0.58)' : 'rgba(180,180,180,0.5)');
      ag.addColorStop(1, 'rgba(220,220,220,0)');
      actx.fillStyle = ag;
      actx.beginPath();
      actx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      actx.fill();
    }
  }

  // Paint lane markings solidly on BOTH color & alpha (so lines never turn ghostly)
  ctx.fillStyle = 'rgba(241, 245, 249, 0.94)';
  actx.fillStyle = '#fafafa';
  ctx.fillRect(10, 0, 8, size);
  ctx.fillRect(494, 0, 8, size);
  actx.fillRect(10, 0, 8, size);
  actx.fillRect(494, 0, 8, size);

  ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
  for (let y = 0; y < size; y += 128) {
    ctx.fillRect(132, y + 18, 7, 74);
    ctx.fillRect(373, y + 18, 7, 74);
    actx.fillRect(132, y + 18, 7, 74);
    actx.fillRect(373, y + 18, 7, 74);
  }

  // Iconic double yellow center line of Jalan Slamet Riyadi
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(247, 0, 6, size);
  ctx.fillRect(259, 0, 6, size);
  actx.fillRect(247, 0, 6, size);
  actx.fillRect(259, 0, 6, size);

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const normalMap = createNormalMapFromHeightCanvas(hc, 1.9, true);
  normalMap.wrapS = THREE.ClampToEdgeWrapping;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  const alphaMap = new THREE.CanvasTexture(ac);
  alphaMap.wrapS = THREE.ClampToEdgeWrapping;
  alphaMap.wrapT = THREE.RepeatWrapping;

  return { map, normalMap, roughnessMap, alphaMap };
}

export function createCitywalkTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      const isTerracotta = ((x + y) / 32) % 4 === 0;
      ctx.fillStyle = isTerracotta ? '#c2410c' : (x / 32 + y / 32) % 2 === 0 ? '#cbd5e1' : '#94a3b8';
      ctx.fillRect(x + 2, y + 2, 28, 28);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface BrickPbrSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export function createBrickPbrTextures(baseHex = '#b45309', mortarHex = '#57534e'): BrickPbrSet {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const [hc, hctx] = makeCanvas(size, size);
  const [rc, rctx] = makeCanvas(size, size);

  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#383838';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#e5e5e5';
  rctx.fillRect(0, 0, size, size);

  const bw = 32;
  const bh = 16;
  for (let row = 0; row < size / bh; row += 1) {
    const off = (row % 2) * (bw / 2);
    for (let col = -1; col <= size / bw; col += 1) {
      const x = col * bw + off;
      const y = row * bh;
      const shade = 0.8 + Math.random() * 0.35;
      const colObj = new THREE.Color(baseHex).multiplyScalar(shade);
      ctx.fillStyle = `#${colObj.getHexString()}`;
      ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);

      const hv = 190 + Math.floor(Math.random() * 50);
      hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);

      const rv = 170 + Math.floor(Math.random() * 45);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const normalMap = createNormalMapFromHeightCanvas(hc, 2.8, true);
  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, normalMap, roughnessMap };
}

export function createRoofTilePbrTextures(tileHex = '#c2410c'): BrickPbrSet {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const [hc, hctx] = makeCanvas(size, size);
  const [rc, rctx] = makeCanvas(size, size);

  ctx.fillStyle = tileHex;
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#555555';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#b8b8b8';
  rctx.fillRect(0, 0, size, size);

  const rowH = 24;
  const colW = 24;
  for (let r = 0; r < size / rowH + 1; r += 1) {
    const y = r * rowH;
    for (let col = 0; col < size / colW + 1; col += 1) {
      const x = col * colW;
      const shade = 0.78 + Math.random() * 0.34;
      const cc = new THREE.Color(tileHex).multiplyScalar(shade);
      ctx.fillStyle = `#${cc.getHexString()}`;
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, colW - 2, rowH - 2, [0, 0, 8, 8]);
      ctx.fill();

      const g = hctx.createLinearGradient(x, y, x, y + rowH);
      g.addColorStop(0, '#505050');
      g.addColorStop(0.85, '#efefef');
      g.addColorStop(1, '#303030');
      hctx.fillStyle = g;
      hctx.fillRect(x + 1, y, colW - 2, rowH);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.colorSpace = THREE.SRGBColorSpace;

  const normalMap = createNormalMapFromHeightCanvas(hc, 2.4, true);
  normalMap.repeat.set(3, 3);
  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);

  return { map, normalMap, roughnessMap };
}

export interface WindowFacadeTextures {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

export function createWindowFacadeTexture(
  baseHex: string,
  litHex: string,
  isNight: boolean,
): WindowFacadeTextures {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const [hc, hctx] = makeCanvas(size, size);
  const [rc, rctx] = makeCanvas(size, size);
  const [mc, mctx] = makeCanvas(size, size);
  const [ec, ectx] = makeCanvas(size, size);

  // Concrete frame = rough & non-metallic
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#dcdcdc';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#d8d8d8';
  rctx.fillRect(0, 0, size, size);
  mctx.fillStyle = '#141414';
  mctx.fillRect(0, 0, size, size);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);

  const cols = 6;
  const rows = 8;
  const cw = size / cols;
  const rh = size / rows;

  for (let r = 0; r < rows; r += 1) {
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(0, r * rh, size, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, r * rh + 5, size, 3);
    hctx.fillStyle = '#ffffff';
    hctx.fillRect(0, r * rh, size, 6);

    for (let col = 0; col < cols; col += 1) {
      const litChance = isNight ? 0.52 : 0.22;
      const isLit = Math.random() < litChance;
      const wx = col * cw + 10;
      const wy = r * rh + 12;
      const ww = cw - 20;
      const wh = rh - 20;

      // Glass pane = recessed, ultra smooth & metallic!
      hctx.fillStyle = '#323232';
      hctx.fillRect(wx, wy, ww, wh);
      rctx.fillStyle = '#1e1e1e';
      rctx.fillRect(wx, wy, ww, wh);
      mctx.fillStyle = '#e0e0e0';
      mctx.fillRect(wx, wy, ww, wh);

      if (isLit) {
        const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        wg.addColorStop(0, litHex);
        wg.addColorStop(1, 'rgba(255,255,255,0.6)');
        ctx.fillStyle = wg;
        ctx.fillRect(wx, wy, ww, wh);

        // Emissive map isolates ONLY lit windows for Selective HDR Bloom!
        if (isNight) {
          ectx.fillStyle = litHex;
          ectx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        }
      } else {
        const dg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        dg.addColorStop(0, isNight ? '#0a101e' : '#334155');
        dg.addColorStop(1, isNight ? '#1e293b' : '#475569');
        ctx.fillStyle = dg;
        ctx.fillRect(wx, wy, ww, wh);
      }

      // Mullion crossbars
      ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      ctx.fillRect(wx + ww * 0.5 - 1.5, wy, 3, wh);
      ctx.fillRect(wx, wy + wh * 0.55, ww, 2.5);
      ectx.fillStyle = '#000000';
      ectx.fillRect(wx + ww * 0.5 - 1.5, wy, 3, wh);
      ectx.fillRect(wx, wy + wh * 0.55, ww, 2.5);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const normalMap = createNormalMapFromHeightCanvas(hc, 2.4, true);

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  const metalnessMap = new THREE.CanvasTexture(mc);
  metalnessMap.wrapS = THREE.RepeatWrapping;
  metalnessMap.wrapT = THREE.RepeatWrapping;

  const emissiveMap = new THREE.CanvasTexture(ec);
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return { map, normalMap, roughnessMap, metalnessMap, emissiveMap };
}

export function createBuildingTrimTexture(baseHex: string, accentHex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1600; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 6, 4);
  }

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 178, 256, 16);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(14, 198, 102, 54);
  ctx.fillRect(140, 198, 102, 54);
  ctx.fillStyle = 'rgba(254, 240, 138, 0.65)';
  ctx.fillRect(22, 206, 86, 18);
  ctx.fillRect(148, 206, 86, 18);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createVisorFaceTexture(
  style: 'fierce' | 'happy_cyber' | 'visor_gold' | 'retro_glow',
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  const bg = ctx.createLinearGradient(0, 0, 0, 128);
  bg.addColorStop(0, '#090d16');
  bg.addColorStop(0.5, '#111827');
  bg.addColorStop(1, '#05070c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);

  const eyeColor =
    style === 'fierce'
      ? '#ff4d6d'
      : style === 'happy_cyber'
        ? '#22d3ee'
        : style === 'visor_gold'
          ? '#fbbf24'
          : '#fde047';

  ctx.save();
  ctx.shadowColor = eyeColor;
  ctx.shadowBlur = 18;
  ctx.fillStyle = eyeColor;

  if (style === 'fierce') {
    ctx.beginPath();
    ctx.moveTo(46, 46);
    ctx.lineTo(108, 62);
    ctx.lineTo(104, 82);
    ctx.lineTo(48, 72);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(210, 46);
    ctx.lineTo(148, 62);
    ctx.lineTo(152, 82);
    ctx.lineTo(208, 72);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'happy_cyber') {
    for (const ex of [78, 178]) {
      ctx.beginPath();
      ctx.roundRect(ex - 26, 40, 52, 42, 16);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(68, 48, 12, 10);
    ctx.fillRect(168, 48, 12, 10);
  } else if (style === 'visor_gold') {
    ctx.beginPath();
    ctx.roundRect(38, 48, 180, 28, 14);
    ctx.fill();
    ctx.fillStyle = '#fff7e1';
    ctx.fillRect(64, 54, 128, 8);
  } else {
    for (const ex of [82, 174]) {
      ctx.beginPath();
      ctx.arc(ex, 64, 24, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(20, 12);
  ctx.lineTo(95, 12);
  ctx.lineTo(52, 114);
  ctx.lineTo(10, 114);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCheckeredHoodieTexture(bgHex: string, accentHex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 8;
  for (let i = -256; i < 512; i += 34) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
  }

  for (let x = 0; x < 256; x += 16) {
    for (let y = 200; y < 232; y += 16) {
      ctx.fillStyle = ((x + y) / 16) % 2 === 0 ? '#ffffff' : '#0f172a';
      ctx.fillRect(x, y, 16, 16);
    }
  }

  ctx.save();
  ctx.strokeStyle = accentHex;
  ctx.fillStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 108, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(102, 86);
  ctx.lineTo(106, 56);
  ctx.lineTo(122, 78);
  ctx.moveTo(154, 86);
  ctx.lineTo(150, 56);
  ctx.lineTo(134, 78);
  ctx.fill();
  ctx.fillRect(114, 98, 10, 10);
  ctx.fillRect(132, 98, 10, 10);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBatikTexture(bgHex: string, motifHex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = motifHex;
  ctx.lineWidth = 4;
  for (let i = -128; i < 256; i += 28) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();
  }
  ctx.fillStyle = motifHex;
  for (let y = 14; y < 128; y += 32) {
    for (let x = 14; x < 128; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBillboardTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 192);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 192);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 176);

  ctx.fillStyle = accentHex;
  ctx.font = '900 54px Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 78);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText(subtitle, 256, 138);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCrackedAsphaltTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 118);
  g.addColorStop(0, 'rgba(8, 10, 16, 0.85)');
  g.addColorStop(0.55, 'rgba(15, 18, 28, 0.45)');
  g.addColorStop(1, 'rgba(15, 18, 28, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(0,0,0,0.92)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2 + Math.random() * 0.3;
    const len = 62 + Math.random() * 52;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    const mx = 128 + Math.cos(a + 0.14) * len * 0.5;
    const my = 128 + Math.sin(a + 0.14) * len * 0.5;
    ctx.lineTo(mx, my);
    ctx.lineTo(128 + Math.cos(a) * len, 128 + Math.sin(a) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGlowSpriteTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.65)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createNameTagTexture(name: string, colorHex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = 'rgba(15, 18, 32, 0.8)';
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(12, 8, 232, 48, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 12), 128, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyDomeTexture(themeId: 'pagi' | 'senja' | 'malam'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  if (themeId === 'pagi') {
    g.addColorStop(0, '#0284c7');
    g.addColorStop(0.45, '#38bdf8');
    g.addColorStop(0.62, '#bae6fd');
    g.addColorStop(1, '#e0f2fe');
  } else if (themeId === 'senja') {
    g.addColorStop(0, '#1e1b4b');
    g.addColorStop(0.28, '#7e22ce');
    g.addColorStop(0.48, '#ea580c');
    g.addColorStop(0.6, '#fbbf24');
    g.addColorStop(1, '#fef08a');
  } else {
    g.addColorStop(0, '#050814');
    g.addColorStop(0.32, '#0f172a');
    g.addColorStop(0.54, '#1e293b');
    g.addColorStop(0.64, '#3b1d5e');
    g.addColorStop(1, '#090d16');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Option 2 Hybrid — Authentic Lokal Road Rash Rider Outfit Textures (1:6 non-chibi)!
 * Designed specifically for clear rear-view readability from the chase camera.
 */
export function createRiderOutfitTexture(
  bikeType: 'sport' | 'matic' | 'bebek' | 'vespa',
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);

  if (bikeType === 'sport') {
    // Sleeveless dark denim biker vest over charcoal hoodie + layered stitching & gold bull crest
    const hoodieBg = ctx.createLinearGradient(0, 0, 0, 256);
    hoodieBg.addColorStop(0, '#181c26');
    hoodieBg.addColorStop(1, '#0d1017');
    ctx.fillStyle = hoodieBg;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle fabric weave
    for (let y = 0; y < 256; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(0, y, 256, 2);
    }

    // Dark indigo denim vest panel
    const vest = ctx.createLinearGradient(42, 0, 214, 0);
    vest.addColorStop(0, '#1e2c3e');
    vest.addColorStop(0.5, '#2f4562');
    vest.addColorStop(1, '#1e2c3e');
    ctx.fillStyle = vest;
    ctx.fillRect(42, 0, 172, 232);

    // Denim vertical panel seams & gold/amber contrast stitching
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 5]);
    ctx.strokeRect(48, 6, 160, 218);
    ctx.beginPath();
    ctx.moveTo(82, 8);
    ctx.lineTo(82, 224);
    ctx.moveTo(174, 8);
    ctx.lineTo(174, 224);
    ctx.stroke();
    ctx.setLineDash([]);

    // Front lapel & button strip hint on lower seam
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(124, 184, 8, 42);
    ctx.fillStyle = '#fbbf24';
    for (const py of [196, 212]) {
      ctx.beginPath();
      ctx.arc(128, py, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bold golden bull/herex crest patch on upper back
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(128, 106, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.fillStyle = '#fbbf24';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(128, 106, 40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(128, 106, 32, 0, Math.PI * 2);
    ctx.stroke();
    // Stylized horns & emblem
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(86, 82);
    ctx.quadraticCurveTo(104, 108, 128, 96);
    ctx.quadraticCurveTo(152, 108, 170, 82);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(116, 118);
    ctx.lineTo(128, 134);
    ctx.lineTo(140, 118);
    ctx.closePath();
    ctx.fill();
    // Red street stripe below crest
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(82, 162, 92, 8);
  } else if (bikeType === 'matic') {
    // Sunmori oversized teal & pearl-white techwear windbreaker with reflective cyan piping
    const tealBg = ctx.createLinearGradient(0, 0, 0, 256);
    tealBg.addColorStop(0, '#0f766e');
    tealBg.addColorStop(1, '#0d9488');
    ctx.fillStyle = tealBg;
    ctx.fillRect(0, 0, 256, 256);

    // Upper chevron pearl-white color blocking
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, 66);
    ctx.lineTo(256, 48);
    ctx.lineTo(256, 124);
    ctx.lineTo(0, 146);
    ctx.closePath();
    ctx.fill();

    // Dark slate techwear hem & side darts
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 212, 256, 44);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(0, 150);
    ctx.lineTo(42, 212);
    ctx.lineTo(0, 212);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(256, 134);
    ctx.lineTo(214, 212);
    ctx.lineTo(256, 212);
    ctx.closePath();
    ctx.fill();

    // Crisp cyan reflective piping & waterproof center zip
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(0, 144, 256, 6);
    ctx.fillRect(123, 0, 5, 256);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(125, 0, 2, 256);

    // Waterproof chest/back zip pocket accents
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(34, 174);
    ctx.lineTo(86, 174);
    ctx.moveTo(170, 174);
    ctx.lineTo(222, 174);
    ctx.stroke();

    // Subtle geometric tech stamp
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(160, 74, 54, 10);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(160, 88, 34, 5);
  } else if (bikeType === 'bebek') {
    // Bold crimson-yellow-white fitted road-race leather wearpack + aerodynamic sponsor striping
    const leather = ctx.createLinearGradient(0, 0, 256, 0);
    leather.addColorStop(0, '#991b1b');
    leather.addColorStop(0.5, '#dc2626');
    leather.addColorStop(1, '#991b1b');
    ctx.fillStyle = leather;
    ctx.fillRect(0, 0, 256, 256);

    // Angled racing yellow & white chest/back panels
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(0, 52);
    ctx.lineTo(128, 96);
    ctx.lineTo(256, 52);
    ctx.lineTo(256, 94);
    ctx.lineTo(128, 138);
    ctx.lineTo(0, 94);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, 146);
    ctx.lineTo(128, 168);
    ctx.lineTo(256, 146);
    ctx.lineTo(256, 172);
    ctx.lineTo(128, 194);
    ctx.lineTo(0, 172);
    ctx.closePath();
    ctx.fill();

    // Racing number diamond hint
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.moveTo(128, 102);
    ctx.lineTo(156, 128);
    ctx.lineTo(128, 154);
    ctx.lineTo(100, 128);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Leather stretch accordion panels & stitching
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 206, 256, 50);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    for (let y = 214; y < 252; y += 8) {
      ctx.beginPath();
      ctx.moveTo(24, y);
      ctx.lineTo(232, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(18, 10, 220, 190);
    ctx.setLineDash([]);
  } else {
    // Vintage olive military parka + fabric grain, flap pockets & warm batik collar trim
    const olive = ctx.createLinearGradient(0, 0, 0, 256);
    olive.addColorStop(0, '#5a6a3f');
    olive.addColorStop(1, '#3f4b2b');
    ctx.fillStyle = olive;
    ctx.fillRect(0, 0, 256, 256);

    // Canvas cotton grain
    for (let i = 0; i < 900; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
    }

    // Center placket seam & antique brass buttons
    ctx.fillStyle = '#333d23';
    ctx.fillRect(122, 26, 12, 230);
    ctx.fillStyle = '#d97706';
    for (const py of [58, 108, 158, 208]) {
      ctx.beginPath();
      ctx.arc(128, py, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Waist drawstring seam
    ctx.strokeStyle = '#29321b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 118);
    ctx.lineTo(256, 118);
    ctx.stroke();

    // Flap pockets with stitched borders
    for (const px of [30, 150]) {
      ctx.fillStyle = '#475532';
      ctx.fillRect(px, 134, 76, 70);
      ctx.fillStyle = '#3b4729';
      ctx.fillRect(px - 2, 132, 80, 18);
      ctx.strokeStyle = '#29321b';
      ctx.lineWidth = 3;
      ctx.strokeRect(px, 134, 76, 70);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(px + 38, 141, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm Solo batik collar trim
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, 0, 256, 28);
    ctx.fillStyle = '#fbbf24';
    for (let x = 10; x < 256; x += 24) {
      ctx.beginPath();
      ctx.arc(x, 14, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(x, 14, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural Solo Batik Parang/Kawung scarf texture (sogan brown, gold, cream)
 * for Rider 4 (Scooterist Bogo Solo).
 */
export function createBatikScarfTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#78350f';
  ctx.fillRect(0, 0, 256, 128);

  // Diagonal Parang wave bands
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 8;
  for (let x = -128; x < 384; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 128);
    ctx.quadraticCurveTo(x + 36, 64, x + 76, 0);
    ctx.stroke();
  }

  // Kawung cream dot medallions between bands
  for (let y = 20; y < 128; y += 36) {
    for (let x = 16; x < 256; x += 48) {
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Gold woven scarf borders
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(0, 0, 256, 8);
  ctx.fillRect(0, 120, 256, 8);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Stylized Indonesian Scooterist face texture mapped directly across the front
 * hemisphere patch (+Z) of Rider 4's open-face Bogo helmet.
 */
export function createRiderFaceTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);

  // Warm sawo-matang base skin tone with soft cheek & forehead depth
  const baseGrad = ctx.createRadialGradient(128, 122, 18, 128, 128, 130);
  baseGrad.addColorStop(0, '#d8a278');
  baseGrad.addColorStop(0.62, '#c58b62');
  baseGrad.addColorStop(1, '#9c6844');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle jaw / stubble shading along lower face
  const jawGrad = ctx.createLinearGradient(0, 152, 0, 256);
  jawGrad.addColorStop(0, 'rgba(30, 18, 12, 0)');
  jawGrad.addColorStop(0.65, 'rgba(42, 26, 18, 0.24)');
  jawGrad.addColorStop(1, 'rgba(28, 16, 10, 0.36)');
  ctx.fillStyle = jawGrad;
  ctx.fillRect(0, 152, 256, 104);

  // Confident dark eyebrows
  ctx.strokeStyle = '#1f140d';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(64, 96);
  ctx.quadraticCurveTo(90, 86, 112, 95);
  ctx.moveTo(144, 95);
  ctx.quadraticCurveTo(166, 86, 192, 96);
  ctx.stroke();

  // Sharp expressive eyes (sclera + dark iris + white specular dot)
  for (const ex of [88, 168]) {
    ctx.fillStyle = '#f4eee6';
    ctx.beginPath();
    ctx.ellipse(ex, 116, 16, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c130d';
    ctx.beginPath();
    ctx.arc(ex, 116, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 2.5, 113, 2.4, 0, Math.PI * 2);
    ctx.fill();
    // Upper lash shadow
    ctx.strokeStyle = '#1f140d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(ex, 115, 16, 9.5, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }

  // Nose bridge highlight + nostrils shadow
  ctx.fillStyle = 'rgba(255, 224, 196, 0.25)';
  ctx.beginPath();
  ctx.roundRect(121, 104, 14, 48, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(84, 48, 28, 0.45)';
  ctx.beginPath();
  ctx.ellipse(116, 156, 6.5, 3.8, -0.2, 0, Math.PI * 2);
  ctx.ellipse(140, 156, 6.5, 3.8, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(88, 52, 32, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(118, 161);
  ctx.quadraticCurveTo(128, 166, 138, 161);
  ctx.stroke();

  // Subtle confident smile / calm mouth
  ctx.strokeStyle = '#6b3a26';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(100, 186);
  ctx.quadraticCurveTo(128, 198, 156, 184);
  ctx.stroke();
  ctx.fillStyle = 'rgba(64, 34, 22, 0.28)';
  ctx.beginPath();
  ctx.ellipse(128, 198, 16, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBarricadeStripeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#ff6a00';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 26, 0);
    ctx.lineTo(x + 54, 64);
    ctx.lineTo(x + 28, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAwningStripeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  for (let x = 0; x < 256; x += 32) {
    ctx.fillStyle = (x / 32) % 2 === 0 ? '#b91c1c' : '#fef3c7';
    ctx.fillRect(x, 0, 32, 128);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, 108, 256, 20);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let cachedRadialGlowTex: THREE.CanvasTexture | null = null;

/**
 * Shared soft radial glow sprite texture for under-bike asphalt neon/fire glow!
 */
export function createRadialGlowTexture(): THREE.CanvasTexture {
  if (cachedRadialGlowTex) return cachedRadialGlowTex;
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.52)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.14)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData['shared'] = true;
  cachedRadialGlowTex = tex;
  return tex;
}
