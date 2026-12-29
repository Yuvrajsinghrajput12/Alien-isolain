import * as THREE from 'three';

export interface ProceduralTextures {
  snowGround: THREE.CanvasTexture;
  snowBump: THREE.CanvasTexture;
  snowNormal: THREE.CanvasTexture;
  snowRoughness: THREE.CanvasTexture;
  cobbleStone: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  cobbleNormal: THREE.CanvasTexture;
  cottageWall: THREE.CanvasTexture;
  cottageBump: THREE.CanvasTexture;
  cottageNormal: THREE.CanvasTexture;
  darkTimber: THREE.CanvasTexture;
  timberBump: THREE.CanvasTexture;
  roofSlate: THREE.CanvasTexture;
  roofBump: THREE.CanvasTexture;
  castleStone: THREE.CanvasTexture;
  castleBump: THREE.CanvasTexture;
  castleNormal: THREE.CanvasTexture;
  snowCap: THREE.CanvasTexture;
  barrelWood: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
  bloodDecal: THREE.CanvasTexture;
  skyDome: THREE.CanvasTexture;
  asphaltRoad: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Converts a grayscale heightmap canvas into a seamless tangent-space RGB normal map. */
function heightToNormalTexture(
  src: HTMLCanvasElement,
  strength: number,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
): THREE.CanvasTexture {
  const w = src.width;
  const h = src.height;
  const srcCtx = src.getContext('2d')!;
  const srcData = srcCtx.getImageData(0, 0, w, h).data;
  const [outC, outCtx] = makeCanvas(w);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;
  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return srcData[(wy * w + wx) * 4] / 255;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return finalizeTexture(outC, repeatX, repeatY, anisotropy, false);
}

/** Generates a mottled procedural roughness map (damp low-roughness patches + dry matte zones). */
function createRoughnessTexture(
  baseMin: number,
  baseMax: number,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  const mid = Math.round(((baseMin + baseMax) * 0.5) * 255);
  ctx.fillStyle = `rgb(${mid},${mid},${mid})`;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 6 + Math.random() * 28;
    const t = Math.random();
    const val = Math.round((baseMin + t * (baseMax - baseMin)) * 255);
    ctx.fillStyle = `rgba(${val},${val},${val},0.28)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(c, repeatX, repeatY, anisotropy, false);
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Lush mossy forest floor & earthy soil + matching bump heightmap (Daytime Forest!)
  const [snowC, sCtx] = makeCanvas(512);
  const [snowBC, sbCtx] = makeCanvas(512);
  sCtx.fillStyle = '#3f5a31';
  sCtx.fillRect(0, 0, 512, 512);
  sbCtx.fillStyle = '#707070';
  sbCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1100; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 8 + Math.random() * 32;
    const roll = Math.random();
    sCtx.fillStyle =
      roll > 0.56
        ? 'rgba(84, 118, 56, 0.28)'
        : roll > 0.22
          ? 'rgba(54, 78, 38, 0.28)'
          : 'rgba(92, 74, 48, 0.26)';
    sCtx.beginPath();
    sCtx.arc(x, y, r, 0, Math.PI * 2);
    sCtx.fill();

    sbCtx.fillStyle = roll > 0.5 ? 'rgba(220, 220, 220, 0.24)' : 'rgba(42, 42, 42, 0.24)';
    sbCtx.beginPath();
    sbCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
    sbCtx.fill();
  }
  for (let i = 0; i < 4800; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const g = 75 + Math.floor(Math.random() * 75);
    sCtx.fillStyle = `rgba(${Math.round(g * 0.65)},${g},${Math.round(g * 0.42)},0.25)`;
    sCtx.fillRect(x, y, 2, 3);
  }
  const snowGround = finalizeTexture(snowC, 22, 22, aniso, true);
  const snowBump = finalizeTexture(snowBC, 22, 22, aniso, false);

  // 2. Wet frosted cobblestone village road + deep mortar bump map
  const [cobC, cCtx] = makeCanvas(256);
  const [cobBC, cbCtx] = makeCanvas(256);
  cCtx.fillStyle = '#242930';
  cCtx.fillRect(0, 0, 256, 256);
  cbCtx.fillStyle = '#181818';
  cbCtx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 6;
  const cellH = 256 / rows;
  const cellW = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : cellW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * cellW + offset + 2.5;
      const y = r * cellH + 2.5;
      const w = cellW - 5;
      const h = cellH - 5;
      const lum = 68 + Math.floor(Math.random() * 38);
      cCtx.fillStyle = `rgb(${lum},${lum + 3},${lum + 9})`;
      cCtx.fillRect(x, y, w, h);

      const blum = 175 + Math.floor(Math.random() * 65);
      cbCtx.fillStyle = `rgb(${blum},${blum},${blum})`;
      cbCtx.fillRect(x, y, w, h);

      // mossy earthy dusting between cobblestones
      if (Math.random() > 0.46) {
        cCtx.fillStyle = 'rgba(72, 92, 52, 0.34)';
        cCtx.fillRect(x, y, w, 4);
      }
      // slight sunlit top bevel highlight
      cCtx.fillStyle = 'rgba(255, 245, 225, 0.1)';
      cCtx.fillRect(x, y, w, 2);
    }
  }
  const cobbleStone = finalizeTexture(cobC, 12, 12, aniso, true);
  const cobbleBump = finalizeTexture(cobBC, 12, 12, aniso, false);

  // 3. Weathered plaster cottage wall + cracked relief bump
  const [wallC, wCtx] = makeCanvas(256);
  const [wallBC, wbCtx] = makeCanvas(256);
  wCtx.fillStyle = '#b9b0a1';
  wCtx.fillRect(0, 0, 256, 256);
  wbCtx.fillStyle = '#8a8a8a';
  wbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 820; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const size = 4 + Math.random() * 20;
    const dark = Math.random() > 0.48;
    wCtx.fillStyle = dark ? 'rgba(72, 65, 56, 0.16)' : 'rgba(228, 220, 208, 0.14)';
    wCtx.fillRect(x, y, size, size * 0.72);
    wbCtx.fillStyle = dark ? 'rgba(55,55,55,0.2)' : 'rgba(210,210,210,0.18)';
    wbCtx.fillRect(x, y, size, size * 0.72);
  }
  // Subtle plaster cracks
  wCtx.strokeStyle = 'rgba(42, 36, 30, 0.35)';
  wbCtx.strokeStyle = 'rgba(20, 20, 20, 0.65)';
  wCtx.lineWidth = 1.2;
  wbCtx.lineWidth = 1.6;
  for (let i = 0; i < 7; i++) {
    let cx = Math.random() * 256;
    let cy = Math.random() * 220;
    wCtx.beginPath();
    wbCtx.beginPath();
    wCtx.moveTo(cx, cy);
    wbCtx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (Math.random() - 0.5) * 26;
      cy += Math.random() * 20;
      wCtx.lineTo(cx, cy);
      wbCtx.lineTo(cx, cy);
    }
    wCtx.stroke();
    wbCtx.stroke();
  }
  const damp = wCtx.createLinearGradient(0, 165, 0, 256);
  damp.addColorStop(0, 'rgba(34, 30, 26, 0)');
  damp.addColorStop(1, 'rgba(28, 24, 22, 0.55)');
  wCtx.fillStyle = damp;
  wCtx.fillRect(0, 165, 256, 91);
  const cottageWall = finalizeTexture(wallC, 2, 1, aniso, true);
  const cottageBump = finalizeTexture(wallBC, 2, 1, aniso, false);

  // 4. Aged dark timber grain + carved bump
  const [timC, tCtx] = makeCanvas(256);
  const [timBC, tbCtx] = makeCanvas(256);
  tCtx.fillStyle = '#36271c';
  tCtx.fillRect(0, 0, 256, 256);
  tbCtx.fillStyle = '#707070';
  tbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    const v = 32 + Math.floor(Math.random() * 28);
    tCtx.fillStyle = `rgb(${v + 20},${v + 7},${v - 2})`;
    tCtx.fillRect(0, y, 256, 2);
    const bv = 90 + Math.floor(Math.random() * 110);
    tbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    tbCtx.fillRect(0, y, 256, 2);
  }
  for (let i = 0; i < 40; i++) {
    const y = Math.random() * 256;
    const h = 1 + Math.random() * 2;
    tCtx.fillStyle = 'rgba(18, 12, 8, 0.42)';
    tCtx.fillRect(0, y, 256, h);
    tbCtx.fillStyle = 'rgba(20, 20, 20, 0.65)';
    tbCtx.fillRect(0, y, 256, h);
  }
  const darkTimber = finalizeTexture(timC, 1, 2, aniso, true);
  const timberBump = finalizeTexture(timBC, 1, 2, aniso, false);

  // 5. Weathered terracotta/wood roof slate shingles dusted with forest moss
  const [roofC, rCtx] = makeCanvas(256);
  const [roofBC, rbCtx] = makeCanvas(256);
  rCtx.fillStyle = '#33251f';
  rCtx.fillRect(0, 0, 256, 256);
  rbCtx.fillStyle = '#202020';
  rbCtx.fillRect(0, 0, 256, 256);
  const sRows = 12;
  const sCols = 8;
  const shH = 256 / sRows;
  const shW = 256 / sCols;
  for (let r = 0; r < sRows; r++) {
    const off = r % 2 === 0 ? 0 : shW * 0.5;
    for (let c = -1; c <= sCols; c++) {
      const x = c * shW + off;
      const y = r * shH;
      const shade = 68 + Math.floor(Math.random() * 34);
      rCtx.fillStyle = `rgb(${shade + 18},${shade - 6},${shade - 16})`;
      rCtx.fillRect(x + 1, y + 1, shW - 2, shH - 2);
      const sg = rbCtx.createLinearGradient(x, y, x, y + shH);
      sg.addColorStop(0, '#555');
      sg.addColorStop(1, '#eee');
      rbCtx.fillStyle = sg;
      rbCtx.fillRect(x + 1, y + 1, shW - 2, shH - 2);
      if (Math.random() > 0.52) {
        rCtx.fillStyle = 'rgba(72, 102, 52, 0.4)';
        rCtx.fillRect(x + 1, y + shH - 5, shW - 2, 4);
      }
    }
  }
  const roofSlate = finalizeTexture(roofC, 3, 2, aniso, true);
  const roofBump = finalizeTexture(roofBC, 3, 2, aniso, false);

  // 6. Gothic castle stone ashlar blocks + deep joint bump
  const [casC, csCtx] = makeCanvas(256);
  const [casBC, csbCtx] = makeCanvas(256);
  csCtx.fillStyle = '#262c34';
  csCtx.fillRect(0, 0, 256, 256);
  csbCtx.fillStyle = '#1a1a1a';
  csbCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 10; r++) {
    const h = 256 / 10;
    const off = r % 2 === 0 ? 0 : 26;
    for (let c = -1; c < 6; c++) {
      const w = 52;
      const x = c * w + off;
      const y = r * h;
      const lum = 56 + Math.floor(Math.random() * 34);
      csCtx.fillStyle = `rgb(${lum},${lum + 4},${lum + 10})`;
      csCtx.fillRect(x + 2, y + 2, w - 4, h - 4);
      const bLum = 175 + Math.floor(Math.random() * 65);
      csbCtx.fillStyle = `rgb(${bLum},${bLum},${bLum})`;
      csbCtx.fillRect(x + 2, y + 2, w - 4, h - 4);
      if (Math.random() > 0.62) {
        csCtx.fillStyle = 'rgba(20, 26, 32, 0.36)';
        csCtx.fillRect(x + 4, y + h - 8, w - 8, 6);
      }
    }
  }
  const castleStone = finalizeTexture(casC, 3, 4, aniso, true);
  const castleBump = finalizeTexture(casBC, 3, 4, aniso, false);

  // 7. Mossy stone ridge cap (daytime forest)
  const [scC, scCtx] = makeCanvas(128);
  scCtx.fillStyle = '#536844';
  scCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 420; i++) {
    const v = 64 + Math.floor(Math.random() * 48);
    scCtx.fillStyle = `rgba(${Math.round(v * 0.72)},${v + 12},${Math.round(v * 0.54)},0.4)`;
    scCtx.fillRect(Math.random() * 128, Math.random() * 128, 4, 4);
  }
  const snowCap = finalizeTexture(scC, 2, 2, aniso, true);

  // 8. Wood barrel planks
  const [barC, bCtx] = makeCanvas(128);
  bCtx.fillStyle = '#5c3c24';
  bCtx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 16) {
    const lum = 78 + Math.floor(Math.random() * 26);
    bCtx.fillStyle = `rgb(${lum},${Math.round(lum * 0.62)},${Math.round(lum * 0.38)})`;
    bCtx.fillRect(x + 1, 0, 14, 128);
    bCtx.fillStyle = 'rgba(25, 16, 10, 0.52)';
    bCtx.fillRect(x, 0, 1.5, 128);
  }
  const barrelWood = finalizeTexture(barC, 1, 1, aniso, true);

  // 9. Soft radial glow sprite
  const [glC, gCtx] = makeCanvas(128);
  const grad = gCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.32, 'rgba(255, 232, 185, 0.58)');
  grad.addColorStop(1, 'rgba(255, 200, 120, 0)');
  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, 128, 128);
  const softGlow = new THREE.CanvasTexture(glC);
  softGlow.colorSpace = THREE.SRGBColorSpace;

  // 10. Ground blood/mud stain decal for RE8 grimness
  const [blC, blCtx] = makeCanvas(128);
  blCtx.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 18; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = Math.random() * 34;
    const r = 8 + Math.random() * 22;
    blCtx.fillStyle = `rgba(${78 + Math.floor(Math.random() * 28)}, 14, 14, ${0.28 + Math.random() * 0.35})`;
    blCtx.beginPath();
    blCtx.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r, 0, Math.PI * 2);
    blCtx.fill();
  }
  const bloodDecal = new THREE.CanvasTexture(blC);
  bloodDecal.colorSpace = THREE.SRGBColorSpace;

  // 11. Warm Atmospheric Daytime Forest Sky Dome (clear azure sky + sunlit drifting clouds)
  const [skyC, skCtx] = makeCanvas(512);
  const skyGrad = skCtx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0, '#3a78b5');
  skyGrad.addColorStop(0.32, '#6ea4d4');
  skyGrad.addColorStop(0.56, '#b7d4e6');
  skyGrad.addColorStop(0.72, '#e3e4cf');
  skyGrad.addColorStop(1, '#8ea18a');
  skCtx.fillStyle = skyGrad;
  skCtx.fillRect(0, 0, 512, 512);
  // Soft sunlit daytime clouds
  for (let i = 0; i < 55; i++) {
    const cx = Math.random() * 512;
    const cy = 95 + Math.random() * 195;
    const rw = 42 + Math.random() * 115;
    const rh = 12 + Math.random() * 26;
    skCtx.fillStyle = `rgba(255, 250, 240, ${0.14 + Math.random() * 0.2})`;
    skCtx.beginPath();
    skCtx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
    skCtx.fill();
  }
  const skyDome = new THREE.CanvasTexture(skyC);
  skyDome.colorSpace = THREE.SRGBColorSpace;
  skyDome.wrapS = THREE.RepeatWrapping;
  skyDome.needsUpdate = true;

  // 12. Asphalt highway road texture with subtle gravel & yellow dashed center stripe
  const [roadC, rdCtx] = makeCanvas(256);
  rdCtx.fillStyle = '#2d3035';
  rdCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const lum = 34 + Math.floor(Math.random() * 28);
    rdCtx.fillStyle = `rgb(${lum},${lum + 1},${lum + 3})`;
    rdCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Subtle tire wear tracks
  rdCtx.fillStyle = 'rgba(20, 22, 26, 0.28)';
  rdCtx.fillRect(54, 0, 28, 256);
  rdCtx.fillRect(174, 0, 28, 256);
  // Crisp white shoulder lines
  rdCtx.fillStyle = 'rgba(232, 232, 224, 0.72)';
  rdCtx.fillRect(10, 0, 6, 256);
  rdCtx.fillRect(240, 0, 6, 256);
  // Yellow dashed centerline
  rdCtx.fillStyle = '#e5b83f';
  for (let y = 12; y < 256; y += 64) {
    rdCtx.fillRect(123, y, 10, 34);
  }
  const asphaltRoad = finalizeTexture(roadC, 1, 6, aniso, true);
  const asphaltRoughness = createRoughnessTexture(0.28, 0.82, 1, 6, aniso);

  // Tangent-space RGB Normal maps derived from our procedural heightmaps
  const snowNormal = heightToNormalTexture(snowBC, 2.2, 22, 22, aniso);
  const snowRoughness = createRoughnessTexture(0.72, 0.96, 22, 22, aniso);
  const cobbleNormal = heightToNormalTexture(cobBC, 3.0, 12, 12, aniso);
  const cottageNormal = heightToNormalTexture(wallBC, 2.4, 2, 1, aniso);
  const castleNormal = heightToNormalTexture(casBC, 3.4, 3, 4, aniso);

  return {
    snowGround,
    snowBump,
    snowNormal,
    snowRoughness,
    cobbleStone,
    cobbleBump,
    cobbleNormal,
    cottageWall,
    cottageBump,
    cottageNormal,
    darkTimber,
    timberBump,
    roofSlate,
    roofBump,
    castleStone,
    castleBump,
    castleNormal,
    snowCap,
    barrelWood,
    softGlow,
    bloodDecal,
    skyDome,
    asphaltRoad,
    asphaltRoughness,
    dispose() {
      snowGround.dispose();
      snowBump.dispose();
      snowNormal.dispose();
      snowRoughness.dispose();
      cobbleStone.dispose();
      cobbleBump.dispose();
      cobbleNormal.dispose();
      cottageWall.dispose();
      cottageBump.dispose();
      cottageNormal.dispose();
      darkTimber.dispose();
      timberBump.dispose();
      roofSlate.dispose();
      roofBump.dispose();
      castleStone.dispose();
      castleBump.dispose();
      castleNormal.dispose();
      snowCap.dispose();
      barrelWood.dispose();
      softGlow.dispose();
      bloodDecal.dispose();
      skyDome.dispose();
      asphaltRoad.dispose();
      asphaltRoughness.dispose();
    },
  };
}
