import * as THREE from 'three';

export interface PalaceTextureSet {
  sandstoneMap: THREE.CanvasTexture;
  sandstoneBump: THREE.CanvasTexture;
  sandstoneRoughness: THREE.CanvasTexture;
  floorMap: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  ceilingMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  rustedMetalMap: THREE.CanvasTexture;
  fabricMap: THREE.CanvasTexture;
  portraitMap: THREE.CanvasTexture;
  carpetMap: THREE.CanvasTexture;
  bookshelfMap: THREE.CanvasTexture;
  cobwebMap: THREE.CanvasTexture;
}

let cached: PalaceTextureSet | null = null;

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

// Deterministic pseudo-random helper for consistent grime/wear details
function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawCracks(
  ctx: CanvasRenderingContext2D,
  rng: () => number,
  count: number,
  w: number,
  h: number,
  color: string
) {
  ctx.strokeStyle = color;
  for (let i = 0; i < count; i++) {
    let x = rng() * w;
    let y = rng() * h;
    ctx.lineWidth = 0.8 + rng() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const segments = 4 + Math.floor(rng() * 5);
    for (let s = 0; s < segments; s++) {
      x += (rng() - 0.5) * 44;
      y += (rng() - 0.35) * 42;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

export function getPalaceTextures(): PalaceTextureSet {
  if (cached) return cached;
  const rng = mulberry(202608);

  // 1. Weathered Dirty-Beige & Sandstone Wall + Bump + Roughness
  const [wsCanvas, wsCtx] = createCanvas(512, 512);
  wsCtx.fillStyle = '#8b7b66'; // Mid-tone dirty sandstone beige (readable without flashlight!)
  wsCtx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    const offset = (row % 2) * 64;
    for (let col = -1; col < 5; col++) {
      const x = col * 128 + offset;
      const v = Math.floor((rng() - 0.5) * 22);
      const r = Math.min(255, Math.max(0, 144 + v));
      const g = Math.min(255, Math.max(0, 127 + v));
      const b = Math.min(255, Math.max(0, 105 + v));
      wsCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      wsCtx.fillRect(x + 2, y + 2, 124, 60);

      // Plaster grain & olive/brown grime blotches
      for (let s = 0; s < 22; s++) {
        wsCtx.fillStyle =
          rng() > 0.5 ? 'rgba(62, 53, 40, 0.22)' : 'rgba(182, 169, 146, 0.16)';
        wsCtx.fillRect(x + 4 + rng() * 116, y + 4 + rng() * 52, 4 + rng() * 6, 3 + rng() * 5);
      }
    }
  }

  // Damp basement/moisture stain gradient near floor + top grime
  const dampGrad = wsCtx.createLinearGradient(0, 340, 0, 512);
  dampGrad.addColorStop(0, 'rgba(54, 56, 44, 0)');
  dampGrad.addColorStop(1, 'rgba(46, 44, 34, 0.55)');
  wsCtx.fillStyle = dampGrad;
  wsCtx.fillRect(0, 340, 512, 172);

  // Carved Rajasthani jharokha frieze, floral fresco panels & dado molding
  wsCtx.fillStyle = '#5c4b39';
  wsCtx.fillRect(0, 0, 512, 44);
  wsCtx.fillRect(0, 444, 512, 68);

  // Subtle faded red-ochre Mughal/Rajasthani floral motifs on upper sandstone panels
  wsCtx.strokeStyle = 'rgba(130, 48, 42, 0.34)';
  wsCtx.fillStyle = 'rgba(130, 48, 42, 0.24)';
  wsCtx.lineWidth = 1.6;
  for (let p = 0; p < 4; p++) {
    const cx = p * 128 + 64;
    wsCtx.strokeRect(p * 128 + 18, 86, 92, 260);
    // Stem & petals
    wsCtx.beginPath();
    wsCtx.moveTo(cx, 310);
    wsCtx.lineTo(cx, 130);
    wsCtx.stroke();
    for (let b = 0; b < 3; b++) {
      const by = 155 + b * 55;
      wsCtx.beginPath();
      wsCtx.ellipse(cx - 14, by, 10, 5, -0.5, 0, Math.PI * 2);
      wsCtx.ellipse(cx + 14, by, 10, 5, 0.5, 0, Math.PI * 2);
      wsCtx.fill();
    }
    wsCtx.beginPath();
    wsCtx.arc(cx, 122, 8, 0, Math.PI * 2);
    wsCtx.fill();
  }

  wsCtx.strokeStyle = '#b89b65';
  wsCtx.lineWidth = 2.5;
  for (let i = 0; i < 8; i++) {
    const cx = i * 64 + 32;
    wsCtx.beginPath();
    wsCtx.arc(cx, 36, 17, Math.PI, 0);
    wsCtx.stroke();
    wsCtx.strokeRect(i * 64 + 8, 454, 48, 46);
  }
  drawCracks(wsCtx, rng, 18, 512, 512, 'rgba(34, 27, 20, 0.55)');

  const sandstoneMap = new THREE.CanvasTexture(wsCanvas);
  sandstoneMap.wrapS = THREE.RepeatWrapping;
  sandstoneMap.wrapT = THREE.RepeatWrapping;
  sandstoneMap.colorSpace = THREE.SRGBColorSpace;

  const [wbCanvas, wbCtx] = createCanvas(512, 512);
  wbCtx.fillStyle = '#8a8a8a';
  wbCtx.fillRect(0, 0, 512, 512);
  wbCtx.strokeStyle = '#2d2d2d';
  wbCtx.lineWidth = 4;
  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    wbCtx.beginPath();
    wbCtx.moveTo(0, y);
    wbCtx.lineTo(512, y);
    wbCtx.stroke();
    const offset = (row % 2) * 64;
    for (let col = 0; col <= 4; col++) {
      const x = col * 128 + offset;
      wbCtx.beginPath();
      wbCtx.moveTo(x, y);
      wbCtx.lineTo(x, y + 64);
      wbCtx.stroke();
    }
  }
  drawCracks(wbCtx, rng, 16, 512, 512, '#1f1f1f');
  const sandstoneBump = new THREE.CanvasTexture(wbCanvas);
  sandstoneBump.wrapS = THREE.RepeatWrapping;
  sandstoneBump.wrapT = THREE.RepeatWrapping;

  const [wrCanvas, wrCtx] = createCanvas(256, 256);
  wrCtx.fillStyle = '#e2e2e2'; // ~0.89 matte roughness
  wrCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) {
    const shade = 200 + Math.floor(rng() * 52);
    wrCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    wrCtx.fillRect(rng() * 256, rng() * 256, 6, 6);
  }
  const sandstoneRoughness = new THREE.CanvasTexture(wrCanvas);
  sandstoneRoughness.wrapS = THREE.RepeatWrapping;
  sandstoneRoughness.wrapT = THREE.RepeatWrapping;

  // 2. Damaged Palace Stone & Marble Floor Tiles (Muted grey + dirty beige)
  const [fCanvas, fCtx] = createCanvas(512, 512);
  fCtx.fillStyle = '#4e4942';
  fCtx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const isLight = (r + c) % 2 === 0;
      const jitter = Math.floor((rng() - 0.5) * 14);
      const baseR = (isLight ? 128 : 92) + jitter;
      const baseG = (isLight ? 120 : 86) + jitter;
      const baseB = (isLight ? 108 : 79) + jitter;
      fCtx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
      fCtx.fillRect(c * 128 + 3, r * 128 + 3, 122, 122);

      // Dirt & grime stains
      for (let d = 0; d < 10; d++) {
        fCtx.fillStyle = 'rgba(42, 38, 32, 0.16)';
        fCtx.beginPath();
        fCtx.arc(c * 128 + 16 + rng() * 96, r * 128 + 16 + rng() * 96, 6 + rng() * 14, 0, Math.PI * 2);
        fCtx.fill();
      }
      // Subtle chipped tile corner
      if (rng() > 0.55) {
        fCtx.fillStyle = '#3d3832';
        fCtx.fillRect(c * 128 + 3, r * 128 + 3, 14, 14);
      }
    }
  }
  drawCracks(fCtx, rng, 18, 512, 512, 'rgba(36, 32, 27, 0.55)');
  const floorMap = new THREE.CanvasTexture(fCanvas);
  floorMap.wrapS = THREE.RepeatWrapping;
  floorMap.wrapT = THREE.RepeatWrapping;
  floorMap.colorSpace = THREE.SRGBColorSpace;

  const [fbCanvas, fbCtx] = createCanvas(512, 512);
  fbCtx.fillStyle = '#a0a0a0';
  fbCtx.fillRect(0, 0, 512, 512);
  fbCtx.strokeStyle = '#303030';
  fbCtx.lineWidth = 6;
  for (let i = 0; i <= 4; i++) {
    fbCtx.beginPath();
    fbCtx.moveTo(i * 128, 0);
    fbCtx.lineTo(i * 128, 512);
    fbCtx.stroke();
    fbCtx.beginPath();
    fbCtx.moveTo(0, i * 128);
    fbCtx.lineTo(512, i * 128);
    fbCtx.stroke();
  }
  drawCracks(fbCtx, rng, 14, 512, 512, '#222222');
  const floorBump = new THREE.CanvasTexture(fbCanvas);
  floorBump.wrapS = THREE.RepeatWrapping;
  floorBump.wrapT = THREE.RepeatWrapping;

  const [frCanvas, frCtx] = createCanvas(256, 256);
  frCtx.fillStyle = '#cfcfcf';
  frCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 300; i++) {
    const shade = 175 + Math.floor(rng() * 65);
    frCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    frCtx.fillRect(rng() * 256, rng() * 256, 8, 8);
  }
  const floorRoughness = new THREE.CanvasTexture(frCanvas);
  floorRoughness.wrapS = THREE.RepeatWrapping;
  floorRoughness.wrapT = THREE.RepeatWrapping;

  // 3. Weathered Coffered Timber Ceiling
  const [ceilCanvas, ceilCtx] = createCanvas(256, 256);
  ceilCtx.fillStyle = '#3e3228';
  ceilCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    ceilCtx.fillStyle = p % 2 === 0 ? '#493a2e' : '#3a2e25';
    ceilCtx.fillRect(0, p * 32 + 2, 256, 28);
  }
  ceilCtx.fillStyle = '#2a2019';
  ceilCtx.fillRect(0, 0, 256, 18);
  ceilCtx.fillRect(0, 120, 256, 18);
  const ceilingMap = new THREE.CanvasTexture(ceilCanvas);
  ceilingMap.wrapS = THREE.RepeatWrapping;
  ceilingMap.wrapT = THREE.RepeatWrapping;
  ceilingMap.colorSpace = THREE.SRGBColorSpace;

  // 4. Scratched Aged Teak Wood (Doors, Wardrobes, Furniture)
  const [wCanvas, wCtx] = createCanvas(256, 256);
  wCtx.fillStyle = '#62452e';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 64; i++) {
    wCtx.fillStyle = i % 2 === 0 ? 'rgba(34, 21, 13, 0.28)' : 'rgba(130, 96, 66, 0.22)';
    wCtx.fillRect(i * 4, 0, 2, 256);
  }
  wCtx.strokeStyle = '#3a2618';
  wCtx.lineWidth = 6;
  wCtx.strokeRect(18, 18, 220, 100);
  wCtx.strokeRect(18, 136, 220, 100);
  drawCracks(wCtx, rng, 10, 256, 256, 'rgba(176, 148, 114, 0.35)'); // scratches
  const woodMap = new THREE.CanvasTexture(wCanvas);
  woodMap.colorSpace = THREE.SRGBColorSpace;

  // 5. Rusted Metal Texture
  const [mCanvas, mCtx] = createCanvas(256, 256);
  mCtx.fillStyle = '#4e4844';
  mCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) {
    mCtx.fillStyle = rng() > 0.45 ? 'rgba(116, 62, 34, 0.45)' : 'rgba(60, 58, 56, 0.45)';
    mCtx.beginPath();
    mCtx.arc(rng() * 256, rng() * 256, 2 + rng() * 9, 0, Math.PI * 2);
    mCtx.fill();
  }
  const rustedMetalMap = new THREE.CanvasTexture(mCanvas);
  rustedMetalMap.colorSpace = THREE.SRGBColorSpace;

  // 6. Faded Olive & Dust-Stained Curtain/Bed Fabric
  const [fabCanvas, fabCtx] = createCanvas(256, 256);
  fabCtx.fillStyle = '#5d634c';
  fabCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 12) {
    fabCtx.fillStyle = 'rgba(34, 37, 26, 0.22)';
    fabCtx.fillRect(x, 0, 5, 256);
  }
  for (let s = 0; s < 30; s++) {
    fabCtx.fillStyle = 'rgba(44, 36, 28, 0.24)';
    fabCtx.beginPath();
    fabCtx.arc(rng() * 256, rng() * 256, 6 + rng() * 14, 0, Math.PI * 2);
    fabCtx.fill();
  }
  const fabricMap = new THREE.CanvasTexture(fabCanvas);
  fabricMap.colorSpace = THREE.SRGBColorSpace;

  // 7. Aged Cracked Royal Portrait
  const [pCanvas, pCtx] = createCanvas(256, 320);
  const grad = pCtx.createLinearGradient(0, 0, 0, 320);
  grad.addColorStop(0, '#3a302b');
  grad.addColorStop(1, '#1d1715');
  pCtx.fillStyle = grad;
  pCtx.fillRect(0, 0, 256, 320);
  pCtx.strokeStyle = '#9c814f';
  pCtx.lineWidth = 14;
  pCtx.strokeRect(7, 7, 242, 306);
  pCtx.fillStyle = '#4e3932';
  pCtx.beginPath();
  pCtx.arc(128, 118, 36, 0, Math.PI * 2);
  pCtx.fill();
  pCtx.beginPath();
  pCtx.moveTo(64, 285);
  pCtx.quadraticCurveTo(128, 158, 192, 285);
  pCtx.fill();
  pCtx.fillStyle = '#b89b65';
  pCtx.beginPath();
  pCtx.moveTo(96, 86);
  pCtx.lineTo(112, 62);
  pCtx.lineTo(128, 80);
  pCtx.lineTo(144, 62);
  pCtx.lineTo(160, 86);
  pCtx.closePath();
  pCtx.fill();
  drawCracks(pCtx, rng, 10, 256, 320, 'rgba(20, 16, 12, 0.45)');
  const portraitMap = new THREE.CanvasTexture(pCanvas);
  portraitMap.colorSpace = THREE.SRGBColorSpace;

  // 8. Faded Royal Runner Carpet
  const [cCanvas, cCtx] = createCanvas(256, 256);
  cCtx.fillStyle = '#5e2326';
  cCtx.fillRect(0, 0, 256, 256);
  cCtx.strokeStyle = '#a38754';
  cCtx.lineWidth = 8;
  cCtx.strokeRect(12, 12, 232, 232);
  cCtx.strokeStyle = 'rgba(184, 155, 101, 0.4)';
  cCtx.lineWidth = 2;
  cCtx.strokeRect(28, 28, 200, 200);
  for (let s = 0; s < 18; s++) {
    cCtx.fillStyle = 'rgba(40, 32, 28, 0.25)';
    cCtx.beginPath();
    cCtx.arc(rng() * 256, rng() * 256, 8 + rng() * 14, 0, Math.PI * 2);
    cCtx.fill();
  }
  const carpetMap = new THREE.CanvasTexture(cCanvas);
  carpetMap.colorSpace = THREE.SRGBColorSpace;

  // 9. Dusty Bookshelf Texture
  const [bCanvas, bCtx] = createCanvas(256, 256);
  bCtx.fillStyle = '#3b291c';
  bCtx.fillRect(0, 0, 256, 256);
  const bookColors = ['#5c4738', '#4f5440', '#693432', '#6b5e4b', '#44464a'];
  for (let shelf = 0; shelf < 4; shelf++) {
    const sy = shelf * 64;
    bCtx.fillStyle = '#523926';
    bCtx.fillRect(0, sy + 54, 256, 10);
    let bx = 8;
    while (bx < 242) {
      const bw = 9 + Math.floor(rng() * 10);
      const bh = 36 + Math.floor(rng() * 16);
      bCtx.fillStyle = bookColors[Math.floor(rng() * bookColors.length)];
      bCtx.fillRect(bx, sy + 54 - bh, bw, bh);
      bCtx.fillStyle = 'rgba(184, 155, 101, 0.35)';
      bCtx.fillRect(bx + 1, sy + 54 - bh + 5, bw - 2, 2);
      bx += bw + 2;
    }
  }
  const bookshelfMap = new THREE.CanvasTexture(bCanvas);
  bookshelfMap.colorSpace = THREE.SRGBColorSpace;

  // 10. Delicate Cobweb Alpha Texture
  const [cwCanvas, cwCtx] = createCanvas(256, 256);
  cwCtx.clearRect(0, 0, 256, 256);
  cwCtx.strokeStyle = 'rgba(218, 212, 202, 0.65)';
  cwCtx.lineWidth = 1.4;
  for (let a = 0; a <= 7; a++) {
    const ang = (a / 7) * (Math.PI * 0.5);
    cwCtx.beginPath();
    cwCtx.moveTo(0, 0);
    cwCtx.lineTo(Math.cos(ang) * 250, Math.sin(ang) * 250);
    cwCtx.stroke();
  }
  for (let r = 35; r <= 230; r += 38) {
    cwCtx.beginPath();
    for (let a = 0; a <= 7; a++) {
      const ang = (a / 7) * (Math.PI * 0.5);
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      if (a === 0) cwCtx.moveTo(px, py);
      else cwCtx.lineTo(px, py);
    }
    cwCtx.stroke();
  }
  const cobwebMap = new THREE.CanvasTexture(cwCanvas);
  cobwebMap.colorSpace = THREE.SRGBColorSpace;

  cached = {
    sandstoneMap,
    sandstoneBump,
    sandstoneRoughness,
    floorMap,
    floorBump,
    floorRoughness,
    ceilingMap,
    woodMap,
    rustedMetalMap,
    fabricMap,
    portraitMap,
    carpetMap,
    bookshelfMap,
    cobwebMap,
  };
  return cached;
}
