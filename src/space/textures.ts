import * as THREE from 'three';

export interface SpaceTextures {
  bulkheadMap: THREE.CanvasTexture;
  bulkheadNormal: THREE.CanvasTexture;
  bulkheadRough: THREE.CanvasTexture;
  bulkheadMetal: THREE.CanvasTexture;
  grateMap: THREE.CanvasTexture;
  grateNormal: THREE.CanvasTexture;
  grateRough: THREE.CanvasTexture;
  grateMetal: THREE.CanvasTexture;
  /** Alpha mask for the upper deck plate: bright/opaque on dry metal, dark/translucent inside wet puddles to reveal real-time Reflector mirror below! */
  puddleAlpha: THREE.CanvasTexture;
  /** Sharp low-roughness mask inside puddles, rough outside. */
  puddleRough: THREE.CanvasTexture;
  hullMap: THREE.CanvasTexture;
  hazardMap: THREE.CanvasTexture;
  crtMap: THREE.CanvasTexture;
  planetMap: THREE.CanvasTexture;
  /** Soft procedural radial noise sprite for billowing smoke & steam plumes. */
  smokeMap: THREE.CanvasTexture;
  /** Crisp soft radial ring for raindrop puddle ripples & contact shadows. */
  rippleMap: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function heightToNormal(heightCanvas: HTMLCanvasElement, strength: number, aniso: number, repX = 1, repY = 1): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  const [nc, nctx] = makeCanvas(w, h);
  const out = nctx.createImageData(w, h);
  const sample = (x: number, y: number): number => {
    const cx = ((x % w) + w) % w;
    const cy = ((y % h) + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const nz = 1.0;
      const len = Math.hypot(dx, dy, nz);
      const i = (y * w + x) * 4;
      out.data[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      out.data[i + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      out.data[i + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      out.data[i + 3] = 255;
    }
  }
  nctx.putImageData(out, 0, 0);
  const tex = new THREE.CanvasTexture(nc);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function finalizeColor(canvas: HTMLCanvasElement, aniso: number, repX = 1, repY = 1, clamp = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

function finalizeLinear(canvas: HTMLCanvasElement, aniso: number, repX = 1, repY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

export function createSpaceTextures(maxAniso: number): SpaceTextures {
  const aniso = Math.min(8, Math.max(1, maxAniso));

  // Helper to scale 512-space drawing operations crisply to 1024x1024 high-resolution PBR maps!
  const makeHiResCanvas = (size: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const [c, ctx] = makeCanvas(size, size);
    const s = size / 512;
    if (s !== 1) ctx.scale(s, s);
    return [c, ctx];
  };

  // 1. Sevastopol 1979 Industrial Padded Bulkhead Wall Panels + wet oil leaks + rivets + metalness (1024px HD!)
  const [bhC, bh] = makeHiResCanvas(1024);
  const [bhH, bhh] = makeHiResCanvas(1024);
  const [bhR, bhr] = makeHiResCanvas(1024);
  const [bhM, bhm] = makeHiResCanvas(1024);

  bh.fillStyle = '#4f5861';
  bh.fillRect(0, 0, 512, 512);
  bhh.fillStyle = '#808080';
  bhh.fillRect(0, 0, 512, 512);
  bhr.fillStyle = '#b4b4b4';
  bhr.fillRect(0, 0, 512, 512);
  bhm.fillStyle = '#909090';
  bhm.fillRect(0, 0, 512, 512);

  // Subtle brushed metal micro-grain
  for (let i = 0; i < 420; i++) {
    const y = hash2(i, 11, 3) * 512;
    const x = hash2(i, 13, 3) * 512;
    const w = 18 + hash2(i, 17, 3) * 60;
    const a = 0.03 + hash2(i, 19, 3) * 0.05;
    bh.fillStyle = `rgba(210, 224, 238, ${a})`;
    bh.fillRect(x, y, w, 1.2);
  }

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const px = col * 256 + 14;
      const py = row * 256 + 14;
      const pw = 228;
      const ph = 228;
      bh.fillStyle = row === 0 ? '#747f89' : '#3d464f';
      bh.fillRect(px, py, pw, ph);
      bh.strokeStyle = '#1b2127';
      bh.lineWidth = 7;
      bh.strokeRect(px, py, pw, ph);

      // Painted upper insulated cladding vs bare steel lower dado
      bhm.fillStyle = row === 0 ? '#484848' : '#b8b8b8';
      bhm.fillRect(px + 4, py + 4, pw - 8, ph - 8);
      bhr.fillStyle = row === 0 ? '#c4c4c4' : '#7a7a7a';
      bhr.fillRect(px + 4, py + 4, pw - 8, ph - 8);

      bhh.fillStyle = '#cfcfcf';
      bhh.fillRect(px + 5, py + 5, pw - 10, ph - 10);
      bhh.strokeStyle = '#1a1a1a';
      bhh.lineWidth = 11;
      bhh.strokeRect(px, py, pw, ph);

      // Inner stiffening bevel grooves
      for (let g = 0; g < 3; g++) {
        const gy = py + 44 + g * 66;
        bh.fillStyle = 'rgba(18, 22, 28, 0.28)';
        bh.fillRect(px + 20, gy, pw - 40, 6);
        bh.fillStyle = 'rgba(205, 220, 236, 0.14)';
        bh.fillRect(px + 20, gy + 6, pw - 40, 2);
        bhh.fillStyle = '#484848';
        bhh.fillRect(px + 20, gy, pw - 40, 6);
      }

      // Corner rivets with bright metallic rim
      const rivets = [
        [px + 14, py + 14],
        [px + pw - 14, py + 14],
        [px + 14, py + ph - 14],
        [px + pw - 14, py + ph - 14],
        [px + pw / 2, py + 14],
        [px + pw / 2, py + ph - 14],
      ];
      for (const [rx, ry] of rivets) {
        bh.fillStyle = '#252c33';
        bh.beginPath();
        bh.arc(rx, ry, 5, 0, Math.PI * 2);
        bh.fill();
        bh.fillStyle = '#8fa0b0';
        bh.beginPath();
        bh.arc(rx - 1, ry - 1, 2, 0, Math.PI * 2);
        bh.fill();
        bhh.fillStyle = '#ffffff';
        bhh.beginPath();
        bhh.arc(rx, ry, 5, 0, Math.PI * 2);
        bhh.fill();
        bhm.fillStyle = '#e8e8e8';
        bhm.beginPath();
        bhm.arc(rx, ry, 5, 0, Math.PI * 2);
        bhm.fill();
      }
    }
  }
  // Vertical condensation water drips & oil leaks (glossy wet streaks in roughness map!)
  for (let i = 0; i < 85; i++) {
    const x = hash2(i, 1, 7) * 512;
    const h = 55 + hash2(i, 2, 7) * 260;
    const y = hash2(i, 3, 7) * 220;
    const w = 2 + hash2(i, 4, 7) * 6;
    const g = bh.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, 'rgba(12, 16, 20, 0.42)');
    g.addColorStop(1, 'rgba(12, 16, 20, 0)');
    bh.fillStyle = g;
    bh.fillRect(x, y, w, h);

    // Wet streaks reflect light sharply (very low roughness!)
    const rg = bhr.createLinearGradient(x, y, x, y + h);
    rg.addColorStop(0, 'rgba(28, 28, 28, 0.85)');
    rg.addColorStop(1, 'rgba(28, 28, 28, 0)');
    bhr.fillStyle = rg;
    bhr.fillRect(x - 1, y, w + 2, h);
  }
  bh.fillStyle = '#8b6220';
  bh.fillRect(0, 248, 512, 16);

  // 2. Wet Industrial Metal Deck Grating + Diamond Plate + Road Puddle Masks!
  const [grC, gr] = makeCanvas(512, 512);
  const [grH, grh] = makeCanvas(512, 512);
  const [grR, grr] = makeCanvas(512, 512);
  const [grM, grm] = makeCanvas(512, 512);
  const [pdA, pda] = makeCanvas(512, 512);
  const [pdR, pdr] = makeCanvas(512, 512);

  gr.fillStyle = '#181e24';
  gr.fillRect(0, 0, 512, 512);
  grh.fillStyle = '#181818';
  grh.fillRect(0, 0, 512, 512);
  grr.fillStyle = '#8c8c8c';
  grr.fillRect(0, 0, 512, 512);
  grm.fillStyle = '#a0a0a0';
  grm.fillRect(0, 0, 512, 512);
  // Default puddleAlpha = opaque white (dry solid deck plate), dark gray = wet reflective puddle window!
  pda.fillStyle = '#ffffff';
  pda.fillRect(0, 0, 512, 512);
  pdr.fillStyle = '#b0b0b0';
  pdr.fillRect(0, 0, 512, 512);

  // Heavy ribbed floor grating bars & panel seams
  for (let y = 0; y < 512; y += 32) {
    gr.fillStyle = '#2d3640';
    gr.fillRect(0, y, 512, 12);
    gr.fillStyle = '#4a5766';
    gr.fillRect(0, y, 512, 2);
    grh.fillStyle = '#c0c0c0';
    grh.fillRect(0, y, 512, 12);
    grr.fillStyle = '#5c5c5c';
    grr.fillRect(0, y, 512, 12);
    grm.fillStyle = '#d4d4d4';
    grm.fillRect(0, y, 512, 12);
  }
  for (let x = 0; x < 512; x += 64) {
    gr.fillStyle = '#38434f';
    gr.fillRect(x, 0, 14, 512);
    grh.fillStyle = '#dcdcdc';
    grh.fillRect(x, 0, 14, 512);
    grm.fillStyle = '#e0e0e0';
    grm.fillRect(x, 0, 14, 512);
  }
  // Organic specular rain/coolant puddles carved across the deck!
  const puddles = [
    { x: 160, y: 120, rx: 135, ry: 95 },
    { x: 370, y: 260, rx: 125, ry: 118 },
    { x: 195, y: 390, rx: 155, ry: 88 },
    { x: 420, y: 80, rx: 85, ry: 70 },
    { x: 70, y: 265, rx: 82, ry: 78 },
  ];
  for (const p of puddles) {
    // Darken wet albedo (physically accurate wet surface darkening!)
    const ag = gr.createRadialGradient(p.x, p.y, 12, p.x, p.y, Math.max(p.rx, p.ry));
    ag.addColorStop(0, 'rgba(6, 10, 14, 0.62)');
    ag.addColorStop(0.65, 'rgba(8, 12, 18, 0.36)');
    ag.addColorStop(1, 'rgba(8, 12, 18, 0)');
    gr.fillStyle = ag;
    gr.beginPath();
    gr.ellipse(p.x, p.y, p.rx, p.ry, 0.2, 0, Math.PI * 2);
    gr.fill();

    // Near-mirror smoothness inside puddles (roughness ~ 0.04!)
    const rg = grr.createRadialGradient(p.x, p.y, 16, p.x, p.y, Math.max(p.rx, p.ry));
    rg.addColorStop(0, 'rgb(10, 10, 10)');
    rg.addColorStop(0.62, 'rgb(22, 22, 22)');
    rg.addColorStop(1, 'rgba(140, 140, 140, 0)');
    grr.fillStyle = rg;
    grr.beginPath();
    grr.ellipse(p.x, p.y, p.rx, p.ry, 0.2, 0, Math.PI * 2);
    grr.fill();

    // Clearcoat wet roughness map
    const pg = pdr.createRadialGradient(p.x, p.y, 16, p.x, p.y, Math.max(p.rx, p.ry));
    pg.addColorStop(0, 'rgb(8, 8, 8)');
    pg.addColorStop(0.7, 'rgb(20, 20, 20)');
    pg.addColorStop(1, 'rgba(176, 176, 176, 0)');
    pdr.fillStyle = pg;
    pdr.beginPath();
    pdr.ellipse(p.x, p.y, p.rx, p.ry, 0.2, 0, Math.PI * 2);
    pdr.fill();

    // Semi-transparent alpha cutout in puddle centers so real-time Reflector mirror shines straight through!
    const al = pda.createRadialGradient(p.x, p.y, 12, p.x, p.y, Math.max(p.rx, p.ry));
    al.addColorStop(0, 'rgb(64, 64, 64)');
    al.addColorStop(0.58, 'rgb(112, 112, 112)');
    al.addColorStop(0.88, 'rgb(225, 225, 225)');
    al.addColorStop(1, 'rgba(255, 255, 255, 0)');
    pda.fillStyle = al;
    pda.beginPath();
    pda.ellipse(p.x, p.y, p.rx, p.ry, 0.2, 0, Math.PI * 2);
    pda.fill();

    // Flatten height inside standing water so puddles reflect cleanly without bar distortion
    const hg = grh.createRadialGradient(p.x, p.y, 10, p.x, p.y, Math.max(p.rx, p.ry));
    hg.addColorStop(0, 'rgba(110, 110, 110, 0.86)');
    hg.addColorStop(1, 'rgba(110, 110, 110, 0)');
    grh.fillStyle = hg;
    grh.beginPath();
    grh.ellipse(p.x, p.y, p.rx * 0.88, p.ry * 0.88, 0.2, 0, Math.PI * 2);
    grh.fill();
  }
  // Scuffed bare metal scratches
  for (let i = 0; i < 200; i++) {
    const x = hash2(i, 5, 19) * 512;
    const y = hash2(i, 6, 19) * 512;
    gr.fillStyle = `rgba(155, 175, 196, ${0.06 + hash2(i, 7, 19) * 0.14})`;
    gr.fillRect(x, y, 10 + hash2(i, 8, 19) * 32, 2.5);
  }

  // 3. Dark Exterior Hull Titanium Plating (for 15km ship spine outside window)
  const [hlC, hl] = makeCanvas(512, 512);
  hl.fillStyle = '#252c34';
  hl.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 42; i++) {
    const x = Math.floor(hash2(i, 1, 31) * 16) * 32;
    const y = Math.floor(hash2(i, 2, 31) * 16) * 32;
    const w = (1 + Math.floor(hash2(i, 3, 31) * 4)) * 32;
    const h = (1 + Math.floor(hash2(i, 4, 31) * 3)) * 32;
    const shade = 28 + Math.floor(hash2(i, 5, 31) * 36);
    hl.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade + 12})`;
    hl.fillRect(x, y, w, h);
    hl.strokeStyle = '#11161c';
    hl.lineWidth = 2;
    hl.strokeRect(x, y, w, h);
    if (hash2(i, 6, 31) > 0.72) {
      hl.fillStyle = 'rgba(255, 196, 120, 0.85)';
      hl.fillRect(x + 8, y + 8, 3, 3);
    }
  }

  // 4. Amber/Black Hazard Chevron Strip
  const [hzC, hz] = makeCanvas(256, 64);
  hz.fillStyle = '#17191c';
  hz.fillRect(0, 0, 256, 64);
  hz.fillStyle = '#d98a16';
  for (let x = -64; x < 320; x += 48) {
    hz.beginPath();
    hz.moveTo(x, 64);
    hz.lineTo(x + 24, 64);
    hz.lineTo(x + 48, 0);
    hz.lineTo(x + 24, 0);
    hz.closePath();
    hz.fill();
  }

  // 5. Retro Phosphor Green CRT Monitor Screen
  const [crC, cr] = makeCanvas(256, 192);
  cr.fillStyle = '#04120c';
  cr.fillRect(0, 0, 256, 192);
  cr.strokeStyle = 'rgba(34, 197, 94, 0.35)';
  cr.lineWidth = 2;
  cr.strokeRect(10, 10, 236, 172);
  cr.fillStyle = '#4ade80';
  cr.font = 'bold 14px monospace';
  cr.fillText('NOSTRUM-15 // SYS', 20, 34);
  cr.font = '11px monospace';
  cr.fillStyle = '#22c55e';
  cr.fillText('HULL: 15.0 KM SPINE', 20, 58);
  cr.fillText('LOCK: QUARANTINE', 20, 78);
  cr.fillText('BIO:  HOSTILE LIFE', 20, 98);
  cr.fillText('EVAC: 5 CODES REQ', 20, 118);
  cr.fillStyle = 'rgba(0,0,0,0.28)';
  for (let y = 0; y < 192; y += 4) cr.fillRect(0, y, 256, 1.5);
  cr.strokeStyle = '#86efac';
  cr.beginPath();
  for (let x = 20; x < 236; x += 4) {
    const wy = 152 + Math.sin(x * 0.12) * 10 * Math.cos(x * 0.03);
    if (x === 20) cr.moveTo(x, wy);
    else cr.lineTo(x, wy);
  }
  cr.stroke();

  // 6. Gas Giant Planet Texture (visible outside panoramic station windows!)
  const [plC, pl] = makeCanvas(512, 256);
  const pg = pl.createLinearGradient(0, 0, 0, 256);
  pg.addColorStop(0.0, '#101824');
  pg.addColorStop(0.22, '#2d4b5e');
  pg.addColorStop(0.36, '#8a6845');
  pg.addColorStop(0.48, '#c29864');
  pg.addColorStop(0.6, '#5c4c40');
  pg.addColorStop(0.75, '#2b4352');
  pg.addColorStop(1.0, '#0d141c');
  pl.fillStyle = pg;
  pl.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y += 3) {
    pl.fillStyle = `rgba(255, 224, 180, ${0.02 + hash2(y, 1, 99) * 0.05})`;
    pl.fillRect(0, y, 512, 1.5);
  }
  const rg = pl.createRadialGradient(320, 128, 4, 320, 128, 34);
  rg.addColorStop(0, 'rgba(255, 210, 165, 0.72)');
  rg.addColorStop(0.6, 'rgba(180, 105, 65, 0.35)');
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  pl.fillStyle = rg;
  pl.beginPath();
  pl.ellipse(320, 128, 38, 16, 0, 0, Math.PI * 2);
  pl.fill();

  // 7. Billowing Volumetric Smoke / Steam Puff Texture (multi-lobe organic cloud!)
  const [smC, sm] = makeCanvas(256, 256);
  sm.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 16; i++) {
    const cx = 128 + (hash2(i, 1, 77) - 0.5) * 90;
    const cy = 128 + (hash2(i, 2, 77) - 0.5) * 86;
    const r = 46 + hash2(i, 3, 77) * 52;
    const sg = sm.createRadialGradient(cx, cy, 4, cx, cy, r);
    sg.addColorStop(0, 'rgba(205, 220, 234, 0.28)');
    sg.addColorStop(0.5, 'rgba(162, 182, 200, 0.14)');
    sg.addColorStop(1, 'rgba(140, 160, 180, 0)');
    sm.fillStyle = sg;
    sm.beginPath();
    sm.arc(cx, cy, r, 0, Math.PI * 2);
    sm.fill();
  }

  // 8. Concentric Water Ripple Ring Texture (rain impacts inside puddles!)
  const [rpC, rp] = makeCanvas(128, 128);
  rp.clearRect(0, 0, 128, 128);
  rp.strokeStyle = 'rgba(215, 235, 255, 0.72)';
  rp.lineWidth = 3.5;
  rp.beginPath();
  rp.arc(64, 64, 48, 0, Math.PI * 2);
  rp.stroke();
  rp.strokeStyle = 'rgba(215, 235, 255, 0.35)';
  rp.lineWidth = 2;
  rp.beginPath();
  rp.arc(64, 64, 34, 0, Math.PI * 2);
  rp.stroke();

  const bulkheadMap = finalizeColor(bhC, aniso, 1, 1);
  const bulkheadNormal = heightToNormal(bhH, 3.6, aniso, 1, 1);
  const bulkheadRough = finalizeLinear(bhR, aniso, 1, 1);
  const bulkheadMetal = finalizeLinear(bhM, aniso, 1, 1);

  const grateMap = finalizeColor(grC, aniso, 3, 28);
  const grateNormal = heightToNormal(grH, 3.4, aniso, 3, 28);
  const grateRough = finalizeLinear(grR, aniso, 3, 28);
  const grateMetal = finalizeLinear(grM, aniso, 3, 28);
  const puddleAlpha = finalizeLinear(pdA, aniso, 3, 28);
  const puddleRough = finalizeLinear(pdR, aniso, 3, 28);

  const hullMap = finalizeColor(hlC, aniso, 2, 2);
  const hazardMap = finalizeColor(hzC, aniso, 4, 1);
  const crtMap = finalizeColor(crC, aniso, 1, 1);
  const planetMap = finalizeColor(plC, aniso, 1, 1);
  const smokeMap = finalizeColor(smC, aniso, 1, 1, true);
  const rippleMap = finalizeColor(rpC, aniso, 1, 1, true);

  return {
    bulkheadMap,
    bulkheadNormal,
    bulkheadRough,
    bulkheadMetal,
    grateMap,
    grateNormal,
    grateRough,
    grateMetal,
    puddleAlpha,
    puddleRough,
    hullMap,
    hazardMap,
    crtMap,
    planetMap,
    smokeMap,
    rippleMap,
    dispose: () => {
      bulkheadMap.dispose();
      bulkheadNormal.dispose();
      bulkheadRough.dispose();
      bulkheadMetal.dispose();
      grateMap.dispose();
      grateNormal.dispose();
      grateRough.dispose();
      grateMetal.dispose();
      puddleAlpha.dispose();
      puddleRough.dispose();
      hullMap.dispose();
      hazardMap.dispose();
      crtMap.dispose();
      planetMap.dispose();
      smokeMap.dispose();
      rippleMap.dispose();
    },
  };
}
