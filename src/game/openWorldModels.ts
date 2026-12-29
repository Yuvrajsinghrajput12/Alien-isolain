import * as THREE from 'three';
import type { ProceduralTextures } from './textures';
import type { BossTier, ColliderBox, VehicleKind } from './types';
import type { ZombieActor } from './models';

export interface BossTierSpec {
  tier: BossTier;
  name: string;
  hindiName: string;
  hp: number;
  speed: number;
  damage: number;
  slamDamage: number;
  slamRadius: number;
  slamCooldown: number;
  acidCount: number; // 0 = no acid, >0 = volley count
  acidCooldown: number;
  leiReward: number;
  scoreReward: number;
  scale: number;
  bodyColor: number;
  armorColor: number;
  accentColor: number;
  eyeColor: number;
  bannerColor: number;
  weaponType: 'greataxe' | 'warhammer' | 'twin_scythe' | 'flamesword' | 'halberd';
}

export const BOSS_TIERS: Record<BossTier, BossTierSpec> = {
  1: {
    tier: 1,
    name: 'Forest Warden',
    hindiName: 'फॉरेस्ट वार्डन (10K)',
    hp: 10000,
    speed: 4.1,
    damage: 24,
    slamDamage: 22,
    slamRadius: 9,
    slamCooldown: 4.8,
    acidCount: 0,
    acidCooldown: 99,
    leiReward: 2500,
    scoreReward: 3000,
    scale: 1.65,
    bodyColor: 0x3a4a33,
    armorColor: 0x2b3033,
    accentColor: 0x6b8f4c,
    eyeColor: 0xffc83b,
    bannerColor: 0x355e3b,
    weaponType: 'greataxe',
  },
  2: {
    tier: 2,
    name: 'Iron Juggernaut',
    hindiName: 'आयरन जगरनॉट (20K)',
    hp: 20000,
    speed: 3.7,
    damage: 32,
    slamDamage: 30,
    slamRadius: 11,
    slamCooldown: 4.4,
    acidCount: 0,
    acidCooldown: 99,
    leiReward: 4200,
    scoreReward: 5500,
    scale: 1.85,
    bodyColor: 0x3c3d42,
    armorColor: 0x5c462f,
    accentColor: 0xd99b38,
    eyeColor: 0xff8c2b,
    bannerColor: 0x8a5a19,
    weaponType: 'warhammer',
  },
  3: {
    tier: 3,
    name: 'Plague Archon',
    hindiName: 'प्लेग आर्कन (30K)',
    hp: 30000,
    speed: 4.4,
    damage: 30,
    slamDamage: 28,
    slamRadius: 11.5,
    slamCooldown: 4.2,
    acidCount: 3,
    acidCooldown: 3.4,
    leiReward: 6500,
    scoreReward: 8500,
    scale: 1.95,
    bodyColor: 0x284736,
    armorColor: 0x1a2621,
    accentColor: 0x5eff3b,
    eyeColor: 0x7dff5a,
    bannerColor: 0x236932,
    weaponType: 'twin_scythe',
  },
  4: {
    tier: 4,
    name: 'Crimson Dreadlord',
    hindiName: 'क्रिमसन ड्रेडलॉर्ड (40K)',
    hp: 40000,
    speed: 4.7,
    damage: 40,
    slamDamage: 36,
    slamRadius: 13,
    slamCooldown: 3.9,
    acidCount: 4,
    acidCooldown: 3.8,
    leiReward: 9000,
    scoreReward: 12000,
    scale: 2.1,
    bodyColor: 0x3d1c1c,
    armorColor: 0x21191a,
    accentColor: 0xff3b2f,
    eyeColor: 0xff2222,
    bannerColor: 0x7d1414,
    weaponType: 'flamesword',
  },
  5: {
    tier: 5,
    name: 'Abyssal Sovereign',
    hindiName: 'एबिसल सॉवरेन (50K)',
    hp: 50000,
    speed: 5.0,
    damage: 46,
    slamDamage: 42,
    slamRadius: 14.5,
    slamCooldown: 3.5,
    acidCount: 5,
    acidCooldown: 3.2,
    leiReward: 13500,
    scoreReward: 18000,
    scale: 2.28,
    bodyColor: 0x1d1624,
    armorColor: 0x121218,
    accentColor: 0xffc83b,
    eyeColor: 0xff4df0,
    bannerColor: 0x3f1b52,
    weaponType: 'halberd',
  },
};

export interface VehicleSpec {
  kind: VehicleKind;
  name: string;
  maxSpeed: number; // m/s
  boostSpeed: number;
  accel: number;
  brake: number;
  turnRate: number;
  ramDamageMult: number;
  length: number;
  width: number;
  camDist: number;
  camHeight: number;
}

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  lamborghini: {
    kind: 'lamborghini',
    name: 'Lamborghini Aventador SVJ',
    maxSpeed: 68, // ~258 km/h!
    boostSpeed: 98, // ~372 km/h NITRO!
    accel: 46,
    brake: 52,
    turnRate: 2.75,
    ramDamageMult: 1.65,
    length: 4.9,
    width: 2.24,
    camDist: 7.4,
    camHeight: 2.55,
  },
  offroad: {
    kind: 'offroad',
    name: 'Off-Road Monster 4x4',
    maxSpeed: 48,
    boostSpeed: 70,
    accel: 32,
    brake: 38,
    turnRate: 2.35,
    ramDamageMult: 2.6,
    length: 5.1,
    width: 2.52,
    camDist: 8.9,
    camHeight: 3.7,
  },
  hyper: {
    kind: 'hyper',
    name: 'Apex Hypercar V12',
    maxSpeed: 58, // ~220 km/h!
    boostSpeed: 84, // ~320 km/h NITRO!
    accel: 38,
    brake: 44,
    turnRate: 2.55,
    ramDamageMult: 1.45,
    length: 4.85,
    width: 2.18,
    camDist: 7.4,
    camHeight: 2.65,
  },
  muscle: {
    kind: 'muscle',
    name: 'GT V8 Interceptor',
    maxSpeed: 50,
    boostSpeed: 74,
    accel: 32,
    brake: 38,
    turnRate: 2.45,
    ramDamageMult: 1.35,
    length: 4.6,
    width: 2.1,
    camDist: 7.4,
    camHeight: 2.85,
  },
  suv: {
    kind: 'suv',
    name: 'Armored Tactical SUV',
    maxSpeed: 38,
    boostSpeed: 56,
    accel: 24,
    brake: 32,
    turnRate: 2.1,
    ramDamageMult: 2.0,
    length: 4.9,
    width: 2.35,
    camDist: 8.4,
    camHeight: 3.4,
  },
  raider: {
    kind: 'raider',
    name: 'Dune Raider Buggy',
    maxSpeed: 44,
    boostSpeed: 64,
    accel: 34,
    brake: 36,
    turnRate: 2.85,
    ramDamageMult: 1.45,
    length: 4.2,
    width: 2.2,
    camDist: 7.2,
    camHeight: 2.8,
  },
};

export interface CarActor {
  id: number;
  kind: VehicleKind;
  name: string;
  group: THREE.Group;
  wheelMeshes: THREE.Mesh[];
  frontSteerPivots: THREE.Group[];
  headlightLeft: THREE.SpotLight | null;
  boostFlameLeft: THREE.Mesh;
  boostFlameRight: THREE.Mesh;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  steerAngle: number;
  boost: number; // 0..100
  ramCooldown: number;
  chunkKey: string; // 'static' for spawn starter cars
}

export function buildCarModel(
  kind: VehicleKind,
  bodyColorHex: number,
  attachLight = false,
): Omit<CarActor, 'id' | 'x' | 'z' | 'yaw' | 'speed' | 'steerAngle' | 'boost' | 'ramCooldown' | 'chunkKey'> {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColorHex,
    roughness: kind === 'hyper' ? 0.14 : kind === 'muscle' ? 0.22 : 0.42,
    metalness: kind === 'hyper' ? 0.92 : kind === 'muscle' ? 0.8 : 0.48,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d21,
    roughness: 0.72,
    metalness: 0.35,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x162430,
    roughness: 0.08,
    metalness: 0.85,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x141416,
    roughness: 0.94,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xc8ccd4,
    roughness: 0.22,
    metalness: 0.92,
  });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff4c4 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff922b, transparent: true, opacity: 0.9 });

  const wheelMeshes: THREE.Mesh[] = [];
  const frontSteerPivots: THREE.Group[] = [];

  const isSuv = kind === 'suv';
  const isOffroad = kind === 'offroad';
  const isLambo = kind === 'lamborghini';
  const isRaider = kind === 'raider';
  const bodyW = isOffroad ? 2.34 : isSuv ? 2.15 : isLambo ? 2.12 : isRaider ? 1.95 : 1.98;
  const bodyL = isOffroad ? 4.95 : isSuv ? 4.75 : isLambo ? 4.82 : isRaider ? 4.0 : 4.55;
  const wheelR = isOffroad ? 0.68 : isSuv ? 0.5 : isRaider ? 0.48 : isLambo ? 0.38 : 0.4;
  const wheelW = isOffroad ? 0.48 : isSuv ? 0.36 : isRaider ? 0.38 : isLambo ? 0.34 : 0.3;
  const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(wheelR * 0.56, wheelR * 0.56, wheelW + 0.04, 10);
  rimGeo.rotateZ(Math.PI / 2);

  // Chassis base
  const chassisH = isOffroad ? 0.78 : isSuv ? 0.72 : isLambo ? 0.42 : isRaider ? 0.46 : 0.52;
  const chassisY = wheelR + chassisH * 0.5 - (isOffroad ? -0.14 : 0.05);
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(bodyW, chassisH, bodyL), bodyMat);
  chassis.position.y = chassisY;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // Sculpted hood / front bumper
  const hood = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.92, isSuv ? 0.16 : 0.14, bodyL * 0.32),
    bodyMat,
  );
  hood.position.set(0, chassisY + chassisH * 0.5 + 0.04, -bodyL * 0.28);
  group.add(hood);

  // Cabin / Roof
  const cabH = isSuv ? 0.78 : isRaider ? 0.66 : 0.52;
  const cabL = isSuv ? bodyL * 0.66 : isRaider ? bodyL * 0.48 : bodyL * 0.46;
  const cabZ = isSuv ? 0.32 : isRaider ? 0.18 : 0.28;
  if (!isRaider) {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.88, cabH, cabL), glassMat);
    cabin.position.set(0, chassisY + chassisH * 0.5 + cabH * 0.46, cabZ);
    cabin.castShadow = true;
    group.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.84, 0.12, cabL * 0.86), bodyMat);
    roof.position.set(0, chassisY + chassisH * 0.5 + cabH * 0.94, cabZ);
    group.add(roof);
  } else {
    // Open tactical rollcage for Dune Raider
    const barGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.88, 6);
    for (const sx of [-1, 1]) {
      const fPost = new THREE.Mesh(barGeo, trimMat);
      fPost.position.set(sx * (bodyW * 0.38), chassisY + 0.58, -0.58);
      fPost.rotation.x = 0.24;
      group.add(fPost);

      const rPost = new THREE.Mesh(barGeo, trimMat);
      rPost.position.set(sx * (bodyW * 0.38), chassisY + 0.58, 0.92);
      rPost.rotation.x = -0.22;
      group.add(rPost);

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.5), trimMat);
      topBar.position.set(sx * (bodyW * 0.38), chassisY + 0.96, 0.18);
      group.add(topBar);
    }
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.82, 0.08, 0.08), trimMat);
    crossBar.position.set(0, chassisY + 0.96, 0.18);
    group.add(crossBar);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.78, 0.44, 0.08), glassMat);
    windshield.position.set(0, chassisY + 0.54, -0.68);
    windshield.rotation.x = 0.35;
    group.add(windshield);
  }

  // Distinct Silhouette Accents
  if (kind === 'lamborghini') {
    // Lamborghini Aventador SVJ: ultra-low wedge nose, scissor vents, Y-bar accents, carbon GT wing & neon glow!
    const wedgeNose = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.96, 0.22, 1.35), bodyMat);
    wedgeNose.position.set(0, chassisY + 0.08, -bodyL * 0.42);
    wedgeNose.rotation.x = 0.22;
    group.add(wedgeNose);

    const splitter = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 1.1, 0.06, 0.52), trimMat);
    splitter.position.set(0, wheelR - 0.14, -bodyL * 0.52);
    group.add(splitter);

    // Side air intakes
    for (const sx of [-1, 1]) {
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 1.15), trimMat);
      intake.position.set(sx * (bodyW * 0.52), chassisY + 0.08, 0.15);
      group.add(intake);
    }

    // Rear SVJ Carbon Wing
    const wing = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 1.16, 0.08, 0.5), trimMat);
    wing.position.set(0, chassisY + chassisH * 0.5 + 0.58, bodyL * 0.44);
    group.add(wing);
    for (const sx of [-0.72, 0.72]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.58, 0.22), trimMat);
      strut.position.set(sx, chassisY + chassisH * 0.5 + 0.28, bodyL * 0.44);
      group.add(strut);
    }
    const underGlow = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW * 0.92, 0.05, bodyL * 0.82),
      new THREE.MeshBasicMaterial({ color: bodyColorHex }),
    );
    underGlow.position.set(0, 0.12, 0);
    group.add(underGlow);
  } else if (kind === 'offroad') {
    // Monster Off-Road 4x4: lifted bullbar, amber roof lightbar, snorkel, roll cage bars & spare rear tire
    const bull = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 1.04, 0.62, 0.3), trimMat);
    bull.position.set(0, chassisY + 0.06, -bodyL * 0.5 - 0.16);
    group.add(bull);
    const roofBar = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW * 0.86, 0.16, 0.2),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
    );
    roofBar.position.set(0, chassisY + chassisH * 0.5 + cabH + 0.16, -0.58);
    group.add(roofBar);
    const snorkel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.05, 8), trimMat);
    snorkel.position.set(bodyW * 0.52, chassisY + 0.52, -0.78);
    group.add(snorkel);
    const spare = new THREE.Mesh(wheelGeo, tireMat);
    spare.rotation.y = Math.PI / 2;
    spare.position.set(0, chassisY + 0.35, bodyL * 0.5 + 0.18);
    group.add(spare);
  } else if (kind === 'hyper') {
    // Exotic low-slung carbon splitter, glowing blade accent & massive swan-neck GT wing!
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 1.06, 0.06, 0.42), trimMat);
    splitter.position.set(0, wheelR - 0.12, -bodyL * 0.5 - 0.1);
    group.add(splitter);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 1.12, 0.08, 0.46), trimMat);
    wing.position.set(0, chassisY + chassisH * 0.5 + 0.52, bodyL * 0.44);
    group.add(wing);
    for (const sx of [-0.66, 0.66]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.52, 0.18), trimMat);
      strut.position.set(sx, chassisY + chassisH * 0.5 + 0.26, bodyL * 0.44);
      group.add(strut);
    }
    const underGlow = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW * 0.86, 0.04, bodyL * 0.76),
      new THREE.MeshBasicMaterial({ color: bodyColorHex === 0x111827 ? 0x38bdf8 : bodyColorHex }),
    );
    underGlow.position.set(0, 0.14, 0);
    group.add(underGlow);
    // Bulletproof reinforced tinted windshield frame
    const shieldFrame = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.9, 0.06, cabL * 0.9), rimMat);
    shieldFrame.position.set(0, chassisY + chassisH * 0.5 + cabH + 0.02, cabZ);
    group.add(shieldFrame);
  } else if (kind === 'muscle') {
    // Racing stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, bodyL * 0.96), trimMat);
    stripe.position.set(0, chassisY + chassisH * 0.5 + 0.08, 0);
    group.add(stripe);
    // Supercharger hood scoop
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.88), trimMat);
    scoop.position.set(0, chassisY + chassisH * 0.5 + 0.18, -bodyL * 0.28);
    group.add(scoop);
    // Rear GT wing spoiler
    const wing = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 1.02, 0.08, 0.38), trimMat);
    wing.position.set(0, chassisY + chassisH * 0.5 + 0.42, bodyL * 0.44);
    group.add(wing);
    for (const sx of [-0.62, 0.62]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.16), trimMat);
      strut.position.set(sx, chassisY + chassisH * 0.5 + 0.2, bodyL * 0.44);
      group.add(strut);
    }
  } else if (kind === 'suv') {
    // Heavy steel bullbar on front
    const bull = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.98, 0.52, 0.22), trimMat);
    bull.position.set(0, chassisY, -bodyL * 0.5 - 0.12);
    group.add(bull);
    // Roof rack + spare gear
    const rack = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.72, 0.14, 1.85), trimMat);
    rack.position.set(0, chassisY + chassisH * 0.5 + cabH + 0.08, 0.3);
    group.add(rack);
    // Mounted turret light bar
    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.16), headMat);
    lightBar.position.set(0, chassisY + chassisH * 0.5 + cabH + 0.16, -0.52);
    group.add(lightBar);
  } else {
    // Heavy front bash bar + rear spare wheel
    const bash = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.85, 0.28, 0.28), trimMat);
    bash.position.set(0, chassisY + 0.05, -bodyL * 0.5 - 0.12);
    group.add(bash);
    const spare = new THREE.Mesh(wheelGeo, tireMat);
    spare.rotation.y = Math.PI / 2;
    spare.position.set(0, chassisY + 0.32, bodyL * 0.5 + 0.08);
    group.add(spare);
  }

  // Headlights & Taillights
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.1), headMat);
    hl.position.set(sx * (bodyW * 0.32), chassisY + 0.06, -bodyL * 0.5 - 0.02);
    group.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.1), tailMat);
    tl.position.set(sx * (bodyW * 0.32), chassisY + 0.08, bodyL * 0.5 + 0.02);
    group.add(tl);
  }

  // Dual exhaust pipes + Nitro boost flame cones
  const exGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.28, 8);
  exGeo.rotateX(Math.PI / 2);
  const flameGeo = new THREE.ConeGeometry(0.16, 0.95, 8);
  flameGeo.rotateX(Math.PI / 2);

  const boostFlameLeft = new THREE.Mesh(flameGeo, flameMat);
  boostFlameLeft.position.set(-0.48, chassisY - 0.18, bodyL * 0.5 + 0.55);
  boostFlameLeft.visible = false;
  group.add(boostFlameLeft);

  const boostFlameRight = new THREE.Mesh(flameGeo, flameMat);
  boostFlameRight.position.set(0.48, chassisY - 0.18, bodyL * 0.5 + 0.55);
  boostFlameRight.visible = false;
  group.add(boostFlameRight);

  for (const sx of [-0.48, 0.48]) {
    const pipe = new THREE.Mesh(exGeo, rimMat);
    pipe.position.set(sx, chassisY - 0.18, bodyL * 0.5 + 0.08);
    group.add(pipe);
  }

  // 4 Wheels (front two inside steering pivots)
  const wheelZFront = -bodyL * 0.32;
  const wheelZBack = bodyL * 0.32;
  const wheelX = bodyW * 0.5 + wheelW * 0.22;

  for (const sz of [wheelZFront, wheelZBack]) {
    const isFront = sz === wheelZFront;
    for (const sx of [-1, 1]) {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      wheel.add(rim);
      wheelMeshes.push(wheel);

      if (isFront) {
        const pivot = new THREE.Group();
        pivot.position.set(sx * wheelX, wheelR, sz);
        pivot.add(wheel);
        group.add(pivot);
        frontSteerPivots.push(pivot);
      } else {
        wheel.position.set(sx * wheelX, wheelR, sz);
        group.add(wheel);
      }
    }
  }

  // Headlight spotlight (only enabled while player drives for GPU budget)
  let headlightLeft: THREE.SpotLight | null = null;
  if (attachLight) {
    headlightLeft = new THREE.SpotLight(0xfff1c9, 3.2, 48, 0.65, 0.55, 1.1);
    headlightLeft.position.set(0, chassisY + 0.35, -bodyL * 0.5 - 0.15);
    const target = new THREE.Object3D();
    target.position.set(0, 0.2, -18);
    group.add(target);
    headlightLeft.target = target;
    group.add(headlightLeft);
  }

  // Soft contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(bodyW + 0.8, bodyL + 0.9),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  return {
    kind,
    name: VEHICLE_SPECS[kind].name,
    group,
    wheelMeshes,
    frontSteerPivots,
    headlightLeft,
    boostFlameLeft,
    boostFlameRight,
  };
}

export interface CastleBuildResult {
  group: THREE.Group;
  colliders: ColliderBox[];
  centerX: number;
  centerZ: number;
}

export function buildOpenCastle(
  tex: ProceduralTextures,
  centerX: number,
  centerZ: number,
  tier: BossTier,
): CastleBuildResult {
  const spec = BOSS_TIERS[tier];
  const group = new THREE.Group();
  group.position.set(centerX, 0, centerZ);
  const colliders: ColliderBox[] = [];

  const stoneMat = new THREE.MeshStandardMaterial({
    map: tex.castleStone,
    bumpMap: tex.castleBump,
    bumpScale: 0.12,
    roughness: 0.88,
    metalness: 0.08,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: tex.roofSlate,
    bumpMap: tex.roofBump,
    bumpScale: 0.08,
    roughness: 0.8,
    metalness: 0.12,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    color: spec.bannerColor,
    roughness: 0.82,
    emissive: spec.bannerColor,
    emissiveIntensity: 0.14,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    map: tex.cobbleStone,
    bumpMap: tex.cobbleBump,
    bumpScale: 0.08,
    roughness: 0.9,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x262930,
    roughness: 0.42,
    metalness: 0.85,
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: spec.eyeColor });

  const size = 28; // 28m x 28m open courtyard!
  const half = size / 2;
  const wallH = 7.4;
  const wallT = 1.6;
  const gateW = 7.6; // Wide enough to drive a car straight inside!
  const sideW = (size - gateW) / 2;

  // Courtyard cobblestone floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(size, size), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.06;
  floor.receiveShadow = true;
  group.add(floor);

  const addWallCollider = (lx: number, lz: number, wx: number, wz: number) => {
    colliders.push({
      minX: centerX + lx - wx / 2,
      maxX: centerX + lx + wx / 2,
      minZ: centerZ + lz - wz / 2,
      maxZ: centerZ + lz + wz / 2,
    });
  };

  // Back North wall
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(size, wallH, wallT), stoneMat);
  backWall.position.set(0, wallH / 2, -half);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);
  addWallCollider(0, -half, size, wallT);

  // Side West & East walls
  for (const sx of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, size), stoneMat);
    sw.position.set(sx * half, wallH / 2, 0);
    sw.castShadow = true;
    sw.receiveShadow = true;
    group.add(sw);
    addWallCollider(sx * half, 0, wallT, size);
  }

  // Front South wall split around huge arched Gate opening
  for (const sx of [-1, 1]) {
    const lx = sx * (gateW / 2 + sideW / 2);
    const fw = new THREE.Mesh(new THREE.BoxGeometry(sideW, wallH, wallT), stoneMat);
    fw.position.set(lx, wallH / 2, half);
    fw.castShadow = true;
    fw.receiveShadow = true;
    group.add(fw);
    addWallCollider(lx, half, sideW, wallT);
  }

  // Overhead Gate Arch lintel (high clearance for cars!)
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(gateW + 2.4, 2.2, wallT + 0.5), stoneMat);
  archTop.position.set(0, wallH - 0.5, half);
  archTop.castShadow = true;
  group.add(archTop);

  // Raised iron portcullis teeth under arch
  for (let i = -3; i <= 3; i++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.3, 6), metalMat);
    bar.position.set(i * 1.0, wallH - 1.9, half);
    group.add(bar);
  }

  // 4 Towering Corner Turrets with conical roofs
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const tx = sx * half;
      const tz = sz * half;
      const turretH = 12.8;
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.95, turretH, 12), stoneMat);
      turret.position.set(tx, turretH / 2, tz);
      turret.castShadow = true;
      turret.receiveShadow = true;
      group.add(turret);

      const cone = new THREE.Mesh(new THREE.ConeGeometry(3.4, 5.4, 12), roofMat);
      cone.position.set(tx, turretH + 2.6, tz);
      cone.castShadow = true;
      group.add(cone);

      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.14, 2.4, 6), metalMat);
      spire.position.set(tx, turretH + 6.0, tz);
      group.add(spire);
    }
  }

  // Grand Central Keep Tower rising behind the north wall (epic distant landmark!)
  const keep = new THREE.Mesh(new THREE.BoxGeometry(10.5, 19, 6.5), stoneMat);
  keep.position.set(0, 9.5, -half - 3.6);
  keep.castShadow = true;
  group.add(keep);
  const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 6.5, 4), roofMat);
  keepRoof.position.set(0, 22.1, -half - 3.6);
  keepRoof.rotation.y = Math.PI / 4;
  group.add(keepRoof);

  // Towering Tier Banners at Gate
  for (const sx of [-1, 1]) {
    const banner = new THREE.Mesh(new THREE.BoxGeometry(1.3, 4.2, 0.12), bannerMat);
    banner.position.set(sx * (gateW / 2 + 1.4), wallH - 2.6, half + wallT * 0.56);
    group.add(banner);

    // Gate Brazier fire bowls
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 1.5, 8), metalMat);
    stand.position.set(sx * (gateW / 2 + 0.9), 0.75, half + 1.6);
    group.add(stand);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), flameMat);
    orb.position.set(sx * (gateW / 2 + 0.9), 1.85, half + 1.6);
    group.add(orb);
  }

  // Tall glowing sky-beacon pennant above keep so players can spot Castles across the infinite world!
  const beaconMat = new THREE.MeshBasicMaterial({
    color: spec.accentColor,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const skyBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.9, 65, 8, 1, true), beaconMat);
  skyBeacon.position.set(0, 42, -half - 3.6);
  group.add(skyBeacon);

  return { group, colliders, centerX, centerZ };
}

export interface SuperBossActor extends ZombieActor {
  bossTier: BossTier;
  acidCount: number;
  acidCooldownBase: number;
  slamDamage: number;
  slamRadius: number;
  slamCooldownBase: number;
  scoreReward: number;
}

export function buildSuperBossActor(
  id: number,
  tier: BossTier,
  x: number,
  z: number,
): SuperBossActor {
  const spec = BOSS_TIERS[tier];
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const s = spec.scale;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: spec.bodyColor,
    roughness: 0.62,
    metalness: 0.25,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: spec.armorColor,
    roughness: 0.36,
    metalness: 0.82,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    emissive: spec.accentColor,
    emissiveIntensity: 0.7,
    roughness: 0.3,
    metalness: 0.5,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: spec.eyeColor });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x3b4048,
    roughness: 0.28,
    metalness: 0.9,
  });

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.28 * s, 0.92 * s, 0);
  const lLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32 * s, 0.95 * s, 0.34 * s), armorMat);
  lLegMesh.position.y = -0.45 * s;
  lLegMesh.castShadow = true;
  leftLeg.add(lLegMesh);
  group.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.28 * s, 0.92 * s, 0);
  const rLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32 * s, 0.95 * s, 0.34 * s), armorMat);
  rLegMesh.position.y = -0.45 * s;
  rLegMesh.castShadow = true;
  rightLeg.add(rLegMesh);
  group.add(rightLeg);

  // Massive Torso + Chest Rune Core
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95 * s, 1.05 * s, 0.58 * s), bodyMat);
  torso.position.y = 1.44 * s;
  torso.castShadow = true;
  group.add(torso);

  const breastplate = new THREE.Mesh(new THREE.BoxGeometry(1.02 * s, 0.72 * s, 0.62 * s), armorMat);
  breastplate.position.y = 1.56 * s;
  group.add(breastplate);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.18 * s, 0), accentMat);
  core.position.set(0, 1.58 * s, 0.34 * s);
  group.add(core);

  // Colossal spiked pauldrons
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.45 * s, 0.36 * s, 0.56 * s), armorMat);
    p.position.set(sx * 0.64 * s, 1.92 * s, 0);
    p.rotation.z = -sx * 0.25;
    group.add(p);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08 * s, 0.38 * s, 5), accentMat);
    spike.position.set(sx * 0.72 * s, 2.22 * s, 0);
    spike.rotation.z = -sx * 0.3;
    group.add(spike);
  }

  // Head + Horns / Crown
  const head = new THREE.Group();
  head.position.set(0, 2.18 * s, 0.04 * s);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.48 * s, 0.5 * s, 0.48 * s), bodyMat);
  skull.castShadow = true;
  head.add(skull);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.52 * s, 0.14 * s, 0.5 * s), armorMat);
  visor.position.y = 0.06 * s;
  head.add(visor);

  for (const sx of [-0.12, 0.12]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055 * s, 8, 8), eyeMat);
    eye.position.set(sx * s, 0.05 * s, 0.25 * s);
    head.add(eye);
  }

  if (tier >= 4) {
    // Dreadlord / Sovereign crown + sweeping horns
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09 * s, 0.62 * s, 6), accentMat);
      horn.position.set(sx * 0.28 * s, 0.42 * s, 0);
      horn.rotation.z = -sx * 0.55;
      head.add(horn);
    }
    if (tier === 5) {
      const crown = new THREE.Mesh(new THREE.TorusGeometry(0.28 * s, 0.045 * s, 6, 12), accentMat);
      crown.position.y = 0.48 * s;
      crown.rotation.x = Math.PI / 2;
      head.add(crown);
    }
  }
  group.add(head);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.68 * s, 1.82 * s, 0);
  const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.26 * s, 0.92 * s, 0.26 * s), armorMat);
  lArmMesh.position.y = -0.38 * s;
  lArmMesh.castShadow = true;
  leftArm.add(lArmMesh);
  group.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.68 * s, 1.82 * s, 0);
  const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.26 * s, 0.92 * s, 0.26 * s), armorMat);
  rArmMesh.position.y = -0.38 * s;
  rArmMesh.castShadow = true;
  rightArm.add(rArmMesh);

  // Unique colossal boss weapon!
  const wep = new THREE.Group();
  wep.position.set(0, -0.78 * s, 0.24 * s);
  if (spec.weaponType === 'greataxe') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.05 * s, 2.2 * s, 7), armorMat);
    shaft.rotation.x = Math.PI / 2.2;
    shaft.position.z = 0.55 * s;
    wep.add(shaft);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.85 * s, 0.58 * s), bladeMat);
    blade.position.set(0, 0.22 * s, 1.45 * s);
    wep.add(blade);
  } else if (spec.weaponType === 'warhammer') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * s, 0.055 * s, 2.1 * s, 7), armorMat);
    shaft.rotation.x = Math.PI / 2.2;
    shaft.position.z = 0.55 * s;
    wep.add(shaft);
    const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.56 * s, 0.42 * s, 0.42 * s), accentMat);
    hammerHead.position.set(0, 0.2 * s, 1.45 * s);
    wep.add(hammerHead);
  } else if (spec.weaponType === 'twin_scythe') {
    for (const grp of [wep, leftArm]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07 * s, 0.24 * s, 1.55 * s), accentMat);
      blade.position.set(0, grp === leftArm ? -0.78 * s : 0.1 * s, grp === leftArm ? 0.65 * s : 0.8 * s);
      grp.add(blade);
    }
  } else if (spec.weaponType === 'flamesword') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12 * s, 0.24 * s, 2.35 * s), accentMat);
    blade.position.set(0, 0.05 * s, 1.15 * s);
    wep.add(blade);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.68 * s, 0.12 * s, 0.16 * s), armorMat);
    guard.position.set(0, 0.05 * s, 0.12 * s);
    wep.add(guard);
  } else {
    // Sovereign Halberd
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.05 * s, 2.8 * s, 8), accentMat);
    pole.rotation.x = Math.PI / 2.15;
    pole.position.z = 0.8 * s;
    wep.add(pole);
    const spear = new THREE.Mesh(new THREE.ConeGeometry(0.18 * s, 0.95 * s, 6), bladeMat);
    spear.rotation.x = Math.PI / 2.15;
    spear.position.set(0, 0.15 * s, 2.1 * s);
    wep.add(spear);
  }
  rightArm.add(wep);
  group.add(rightArm);

  // Hitbox tag metadata for raycasting
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.userData.zombieId = id;
      obj.userData.isHead = obj === skull || obj === visor;
    }
  });

  // Ground aura ring beneath boss so player sees slam threat & boss tier!
  const aura = new THREE.Mesh(
    new THREE.RingGeometry(1.1 * s, 1.38 * s, 24),
    new THREE.MeshBasicMaterial({
      color: spec.accentColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.09;
  group.add(aura);

  return {
    id,
    kind: 'boss',
    bossTier: tier,
    displayName: `${spec.name} · ${spec.hindiName}`,
    group,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    head,
    bodyMat,
    hp: spec.hp,
    maxHp: spec.hp,
    speed: spec.speed,
    damage: spec.damage,
    attackCooldown: 1.0,
    attackTimer: 0,
    rangedCooldown: spec.acidCount > 0 ? spec.acidCooldown : 999,
    slamCooldown: spec.slamCooldown,
    phase: Math.random() * Math.PI * 2,
    hitFlash: 0,
    stagger: 0,
    leiReward: spec.leiReward,
    scoreReward: spec.scoreReward,
    acidCount: spec.acidCount,
    acidCooldownBase: spec.acidCooldown,
    slamDamage: spec.slamDamage,
    slamRadius: spec.slamRadius,
    slamCooldownBase: spec.slamCooldown,
    dead: false,
    deathTimer: 0,
    radius: 0.92 * s,
    growlTimer: 2.0,
    homeX: x,
    homeZ: z,
    active: true,
  };
}

export function buildStreetLamp(): THREE.Group {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.45, metalness: 0.78 });
  const bulb = new THREE.MeshBasicMaterial({ color: 0xffe49e });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 5.6, 8), metal);
  pole.position.y = 2.8;
  g.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.12), metal);
  arm.position.set(0.65, 5.5, 0);
  g.add(arm);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.28), bulb);
  head.position.set(1.25, 5.38, 0);
  g.add(head);
  return g;
}

export type SquadRole = 'escort' | 'flanker' | 'roamer' | 'sniper' | 'decoy';

export interface SquadMember {
  id: number;
  name: string;
  role: SquadRole;
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  muzzleFlash: THREE.Mesh;
  flareOrb: THREE.Mesh;
  phase: number;
  fireCooldown: number;
  muzzleTimer: number;
  damage: number;
  range: number;
  roamAngle: number;
  roamTimer: number;
  homeOffsetX: number;
  homeOffsetZ: number;
  decoyActive: boolean;
  decoyTimer: number;
  decoyTargetX: number;
  decoyTargetZ: number;
}

export function buildSquadMember(
  id: number,
  name: string,
  role: SquadRole,
  jacketColor: number,
  accentColor: number,
  damage: number,
  range: number,
  homeOffsetX: number,
  homeOffsetZ: number,
): SquadMember {
  const group = new THREE.Group();
  const jacketMat = new THREE.MeshStandardMaterial({ color: jacketColor, roughness: 0.72, metalness: 0.15 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd4a986, roughness: 0.72 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.55,
    roughness: 0.35,
  });
  const gunMat = new THREE.MeshStandardMaterial({ color: 0x1d2228, metalness: 0.88, roughness: 0.28 });

  const makeLeg = (lx: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.86, 0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.088, 0.86, 8), pantsMat);
    m.position.y = -0.43;
    m.castShadow = true;
    leg.add(m);
    return leg;
  };
  const leftLeg = makeLeg(-0.16);
  const rightLeg = makeLeg(0.16);
  group.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.32), jacketMat);
  torso.position.y = 1.24;
  torso.castShadow = true;
  group.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.42, 0.35), accentMat);
  vest.position.y = 1.3;
  group.add(vest);

  // Human rounded head + hair/helmet
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 10, 10), skinMat);
  head.position.set(0, 1.82, 0);
  head.castShadow = true;
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    jacketMat,
  );
  helmet.position.set(0, 1.85, 0);
  group.add(head, helmet);

  // Right arm & weapon
  const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.56, 7), jacketMat);
  rArm.position.set(0.36, 1.38, 0.16);
  rArm.rotation.x = Math.PI / 2.2;
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.62), gunMat);
  gun.position.set(0.36, 1.38, 0.58);
  group.add(rArm, gun);

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xffdf7a }),
  );
  muzzleFlash.position.set(0.36, 1.38, 0.94);
  muzzleFlash.visible = false;
  group.add(muzzleFlash);

  // Bright red decoy flare orb (lights up when Rohan runs out to attract zombies!)
  const flareOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3b3b }),
  );
  flareOrb.position.set(0, 2.38, 0);
  flareOrb.visible = false;
  group.add(flareOrb);

  // Subtle floating role chevron above head so you recognize allies instantly
  const tag = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), new THREE.MeshBasicMaterial({ color: accentColor }));
  tag.position.set(0, 2.32, 0);
  group.add(tag);

  // Iconic Avengers Hero Gear & Silhouette Customization!
  if (name === 'Iron Man') {
    const reactor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.05, 12),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    reactor.rotation.x = Math.PI / 2;
    reactor.position.set(0, 1.32, 0.19);
    group.add(reactor);
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.07, 0.04),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc }),
    );
    visor.position.set(0, 1.84, 0.17);
    group.add(visor);
  } else if (name === 'Captain America') {
    const shield = new THREE.Group();
    shield.position.set(-0.42, 1.28, 0.18);
    const outer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.38, 0.06, 20),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.72, roughness: 0.24 }),
    );
    outer.rotation.x = Math.PI / 2;
    const mid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.07, 18),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.65, roughness: 0.3 }),
    );
    mid.rotation.x = Math.PI / 2;
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.7, roughness: 0.25 }),
    );
    core.rotation.x = Math.PI / 2;
    shield.add(outer, mid, core);
    group.add(shield);
  } else if (name === 'Thor') {
    const cape = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 1.28, 0.07),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.8 }),
    );
    cape.position.set(0, 1.0, -0.22);
    cape.rotation.x = 0.16;
    group.add(cape);
    const mjolnirHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.18, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.2, emissive: 0x38bdf8, emissiveIntensity: 0.5 }),
    );
    mjolnirHead.position.set(0.36, 1.38, 0.82);
    group.add(mjolnirHead);
  } else if (name === 'Hulk') {
    group.scale.setScalar(1.48);
    pantsMat.color.setHex(0x6b21a8);
    skinMat.color.setHex(0x16a34a);
    helmet.visible = false;
  } else if (name === 'Spider-Man') {
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    for (const sx of [-0.07, 0.07]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.03), eyeMat);
      eye.position.set(sx, 1.84, 0.175);
      eye.rotation.z = sx < 0 ? 0.28 : -0.28;
      group.add(eye);
    }
  }

  return {
    id,
    name,
    role,
    group,
    leftLeg,
    rightLeg,
    muzzleFlash,
    flareOrb,
    phase: Math.random() * 6,
    fireCooldown: 0.4 + Math.random() * 0.4,
    muzzleTimer: 0,
    damage,
    range,
    roamAngle: Math.random() * Math.PI * 2,
    roamTimer: 2 + Math.random() * 3,
    homeOffsetX,
    homeOffsetZ,
    decoyActive: false,
    decoyTimer: 0,
    decoyTargetX: 0,
    decoyTargetZ: 0,
  };
}

