import * as THREE from 'three';

export interface MjolnirRig {
  root: THREE.Group;
  head: THREE.Mesh;
  glow: THREE.PointLight;
}

export interface IronManRig {
  root: THREE.Group;
  leftGauntlet: THREE.Group;
  rightGauntlet: THREE.Group;
  leftCore: THREE.Mesh;
  rightCore: THREE.Mesh;
  glow: THREE.PointLight;
}

export interface HulkRig {
  root: THREE.Group;
  leftFist: THREE.Group;
  rightFist: THREE.Group;
  glow: THREE.PointLight;
}

export interface DoomRig {
  root: THREE.Group;
  leftHand: THREE.Group;
  rightHand: THREE.Group;
  runeRing: THREE.Mesh;
  glow: THREE.PointLight;
}

export interface LightningBoltVfx {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

export interface SiphonLineVfx {
  line: THREE.Line;
  life: number;
}

export function buildMjolnirRig(): MjolnirRig {
  const root = new THREE.Group();
  root.position.set(0.32, -0.22, -0.48);
  root.visible = false;

  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.032, 0.56, 8),
    new THREE.MeshStandardMaterial({ color: 0x4b3522, roughness: 0.8 }),
  );
  handle.position.y = -0.05;
  root.add(handle);

  const pommel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.05, 10),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.2 }),
  );
  pommel.position.y = -0.34;
  root.add(pommel);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.2, 0.36),
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.92,
      roughness: 0.22,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.55,
    }),
  );
  head.position.set(0, 0.26, 0);
  root.add(head);

  const glow = new THREE.PointLight(0x38bdf8, 2.8, 12);
  glow.position.set(0, 0.26, -0.1);
  root.add(glow);

  return { root, head, glow };
}

export function buildIronManRig(): IronManRig {
  const root = new THREE.Group();
  root.visible = false;

  const redArmor = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    metalness: 0.88,
    roughness: 0.18,
  });
  const goldArmor = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.92,
    roughness: 0.16,
  });
  const repulsorMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });

  const makeGauntlet = (side: -1 | 1): { group: THREE.Group; core: THREE.Mesh } => {
    const g = new THREE.Group();
    g.position.set(side * 0.34, -0.24, -0.44);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.44), redArmor);
    arm.position.z = 0.08;
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.14), goldArmor);
    cuff.position.z = -0.1;
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.08), redArmor);
    palm.position.set(0, 0.02, -0.2);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), repulsorMat);
    core.position.set(0, 0.02, -0.25);
    g.add(arm, cuff, palm, core);
    return { group: g, core };
  };

  const L = makeGauntlet(-1);
  const R = makeGauntlet(1);
  root.add(L.group, R.group);

  const glow = new THREE.PointLight(0x38bdf8, 2.2, 10);
  glow.position.set(0, -0.1, -0.6);
  root.add(glow);

  return {
    root,
    leftGauntlet: L.group,
    rightGauntlet: R.group,
    leftCore: L.core,
    rightCore: R.core,
    glow,
  };
}

export function buildHulkRig(): HulkRig {
  const root = new THREE.Group();
  root.visible = false;

  const greenSkin = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.68,
    metalness: 0.08,
    emissive: 0x14532d,
    emissiveIntensity: 0.35,
  });

  const makeFist = (side: -1 | 1): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(side * 0.44, -0.32, -0.52);
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.56), greenSkin);
    forearm.position.z = 0.14;
    const fist = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.32), greenSkin);
    fist.position.set(0, 0.04, -0.24);
    g.add(forearm, fist);
    return g;
  };

  const leftFist = makeFist(-1);
  const rightFist = makeFist(1);
  root.add(leftFist, rightFist);

  const glow = new THREE.PointLight(0x4ade80, 2.4, 12);
  glow.position.set(0, -0.1, -0.7);
  root.add(glow);

  return { root, leftFist, rightFist, glow };
}

export function buildDoomRig(): DoomRig {
  const root = new THREE.Group();
  root.visible = false;

  const titanium = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.94,
    roughness: 0.18,
  });
  const emeraldCloth = new THREE.MeshStandardMaterial({
    color: 0x065f46,
    roughness: 0.65,
    emissive: 0x10b981,
    emissiveIntensity: 0.35,
  });
  const mysticOrb = new THREE.MeshBasicMaterial({ color: 0x34d399 });

  const makeHand = (side: -1 | 1): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(side * 0.38, -0.26, -0.48);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.38), emeraldCloth);
    sleeve.position.z = 0.1;
    const gauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.22), titanium);
    gauntlet.position.z = -0.14;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), mysticOrb);
    orb.position.set(0, 0.06, -0.32);
    g.add(sleeve, gauntlet, orb);
    return g;
  };

  const leftHand = makeHand(-1);
  const rightHand = makeHand(1);
  root.add(leftHand, rightHand);

  const runeRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.65, 0.015, 6, 32),
    new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.55 }),
  );
  runeRing.position.set(0, -0.05, -0.82);
  root.add(runeRing);

  const glow = new THREE.PointLight(0x10b981, 3.6, 16);
  glow.position.set(0, 0.05, -0.75);
  root.add(glow);

  return { root, leftHand, rightHand, runeRing, glow };
}

export function buildLightningBolt(x: number, z: number, colorHex = 0x7dd3fc, height = 46): LightningBoltVfx {
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.96,
  });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.52, height, 6), mat);
  mesh.position.set(x, height * 0.5, z);
  mesh.rotation.z = (Math.random() - 0.5) * 0.24;
  mesh.rotation.x = (Math.random() - 0.5) * 0.18;
  return { mesh, life: 0.42, maxLife: 0.42 };
}

export function buildSiphonLine(from: THREE.Vector3, to: THREE.Vector3, colorHex = 0x34d399): SiphonLineVfx {
  const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
  const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
  return { line: new THREE.Line(geo, mat), life: 0.45 };
}
