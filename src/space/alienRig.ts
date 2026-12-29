import * as THREE from 'three';
import type { AlienState } from './types';
import type { AlienSpeciesSpec } from './stages';

export interface XenomorphRig {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  torso: THREE.Group;
  neck: THREE.Group;
  headGroup: THREE.Group;
  jaw: THREE.Group;
  innerJaw: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  tailSegments: THREE.Group[];
  eyeGlowMat: THREE.MeshBasicMaterial;
  applySpecies: (spec: AlienSpeciesSpec) => void;
  updateAnimation: (dt: number, elapsed: number, state: AlienState, speed: number) => void;
}

/**
 * Procedural Giger Biomechanical Exoskeleton Texture (albedo + bump + roughness feel)
 * Corrugated wet chitin cables, oily bronze-black sheen, bone ridges & organic grime.
 */
function createBiomechTextures(): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const cAlb = document.createElement('canvas');
  cAlb.width = size;
  cAlb.height = size;
  const ctxA = cAlb.getContext('2d')!;

  const cBmp = document.createElement('canvas');
  cBmp.width = size;
  cBmp.height = size;
  const ctxB = cBmp.getContext('2d')!;

  // Dark oily bronze-obsidian base (matches Alien: Isolation wet warm-dark chitin!)
  ctxA.fillStyle = '#181412';
  ctxA.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#404040';
  ctxB.fillRect(0, 0, size, size);

  // Corrugated biomechanical ribbed cable grooves
  for (let y = 0; y < size; y += 10) {
    const shade = 18 + Math.floor(Math.sin(y * 0.19) * 14 + Math.random() * 8);
    ctxA.fillStyle = `rgb(${shade + 12}, ${shade + 7}, ${shade + 3})`;
    ctxA.fillRect(0, y, size, 5);
    ctxA.fillStyle = '#090707';
    ctxA.fillRect(0, y + 5, size, 4);

    ctxB.fillStyle = '#dcdcdc';
    ctxB.fillRect(0, y, size, 4);
    ctxB.fillStyle = '#121212';
    ctxB.fillRect(0, y + 5, size, 4);
  }

  // Vertical sinuous tendon strands crossing ribs
  for (let x = 0; x < size; x += 24) {
    ctxA.strokeStyle = 'rgba(72, 56, 42, 0.35)';
    ctxA.lineWidth = 2.5;
    ctxA.beginPath();
    ctxA.moveTo(x, 0);
    for (let y = 0; y <= size; y += 32) {
      ctxA.lineTo(x + Math.sin(y * 0.08 + x) * 4, y);
    }
    ctxA.stroke();

    ctxB.strokeStyle = 'rgba(235, 235, 235, 0.4)';
    ctxB.lineWidth = 2;
    ctxB.stroke();
  }

  // Wet mottled grime & pale bone scrape highlights
  for (let i = 0; i < 480; i++) {
    const rx = Math.random() * size;
    const ry = Math.random() * size;
    const r = 1 + Math.random() * 3.5;
    const warm = Math.random() > 0.4;
    ctxA.fillStyle = warm
      ? `rgba(110, 88, 66, ${0.06 + Math.random() * 0.12})`
      : `rgba(8, 7, 8, ${0.14 + Math.random() * 0.2})`;
    ctxA.beginPath();
    ctxA.arc(rx, ry, r, 0, Math.PI * 2);
    ctxA.fill();
  }

  const albedo = new THREE.CanvasTexture(cAlb);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(2, 2);

  const bump = new THREE.CanvasTexture(cBmp);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 2);

  return { albedo, bump };
}

/**
 * Translucent wet obsidian cranial dome texture with faint ghostly inner skull sockets & ridges
 */
function createDomeTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Smooth oily obsidian-slate gradient transitioning to pale translucent brow sheen
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0c0b0c');
  g.addColorStop(0.35, '#191615');
  g.addColorStop(0.68, '#2c2520');
  g.addColorStop(1, '#090809');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Subtle internal curved bone veins & wet specular patches under the dome
  ctx.strokeStyle = 'rgba(135, 118, 98, 0.18)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(w * 0.15 + i * 28, 0);
    ctx.quadraticCurveTo(w * 0.5, h * 0.45 + i * 6, w * 0.2 + i * 26, h);
    ctx.stroke();
  }

  // Faint ghostly hollow eye sockets beneath translucent carapace (pure horror!)
  for (const sx of [w * 0.36, w * 0.64]) {
    const sg = ctx.createRadialGradient(sx, h * 0.72, 2, sx, h * 0.72, 26);
    sg.addColorStop(0, 'rgba(6, 5, 5, 0.92)');
    sg.addColorStop(0.6, 'rgba(90, 74, 58, 0.22)');
    sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, h * 0.72, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Nightmare-grade Alien: Isolation / Giger Xenomorph Biomechanical Horror Stalker (2.9m tall).
 * Features:
 * - Huge smooth wet obsidian translucent cranium dome with ghostly inner skull cavity
 * - Tightly packed chrome-steel exposed snarling teeth + tendon cheek webbing + dripping saliva
 * - Violent extendable pharyngeal inner jaw tongue
 * - Exposed curved bronze-bone ribcage, hollow thoracic core & twin ribbed skull-to-shoulder conduits
 * - 6 towering curved ribbed dorsal spine tubes rising dramatically behind hunched shoulders
 * - Corrugated biomechanical ribbed arms, sharp backward elbow blade spurs & 4-fingered scythe claws
 * - Deeply crouched digitigrade predator legs & 11-segment serrated scorpion-whip bladed tail
 * - Unnerving predatory head-twitch, rib heave & low-slung prowling horror animation
 */
export function buildXenomorphRig(): XenomorphRig {
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const { albedo: bioAlbedo, bump: bioBump } = createBiomechTextures();
  const domeTex = createDomeTexture();

  // Smooth wet obsidian translucent cranial dome (mirrors dim emergency/flashlight glints!)
  const domeMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e1917,
    map: domeTex,
    roughness: 0.13,
    metalness: 0.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    reflectivity: 1.0,
    envMapIntensity: 1.85,
  });

  // Corrugated dark oily bronze-obsidian bio-chitin (arms, legs, tail, ribcage, dorsal tubes)
  const carapaceMat = new THREE.MeshPhysicalMaterial({
    color: 0x241d19,
    map: bioAlbedo,
    bumpMap: bioBump,
    bumpScale: 0.045,
    roughness: 0.34,
    metalness: 0.72,
    clearcoat: 0.85,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.35,
  });

  // Weathered pale bronze-bone exoskeleton ribs & skull frame for crisp horror silhouette contrast!
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0x4b3f35,
    map: bioAlbedo,
    bumpMap: bioBump,
    bumpScale: 0.032,
    roughness: 0.56,
    metalness: 0.28,
  });

  // Wet dark bio-tendon core & inner mouth webbing
  const tendonMat = new THREE.MeshStandardMaterial({
    color: 0x150d0c,
    roughness: 0.36,
    metalness: 0.16,
  });

  // Glistening chrome-steel fangs, razor scythe claws, elbow spurs & harpoon tail tip
  const razorMat = new THREE.MeshPhysicalMaterial({
    color: 0xc2ccd6,
    roughness: 0.16,
    metalness: 0.96,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });

  // Dripping wet translucent saliva strands hanging from snarling jaw
  const salivaMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe6ec,
    transparent: true,
    opacity: 0.42,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    depthWrite: false,
  });

  // Ultra-subtle inner skull sheen (eyeless horror — never glows bright cartoon red!)
  const eyeGlowMat = new THREE.MeshBasicMaterial({
    color: 0x3b221a,
    transparent: true,
    opacity: 0.14,
  });

  // ================= 1. NARROW PREDATORY PELVIS =================
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.32, 12), carapaceMat);
  pelvis.scale.set(1.24, 1, 0.92);
  pelvis.position.set(0, 1.44, 0);
  pelvis.castShadow = true;
  bodyRoot.add(pelvis);

  // Iliac bone fins flaring off hips
  for (const sx of [-1, 1]) {
    const hipFin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.22), boneMat);
    hipFin.position.set(sx * 0.2, 1.48, 0.02);
    hipFin.rotation.z = sx * -0.45;
    hipFin.rotation.y = sx * 0.3;
    bodyRoot.add(hipFin);
  }

  // ================= 2. SKELETAL HUNCHED TORSO & EXPOSED RIBCAGE =================
  const torso = new THREE.Group();
  torso.position.set(0, 1.52, 0.02);

  // Deep hollow spinal column + corrugated inner abdomen
  const spineCore = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.24, 10), tendonMat);
  spineCore.position.set(0, 0.56, 0.05);
  spineCore.rotation.x = 0.38;
  torso.add(spineCore);

  // Segmented abdominal vertebrae ribs wrapping gaunt waist
  for (let i = 0; i < 4; i++) {
    const abRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.125 + i * 0.01, 0.022, 6, 14),
      i % 2 === 0 ? boneMat : carapaceMat,
    );
    abRing.position.set(0, 0.09 + i * 0.095, 0.02 + i * 0.022);
    abRing.rotation.x = Math.PI / 2 - 0.25;
    torso.add(abRing);
  }

  // 8 Exposed Dramatic Curved Ribcage Arches (iconic Alien: Isolation / Giger look!)
  const ribGroup = new THREE.Group();
  torso.add(ribGroup);
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const rad = 0.17 + Math.sin(t * Math.PI * 0.72) * 0.2;
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(rad, 0.024 + t * 0.008, 7, 20, Math.PI * 1.56),
      i % 2 === 0 ? boneMat : carapaceMat,
    );
    rib.position.set(0, 0.4 + i * 0.105, 0.06 + i * 0.036);
    rib.rotation.x = Math.PI / 2 - 0.34;
    rib.rotation.z = -Math.PI * 0.28;
    rib.castShadow = true;
    ribGroup.add(rib);
  }

  // Deep gaunt sternum keel plate bridging front ribs
  const sternum = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.68, 0.14), carapaceMat);
  sternum.position.set(0, 0.72, 0.34);
  sternum.rotation.x = 0.3;
  torso.add(sternum);

  // Twin curved biomechanical collarbone breathing conduits arching up behind skull!
  for (const sx of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.22, 0.74, 0.28),
      new THREE.Vector3(sx * 0.34, 1.05, 0.12),
      new THREE.Vector3(sx * 0.27, 1.38, -0.06),
      new THREE.Vector3(sx * 0.16, 1.46, -0.22),
    ]);
    const conduit = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.046, 8, false), boneMat);
    conduit.castShadow = true;
    torso.add(conduit);

    // Flared jagged shoulder blade pauldrons
    const pauldron = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48, 6), carapaceMat);
    pauldron.position.set(sx * 0.36, 0.94, 0.22);
    pauldron.rotation.z = sx * -1.02;
    pauldron.rotation.x = -0.35;
    torso.add(pauldron);
  }

  // Iconic 6 Towering Curved Dorsal Spine Tubes splaying aggressively upward/backward!
  const spineConfigs: Array<[number, number, number, number, number]> = [
    [-0.17, 0.92, -0.14, 1.04, -0.16],
    [0.17, 0.92, -0.14, 1.04, 0.16],
    [-0.12, 0.68, -0.18, 0.86, -0.11],
    [0.12, 0.68, -0.18, 0.86, 0.11],
    [-0.07, 0.46, -0.19, 0.62, -0.06],
    [0.07, 0.46, -0.19, 0.62, 0.06],
  ];
  for (const [sx, sy, sz, len, splayZ] of spineConfigs) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.056, len, 10), carapaceMat);
    tube.position.set(sx, sy + len * 0.26, sz - len * 0.26);
    tube.rotation.x = -0.84;
    tube.rotation.z = splayZ;
    tube.castShadow = true;

    // Flared exhaust collar rings along each dorsal tube (exact Photo 1 detail!)
    for (const rt of [-0.15, 0.15, 0.38]) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.048 - rt * 0.028, 0.011, 6, 12), boneMat);
      collar.position.y = len * rt;
      collar.rotation.x = Math.PI / 2;
      tube.add(collar);
    }
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.2, 6), boneMat);
    tip.position.set(0, len * 0.5 + 0.08, 0);
    tube.add(tip);
    torso.add(tube);
  }
  bodyRoot.add(torso);

  // ================= 3. LONG NECK, TRANSLUCENT OBSIDIAN DOME, CHROME TEETH & INNER JAW =================
  const neck = new THREE.Group();
  neck.position.set(0, 1.08, 0.24);

  const neckCore = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.125, 0.54, 10), tendonMat);
  neckCore.position.set(0, 0.16, 0.14);
  neckCore.rotation.x = 0.78;
  neck.add(neckCore);
  for (let i = 0; i < 5; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.018, 6, 12), boneMat);
    ring.position.set(0, 0.04 + i * 0.085, 0.02 + i * 0.075);
    ring.rotation.x = 0.85;
    neck.add(ring);
  }

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.22, 0.32);

  // Massive Elongated Smooth Translucent Obsidian Dome (curved slightly upward & swept far back!)
  const domeBack = new THREE.Mesh(new THREE.SphereGeometry(0.245, 24, 18), domeMat);
  domeBack.scale.set(0.66, 0.84, 3.18);
  domeBack.position.set(0, 0.11, -0.38);
  domeBack.rotation.x = 0.14;
  domeBack.castShadow = true;
  headGroup.add(domeBack);

  // Bulbous smooth overhanging forehead brow cap (gives that chilling skull silhouette!)
  const browCap = new THREE.Mesh(new THREE.SphereGeometry(0.168, 18, 14), domeMat);
  browCap.scale.set(0.92, 0.82, 1.15);
  browCap.position.set(0, 0.075, 0.19);
  headGroup.add(browCap);

  // Fluted biomechanical ribs tucked along the REAR flanks of the dome
  for (let i = 0; i < 6; i++) {
    const ridge = new THREE.Mesh(
      new THREE.TorusGeometry(0.145 - i * 0.014, 0.017, 6, 16, Math.PI),
      carapaceMat,
    );
    ridge.position.set(0, 0.11 - i * 0.012, -0.18 - i * 0.155);
    ridge.rotation.x = 0.2;
    headGroup.add(ridge);
  }

  // Deep eyeless inner skull cavity faint sheen (visible only in harsh close-up light!)
  const skullVoid = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), eyeGlowMat);
  skullVoid.scale.set(1.35, 0.55, 0.72);
  skullVoid.position.set(0, 0.06, 0.21);
  headGroup.add(skullVoid);

  // Side cheek tendon straps stretching menacingly down to jaw
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.13, 0.19), tendonMat);
    cheek.position.set(sx * 0.098, -0.04, 0.14);
    cheek.rotation.z = sx * 0.16;
    headGroup.add(cheek);
  }

  // Snarling skeletal upper lip + tightly packed gleaming chrome-steel teeth (Photo 2 & 3!)
  const upperLip = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.118, 0.26, 12), boneMat);
  upperLip.rotation.x = Math.PI / 2;
  upperLip.scale.set(0.95, 1, 0.62);
  upperLip.position.set(0, -0.02, 0.22);
  headGroup.add(upperLip);

  const upperGum = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.026, 0.09), tendonMat);
  upperGum.position.set(0, -0.046, 0.295);
  headGroup.add(upperGum);

  // 9 sharp metallic upper teeth curving around maxilla
  for (let i = -4; i <= 4; i++) {
    const hTooth = 0.055 + (Math.abs(i) === 2 ? 0.024 : 0);
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.0095, hTooth, 5), razorMat);
    tooth.position.set(i * 0.019, -0.072, 0.335 - Math.abs(i) * 0.014);
    tooth.rotation.x = Math.PI + 0.08;
    headGroup.add(tooth);
  }

  // Lower hinged skeletal jaw + matching packed metallic bottom teeth + dripping saliva!
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.07, 0.1);

  const jawBone = new THREE.Mesh(new THREE.BoxGeometry(0.152, 0.055, 0.28), carapaceMat);
  jawBone.position.set(0, -0.025, 0.11);
  jaw.add(jawBone);

  for (let i = -4; i <= 4; i++) {
    const bTooth = new THREE.Mesh(new THREE.ConeGeometry(0.0085, 0.048, 4), razorMat);
    bTooth.position.set(i * 0.0175, 0.018, 0.225 - Math.abs(i) * 0.013);
    jaw.add(bTooth);
  }

  // Dripping wet translucent saliva strands hanging from snarling jaw!
  const salivaStrands: THREE.Mesh[] = [];
  for (const [sx, len] of [
    [-0.042, 0.18],
    [0.0, 0.28],
    [0.038, 0.15],
  ]) {
    const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0018, len, 5), salivaMat);
    strand.position.set(sx, -0.05 - len * 0.5, 0.23);
    jaw.add(strand);
    salivaStrands.push(strand);
  }
  headGroup.add(jaw);

  // Violent Extendable Chrome Pharyngeal Inner Jaw Tongue!
  const innerJaw = new THREE.Group();
  innerJaw.position.set(0, -0.042, 0.06);
  const iShaft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.044, 0.36), razorMat);
  iShaft.position.z = 0.09;
  const iHead = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.068, 0.1), carapaceMat);
  iHead.position.z = 0.26;
  for (let i = -1; i <= 1; i++) {
    const miniFang = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.042, 4), razorMat);
    miniFang.position.set(i * 0.02, -0.032, 0.305);
    miniFang.rotation.x = Math.PI + 0.15;
    innerJaw.add(miniFang);
  }
  innerJaw.add(iShaft, iHead);
  headGroup.add(innerJaw);

  // Evolving Species Crown & Horn Crests (morphs automatically every 15 stages!)
  const venomSpikes = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    for (const sx of [-1, 1]) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.28 + i * 0.04, 5), boneMat);
      sp.position.set(sx * (0.14 + i * 0.015), 0.19 - i * 0.01, -0.05 - i * 0.17);
      sp.rotation.z = sx * -0.52;
      sp.rotation.x = -0.68;
      venomSpikes.add(sp);
    }
  }
  venomSpikes.visible = false;
  headGroup.add(venomSpikes);

  const crimsonHorns = new THREE.Group();
  for (const sx of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.56, 6), boneMat);
    h.position.set(sx * 0.21, 0.24, -0.08);
    h.rotation.z = sx * -0.78;
    h.rotation.x = -0.82;
    const h2 = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.36, 5), razorMat);
    h2.position.set(sx * 0.14, 0.26, 0.08);
    h2.rotation.z = sx * -0.45;
    h2.rotation.x = -0.42;
    crimsonHorns.add(h, h2);
  }
  crimsonHorns.visible = false;
  headGroup.add(crimsonHorns);

  const abyssCrown = new THREE.Group();
  // Iconic towering royal Xenomorph Queen flared bone crest shield!
  const crestShield = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 1.38), carapaceMat);
  crestShield.position.set(0, 0.25, -0.58);
  crestShield.rotation.x = 0.22;
  abyssCrown.add(crestShield);
  for (let i = -3; i <= 3; i++) {
    const crownHorn = new THREE.Mesh(
      new THREE.ConeGeometry(0.038, 0.58 + (3 - Math.abs(i)) * 0.14, 5),
      i % 2 === 0 ? boneMat : razorMat,
    );
    crownHorn.position.set(i * 0.115, 0.38, -1.08 + Math.abs(i) * 0.08);
    crownHorn.rotation.x = -1.08;
    crownHorn.rotation.z = -i * 0.12;
    abyssCrown.add(crownHorn);
  }
  abyssCrown.visible = false;
  headGroup.add(abyssCrown);

  // Subtle glowing inner thoracic bio-core (invisible on Tier 1 Stalker, haunting acid/molten/void glow on Tiers 2–4!)
  const speciesGlowMat = new THREE.MeshBasicMaterial({
    color: 0x4a2018,
    transparent: true,
    opacity: 0.0,
  });
  const bioCore = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), speciesGlowMat);
  bioCore.scale.set(1.15, 2.2, 0.85);
  bioCore.position.set(0, 0.72, 0.16);
  torso.add(bioCore);
  for (const sx of [-1, 1]) {
    const ventGlow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.05), speciesGlowMat);
    ventGlow.position.set(sx * 0.16, 0.86, 0.02);
    ventGlow.rotation.z = sx * -0.25;
    torso.add(ventGlow);
  }

  neck.add(headGroup);
  torso.add(neck);

  // ================= 4. SKELETAL ARMS, ELBOW SPURS & 4-FINGERED SCYTHE CLAWS =================
  const makeArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.36, 0.9, 0.16);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.048, 0.72, 10), carapaceMat);
    upper.position.y = -0.36;
    upper.castShadow = true;

    // Prominent backward-pointing biomechanical elbow blade spur (exact Photo 2 detail!)
    const elbowSpike = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.32, 6), boneMat);
    elbowSpike.position.set(0, -0.68, -0.14);
    elbowSpike.rotation.x = -0.92;
    shoulder.add(upper, elbowSpike);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.7, 0);

    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.036, 0.68, 10), carapaceMat);
    fore.position.y = -0.34;
    fore.castShadow = true;
    elbow.add(fore);

    // Skeletal elongated palm & 4 spider-like articulated scythe talons fanning wide!
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.12, 0.046), boneMat);
    palm.position.set(0, -0.71, 0.025);
    elbow.add(palm);

    for (let c = 0; c < 4; c++) {
      const spread = (c - 1.5) * 0.034;
      const fingerGroup = new THREE.Group();
      fingerGroup.position.set(spread, -0.74, 0.04);
      fingerGroup.rotation.z = spread * 3.4;

      const knuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.011, 0.16, 5), boneMat);
      knuckle.position.set(0, -0.075, 0.03);
      knuckle.rotation.x = -0.35;
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.36, 5), razorMat);
      claw.position.set(0, -0.22, 0.11);
      claw.rotation.x = Math.PI + 0.56;
      fingerGroup.add(knuckle, claw);
      elbow.add(fingerGroup);
    }

    shoulder.add(elbow);
    return { shoulder, elbow };
  };
  const lArm = makeArm(-1);
  const rArm = makeArm(1);
  torso.add(lArm.shoulder, rArm.shoulder);

  // ================= 5. CROUCHING DIGITIGRADE PREDATOR LEGS =================
  const makeLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.22, 1.38, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.068, 0.82, 10), carapaceMat);
    thigh.position.set(0, -0.38, 0.11);
    thigh.rotation.x = -0.38;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.72, 0.26);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.042, 0.82, 10), carapaceMat);
    shin.position.set(0, -0.38, -0.18);
    shin.rotation.x = 0.44;
    shin.castShadow = true;
    knee.add(shin);

    // Knee cap bone spur
    const kneeCap = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 6), boneMat);
    kneeCap.position.set(0, 0.02, 0.06);
    kneeCap.rotation.x = 0.72;
    knee.add(kneeCap);

    // Rear-angled clawed talon foot
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.08, 0.44), boneMat);
    foot.position.set(0, -0.74, -0.14);
    for (const tx of [-0.048, 0, 0.048]) {
      const talon = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.22, 5), razorMat);
      talon.position.set(tx, -0.75, 0.12);
      talon.rotation.x = Math.PI / 2;
      knee.add(talon);
    }
    knee.add(foot);
    hip.add(knee);
    return { hip, knee };
  };
  const lLeg = makeLeg(-1);
  const rLeg = makeLeg(1);
  bodyRoot.add(lLeg.hip, rLeg.hip);

  // ================= 6. 11-SEGMENT SERRATED SCORPION-WHIP BLADED TAIL =================
  const tailSegments: THREE.Group[] = [];
  let tailParent: THREE.Object3D = pelvis;
  for (let i = 0; i < 11; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? 0.04 : 0, i === 0 ? -0.18 : -0.3);
    const r0 = Math.max(0.017, 0.082 - i * 0.0062);
    const r1 = Math.max(0.011, 0.072 - i * 0.0062);
    const bone = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 0.32, 8), carapaceMat);
    bone.rotation.x = Math.PI / 2;
    bone.position.z = -0.15;
    bone.castShadow = true;
    seg.add(bone);

    // Jagged serrated dorsal tail vertebrae spikes (Photo 2!)
    if (i < 9) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.145, 4), boneMat);
      fin.position.set(0, r0 + 0.045, -0.14);
      fin.rotation.x = -0.42;
      seg.add(fin);
    }
    // Giant wicked razor harpoon blade at tail tip!
    if (i === 10) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.72, 4), razorMat);
      blade.rotation.x = -Math.PI / 2;
      blade.scale.set(0.24, 1, 1);
      blade.position.z = -0.54;
      seg.add(blade);
    }
    tailParent.add(seg);
    tailSegments.push(seg);
    tailParent = seg;
  }

  // Towering 2.9m Nightmare Scale!
  group.scale.setScalar(1.16);

  // ================= 7. CREEPY UNNERVING PREDATOR HORROR ANIMATION =================
  let walkPhase = 0;
  const updateAnimation = (dt: number, elapsed: number, state: AlienState, speed: number): void => {
    const hunting = state === 'HUNTING';
    const retreating = state === 'RETREATING';
    const stalking = state === 'STALKING' || state === 'INVESTIGATING';
    walkPhase += dt * Math.max(0.85, speed * (hunting ? 2.25 : 1.3));
    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);

    // Grounded low-slung crouching predator posture — clawed feet stay flush on deck (y = 0)!
    bodyRoot.position.y = hunting
      ? 0.08 + Math.abs(s) * 0.06
      : stalking
        ? 0.12 + Math.abs(s) * 0.028
        : 0.1;
    torso.rotation.x = hunting ? 0.68 : retreating ? 0.66 : 0.4;
    neck.rotation.x = hunting ? -0.48 : -0.26;

    // Eerie slow ribcage breathing heave
    const breathe = 1 + Math.sin(elapsed * (hunting ? 6.2 : 1.85)) * 0.045;
    ribGroup.scale.set(breathe, 1, breathe);

    // Heavy prowling digitigrade strides
    const legAmp = speed > 0.15 ? (hunting ? 0.72 : 0.4) : 0.02;
    lLeg.hip.rotation.x = s * legAmp;
    rLeg.hip.rotation.x = -s * legAmp;
    lLeg.knee.rotation.x = Math.max(0, -s * legAmp * 0.78);
    rLeg.knee.rotation.x = Math.max(0, s * legAmp * 0.78);

    // Unsettling outstretched twitching scythe claws
    const clawTwitch = Math.sin(elapsed * (hunting ? 15 : 3.2)) * (hunting ? 0.08 : 0.025);
    lArm.shoulder.rotation.x = (hunting ? -1.18 + s * 0.32 : -0.74 - s * 0.14) + clawTwitch;
    rArm.shoulder.rotation.x = (hunting ? -1.18 - s * 0.32 : -0.74 + s * 0.14) - clawTwitch;
    lArm.elbow.rotation.x = hunting ? -0.32 : -0.82;
    rArm.elbow.rotation.x = hunting ? -0.32 : -0.82;

    // Creepy insectoid micro-twitch head snaps while stalking/hunting!
    const snap = Math.pow(Math.max(0, Math.sin(elapsed * 2.15)), 14) * 0.24;
    headGroup.rotation.z = stalking ? Math.sin(elapsed * 0.85) * 0.18 + snap : snap * 0.6;
    headGroup.rotation.y = stalking
      ? Math.sin(elapsed * 0.68) * 0.22
      : Math.sin(elapsed * 4.8) * 0.075;

    // Snarling wet jaw opening + violent inner jaw piston lunge!
    jaw.rotation.x = hunting
      ? 0.42 + Math.abs(Math.sin(elapsed * 13)) * 0.14
      : 0.12 + Math.abs(Math.sin(elapsed * 1.35)) * 0.07;
    innerJaw.position.z = hunting
      ? 0.16 + Math.max(0, Math.sin(elapsed * 11)) * 0.28
      : 0.04;
    eyeGlowMat.opacity = hunting ? Math.min(0.9, baseGlowOpacity + 0.22) : baseGlowOpacity;
    speciesGlowMat.opacity = baseGlowOpacity > 0.25 ? (hunting ? Math.min(0.95, baseGlowOpacity + 0.16) : baseGlowOpacity * 0.72) * (0.85 + Math.sin(elapsed * 5.2) * 0.15) : 0;

    // Dripping saliva elongates subtly with jaw opening
    for (let i = 0; i < salivaStrands.length; i++) {
      salivaStrands[i].scale.y = 0.85 + Math.sin(elapsed * 3.1 + i * 1.4) * 0.25;
    }

    // Coiled serrated scorpion whip tail curving menacingly high over back!
    for (let i = 0; i < tailSegments.length; i++) {
      const seg = tailSegments[i];
      const sway = Math.sin(elapsed * (hunting ? 6.8 : 2.2) - i * 0.48);
      const arch = i < 4 ? 0.2 : i < 8 ? 0.08 : -0.18;
      seg.rotation.x = arch + c * 0.025;
      seg.rotation.y = sway * (0.095 + i * 0.032);
    }
  };

  let baseGlowOpacity = 0.14;
  const applySpecies = (spec: AlienSpeciesSpec): void => {
    carapaceMat.color.setHex(spec.carapaceHex);
    boneMat.color.setHex(spec.boneHex);
    domeMat.color.setHex(spec.domeHex);
    razorMat.color.setHex(spec.razorHex);
    eyeGlowMat.color.setHex(spec.glowHex);
    speciesGlowMat.color.setHex(spec.glowHex);
    baseGlowOpacity = spec.glowOpacity;
    eyeGlowMat.opacity = spec.glowOpacity;
    speciesGlowMat.opacity = spec.tier === 1 ? 0 : spec.glowOpacity * 0.75;
    group.scale.setScalar(spec.scale);
    venomSpikes.visible = spec.crownStyle === 1;
    crimsonHorns.visible = spec.crownStyle === 2;
    abyssCrown.visible = spec.crownStyle === 3;
  };

  return {
    group,
    bodyRoot,
    torso,
    neck,
    headGroup,
    jaw,
    innerJaw,
    leftArm: lArm.shoulder,
    rightArm: rArm.shoulder,
    leftForearm: lArm.elbow,
    rightForearm: rArm.elbow,
    leftLeg: lLeg.hip,
    rightLeg: rLeg.hip,
    leftShin: lLeg.knee,
    rightShin: rLeg.knee,
    tailSegments,
    eyeGlowMat,
    applySpecies,
    updateAnimation,
  };
}
