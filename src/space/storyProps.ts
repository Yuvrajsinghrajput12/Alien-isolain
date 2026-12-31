import * as THREE from 'three';

export interface StoryPickupObj {
  kind: 'torch' | 'pistol';
  x: number;
  z: number;
  collected: boolean;
  group: THREE.Group;
  light: THREE.PointLight;
  beacon: THREE.Mesh;
}

export interface EmergencyLockerBuild {
  x: number;
  z: number;
  facingYaw: number;
  doorPivot: THREE.Group;
  openAmt: number;
}

export interface StorySceneSet {
  root: THREE.Group;
  torchPickup: StoryPickupObj;
  pistolPickup: StoryPickupObj;
  lockers: EmergencyLockerBuild[];
  dispose: () => void;
}

/** Build a fallen crew survivor lying slumped on the floor with a dark crimson pool decal */
function buildFallenCrew(
  parent: THREE.Group,
  x: number,
  z: number,
  rotY: number,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const suitMat = new THREE.MeshStandardMaterial({
    color: 0x262c36,
    roughness: 0.72,
    metalness: 0.18,
  });
  const bloodMat = new THREE.MeshBasicMaterial({
    color: 0x5c0909,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  const bloodEdgeMat = new THREE.MeshBasicMaterial({
    color: 0x3b0404,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x0c1018,
    roughness: 0.2,
    metalness: 0.9,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: 0x6b3a16,
    roughness: 0.65,
    metalness: 0.22,
  });
  materials.push(suitMat, bloodMat, bloodEdgeMat, visorMat, vestMat);

  // Blood pool spreading on the dark floor under fallen crew
  const poolGeo = new THREE.CircleGeometry(0.95 + Math.random() * 0.4, 14);
  const pool = new THREE.Mesh(poolGeo, bloodMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0.08, 0.012, 0.08);
  pool.scale.set(1.25, 0.88, 1);
  g.add(pool);
  geometries.push(poolGeo);

  // Secondary dark blood smear droplet trail
  const smearGeo = new THREE.CircleGeometry(0.42, 10);
  const smear = new THREE.Mesh(smearGeo, bloodEdgeMat);
  smear.rotation.x = -Math.PI / 2;
  smear.position.set(-0.62, 0.013, 0.45);
  smear.scale.set(1.4, 0.72, 1);
  g.add(smear);
  geometries.push(smearGeo);

  // Fallen torso lying flat
  const torsoGeo = new THREE.BoxGeometry(0.44, 0.24, 0.68);
  const torso = new THREE.Mesh(torsoGeo, suitMat);
  torso.position.set(0, 0.14, 0);
  g.add(torso);
  geometries.push(torsoGeo);

  // Scuffed chest harness stripe
  const vestGeo = new THREE.BoxGeometry(0.4, 0.06, 0.34);
  const vest = new THREE.Mesh(vestGeo, vestMat);
  vest.position.set(0, 0.26, -0.06);
  g.add(vest);
  geometries.push(vestGeo);

  // Helmet / head tilted to one side
  const headGeo = new THREE.SphereGeometry(0.16, 12, 10);
  const head = new THREE.Mesh(headGeo, suitMat);
  head.position.set(0.05, 0.16, -0.46);
  g.add(head);
  geometries.push(headGeo);

  const visorGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0.1, 0.22, -0.5);
  visor.scale.set(0.95, 0.7, 0.8);
  g.add(visor);
  geometries.push(visorGeo);

  // Limbs splayed awkwardly
  const armGeo = new THREE.BoxGeometry(0.14, 0.14, 0.56);
  const legGeo = new THREE.BoxGeometry(0.16, 0.16, 0.72);
  geometries.push(armGeo, legGeo);

  const lArm = new THREE.Mesh(armGeo, suitMat);
  lArm.position.set(-0.32, 0.1, -0.05);
  lArm.rotation.y = 0.55;
  const rArm = new THREE.Mesh(armGeo, suitMat);
  rArm.position.set(0.36, 0.1, -0.18);
  rArm.rotation.y = -0.82;
  const lLeg = new THREE.Mesh(legGeo, suitMat);
  lLeg.position.set(-0.14, 0.1, 0.64);
  lLeg.rotation.y = 0.14;
  const rLeg = new THREE.Mesh(legGeo, suitMat);
  rLeg.position.set(0.18, 0.1, 0.62);
  rLeg.rotation.y = -0.28;
  g.add(lArm, rArm, lLeg, rLeg);

  parent.add(g);
}

/** Build a dramatic glowing floor blood splatter trail down the corridor */
function buildBloodTrail(
  parent: THREE.Group,
  x: number,
  z: number,
  scaleX: number,
  scaleZ: number,
  rotY: number,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
): void {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x6b0808,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
  });
  const geo = new THREE.CircleGeometry(0.75, 12);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.set(-Math.PI / 2, 0, rotY);
  mesh.position.set(x, 0.011, z);
  mesh.scale.set(scaleX, scaleZ, 1);
  parent.add(mesh);
  geometries.push(geo);
  materials.push(mat);
}

/** Build a glowing emergency hiding locker (clearly marked with subtle green/amber strip) */
function buildLocker(
  parent: THREE.Group,
  x: number,
  z: number,
  facingYaw: number,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[],
): EmergencyLockerBuild {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = facingYaw;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e252f,
    roughness: 0.56,
    metalness: 0.72,
  });
  const trimMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
  const ventMat = new THREE.MeshStandardMaterial({ color: 0x090c12, roughness: 0.85, metalness: 0.4 });
  materials.push(bodyMat, trimMat, ventMat);

  const shellGeo = new THREE.BoxGeometry(0.92, 2.25, 0.72);
  const shell = new THREE.Mesh(shellGeo, bodyMat);
  shell.position.set(0, 1.125, -0.05);
  g.add(shell);
  geometries.push(shellGeo);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.42, 1.12, 0.32);
  const doorGeo = new THREE.BoxGeometry(0.84, 2.12, 0.06);
  const door = new THREE.Mesh(doorGeo, bodyMat);
  door.position.set(0.42, 0, 0);
  doorPivot.add(door);
  geometries.push(doorGeo);

  // Louvered vent slats so players instantly recognize hiding locker!
  const slatGeo = new THREE.BoxGeometry(0.58, 0.08, 0.075);
  geometries.push(slatGeo);
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(slatGeo, ventMat);
    slat.position.set(0.42, 0.58 - i * 0.14, 0.01);
    doorPivot.add(slat);
  }

  // Subtle green emergency indicator bar ("HIDE" beacon!)
  const stripGeo = new THREE.BoxGeometry(0.48, 0.055, 0.08);
  const strip = new THREE.Mesh(stripGeo, trimMat);
  strip.position.set(0.42, 0.94, 0.015);
  doorPivot.add(strip);
  geometries.push(stripGeo);

  g.add(doorPivot);
  parent.add(g);

  return { x, z, facingYaw, doorPivot, openAmt: 0 };
}

/**
 * Builds the Control Room / Opening Horror Story Set:
 * - Fallen crew corpses with blood pools & corridor blood trails
 * - Glowing Tactical Torch pickup right ahead of player inside the dark red room
 * - Glowing 9mm Tactical Pistol pickup further down the corridor (triggers Monster!)
 * - Clearly marked Emergency Hiding Lockers right near spawn AND near the Pistol!
 */
export function buildOpeningStorySet(
  spawnX: number,
  spawnZ: number,
  corridorHalfW: number,
): StorySceneSet {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Torch sits clearly ahead of the player inside the dark red starting Control Room
  const torchX = spawnX > 0 ? spawnX - 1.8 : spawnX + 1.8;
  const torchZ = spawnZ - 3.6;

  // Pistol sits further down the main corridor — forces player to walk past bodies in the dark!
  const pistolX = 0.25;
  const pistolZ = spawnZ - 24.5;

  // Fallen crew corpses in the dark Control Room & leading down the corridor!
  buildFallenCrew(root, spawnX + (spawnX > 0 ? -2.2 : 2.2), spawnZ + 1.4, 0.9, geometries, materials);
  buildFallenCrew(root, spawnX + (spawnX > 0 ? -3.4 : 3.4), spawnZ - 2.1, -1.8, geometries, materials);
  buildFallenCrew(root, 1.35, spawnZ - 7.8, 2.4, geometries, materials);
  buildFallenCrew(root, -1.5, spawnZ - 13.5, -0.7, geometries, materials);
  buildFallenCrew(root, 1.65, spawnZ - 19.2, 1.5, geometries, materials);
  buildFallenCrew(root, -1.3, spawnZ - 23.8, -2.5, geometries, materials);

  // Blood drag trails leading toward the Pistol!
  buildBloodTrail(root, -0.4, spawnZ - 5.2, 1.2, 1.8, 0.3, geometries, materials);
  buildBloodTrail(root, 0.65, spawnZ - 11.2, 1.4, 2.0, -0.2, geometries, materials);
  buildBloodTrail(root, -0.5, spawnZ - 16.5, 1.1, 1.7, 0.4, geometries, materials);
  buildBloodTrail(root, 0.2, spawnZ - 22.0, 1.5, 1.3, -0.5, geometries, materials);

  // Extra hiding lockers: 1 near Control Room exit & 2 flanking the Pistol pickup!
  const edgeX = Math.max(2.6, corridorHalfW - 0.65);
  const lockers: EmergencyLockerBuild[] = [
    buildLocker(root, -edgeX, spawnZ - 6.8, Math.PI / 2, geometries, materials),
    buildLocker(root, edgeX, spawnZ - 23.2, -Math.PI / 2, geometries, materials),
    buildLocker(root, -edgeX, spawnZ - 25.8, Math.PI / 2, geometries, materials),
  ];

  // --- 1. Glowing Tactical TORCH pickup ---
  const torchGroup = new THREE.Group();
  torchGroup.position.set(torchX, 0.92, torchZ);

  const torchBodyMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0x78350f,
    emissiveIntensity: 0.65,
    roughness: 0.35,
    metalness: 0.65,
  });
  const torchLensMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const tBodyGeo = new THREE.CylinderGeometry(0.06, 0.048, 0.38, 12);
  const tHeadGeo = new THREE.CylinderGeometry(0.09, 0.062, 0.12, 12);
  const tLensGeo = new THREE.CircleGeometry(0.075, 12);
  const tRingGeo = new THREE.RingGeometry(0.45, 0.56, 20);
  const tRingMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
  });
  geometries.push(tBodyGeo, tHeadGeo, tLensGeo, tRingGeo);
  materials.push(torchBodyMat, torchLensMat, tRingMat);

  const tBody = new THREE.Mesh(tBodyGeo, torchBodyMat);
  tBody.rotation.z = Math.PI / 2.2;
  const tHead = new THREE.Mesh(tHeadGeo, torchBodyMat);
  tHead.position.set(0.2, 0.04, 0);
  tHead.rotation.z = -Math.PI / 2.2;
  const tLens = new THREE.Mesh(tLensGeo, torchLensMat);
  tLens.position.set(0.26, 0.05, 0);
  tLens.rotation.y = Math.PI / 2;
  torchGroup.add(tBody, tHead, tLens);

  const torchBeacon = new THREE.Mesh(tRingGeo, tRingMat);
  torchBeacon.rotation.x = -Math.PI / 2;
  torchBeacon.position.set(torchX, 0.04, torchZ);
  root.add(torchBeacon);

  const torchLight = new THREE.PointLight(0xfbbf24, 5.2, 9.5, 1.6);
  torchLight.position.set(torchX, 1.25, torchZ);
  root.add(torchGroup, torchLight);

  // --- 2. Glowing Tactical PISTOL pickup (wakes up the Monster!) ---
  const pistolGroup = new THREE.Group();
  pistolGroup.position.set(pistolX, 0.96, pistolZ);

  const pSteelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    emissive: 0x1e293b,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.88,
  });
  const pGripMat = new THREE.MeshStandardMaterial({
    color: 0x1e242e,
    roughness: 0.55,
    metalness: 0.4,
  });
  const pSlideGeo = new THREE.BoxGeometry(0.11, 0.1, 0.44);
  const pGripGeo = new THREE.BoxGeometry(0.095, 0.26, 0.13);
  const pRingGeo = new THREE.RingGeometry(0.5, 0.65, 22);
  const pRingMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.78,
  });
  geometries.push(pSlideGeo, pGripGeo, pRingGeo);
  materials.push(pSteelMat, pGripMat, pRingMat);

  const pSlide = new THREE.Mesh(pSlideGeo, pSteelMat);
  pSlide.position.set(0, 0.05, -0.05);
  const pGrip = new THREE.Mesh(pGripGeo, pGripMat);
  pGrip.position.set(0, -0.09, 0.12);
  pGrip.rotation.x = 0.28;
  pistolGroup.add(pSlide, pGrip);

  const pistolBeacon = new THREE.Mesh(pRingGeo, pRingMat);
  pistolBeacon.rotation.x = -Math.PI / 2;
  pistolBeacon.position.set(pistolX, 0.04, pistolZ);
  root.add(pistolBeacon);

  const pistolLight = new THREE.PointLight(0xef4444, 6.4, 12.5, 1.5);
  pistolLight.position.set(pistolX, 1.35, pistolZ);
  root.add(pistolGroup, pistolLight);

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return {
    root,
    torchPickup: {
      kind: 'torch',
      x: torchX,
      z: torchZ,
      collected: false,
      group: torchGroup,
      light: torchLight,
      beacon: torchBeacon,
    },
    pistolPickup: {
      kind: 'pistol',
      x: pistolX,
      z: pistolZ,
      collected: false,
      group: pistolGroup,
      light: pistolLight,
      beacon: pistolBeacon,
    },
    lockers,
    dispose,
  };
}
