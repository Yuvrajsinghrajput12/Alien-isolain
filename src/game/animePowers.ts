import * as THREE from 'three';
import type { AnimePowerId } from './types';

export interface AnimePowerMeta {
  id: AnimePowerId;
  key: string;
  label: string;
  sublabel: string;
  cooldown: number;
  accent: string;
}

export const ANIME_POWERS: AnimePowerMeta[] = [
  {
    id: 'clones',
    key: 'Z',
    label: 'Shadow Clone',
    sublabel: 'नारुतो क्लोन',
    cooldown: 10,
    accent: '#38bdf8',
  },
  {
    id: 'arise',
    key: 'X',
    label: 'ARISE Army',
    sublabel: 'शैडो आर्मी',
    cooldown: 14,
    accent: '#a855f7',
  },
  {
    id: 'devil',
    key: 'T',
    label: 'Devil Wings',
    sublabel: 'उड़ें · आस्ता',
    cooldown: 22,
    accent: '#ef4444',
  },
  {
    id: 'kamehameha',
    key: 'K',
    label: 'Kamehameha',
    sublabel: 'गोकू बीम',
    cooldown: 8,
    accent: '#22d3ee',
  },
  {
    id: 'shrine',
    key: 'J',
    label: 'Shrine',
    sublabel: 'सुकुना स्लैश',
    cooldown: 12,
    accent: '#dc2626',
  },
  {
    id: 'purple',
    key: 'O',
    label: 'Hollow Purple',
    sublabel: 'गोजो पर्पल',
    cooldown: 10,
    accent: '#c084fc',
  },
  {
    id: 'gear5',
    key: 'I',
    label: 'Gear 5 Slam',
    sublabel: 'लुफ़ी थंडर',
    cooldown: 11,
    accent: '#fbbf24',
  },
];

export interface AnimeAllyActor {
  kind: 'clone' | 'shadow';
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  weaponArm: THREE.Group;
  auraRing: THREE.Mesh;
  life: number;
  maxLife: number;
  speed: number;
  attackCooldown: number;
  phase: number;
  targetOffsetAngle: number;
}

export interface DevilWingsRig {
  root: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  leftHorn: THREE.Mesh;
  rightHorn: THREE.Mesh;
  auraGlow: THREE.PointLight;
}

export interface ActiveBeamVfx {
  group: THREE.Group;
  core: THREE.Mesh;
  outer: THREE.Mesh;
  rings: THREE.Mesh[];
  origin: THREE.Vector3;
  dir: THREE.Vector3;
  life: number;
  maxLife: number;
  didDamage: boolean;
}

export interface ActivePurpleOrb {
  group: THREE.Group;
  ringA: THREE.Mesh;
  ringB: THREE.Mesh;
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  life: number;
  maxLife: number;
  speed: number;
  hitIds: Set<number>;
}

export interface ActiveSlashWave {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  speed: number;
  life: number;
  hitIds: Set<number>;
}

export interface ActiveShrineDomain {
  group: THREE.Group;
  ring: THREE.Mesh;
  slashMeshes: Array<{ mesh: THREE.Mesh; speed: number; radius: number; angle: number; y: number }>;
  center: THREE.Vector3;
  life: number;
  maxLife: number;
  waveIndex: number;
}

export interface ActiveGear5Slam {
  group: THREE.Group;
  fist: THREE.Group;
  shockRing: THREE.Mesh;
  bolts: THREE.Mesh[];
  center: THREE.Vector3;
  life: number;
  maxLife: number;
  slammed: boolean;
}

export interface ActiveShockRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

/**
 * Naruto-style glowing Multi Shadow Clone composite actor.
 */
export function buildShadowClone(): AnimeAllyActor {
  const group = new THREE.Group();

  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.65,
    emissive: 0x3b82f6,
    emissiveIntensity: 0.25,
  });
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x161b26,
    roughness: 0.72,
    metalness: 0.15,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf3c69f,
    roughness: 0.75,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.6,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.35,
  });
  const chakraMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Legs
  const legGeo = new THREE.CylinderGeometry(0.11, 0.095, 0.78, 8);
  const leftLeg = new THREE.Mesh(legGeo, blackMat);
  leftLeg.position.set(-0.14, 0.39, 0);
  const rightLeg = new THREE.Mesh(legGeo, blackMat);
  rightLeg.position.set(0.14, 0.39, 0);
  group.add(leftLeg, rightLeg);

  // Orange & black torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.28), jacketMat);
  torso.position.y = 1.09;
  torso.castShadow = true;
  group.add(torso);

  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.3), blackMat);
  collar.position.y = 1.38;
  group.add(collar);

  // Head + headband + spiky hair
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), skinMat);
  head.position.y = 1.62;
  group.add(head);

  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.205, 0.205, 0.065, 12),
    blackMat,
  );
  band.position.y = 1.69;
  group.add(band);

  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.055, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 }),
  );
  plate.position.set(0, 1.69, 0.2);
  group.add(plate);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 5), hairMat);
    spike.position.set(Math.cos(a) * 0.11, 1.84, Math.sin(a) * 0.11);
    spike.rotation.z = -Math.cos(a) * 0.6;
    spike.rotation.x = Math.sin(a) * 0.6;
    group.add(spike);
  }

  // Rasengan glowing arm
  const weaponArm = new THREE.Group();
  weaponArm.position.set(0.32, 1.24, 0);
  const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.56, 7), jacketMat);
  armMesh.position.set(0, -0.1, 0.22);
  armMesh.rotation.x = Math.PI * 0.45;
  weaponArm.add(armMesh);

  const rasengan = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.92 }),
  );
  rasengan.position.set(0, -0.06, 0.58);
  weaponArm.add(rasengan);

  const rShell = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.02, 6, 18), chakraMat);
  rShell.position.copy(rasengan.position);
  weaponArm.add(rShell);
  group.add(weaponArm);

  // Static ground chakra ring
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.72, 24), chakraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.06;
  group.add(auraRing);

  return {
    kind: 'clone',
    group,
    leftLeg,
    rightLeg,
    weaponArm,
    auraRing,
    life: 16,
    maxLife: 16,
    speed: 14.5,
    attackCooldown: 0,
    phase: Math.random() * Math.PI * 2,
    targetOffsetAngle: Math.random() * Math.PI * 2,
  };
}

/**
 * Solo Leveling "ARISE" obsidian-violet Shadow Knight soldier.
 */
export function buildShadowSoldier(): AnimeAllyActor {
  const group = new THREE.Group();

  const shadowArmorMat = new THREE.MeshStandardMaterial({
    color: 0x0d0b1a,
    roughness: 0.3,
    metalness: 0.75,
    emissive: 0x581c87,
    emissiveIntensity: 0.65,
  });
  const violetGlowMat = new THREE.MeshBasicMaterial({
    color: 0xc084fc,
    transparent: true,
    opacity: 0.92,
  });
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0x9333ea,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Tall armored legs
  const legGeo = new THREE.CylinderGeometry(0.13, 0.1, 0.94, 7);
  const leftLeg = new THREE.Mesh(legGeo, shadowArmorMat);
  leftLeg.position.set(-0.17, 0.47, 0);
  const rightLeg = new THREE.Mesh(legGeo, shadowArmorMat);
  rightLeg.position.set(0.17, 0.47, 0);
  group.add(leftLeg, rightLeg);

  // Broad knight chestplate + cape
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.82, 0.38), shadowArmorMat);
  torso.position.y = 1.32;
  torso.castShadow = true;
  group.add(torso);

  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.42), shadowArmorMat);
    pauldron.position.set(side * 0.42, 1.66, 0);
    pauldron.rotation.z = side * -0.25;
    group.add(pauldron);
  }

  const cape = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 1.4, 0.08),
    new THREE.MeshBasicMaterial({ color: 0x2e1065, transparent: true, opacity: 0.82 }),
  );
  cape.position.set(0, 1.0, -0.24);
  cape.rotation.x = 0.18;
  group.add(cape);

  // Horned shadow helm + glowing purple eyes
  const helm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.34), shadowArmorMat);
  helm.position.y = 1.92;
  group.add(helm);

  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.42, 5), shadowArmorMat);
    horn.position.set(side * 0.2, 2.2, -0.02);
    horn.rotation.z = side * -0.45;
    group.add(horn);

    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.04, 0.04), violetGlowMat);
    eye.position.set(side * 0.075, 1.93, 0.175);
    group.add(eye);
  }

  // Greatsword arm
  const weaponArm = new THREE.Group();
  weaponArm.position.set(0.45, 1.48, 0);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.75, 0.05), violetGlowMat);
  blade.position.set(0, 0.22, 0.45);
  blade.rotation.x = Math.PI * 0.36;
  weaponArm.add(blade);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.1), shadowArmorMat);
  guard.position.set(0, -0.32, 0.22);
  weaponArm.add(guard);
  group.add(weaponArm);

  // Rune ground ring
  const auraRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.92, 24), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.07;
  group.add(auraRing);

  return {
    kind: 'shadow',
    group,
    leftLeg,
    rightLeg,
    weaponArm,
    auraRing,
    life: 20,
    maxLife: 20,
    speed: 16.0,
    attackCooldown: 0,
    phase: Math.random() * Math.PI * 2,
    targetOffsetAngle: Math.random() * Math.PI * 2,
  };
}

/**
 * Asta (Black Clover) Devil Union Wings & Horns rig attached to camera/player frame.
 */
export function buildDevilWingsRig(): DevilWingsRig {
  const root = new THREE.Group();
  root.visible = false;

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x09090d,
    roughness: 0.32,
    metalness: 0.72,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.55,
    side: THREE.DoubleSide,
  });
  const veinMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.9,
  });

  const makeWing = (side: -1 | 1): THREE.Group => {
    const wg = new THREE.Group();
    wg.position.set(side * 0.42, -0.05, -0.65);

    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(side * 1.15, 0.72);
    shape.lineTo(side * 1.95, 0.45);
    shape.lineTo(side * 1.45, 0.02);
    shape.lineTo(side * 1.72, -0.35);
    shape.lineTo(side * 1.05, -0.22);
    shape.lineTo(side * 0.85, -0.62);
    shape.lineTo(side * 0.25, -0.25);
    shape.closePath();

    const membrane = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false }),
      obsidianMat,
    );
    wg.add(membrane);

    // Crimson glowing anti-magic struts
    const spar1 = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.06, 0.07), veinMat);
    spar1.position.set(side * 0.72, 0.38, 0.04);
    spar1.rotation.z = side * 0.48;
    wg.add(spar1);

    const spar2 = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.045, 0.07), veinMat);
    spar2.position.set(side * 1.1, 0.14, 0.04);
    spar2.rotation.z = side * -0.18;
    wg.add(spar2);

    return wg;
  };

  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);
  root.add(leftWing, rightWing);

  // Devil horns in subtle upper periphery
  const leftHorn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 6), obsidianMat);
  leftHorn.position.set(-0.34, 0.36, -0.45);
  leftHorn.rotation.z = 0.42;
  const rightHorn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 6), obsidianMat);
  rightHorn.position.set(0.34, 0.36, -0.45);
  rightHorn.rotation.z = -0.42;
  root.add(leftHorn, rightHorn);

  const auraGlow = new THREE.PointLight(0xef4444, 3.2, 16);
  auraGlow.position.set(0, 0.1, -0.8);
  root.add(auraGlow);

  return { root, leftWing, rightWing, leftHorn, rightHorn, auraGlow };
}

/**
 * Giant Black-Crimson Anti-Magic crescent wave fired during Devil Union.
 */
export function buildAntiMagicSlash(origin: THREE.Vector3, dir: THREE.Vector3): ActiveSlashWave {
  const mesh = new THREE.Group();
  const arc = new THREE.Mesh(
    new THREE.TorusGeometry(2.6, 0.24, 6, 20, Math.PI * 0.85),
    new THREE.MeshBasicMaterial({ color: 0x111118 }),
  );
  arc.rotation.z = -Math.PI * 0.42;
  mesh.add(arc);

  const edge = new THREE.Mesh(
    new THREE.TorusGeometry(2.82, 0.12, 6, 20, Math.PI * 0.85),
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  );
  edge.rotation.z = -Math.PI * 0.42;
  mesh.add(edge);

  mesh.position.copy(origin);
  mesh.lookAt(origin.clone().add(dir));

  return {
    mesh,
    pos: origin.clone(),
    dir: dir.clone().normalize(),
    speed: 64,
    life: 1.8,
    hitIds: new Set(),
  };
}

/**
 * Goku-style massive blinding cyan-white Kamehameha beam.
 */
export function buildKamehamehaBeam(origin: THREE.Vector3, dir: THREE.Vector3): ActiveBeamVfx {
  const group = new THREE.Group();
  const length = 110;

  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(1.45, 2.2, length, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xf0fdff,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  core.rotation.x = Math.PI / 2;
  core.position.z = length * 0.5;
  group.add(core);

  const outer = new THREE.Mesh(
    new THREE.CylinderGeometry(2.85, 4.2, length, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  outer.rotation.x = Math.PI / 2;
  outer.position.z = length * 0.5;
  group.add(outer);

  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 16, 14),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.9 }),
  );
  sphere.position.z = 1.4;
  group.add(sphere);

  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const r = new THREE.Mesh(
      new THREE.TorusGeometry(3.4 + i * 0.35, 0.22, 8, 22),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    r.position.z = 4 + i * 16;
    group.add(r);
    rings.push(r);
  }

  group.position.copy(origin);
  group.lookAt(origin.clone().add(dir));

  return {
    group,
    core,
    outer,
    rings,
    origin: origin.clone(),
    dir: dir.clone().normalize(),
    life: 1.65,
    maxLife: 1.65,
    didDamage: false,
  };
}

/**
 * Sukuna Malevolent Shrine Domain Expansion monument + slashing storm.
 */
export function buildMalevolentShrine(center: THREE.Vector3, yaw: number): ActiveShrineDomain {
  const group = new THREE.Group();
  group.position.set(center.x, 0, center.z);
  group.rotation.y = yaw;

  const bloodMat = new THREE.MeshBasicMaterial({
    color: 0xdc2626,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1a0709,
    roughness: 0.55,
    metalness: 0.4,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.65,
  });

  // Grand crimson Torii / Shrine behind player
  const torii = new THREE.Group();
  torii.position.set(0, 0, 12);
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 13, 8), darkMat);
    pillar.position.set(side * 6.5, 6.5, 0);
    torii.add(pillar);
  }
  const beam1 = new THREE.Mesh(new THREE.BoxGeometry(19, 1.4, 1.6), darkMat);
  beam1.position.set(0, 12.6, 0);
  torii.add(beam1);
  const beam2 = new THREE.Mesh(new THREE.BoxGeometry(16, 0.85, 1.1), bloodMat);
  beam2.position.set(0, 10.1, 0);
  torii.add(beam2);
  group.add(torii);

  // Expanding crimson domain boundary ring
  const ring = new THREE.Mesh(new THREE.RingGeometry(1, 46, 48), bloodMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.14;
  ring.material.opacity = 0.25;
  group.add(ring);

  // Rapid spinning Dismantle/Cleave slash arcs
  const slashMeshes: ActiveShrineDomain['slashMeshes'] = [];
  for (let i = 0; i < 24; i++) {
    const arc = new THREE.Mesh(
      new THREE.BoxGeometry(8 + Math.random() * 10, 0.16, 0.45),
      new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xfca5a5 : 0xef4444,
        transparent: true,
        opacity: 0.9,
      }),
    );
    const radius = 5 + Math.random() * 34;
    const angle = Math.random() * Math.PI * 2;
    const y = 0.8 + Math.random() * 6.5;
    arc.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    arc.rotation.set((Math.random() - 0.5) * 1.4, Math.random() * Math.PI, (Math.random() - 0.5) * 1.1);
    group.add(arc);
    slashMeshes.push({ mesh: arc, speed: 6 + Math.random() * 10, radius, angle, y });
  }

  return {
    group,
    ring,
    slashMeshes,
    center: center.clone(),
    life: 2.8,
    maxLife: 2.8,
    waveIndex: 0,
  };
}

/**
 * Gojo Hollow Purple gravity singularity sphere with orbiting red & blue rings.
 */
export function buildHollowPurpleSphere(origin: THREE.Vector3, dir: THREE.Vector3): ActivePurpleOrb {
  const group = new THREE.Group();

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 20, 18),
    new THREE.MeshBasicMaterial({ color: 0xa855f7 }),
  );
  group.add(core);

  const innerWhite = new THREE.Mesh(
    new THREE.SphereGeometry(1.55, 16, 14),
    new THREE.MeshBasicMaterial({ color: 0xfaf5ff }),
  );
  group.add(innerWhite);

  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(3.8, 18, 16),
    new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  group.add(halo);

  const ringA = new THREE.Mesh(
    new THREE.TorusGeometry(4.4, 0.2, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0x3b82f6 }),
  );
  const ringB = new THREE.Mesh(
    new THREE.TorusGeometry(4.4, 0.2, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  );
  ringB.rotation.y = Math.PI / 2;
  group.add(ringA, ringB);

  group.position.copy(origin);

  return {
    group,
    ringA,
    ringB,
    pos: origin.clone(),
    dir: dir.clone().normalize(),
    life: 2.6,
    maxLife: 2.6,
    speed: 44,
    hitIds: new Set(),
  };
}

/**
 * Luffy Gear 5 colossal Bajrang Thunder Fist sky slam.
 */
export function buildGear5ThunderSlam(center: THREE.Vector3): ActiveGear5Slam {
  const group = new THREE.Group();
  group.position.set(center.x, 0, center.z);

  const fist = new THREE.Group();
  fist.position.set(0, 38, 0);

  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.45,
    emissive: 0xfef08a,
    emissiveIntensity: 0.55,
  });
  const palm = new THREE.Mesh(new THREE.BoxGeometry(9.5, 6.2, 9.5), cloudMat);
  fist.add(palm);
  for (let i = 0; i < 4; i++) {
    const knuckle = new THREE.Mesh(new THREE.SphereGeometry(2.1, 10, 8), cloudMat);
    knuckle.position.set(-3.3 + i * 2.2, -3.1, 2.2);
    fist.add(knuckle);
  }
  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 18, 12), cloudMat);
  forearm.position.y = 11;
  fist.add(forearm);
  group.add(fist);

  const shockRing = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 4.5, 36),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  shockRing.rotation.x = -Math.PI / 2;
  shockRing.position.y = 0.22;
  shockRing.visible = false;
  group.add(shockRing);

  const bolts: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = 6 + (i % 2) * 8;
    const bolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.55, 42, 6),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 }),
    );
    bolt.position.set(Math.cos(a) * r, 21, Math.sin(a) * r);
    bolt.rotation.z = (Math.random() - 0.5) * 0.22;
    bolt.visible = false;
    group.add(bolt);
    bolts.push(bolt);
  }

  return {
    group,
    fist,
    shockRing,
    bolts,
    center: center.clone(),
    life: 1.9,
    maxLife: 1.9,
    slammed: false,
  };
}

export function buildShockRing(x: number, y: number, z: number, colorHex: number, maxScale = 24): ActiveShockRing {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 1.35, 32),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  return { mesh, life: 0.75, maxLife: 0.75, maxScale };
}
