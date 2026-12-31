import * as THREE from 'three';

export interface SpaceSuitRig {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  headGroup: THREE.Group;
  flamerMuzzle: THREE.Object3D;
  headlampLensMat: THREE.MeshBasicMaterial;
  trackerScreenMat: THREE.MeshBasicMaterial;
  setWeapon: (weapon: 'none' | 'pistol' | 'flamer' | 'rpg') => void;
  updateGait: (
    bobTime: number,
    moving: boolean,
    sprinting: boolean,
    crouching: boolean,
    flashlightOn: boolean,
    trackerOpen: boolean,
    firing: boolean,
    elapsed: number,
  ) => void;
}

/** Procedural 512×512 high-detail weathered hero face texture (icy blue eyes, stubble, brow crease, grime) */
function createHeroFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Base warm weathered skin tone
  const skinGrad = ctx.createLinearGradient(0, 0, 0, 512);
  skinGrad.addColorStop(0, '#c89b7e');
  skinGrad.addColorStop(0.5, '#be8f72');
  skinGrad.addColorStop(1, '#9c735a');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle ambient occlusion around eye sockets & cheeks
  for (const ex of [196, 316]) {
    const socket = ctx.createRadialGradient(ex, 224, 6, ex, 224, 52);
    socket.addColorStop(0, 'rgba(42, 24, 18, 0.62)');
    socket.addColorStop(1, 'rgba(42, 24, 18, 0)');
    ctx.fillStyle = socket;
    ctx.fillRect(ex - 60, 165, 120, 120);
  }

  // Intense furrowed brows (dirty-blonde / ash brown)
  ctx.strokeStyle = '#473628';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(156, 198);
  ctx.quadraticCurveTo(198, 190, 232, 206);
  ctx.moveTo(356, 198);
  ctx.quadraticCurveTo(314, 190, 280, 206);
  ctx.stroke();

  // Intense icy steel-blue/grey eyes with crisp highlights
  for (const ex of [198, 314]) {
    // Sclera
    ctx.fillStyle = '#dde3e8';
    ctx.beginPath();
    ctx.ellipse(ex, 226, 20, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Steel-blue iris
    ctx.fillStyle = '#4c758a';
    ctx.beginPath();
    ctx.arc(ex, 226, 8.8, 0, Math.PI * 2);
    ctx.fill();
    // Dark pupil
    ctx.fillStyle = '#0e1419';
    ctx.beginPath();
    ctx.arc(ex, 226, 4.3, 0, Math.PI * 2);
    ctx.fill();
    // Specular catchlight
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    ctx.arc(ex - 2.5, 223.5, 2.1, 0, Math.PI * 2);
    ctx.fill();
    // Upper lash shadow
    ctx.strokeStyle = '#1f1612';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ex - 21, 224);
    ctx.quadraticCurveTo(ex, 214, ex + 21, 224);
    ctx.stroke();
  }

  // Nose bridge highlight & nostrils shadow
  ctx.fillStyle = 'rgba(255, 228, 205, 0.25)';
  ctx.fillRect(248, 220, 16, 68);
  ctx.fillStyle = 'rgba(42, 22, 16, 0.52)';
  ctx.beginPath();
  ctx.ellipse(241, 294, 9, 5, 0.2, 0, Math.PI * 2);
  ctx.ellipse(271, 294, 9, 5, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Determined grim mouth
  ctx.fillStyle = '#7e4d41';
  ctx.beginPath();
  ctx.moveTo(218, 336);
  ctx.quadraticCurveTo(256, 330, 294, 336);
  ctx.quadraticCurveTo(256, 350, 218, 336);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 20, 16, 0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(214, 336);
  ctx.quadraticCurveTo(256, 333, 298, 336);
  ctx.stroke();

  // Rugged short stubble beard across jaw, chin & upper lip!
  ctx.fillStyle = 'rgba(56, 43, 33, 0.42)';
  for (let i = 0; i < 2400; i++) {
    const u = Math.random();
    const v = Math.random();
    const sx = 158 + u * 196;
    const sy = 310 + v * 108;
    // Keep stubble focused on jaw/chin/mustache
    const dx = (sx - 256) / 96;
    const dy = (sy - 365) / 62;
    if (dx * dx + dy * dy < 1.0 && !(Math.abs(sx - 256) < 34 && sy > 328 && sy < 346)) {
      ctx.fillRect(sx, sy, 2, 2.5);
    }
  }
  // Subtle mustache stubble
  for (let i = 0; i < 380; i++) {
    const sx = 216 + Math.random() * 80;
    const sy = 310 + Math.random() * 18;
    ctx.fillRect(sx, sy, 1.8, 2);
  }

  // Subtle dirt/battle-grime smudges on cheeks & faint forehead crease
  ctx.strokeStyle = 'rgba(65, 38, 28, 0.28)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(192, 166);
  ctx.quadraticCurveTo(256, 158, 320, 166);
  ctx.moveTo(205, 148);
  ctx.quadraticCurveTo(256, 142, 307, 148);
  ctx.stroke();

  const grime = ctx.createRadialGradient(345, 290, 5, 345, 290, 46);
  grime.addColorStop(0, 'rgba(54, 42, 36, 0.34)');
  grime.addColorStop(1, 'rgba(54, 42, 36, 0)');
  ctx.fillStyle = grime;
  ctx.fillRect(290, 240, 110, 100);

  // Faint battle scratch on right cheek
  ctx.strokeStyle = 'rgba(148, 38, 38, 0.58)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(334, 272);
  ctx.lineTo(352, 298);
  ctx.moveTo(342, 268);
  ctx.lineTo(358, 292);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Procedural mottled shearling fur texture (light-grey, cream & charcoal-brown tufts) */
function createShearlingFurTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#a49b90';
  ctx.fillRect(0, 0, 256, 256);

  const cols = ['#d6cfc4', '#b8afa2', '#8f8579', '#6e655a', '#e3ddd3'];
  for (let i = 0; i < 3200; i++) {
    ctx.strokeStyle = cols[i % cols.length];
    ctx.lineWidth = 1.6 + (i % 3) * 0.5;
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 10, y + 8 + Math.random() * 10);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Full-Body Rugged Survival-Horror Hero Rig (visible in TPP mode `V`!).
 * Matches the attached reference design:
 * - Side-parted dirty-blonde layered hair draping across brow & temples
 * - Chiseled weathered face with icy steel-blue eyes & rugged stubble beard
 * - Distressed black/charcoal leather bomber jacket with plush light-grey shearling FUR collar
 * - Crossed dark-brown leather tactical shoulder harness, steel buckles, utility belt & thigh holster
 * - Pushed-up tactical sleeves, exposed scarred forearms, black wristwatch & fingerless gloves
 * - Dark slate cargo combat pants, knee guards & rugged laced boots grounded at y = 0!
 */
export function buildSpaceSuitRig(): SpaceSuitRig {
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const faceTex = createHeroFaceTexture();
  const furTex = createShearlingFurTexture();

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc29274,
    roughness: 0.72,
    metalness: 0.04,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.68,
    metalness: 0.04,
  });
  // Dirty-blonde / light ash-brown layered hair with soft natural sheen!
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: 0x6f553c,
    roughness: 0.52,
    metalness: 0.06,
    sheen: 0.65,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color(0xcab28b),
  });
  const hairDarkMat = new THREE.MeshStandardMaterial({
    color: 0x4c3928,
    roughness: 0.62,
    metalness: 0.04,
  });
  // Distressed charcoal-black leather bomber jacket
  const leatherJacketMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a191a,
    roughness: 0.44,
    metalness: 0.14,
    clearcoat: 0.34,
    clearcoatRoughness: 0.42,
    envMapIntensity: 1.2,
  });
  // Plush light-grey/tan shearling fur collar
  const furMat = new THREE.MeshStandardMaterial({
    map: furTex,
    color: 0xd0c7b8,
    roughness: 0.94,
    metalness: 0.0,
  });
  // Dark brown leather tactical harness & straps
  const strapMat = new THREE.MeshStandardMaterial({
    color: 0x2d231c,
    roughness: 0.62,
    metalness: 0.12,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x212428,
    roughness: 0.84,
    metalness: 0.08,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x161515,
    roughness: 0.58,
    metalness: 0.16,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x6c7580,
    roughness: 0.28,
    metalness: 0.9,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x1b1a1b,
    roughness: 0.64,
    metalness: 0.16,
  });
  const scratchMat = new THREE.MeshBasicMaterial({ color: 0xa12626 });
  const headlampLensMat = new THREE.MeshBasicMaterial({ color: 0xfff5cc });
  const trackerScreenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });

  // ---- 1. Articulated Tactical Cargo Legs & Laced Combat Boots ----
  const makeLeg = (lx: number, isRight: boolean): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(lx, 0.92, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.094, 0.44, 12), pantsMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    hip.add(thigh);

    // Tactical drop-leg pistol holster on right thigh (matches ref #3!)
    if (isRight) {
      const holsterStrap1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.045, 10), strapMat);
      holsterStrap1.position.y = -0.18;
      const holster = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.21, 0.12), strapMat);
      holster.position.set(0.115, -0.24, 0.02);
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 0.05), steelMat);
      clasp.position.set(0.155, -0.18, 0.02);
      hip.add(holsterStrap1, holster, clasp);
    } else {
      const cargoPouch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.14), pantsMat);
      cargoPouch.position.set(-0.105, -0.22, 0);
      hip.add(cargoPouch);
    }

    const knee = new THREE.Group();
    knee.position.set(0, -0.44, 0);
    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.13, 0.12), bootMat);
    kneePad.position.set(0, -0.02, 0.055);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.078, 0.39, 12), pantsMat);
    shin.position.y = -0.195;
    shin.castShadow = true;
    // Heavy combat boot grounded flush at y = 0
    const bootUpper = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.15, 0.24), bootMat);
    bootUpper.position.set(0, -0.405, 0.038);
    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.05, 0.27), strapMat);
    bootSole.position.set(0, -0.455, 0.045);
    knee.add(kneePad, shin, bootUpper, bootSole);
    hip.add(knee);
    return { hip, knee };
  };
  const lLeg = makeLeg(-0.14, false);
  const rLeg = makeLeg(0.14, true);
  bodyRoot.add(lLeg.hip, rLeg.hip);

  // ---- 2. Tactical Utility Belt & Leather Jacket Torso ----
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.215, 0.16, 12), strapMat);
  waist.scale.set(1.12, 1, 0.76);
  waist.position.y = 0.96;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.04), steelMat);
  buckle.position.set(0, 0.96, 0.175);
  bodyRoot.add(waist, buckle);
  for (const px of [-0.18, 0.18]) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.085), strapMat);
    pouch.position.set(px, 0.97, 0.13);
    bodyRoot.add(pouch);
  }

  // Broad-shouldered distressed black leather jacket torso
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.56, 0.31), leatherJacketMat);
  chest.position.y = 1.32;
  chest.castShadow = true;
  // Slightly rounded broad shoulders
  const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.54, 10), leatherJacketMat);
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.set(0, 1.54, 0);
  // Center front zipper strip
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.52, 0.03), steelMat);
  zip.position.set(0, 1.3, 0.158);
  bodyRoot.add(chest, shoulders, zip);

  // Crossed Dark-Brown Leather Tactical Chest Harness + Steel Buckles (ref #3!)
  for (const sx of [-1, 1]) {
    const harnessFront = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.58, 0.042), strapMat);
    harnessFront.position.set(sx * 0.125, 1.34, 0.158);
    harnessFront.rotation.z = sx * 0.22;
    const harnessBack = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.58, 0.042), strapMat);
    harnessBack.position.set(sx * 0.125, 1.34, -0.158);
    harnessBack.rotation.z = -sx * 0.22;
    const chestRing = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 0.03), steelMat);
    chestRing.position.set(sx * 0.145, 1.44, 0.175);
    bodyRoot.add(harnessFront, harnessBack, chestRing);
  }
  const chestCross = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.038), strapMat);
  chestCross.position.set(0, 1.36, 0.168);
  bodyRoot.add(chestCross);

  // ---- 3. Iconic Plush Shearling FUR COLLAR wrapping high leather lapels (refs #1 & #2!) ----
  const collarBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.14, 14), leatherJacketMat);
  collarBase.position.set(0, 1.62, -0.01);
  bodyRoot.add(collarBase);
  const furCount = 14;
  for (let i = 0; i < furCount; i++) {
    const a = (i / furCount) * Math.PI * 2;
    // Slight open front V-neck gap so weathered neck & jaw remain visible!
    if (Math.sin(a) > 0.72 && Math.abs(Math.cos(a)) < 0.45) continue;
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.088 + (i % 2) * 0.018, 8, 7),
      furMat,
    );
    puff.scale.set(1.15, 0.88, 1.1);
    puff.position.set(Math.cos(a) * 0.19, 1.655 + (Math.sin(a) < 0 ? 0.03 : 0), Math.sin(a) * 0.165 - 0.01);
    bodyRoot.add(puff);
  }

  // ---- 4. Chiseled Head + Procedural Face Texture + Side-Parted Dirty-Blonde Hair ----
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.086, 0.14, 10), skinMat);
  neck.position.set(0, 0.04, 0.01);
  headGroup.add(neck);

  // Sculpted head rotated so UV center (face) points straight +Z toward camera/forward!
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.145, 22, 18), faceMat);
  skull.scale.set(0.92, 1.14, 1.02);
  skull.position.set(0, 0.195, 0.012);
  skull.rotation.y = -Math.PI / 2;
  skull.castShadow = true;
  headGroup.add(skull);

  // Slight sculpted nose ridge & ears for crisp side profile (ref #1!)
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.068, 6), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, 0.188, 0.155);
  headGroup.add(nose);
  for (const ex of [-0.128, 0.128]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), skinMat);
    ear.scale.set(0.55, 1.2, 0.8);
    ear.position.set(ex, 0.195, -0.005);
    headGroup.add(ear);
  }

  // Multi-Layered Dirty-Blonde Side-Parted Hair (smooth rounded crown & tapered locks for clean TPP rear view!)
  const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.157, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), hairDarkMat);
  hairCrown.scale.set(0.99, 1.09, 1.07);
  hairCrown.position.set(0, 0.214, -0.002);
  headGroup.add(hairCrown);

  // Shaggy layered hair back/nape volume seamlessly wrapping skull rear
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.152, 16, 12), hairMat);
  hairBack.scale.set(0.97, 1.08, 0.94);
  hairBack.position.set(0, 0.195, -0.048);
  headGroup.add(hairBack);

  // Sweeping side-parted top crest (rounded capsule feel!)
  const topSweep = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 10), hairMat);
  topSweep.scale.set(1.12, 0.42, 0.96);
  topSweep.position.set(0.015, 0.335, 0.025);
  topSweep.rotation.z = -0.18;
  topSweep.rotation.x = -0.1;
  headGroup.add(topSweep);

  // Signature draped tapered bangs framing BOTH sides of the face & nape
  const lockSpecs = [
    // Left iconic long curtain bangs sweeping past left eyebrow/cheek!
    { x: -0.095, y: 0.255, z: 0.105, rTop: 0.032, rBot: 0.012, h: 0.175, rz: 0.24, rx: 0.22 },
    { x: -0.064, y: 0.285, z: 0.125, rTop: 0.028, rBot: 0.011, h: 0.145, rz: 0.32, rx: 0.28 },
    { x: -0.126, y: 0.228, z: 0.052, rTop: 0.034, rBot: 0.014, h: 0.165, rz: 0.18, rx: 0.08 },
    // Right swept side bangs framing right temple
    { x: 0.088, y: 0.265, z: 0.108, rTop: 0.03, rBot: 0.012, h: 0.15, rz: -0.22, rx: 0.24 },
    { x: 0.122, y: 0.232, z: 0.056, rTop: 0.032, rBot: 0.014, h: 0.145, rz: -0.16, rx: 0.08 },
    // Rear shaggy tapered strands at neck (clean silhouette in TPP!)
    { x: -0.068, y: 0.125, z: -0.105, rTop: 0.038, rBot: 0.014, h: 0.135, rz: 0.14, rx: -0.16 },
    { x: 0.068, y: 0.125, z: -0.105, rTop: 0.038, rBot: 0.014, h: 0.135, rz: -0.14, rx: -0.16 },
    { x: 0, y: 0.118, z: -0.112, rTop: 0.044, rBot: 0.016, h: 0.125, rz: 0, rx: -0.18 },
  ];
  for (const lk of lockSpecs) {
    const strand = new THREE.Mesh(new THREE.CylinderGeometry(lk.rTop, lk.rBot, lk.h, 8), hairMat);
    strand.position.set(lk.x, lk.y, lk.z);
    strand.rotation.set(lk.rx, 0, lk.rz);
    headGroup.add(strand);
  }
  bodyRoot.add(headGroup);

  // ---- 5. Articulated Arms: Leather Jacket Sleeves + Exposed Forearms + Watch + Gloves ----
  const makeArm = (ax: number, isLeft: boolean): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(ax, 1.51, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, 0.3, 10), leatherJacketMat);
    upper.position.y = -0.15;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.3, 0);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.066, 0.06, 10), leatherJacketMat);
    cuff.position.y = -0.025;
    // Exposed weathered muscular forearm skin!
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.25, 10), skinMat);
    fore.position.y = -0.145;
    // Dark tactical glove
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.095, 0.1), gloveMat);
    glove.position.set(0, -0.285, 0.015);
    elbow.add(cuff, fore, glove);

    // Signature Black Tactical Wristwatch & subtle battle-scratch scuff on LEFT arm (ref #3!)
    if (isLeft) {
      const watchBand = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.036, 10), bootMat);
      watchBand.position.y = -0.225;
      const watchFace = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.022), steelMat);
      watchFace.position.set(0, -0.225, 0.056);
      const watchDial = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.008), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      watchDial.position.set(0, -0.225, 0.068);
      const scar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.075, 0.01), scratchMat);
      scar.position.set(-0.046, -0.135, 0.036);
      scar.rotation.z = 0.24;
      elbow.add(watchBand, watchFace, watchDial, scar);
    }

    shoulder.add(elbow);
    return { shoulder, elbow };
  };
  const lArm = makeArm(-0.31, true);
  const rArm = makeArm(0.31, false);

  // Left Hand: Retro Green CRT Motion Tracker
  const tracker = new THREE.Group();
  tracker.position.set(0, -0.26, 0.16);
  const tBody = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.18, 0.07), steelMat);
  const tScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.11), trackerScreenMat);
  tScreen.position.set(0, 0.015, 0.038);
  tracker.add(tBody, tScreen);
  lArm.elbow.add(tracker);

  // Right Hand: Heavy Tactical Incinerator / Sidearm Rig with under-barrel light!
  const flamer = new THREE.Group();
  flamer.position.set(0, -0.23, 0.22);
  const fBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.66, 8), steelMat);
  fBarrel.rotation.x = Math.PI / 2;
  fBarrel.position.z = 0.2;
  const fLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.14, 8), headlampLensMat);
  fLamp.rotation.x = Math.PI / 2;
  fLamp.position.set(0, -0.055, 0.28);
  const flamerMuzzle = new THREE.Object3D();
  flamerMuzzle.position.set(0, 0, 0.56);
  flamer.add(fBarrel, fLamp, flamerMuzzle);
  rArm.elbow.add(flamer);

  // Right Shoulder/Hand: Heavy Tactical RPG-7 Rocket Launcher!
  const rpgGroup = new THREE.Group();
  rpgGroup.position.set(0.06, -0.14, 0.1);
  const rpgOlive = new THREE.MeshStandardMaterial({ color: 0x3b4932, roughness: 0.58, metalness: 0.35 });
  const rpgWood = new THREE.MeshStandardMaterial({ color: 0x6b3f20, roughness: 0.72, metalness: 0.08 });
  const rpgBrass = new THREE.MeshStandardMaterial({ color: 0xc2933e, roughness: 0.32, metalness: 0.86 });
  const rpgTube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1.05, 10), steelMat);
  rpgTube.rotation.x = Math.PI / 2;
  rpgTube.position.z = 0.08;
  const rpgShield = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.36, 10), rpgWood);
  rpgShield.rotation.x = Math.PI / 2;
  rpgShield.position.z = 0.06;
  const rpgFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.036, 0.2, 10), steelMat);
  rpgFlare.rotation.x = Math.PI / 2;
  rpgFlare.position.z = -0.48;
  const rpgHead = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), rpgOlive);
  rpgHead.scale.set(1, 1, 1.85);
  rpgHead.position.z = 0.68;
  const rpgTip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.008, 0.075, 8), rpgBrass);
  rpgTip.rotation.x = Math.PI / 2;
  rpgTip.position.z = 0.8;
  rpgGroup.add(rpgTube, rpgShield, rpgFlare, rpgHead, rpgTip);
  rArm.elbow.add(rpgGroup);
  // Right Hand: Compact 9mm Tactical Pistol!
  const pistolGroup = new THREE.Group();
  pistolGroup.position.set(0.02, -0.22, 0.16);
  const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.045, 0.2), steelMat);
  pSlide.position.set(0, 0.02, 0.08);
  const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.1, 0.055), steelMat);
  pGrip.position.set(0, -0.045, 0.01);
  pGrip.rotation.x = -0.24;
  pistolGroup.add(pSlide, pGrip);
  rArm.elbow.add(pistolGroup);

  flamer.visible = false;
  rpgGroup.visible = false;
  pistolGroup.visible = false;

  const setWeapon = (weapon: 'none' | 'pistol' | 'flamer' | 'rpg') => {
    flamer.visible = weapon === 'flamer';
    rpgGroup.visible = weapon === 'rpg';
    pistolGroup.visible = weapon === 'pistol';
  };

  bodyRoot.add(lArm.shoulder, rArm.shoulder);

  const updateGait = (
    bobTime: number,
    moving: boolean,
    sprinting: boolean,
    crouching: boolean,
    flashlightOn: boolean,
    trackerOpen: boolean,
    firing: boolean,
    elapsed: number,
  ): void => {
    headlampLensMat.color.setHex(flashlightOn ? 0xfff8dc : 0x262c34);
    trackerScreenMat.color.setHex(trackerOpen ? 0x4ade80 : 0x0b2919);

    const amp = moving ? (sprinting ? 0.65 : crouching ? 0.32 : 0.44) : 0;
    const s = Math.sin(bobTime);
    const c = Math.cos(bobTime);

    lLeg.hip.rotation.x = s * amp;
    rLeg.hip.rotation.x = -s * amp;
    lLeg.knee.rotation.x = crouching ? 0.46 : moving ? Math.max(0, -s * amp * 0.86 + 0.06) : 0.03;
    rLeg.knee.rotation.x = crouching ? 0.46 : moving ? Math.max(0, s * amp * 0.86 + 0.06) : 0.03;

    const recoil = firing ? 0.06 + Math.sin(elapsed * 42) * 0.025 : 0;
    lArm.shoulder.rotation.x = trackerOpen ? -0.92 : -s * amp * 0.55;
    lArm.elbow.rotation.x = trackerOpen ? -0.78 : -0.25;
    rArm.shoulder.rotation.x = firing ? -1.12 + recoil : -0.62 + s * amp * 0.25;
    rArm.elbow.rotation.x = firing ? -0.4 + recoil * 0.8 : -0.6;

    bodyRoot.position.y =
      (crouching ? -0.34 : 0) +
      (moving ? Math.abs(s) * (sprinting ? 0.04 : 0.02) : Math.sin(elapsed * 2.0) * 0.012);
    bodyRoot.rotation.x = crouching ? 0.22 : firing ? -0.05 + recoil * 0.35 : moving ? (sprinting ? 0.14 : 0.05) : 0;
    bodyRoot.rotation.z = moving ? c * (sprinting ? 0.032 : 0.018) : firing ? Math.sin(elapsed * 34) * 0.01 : 0;
  };

  return {
    group,
    bodyRoot,
    leftLeg: lLeg.hip,
    rightLeg: rLeg.hip,
    leftShin: lLeg.knee,
    rightShin: rLeg.knee,
    leftArm: lArm.shoulder,
    rightArm: rArm.shoulder,
    leftForearm: lArm.elbow,
    rightForearm: rArm.elbow,
    headGroup,
    flamerMuzzle,
    headlampLensMat,
    trackerScreenMat,
    setWeapon,
    updateGait,
  };
}
