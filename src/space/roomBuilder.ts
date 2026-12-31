import * as THREE from 'three';
import type { SpaceTextures } from './textures';
import type { MiniMapRoom } from './types';

export type RoomKind =
  | 'my_quarters'
  | 'kitchen'
  | 'cafeteria'
  | 'cryo_hall'
  | 'medbay'
  | 'cargo'
  | 'command'
  | 'reactor_room'
  | 'crew_dorm';

export interface WalkZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  name: string;
}

export interface SolidCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface SafeRoomDoor {
  x: number;
  z: number;
  side: -1 | 1;
  leftPanel: THREE.Mesh;
  rightPanel: THREE.Mesh;
  open: boolean;
  openAmount: number;
  statusMat: THREE.MeshBasicMaterial;
  roomName: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export interface RoomPlacement {
  kind: RoomKind;
  name: string;
  subtitle: string;
  side: -1 | 1; // -1 = Port (left), +1 = Starboard (right)
  bayStart: number; // 0-indexed bay
  baysWide: number; // 1 bay = 12m, 2 bays = 24m mega room!
  depth: number; // how far room extends outward from corridor wall (12m..18m!)
  accentHex: number;
  lightHex: number;
  hasSpaceWindow?: boolean;
  isSafeRoom?: boolean;
}

export interface SharedRoomMaterials {
  bulkheadMat: THREE.MeshPhysicalMaterial;
  roomFloorMat: THREE.MeshPhysicalMaterial;
  cafeteriaFloorMat: THREE.MeshPhysicalMaterial;
  kitchenFloorMat: THREE.MeshPhysicalMaterial;
  quartersFloorMat: THREE.MeshPhysicalMaterial;
  steelMat: THREE.MeshPhysicalMaterial;
  kitchenSteelMat: THREE.MeshPhysicalMaterial;
  darkRibMat: THREE.MeshStandardMaterial;
  hazardMat: THREE.MeshStandardMaterial;
  crtMat: THREE.MeshBasicMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  lockerMat: THREE.MeshPhysicalMaterial;
  woodMat: THREE.MeshStandardMaterial;
  mattressMat: THREE.MeshStandardMaterial;
  blanketMat: THREE.MeshStandardMaterial;
  pillowMat: THREE.MeshStandardMaterial;
  chairCushionMat: THREE.MeshStandardMaterial;
  counterTopMat: THREE.MeshPhysicalMaterial;
  stoveGlowMat: THREE.MeshBasicMaterial;
  cyanGlowMat: THREE.MeshBasicMaterial;
  greenGlowMat: THREE.MeshBasicMaterial;
  amberGlowMat: THREE.MeshBasicMaterial;
  redGlowMat: THREE.MeshBasicMaterial;
  warmLampMat: THREE.MeshBasicMaterial;
  rugMat: THREE.MeshStandardMaterial;
  foodTrayMat: THREE.MeshStandardMaterial;
}

export interface RoomBuildOutput {
  walkZones: WalkZone[];
  colliders: SolidCollider[];
  minimapRooms: MiniMapRoom[];
  lightTubes: Array<{ x: number; z: number; tubeMat: THREE.MeshBasicMaterial; baseInt: number; seed: number }>;
  safeDoors: SafeRoomDoor[];
  safeSpawn: { x: number; z: number; yaw: number } | null;
  disposables: Array<{ dispose: () => void }>;
  extraPickups: Array<{ x: number; z: number; kind: 'fuel' | 'flare' | 'medkit' }>;
  extraLockers: Array<{ x: number; z: number; facingYaw: number }>;
}

export function createSharedRoomMaterials(
  tex: SpaceTextures,
  bulkheadMat: THREE.MeshPhysicalMaterial,
  steelMat: THREE.MeshPhysicalMaterial,
  darkRibMat: THREE.MeshStandardMaterial,
  hazardMat: THREE.MeshStandardMaterial,
  crtMat: THREE.MeshBasicMaterial,
  glassMat: THREE.MeshPhysicalMaterial,
  lockerMat: THREE.MeshPhysicalMaterial,
): SharedRoomMaterials {
  const roomFloorMat = new THREE.MeshPhysicalMaterial({
    map: tex.grateMap,
    normalMap: tex.grateNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: tex.grateRough,
    roughness: 0.56,
    metalness: 0.62,
    clearcoat: 0.6,
    clearcoatRoughness: 0.25,
    envMapIntensity: 1.35,
  });

  const cafeteriaFloorMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b444e,
    roughness: 0.36,
    metalness: 0.18,
    clearcoat: 0.55,
    clearcoatRoughness: 0.28,
    envMapIntensity: 1.15,
  });

  const kitchenFloorMat = new THREE.MeshPhysicalMaterial({
    color: 0x4b5560,
    roughness: 0.32,
    metalness: 0.35,
    clearcoat: 0.72,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.25,
  });

  const quartersFloorMat = new THREE.MeshPhysicalMaterial({
    color: 0x333c47,
    roughness: 0.58,
    metalness: 0.12,
    clearcoat: 0.22,
    clearcoatRoughness: 0.45,
    envMapIntensity: 0.9,
  });

  const kitchenSteelMat = new THREE.MeshPhysicalMaterial({
    color: 0xbac5cf,
    roughness: 0.22,
    metalness: 0.94,
    anisotropy: 0.75,
    clearcoat: 0.4,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.55,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x6b472a,
    roughness: 0.62,
    metalness: 0.06,
  });

  const mattressMat = new THREE.MeshStandardMaterial({
    color: 0xd9e0e6,
    roughness: 0.88,
    metalness: 0.02,
  });

  const blanketMat = new THREE.MeshStandardMaterial({
    color: 0x1e4a5f,
    roughness: 0.92,
    metalness: 0.02,
  });

  const pillowMat = new THREE.MeshStandardMaterial({
    color: 0xeff3f7,
    roughness: 0.85,
    metalness: 0.0,
  });

  const chairCushionMat = new THREE.MeshStandardMaterial({
    color: 0x9f3b28,
    roughness: 0.74,
    metalness: 0.05,
  });

  const counterTopMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe2e8,
    roughness: 0.18,
    metalness: 0.15,
    clearcoat: 0.8,
    clearcoatRoughness: 0.12,
  });

  const rugMat = new THREE.MeshStandardMaterial({
    color: 0x432b24,
    roughness: 0.96,
    metalness: 0.0,
  });

  const foodTrayMat = new THREE.MeshStandardMaterial({
    color: 0x8f9aa5,
    roughness: 0.42,
    metalness: 0.55,
  });

  return {
    bulkheadMat,
    roomFloorMat,
    cafeteriaFloorMat,
    kitchenFloorMat,
    quartersFloorMat,
    steelMat,
    kitchenSteelMat,
    darkRibMat,
    hazardMat,
    crtMat,
    glassMat,
    lockerMat,
    woodMat,
    mattressMat,
    blanketMat,
    pillowMat,
    chairCushionMat,
    counterTopMat,
    stoveGlowMat: new THREE.MeshBasicMaterial({ color: 0xff5a1f }),
    cyanGlowMat: new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
    greenGlowMat: new THREE.MeshBasicMaterial({ color: 0x34d399 }),
    amberGlowMat: new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
    redGlowMat: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    warmLampMat: new THREE.MeshBasicMaterial({ color: 0xffe4b0 }),
    rugMat,
    foodTrayMat,
  };
}

/** Procedural crisp backlit doorway room sign (zero external 404 assets!) */
function createRoomSignTexture(title: string, subtitle: string, accentHex: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const hexStr = `#${accentHex.toString(16).padStart(6, '0')}`;

  ctx.fillStyle = '#0c131d';
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle brushed metal bevel border
  ctx.strokeStyle = hexStr;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, c.width - 10, c.height - 10);

  // Glowing side accent bars
  ctx.fillStyle = hexStr;
  ctx.fillRect(14, 16, 12, c.height - 32);
  ctx.fillRect(c.width - 26, 16, 12, c.height - 32);

  // Crisp readable title
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px "Space Grotesk", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.toUpperCase(), c.width / 2, 50);

  // Subtitle
  ctx.fillStyle = hexStr;
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText(subtitle.toUpperCase(), c.width / 2, 92);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Helper to add a grounded solid furniture collider in local-room -> world coords */
function addWorldCollider(
  out: RoomBuildOutput,
  roomCenterX: number,
  roomCenterZ: number,
  side: -1 | 1,
  lx: number,
  lz: number,
  halfW: number,
  halfD: number,
): void {
  // side === 1: identity (wx = roomCenterX + lx, wz = roomCenterZ + lz)
  // side === -1: rotation.y = PI (wx = roomCenterX - lx, wz = roomCenterZ - lz)
  const wx = roomCenterX + lx * side;
  const wz = roomCenterZ + lz * side;
  out.colliders.push({
    minX: wx - halfW,
    maxX: wx + halfW,
    minZ: wz - halfD,
    maxZ: wz + halfD,
  });
}

/** Composite oversized Crew Bed (2.25m wide × 2.85m long!) */
function buildLargeBed(
  group: THREE.Group,
  mats: SharedRoomMaterials,
  x: number,
  z: number,
  rotY: number,
): void {
  const bed = new THREE.Group();
  bed.position.set(x, 0, z);
  bed.rotation.y = rotY;

  // Heavy bevel steel frame base grounded flush at y = 0
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.42, 2.75), mats.darkRibMat);
  base.position.y = 0.21;
  // Thick padded mattress
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.34, 2.6), mats.mattressMat);
  mattress.position.y = 0.59;
  // Cozy dark teal blanket covering lower 72%
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.22, 1.9), mats.blanketMat);
  blanket.position.set(0, 0.68, 0.34);
  // Folded top sheet lip
  const fold = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.14, 0.28), mats.pillowMat);
  fold.position.set(0, 0.74, -0.58);
  // Two plush pillows
  for (const px of [-0.52, 0.52]) {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.46), mats.pillowMat);
    pillow.position.set(px, 0.84, -1.0);
    bed.add(pillow);
  }
  // Tall wooden-trim headboard with glowing reading strip!
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.55, 0.18), mats.woodMat);
  headboard.position.set(0, 0.775, -1.36);
  const lampStrip = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 0.08), mats.warmLampMat);
  lampStrip.position.set(0, 1.38, -1.24);
  // Side nightstand cabinet
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.66, 0.68), mats.steelMat);
  stand.position.set(1.52, 0.33, -0.95);
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.24, 10), mats.warmLampMat);
  lampShade.position.set(1.52, 0.86, -0.95);

  bed.add(base, mattress, blanket, fold, headboard, lampStrip, stand, lampShade);
  group.add(bed);
}

/** Composite full-scale Hypersleep / Cryo Capsule (2.9m long × 1.38m wide × 1.75m tall!) */
function buildCryoCapsule(
  group: THREE.Group,
  mats: SharedRoomMaterials,
  x: number,
  z: number,
  rotY: number,
): void {
  const cap = new THREE.Group();
  cap.position.set(x, 0, z);
  cap.rotation.y = rotY;

  // Heavy mechanical pedestal base
  const ped = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.72, 2.86), mats.darkRibMat);
  ped.position.y = 0.36;
  // Brushed steel upper rim cradle
  const rim = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.24, 2.96), mats.kitchenSteelMat);
  rim.position.y = 0.82;
  // Padded sleep liner bed inside capsule
  const liner = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.14, 2.52), mats.mattressMat);
  liner.position.y = 0.96;
  // Pillow headrest
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.18, 0.38), mats.pillowMat);
  head.position.set(0, 1.06, -0.92);
  // Arched translucent cryo glass canopy dome!
  const dome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.64, 0.64, 2.65, 14, 1, false, 0, Math.PI),
    mats.glassMat,
  );
  dome.rotation.x = Math.PI / 2;
  dome.rotation.z = Math.PI / 2;
  dome.position.y = 0.98;
  // Front & rear bulkhead end-caps on the capsule
  const frontCap = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.78, 0.28), mats.steelMat);
  frontCap.position.set(0, 1.18, 1.32);
  const backCap = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.18, 0.34), mats.steelMat);
  backCap.position.set(0, 1.32, -1.32);
  // Glowing cyan biometric strips & control console pillar
  const glowL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 2.4), mats.cyanGlowMat);
  glowL.position.set(-0.68, 0.96, 0);
  const glowR = glowL.clone();
  glowR.position.x = 0.68;
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.12), mats.cyanGlowMat);
  panel.position.set(0, 1.48, -1.16);
  // Overhead umbilical conduit tube
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.4, 8), mats.steelMat);
  pipe.position.set(0, 2.95, -1.32);

  cap.add(ped, rim, liner, head, dome, frontCap, backCap, glowL, glowR, panel, pipe);
  group.add(cap);
}

/** Composite Dining Table + 4 Crew Chairs + Food Trays */
function buildDiningSet(
  group: THREE.Group,
  mats: SharedRoomMaterials,
  x: number,
  z: number,
): void {
  const set = new THREE.Group();
  set.position.set(x, 0, z);

  // Oversized 3.2m × 1.4m cafeteria table
  const top = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 1.42), mats.counterTopMat);
  top.position.y = 0.84;
  const edge = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.08, 1.48), mats.darkRibMat);
  edge.position.y = 0.78;
  for (const lx of [-1.15, 1.15]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 0.78, 10), mats.darkRibMat);
    leg.position.set(lx, 0.39, 0);
    set.add(leg);
  }

  // 4 Food trays & cups sitting on table surface
  for (const tx of [-0.95, 0.95]) {
    for (const tz of [-0.36, 0.36]) {
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.32), mats.foodTrayMat);
      tray.position.set(tx, 0.91, tz);
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.12, 8), mats.pillowMat);
      mug.position.set(tx + 0.14, 0.96, tz);
      set.add(tray, mug);
    }
  }

  // 4 Crew Chairs (2 per side)
  for (const cx of [-0.85, 0.85]) {
    for (const cz of [-1.05, 1.05]) {
      const chair = new THREE.Group();
      chair.position.set(cx, 0, cz);
      chair.rotation.y = cz < 0 ? 0 : Math.PI;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.56), mats.chairCushionMat);
      seat.position.y = 0.48;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.58, 0.1), mats.chairCushionMat);
      back.position.set(0, 0.8, -0.24);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.18, 0.46, 8), mats.steelMat);
      stem.position.y = 0.23;
      chair.add(seat, back, stem);
      set.add(chair);
    }
  }

  group.add(set);
}

/** Composite Kitchen Stove / Counter / Sink / Range Hood */
function buildKitchenLine(
  group: THREE.Group,
  mats: SharedRoomMaterials,
  x: number,
  z: number,
  lengthZ: number,
  withStove: boolean,
  withHood: boolean,
): void {
  const k = new THREE.Group();
  k.position.set(x, 0, z);

  // Stainless steel lower cabinet body
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.96, lengthZ), mats.kitchenSteelMat);
  cab.position.y = 0.48;
  // Countertop slab
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, lengthZ + 0.08), mats.counterTopMat);
  top.position.y = 1.0;
  // Toe kick
  const kick = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.12, lengthZ - 0.06), mats.darkRibMat);
  kick.position.y = 0.06;
  k.add(cab, top, kick);

  if (withStove) {
    // Glowing industrial electric burner rings + pots
    const stovePlate = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 3.2), mats.darkRibMat);
    stovePlate.position.set(0, 1.05, 0);
    k.add(stovePlate);
    for (const bx of [-0.32, 0.32]) {
      for (const bz of [-1.05, -0.35, 0.35, 1.05]) {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 12), mats.stoveGlowMat);
        ring.position.set(bx, 1.09, bz);
        k.add(ring);
      }
    }
    // Large stock pot sitting on front burner
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.34, 12), mats.kitchenSteelMat);
    pot.position.set(-0.32, 1.26, -0.35);
    k.add(pot);
    // Skillet pan
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.09, 12), mats.darkRibMat);
    pan.position.set(0.32, 1.14, 0.35);
    k.add(pan);
  } else {
    // Twin deep stainless wash sinks with curved faucet stems
    for (const sz of [-1.1, 1.1]) {
      const basin = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.1, 0.92), mats.darkRibMat);
      basin.position.set(0, 1.01, sz);
      const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.56, 8), mats.kitchenSteelMat);
      faucet.position.set(0.45, 1.32, sz);
      const spout = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.05), mats.kitchenSteelMat);
      spout.position.set(0.28, 1.58, sz);
      k.add(basin, faucet, spout);
    }
  }

  if (withHood) {
    // Overhead stainless commercial range hood & exhaust duct to ceiling
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, Math.min(lengthZ, 6.2)), mats.kitchenSteelMat);
    hood.position.set(0, 2.75, 0);
    const duct = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.9, 1.8), mats.darkRibMat);
    duct.position.set(0, 3.9, 0);
    const hoodLight = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, Math.min(lengthZ - 0.8, 5.0)), mats.warmLampMat);
    hoodLight.position.set(0, 2.42, 0);
    k.add(hood, duct, hoodLight);
  }

  group.add(k);
}

/** Composite Double Walk-In Fridge / Cold Storage Unit */
function buildFridgeBank(
  group: THREE.Group,
  mats: SharedRoomMaterials,
  x: number,
  z: number,
  rotY: number,
): void {
  const f = new THREE.Group();
  f.position.set(x, 0, z);
  f.rotation.y = rotY;
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.85, 1.25), mats.kitchenSteelMat);
  body.position.y = 1.425;
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.65, 0.08), mats.darkRibMat);
  seam.position.set(0, 1.42, 0.64);
  for (const hx of [-0.28, 0.28, -1.5, 1.5]) {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.14), mats.darkRibMat);
    handle.position.set(hx, 1.42, 0.7);
    f.add(handle);
  }
  const tempDisp = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.08), mats.cyanGlowMat);
  tempDisp.position.set(0, 2.52, 0.65);
  f.add(body, seam, tempDisp);
  group.add(f);
}

/**
 * Constructs a huge, richly furnished walk-in spaceship room branching off the main corridor!
 * Handles both Port (-X) and Starboard (+X) orientations, doorway framing, floor guide lines,
 * overhead backlit procedural canvas signage, and exact solid furniture collision boxes.
 */
export function buildConnectedRoom(
  parent: THREE.Group,
  spec: RoomPlacement,
  corridorHalfW: number,
  bayLen: number,
  ceilH: number,
  mats: SharedRoomMaterials,
  out: RoomBuildOutput,
  seedOffset: number,
): void {
  const roomW = spec.depth;
  const roomL = spec.baysWide * bayLen;
  const side = spec.side;
  const wallX = side * corridorHalfW;
  const roomCenterZ = -spec.bayStart * bayLen - roomL / 2;
  const outerX = wallX + side * roomW;
  const minX = Math.min(wallX, outerX);
  const maxX = Math.max(wallX, outerX);
  const minZ = roomCenterZ - roomL / 2;
  const maxZ = roomCenterZ + roomL / 2;
  const doorHalfW = 2.4; // Wide 4.8m unobstructed doorway!

  const roomGroup = new THREE.Group();
  parent.add(roomGroup);

  // Pick deck floor material tailored to each room type!
  const floorMat =
    spec.kind === 'cafeteria'
      ? mats.cafeteriaFloorMat
      : spec.kind === 'kitchen'
        ? mats.kitchenFloorMat
        : spec.kind === 'my_quarters' || spec.kind === 'crew_dorm'
          ? mats.quartersFloorMat
          : mats.roomFloorMat;

  // Floor & Ceiling slabs extending cleanly across full room footprint
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(roomW + 0.8, roomL + 0.4), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(wallX + side * (roomW / 2), 0.015, roomCenterZ);
  floor.receiveShadow = true;
  roomGroup.add(floor);

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(roomW + 0.8, roomL + 0.4), mats.darkRibMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(wallX + side * (roomW / 2), ceilH, roomCenterZ);
  roomGroup.add(ceil);

  // North & South End Walls of the room
  for (const ez of [minZ, maxZ]) {
    const endWall = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.4, ceilH, 0.45), mats.bulkheadMat);
    endWall.position.set(wallX + side * (roomW / 2), ceilH / 2, ez);
    endWall.receiveShadow = true;
    roomGroup.add(endWall);
  }

  // Determine whether this room opens into DEEP nested inner sub-rooms ("ROOM -> ROOM -> ROOM"!)
  const hasNestedSuite =
    (spec.kind === 'my_quarters' ||
      spec.kind === 'kitchen' ||
      spec.kind === 'medbay' ||
      spec.kind === 'cargo' ||
      spec.kind === 'cryo_hall' ||
      spec.kind === 'reactor_room' ||
      spec.kind === 'crew_dorm' ||
      spec.kind === 'command') &&
    !(spec.hasSpaceWindow && side === 1);
  const subDoorHalfW = 1.9;
  const subDepth = spec.kind === 'my_quarters' ? 7.4 : spec.kind === 'crew_dorm' ? 7.2 : 6.8;
  const vaultDepth = 6.2;
  const subLen =
    spec.kind === 'my_quarters' || spec.kind === 'crew_dorm'
      ? roomL - 0.6
      : spec.kind === 'kitchen'
        ? 8.2
        : 8.6;
  const subOuterX = outerX + side * subDepth;
  const vaultOuterX = subOuterX + side * vaultDepth;

  // Far Outer Wall (with optional panoramic space window OR wide doorway into nested inner sub-room!)
  if (spec.hasSpaceWindow && side === 1) {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, roomL), mats.bulkheadMat);
    sill.position.set(outerX, 0.475, roomCenterZ);
    const header = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, roomL), mats.steelMat);
    header.position.set(outerX, ceilH - 0.325, roomCenterZ);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(roomL - 0.4, ceilH - 1.6), mats.glassMat);
    glass.rotation.y = -Math.PI / 2;
    glass.position.set(outerX, 2.35, roomCenterZ);
    for (let mz = minZ + 4; mz < maxZ - 2; mz += 4) {
      const mul = new THREE.Mesh(new THREE.BoxGeometry(0.28, ceilH - 1.5, 0.28), mats.darkRibMat);
      mul.position.set(outerX, 2.35, mz);
      roomGroup.add(mul);
    }
    roomGroup.add(sill, header, glass);
  } else if (hasNestedSuite) {
    // Split outer wall cleanly around doorway opening(s) leading into the nested room(s)!
    const doorCenters =
      spec.kind === 'my_quarters' || spec.kind === 'crew_dorm'
        ? [roomCenterZ - roomL * 0.24, roomCenterZ + roomL * 0.24]
        : [roomCenterZ];
    const sorted = [...doorCenters].sort((a, b) => a - b);
    let cursor = minZ;
    for (const dc of sorted) {
      const gapMin = dc - subDoorHalfW;
      const gapMax = dc + subDoorHalfW;
      if (gapMin > cursor + 0.1) {
        const segL = gapMin - cursor;
        const wSeg = new THREE.Mesh(new THREE.BoxGeometry(0.45, ceilH, segL), mats.bulkheadMat);
        wSeg.position.set(outerX, ceilH / 2, cursor + segL / 2);
        wSeg.receiveShadow = true;
        roomGroup.add(wSeg);
      }
      // Doorway header lintel & frame posts
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.15, subDoorHalfW * 2 + 0.35), mats.darkRibMat);
      lintel.position.set(outerX, ceilH - 0.575, dc);
      roomGroup.add(lintel);
      for (const pz of [gapMin - 0.12, gapMax + 0.12]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.56, ceilH, 0.32), mats.steelMat);
        post.position.set(outerX, ceilH / 2, pz);
        roomGroup.add(post);
      }
      cursor = gapMax;
    }
    if (maxZ > cursor + 0.1) {
      const segL = maxZ - cursor;
      const wSeg = new THREE.Mesh(new THREE.BoxGeometry(0.45, ceilH, segL), mats.bulkheadMat);
      wSeg.position.set(outerX, ceilH / 2, cursor + segL / 2);
      wSeg.receiveShadow = true;
      roomGroup.add(wSeg);
    }
  } else {
    const outerWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, ceilH, roomL + 0.4), mats.bulkheadMat);
    outerWall.position.set(outerX, ceilH / 2, roomCenterZ);
    outerWall.receiveShadow = true;
    roomGroup.add(outerWall);
  }

  // Structural corner columns & overhead accent trim inside room
  for (const cz of [minZ + 0.5, roomCenterZ, maxZ - 0.5]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.68, ceilH, 0.68), mats.darkRibMat);
    col.position.set(outerX - side * 0.25, ceilH / 2, cz);
    roomGroup.add(col);
  }
  const accentMat = new THREE.MeshBasicMaterial({ color: spec.accentHex });
  out.disposables.push(accentMat);
  const sideStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, roomL - 1.2), accentMat);
  sideStrip.position.set(outerX - side * 0.26, 0.2, roomCenterZ);
  roomGroup.add(sideStrip);

  // Corridor-side Doorway Framing & Backlit Procedural Canvas Room Sign!
  const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.35, doorHalfW * 2 + 0.4), mats.darkRibMat);
  doorHeader.position.set(wallX, ceilH - 0.675, roomCenterZ);
  roomGroup.add(doorHeader);
  for (const sz of [-doorHalfW - 0.15, doorHalfW + 0.15]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.68, ceilH, 0.48), mats.steelMat);
    post.position.set(wallX, ceilH / 2, roomCenterZ + sz);
    roomGroup.add(post);
  }

  const signTex = createRoomSignTexture(spec.name, spec.subtitle, spec.accentHex);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  out.disposables.push(signTex, signMat);
  const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), signMat);
  signBoard.position.set(wallX - side * 0.34, ceilH - 0.82, roomCenterZ);
  signBoard.rotation.y = side === 1 ? -Math.PI / 2 : Math.PI / 2;
  roomGroup.add(signBoard);

  // If this room is a SAFE ROOM, enclose ALL 4 sides completely with a heavy lockable hydraulic blast door!
  if (spec.isSafeRoom) {
    const safeLeft = new THREE.Mesh(new THREE.BoxGeometry(0.28, ceilH - 1.32, doorHalfW + 0.12), mats.steelMat);
    safeLeft.position.set(wallX, (ceilH - 1.32) / 2, roomCenterZ - doorHalfW / 2);
    const safeRight = new THREE.Mesh(new THREE.BoxGeometry(0.28, ceilH - 1.32, doorHalfW + 0.12), mats.steelMat);
    safeRight.position.set(wallX, (ceilH - 1.32) / 2, roomCenterZ + doorHalfW / 2);

    const statusMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    out.disposables.push(statusMat);
    const stripOut = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 2.2), statusMat);
    stripOut.position.set(wallX - side * 0.32, ceilH - 1.32, roomCenterZ);
    const stripIn = stripOut.clone();
    stripIn.position.x = wallX + side * 0.32;

    // Inside backlit Safe Room plaque facing player
    const inSignTex = createRoomSignTexture('SAFE ROOM', 'PRESS [E] TO OPEN / SEAL', 0x22c55e);
    const inSignMat = new THREE.MeshBasicMaterial({ map: inSignTex });
    out.disposables.push(inSignTex, inSignMat);
    const inSign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.78), inSignMat);
    inSign.position.set(wallX + side * 0.34, ceilH - 0.82, roomCenterZ);
    inSign.rotation.y = side === 1 ? Math.PI / 2 : -Math.PI / 2;

    // Warm HDR cove light strips wrapping the Safe Room ceiling perimeter!
    const coveMat = new THREE.MeshBasicMaterial({ color: 0xffd596 });
    out.disposables.push(coveMat);
    const coveN = new THREE.Mesh(new THREE.BoxGeometry(roomW - 1.6, 0.1, 0.14), coveMat);
    coveN.position.set(wallX + side * (roomW / 2), ceilH - 0.25, minZ + 0.45);
    const coveS = coveN.clone();
    coveS.position.z = maxZ - 0.45;
    const coveOuter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, roomL - 1.4), coveMat);
    coveOuter.position.set(outerX - side * 0.45, ceilH - 0.25, roomCenterZ);

    // Emerald wall keypad right next to the Safe Room door
    const padIn = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.28), mats.greenGlowMat);
    padIn.position.set(wallX + side * 0.34, 1.38, roomCenterZ + doorHalfW + 0.42);
    const padOut = padIn.clone();
    padOut.position.x = wallX - side * 0.34;

    roomGroup.add(safeLeft, safeRight, stripOut, stripIn, inSign, coveN, coveS, coveOuter, padIn, padOut);

    out.safeDoors.push({
      x: wallX,
      z: roomCenterZ,
      side,
      leftPanel: safeLeft,
      rightPanel: safeRight,
      open: false,
      openAmount: 0,
      statusMat,
      roomName: spec.name,
      bounds: {
        minX: hasNestedSuite ? Math.min(minX, subOuterX, vaultOuterX) : minX,
        maxX: hasNestedSuite ? Math.max(maxX, subOuterX, vaultOuterX) : maxX,
        minZ,
        maxZ,
      },
    });

    // Save the FIRST Safe Room as the player's starting spawn inside their personal room!
    if (!out.safeSpawn) {
      out.safeSpawn = {
        x: wallX + side * 3.8,
        z: roomCenterZ,
        // Face outward toward beds, cryo capsules, and BOTH inner suite doorways (Washroom & Armory!)
        yaw: side === -1 ? Math.PI / 2 : -Math.PI / 2,
      };
    }
  }

  // Glowing Floor Guide Line branching straight from main spine into this doorway!
  const branchLen = corridorHalfW - 0.4;
  const branch = new THREE.Mesh(
    new THREE.PlaneGeometry(branchLen, 0.16),
    new THREE.MeshBasicMaterial({
      color: spec.accentHex,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );
  branch.rotation.x = -Math.PI / 2;
  branch.position.set(side * (branchLen / 2 + 0.2), 0.022, roomCenterZ);
  roomGroup.add(branch);

  // Ceiling Light Tubes inside the room (automatically driven by fast 4-light 2D dynamic pool!)
  for (let i = 0; i < spec.baysWide; i++) {
    const lz = minZ + bayLen * (i + 0.5);
    const lx = wallX + side * (roomW * 0.52);
    const tMat = new THREE.MeshBasicMaterial({ color: spec.lightHex });
    out.disposables.push(tMat);
    const tube = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 0.46), tMat);
    tube.position.set(lx, ceilH - 0.14, lz);
    roomGroup.add(tube);
    out.lightTubes.push({ x: lx, z: lz, tubeMat: tMat, baseInt: 7.4, seed: seedOffset + i * 2.1 });
  }

  // Register walkable zone & minimap rectangle!
  out.walkZones.push({
    minX: minX + 0.55,
    maxX: maxX - 0.55,
    minZ: minZ + 0.55,
    maxZ: maxZ - 0.55,
    name: spec.name,
  });
  // Doorway threshold connector zone so player glides effortlessly between corridor & room!
  out.walkZones.push({
    minX: Math.min(wallX - side * 1.4, wallX + side * 1.4),
    maxX: Math.max(wallX - side * 1.4, wallX + side * 1.4),
    minZ: roomCenterZ - (doorHalfW - 0.25),
    maxZ: roomCenterZ + (doorHalfW - 0.25),
    name: spec.name,
  });
  out.minimapRooms.push({
    name: spec.name,
    minX,
    maxX,
    minZ,
    maxZ,
    accent: `#${spec.accentHex.toString(16).padStart(6, '0')}`,
  });

  // ---- Populate Room Interior with Full-Scale Composite PBR Props & Exact Colliders ----
  const local = new THREE.Group();
  local.position.set(wallX, 0, roomCenterZ);
  // Rotate 180deg around Y for Port (-X) rooms so normals & PBR face winding stay 100% accurate!
  if (side === -1) local.rotation.y = Math.PI;
  roomGroup.add(local);

  if (spec.kind === 'my_quarters') {
    // Warm centerpiece floor rug
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 6.4), mats.rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(roomW * 0.5, 0.025, 0);
    local.add(rug);

    // 2 OVERSIZED CREW BEDS placed back-to-back along the central island pier between both inner suite doors!
    buildLargeBed(local, mats, roomW - 4.4, -0.1, 0);
    addWorldCollider(out, wallX, roomCenterZ, side, roomW - 4.4, -0.1, 1.15, 1.45);

    buildLargeBed(local, mats, roomW - 7.3, 0, Math.PI);
    addWorldCollider(out, wallX, roomCenterZ, side, roomW - 7.3, 0, 1.15, 1.45);

    // 2 LARGE HYPERSLEEP / CRYO CAPSULES tucked flush along north & south walls (clear aisles to Washroom & Armory!)
    buildCryoCapsule(local, mats, 6.2, -4.75, Math.PI / 2);
    addWorldCollider(out, wallX, roomCenterZ, side, 6.2, -4.75, 1.55, 0.85);

    buildCryoCapsule(local, mats, 6.2, 4.75, -Math.PI / 2);
    addWorldCollider(out, wallX, roomCenterZ, side, 6.2, 4.75, 1.55, 0.85);

    // Oversized Personal Study / Command Desk with Dual Monitors & Swivel Chair
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.84, 3.2), mats.woodMat);
    desk.position.set(2.4, 0.42, -3.9);
    const mon1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.92), mats.darkRibMat);
    mon1.position.set(2.15, 1.15, -3.2);
    const scr1 = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.48), mats.crtMat);
    scr1.rotation.y = Math.PI / 2;
    scr1.position.set(2.24, 1.15, -3.2);
    const mon2 = mon1.clone();
    mon2.position.z = -4.35;
    const scr2 = scr1.clone();
    scr2.position.z = -4.35;
    local.add(desk, mon1, scr1, mon2, scr2);
    addWorldCollider(out, wallX, roomCenterZ, side, 2.4, -3.9, 0.65, 1.65);

    // Tall Wardrobe Closet Bank
    const closet = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.85, 3.6), mats.lockerMat);
    closet.position.set(2.2, 1.425, 3.6);
    const closetTrim = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 3.65), mats.amberGlowMat);
    closetTrim.position.set(2.2, 2.82, 3.6);
    local.add(closet, closetTrim);
    addWorldCollider(out, wallX, roomCenterZ, side, 2.2, 3.6, 0.62, 1.85);

    // Useful supply pickup inside your room (placed cleanly in open walkway!)
    out.extraPickups.push({ x: wallX + side * 4.4, z: roomCenterZ + side * 1.9, kind: 'medkit' });
  } else if (spec.kind === 'cafeteria') {
    // 6 MASSIVE DINING TABLES + 24 CHAIRS across the 24m × 15m grand hall!
    const colXs = [4.6, 9.6];
    const rowZs = [-7.2, 0, 7.2];
    for (const tx of colXs) {
      for (const tz of rowZs) {
        buildDiningSet(local, mats, tx, tz);
        addWorldCollider(out, wallX, roomCenterZ, side, tx, tz, 1.65, 0.85);
      }
    }

    // Long Serving Buffet Counter with sneeze-guard glass along outer edge
    const buffet = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.0, 12.5), mats.kitchenSteelMat);
    buffet.position.set(roomW - 1.85, 0.5, 0);
    const sneeze = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 12.4), mats.glassMat);
    sneeze.position.set(roomW - 2.35, 1.32, 0);
    const buffetSign = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.45, 7.5), mats.amberGlowMat);
    buffetSign.position.set(roomW - 1.85, 3.1, 0);
    local.add(buffet, sneeze, buffetSign);
    addWorldCollider(out, wallX, roomCenterZ, side, roomW - 1.85, 0, 0.82, 6.4);

    // Glowing Drink & Ration Vending Machines on North Wall
    for (const vx of [4.2, 6.8]) {
      const vend = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.55, 1.05), mats.darkRibMat);
      vend.position.set(vx, 1.275, -roomL / 2 + 1.1);
      const vGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 1.65), mats.cyanGlowMat);
      vGlow.position.set(vx, 1.48, -roomL / 2 + 1.64);
      local.add(vend, vGlow);
      addWorldCollider(out, wallX, roomCenterZ, side, vx, -roomL / 2 + 1.1, 0.88, 0.62);
    }

    out.extraPickups.push({ x: wallX + side * 7.2, z: roomCenterZ - 3.6, kind: 'fuel' });
  } else if (spec.kind === 'kitchen') {
    // Full-scale Commercial Spaceship Galley / Kitchen!
    // 1. Two flanking Stove & Prep Counters leaving a clean walk-through center aisle into the Cold Freezer!
    buildKitchenLine(local, mats, roomW - 1.5, -4.1, 3.2, true, true);
    addWorldCollider(out, wallX, roomCenterZ, side, roomW - 1.5, -4.1, 0.9, 1.7);
    buildKitchenLine(local, mats, roomW - 1.5, 4.1, 3.2, true, true);
    addWorldCollider(out, wallX, roomCenterZ, side, roomW - 1.5, 4.1, 0.9, 1.7);

    // 2. Central Stainless Prep Island + Sink Station (shifted slightly toward corridor so Freezer path stays open!)
    buildKitchenLine(local, mats, roomW * 0.42, 0, 4.4, false, false);
    addWorldCollider(out, wallX, roomCenterZ, side, roomW * 0.42, 0, 0.9, 2.3);

    // 3. Double Walk-In Cold Storage Fridge & Freezer Banks
    buildFridgeBank(local, mats, 4.5, -roomL / 2 + 1.2, 0);
    addWorldCollider(out, wallX, roomCenterZ, side, 4.5, -roomL / 2 + 1.2, 1.85, 0.72);

    buildFridgeBank(local, mats, 4.5, roomL / 2 - 1.2, Math.PI);
    addWorldCollider(out, wallX, roomCenterZ, side, 4.5, roomL / 2 - 1.2, 1.85, 0.72);

    // 4. Stacked Provision Crates near entrance
    for (let i = 0; i < 3; i++) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.92, 1.15), mats.woodMat);
      crate.position.set(roomW - 4.4, 0.46 + (i === 2 ? 0.92 : 0), i === 2 ? -4.1 : -4.1 + i * 1.28);
      local.add(crate);
    }

    out.extraPickups.push({ x: wallX + side * (roomW * 0.3), z: roomCenterZ, kind: 'flare' });
  } else if (spec.kind === 'cryo_hall') {
    // 4 Massive Hypersleep Capsules in symmetrical chamber!
    const coords = [
      [roomW * 0.38, -3.2],
      [roomW * 0.38, 3.2],
      [roomW * 0.74, -3.2],
      [roomW * 0.74, 3.2],
    ];
    for (const [cx, cz] of coords) {
      buildCryoCapsule(local, mats, cx, cz, cz < 0 ? 0 : Math.PI);
      addWorldCollider(out, wallX, roomCenterZ, side, cx, cz, 0.85, 1.55);
    }
    out.extraPickups.push({ x: wallX + side * (roomW * 0.56), z: roomCenterZ, kind: 'medkit' });
  } else if (spec.kind === 'crew_dorm') {
    // Big shared Crew Dormitory: 4 oversized beds + 2 cryo pods!
    buildLargeBed(local, mats, roomW - 2.8, -6.5, 0);
    addWorldCollider(out, wallX, roomCenterZ, side, roomW - 2.8, -6.5, 1.15, 1.45);
    buildLargeBed(local, mats, roomW - 2.8, 0, 0);
    addWorldCollider(out, wallX, roomCenterZ, side, roomW - 2.8, 0, 1.15, 1.45);
    buildLargeBed(local, mats, roomW - 2.8, 6.5, Math.PI);
    addWorldCollider(out, wallX, roomCenterZ, side, roomW - 2.8, 6.5, 1.15, 1.45);
    buildCryoCapsule(local, mats, 4.4, -6.8, 0);
    addWorldCollider(out, wallX, roomCenterZ, side, 4.4, -6.8, 0.85, 1.55);
    buildCryoCapsule(local, mats, 4.4, 6.8, Math.PI);
    addWorldCollider(out, wallX, roomCenterZ, side, 4.4, 6.8, 0.85, 1.55);
  } else if (spec.kind === 'medbay') {
    // Hospital Operating Bed + Surgical Arm + Bio-Containment Tubes!
    const opBed = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.92, 2.8), mats.counterTopMat);
    opBed.position.set(roomW * 0.52, 0.46, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.6, 0.18), mats.kitchenSteelMat);
    arm.position.set(roomW * 0.52, 2.9, 0);
    const sLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 14), mats.warmLampMat);
    sLamp.position.set(roomW * 0.52, 2.2, 0);
    local.add(opBed, arm, sLamp);
    addWorldCollider(out, wallX, roomCenterZ, side, roomW * 0.52, 0, 0.85, 1.5);

    for (const tz of [-3.4, 3.4]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.5, 12), mats.steelMat);
      b.position.set(roomW - 2.4, 0.25, tz);
      const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.9, 12), mats.glassMat);
      gl.position.set(roomW - 2.4, 1.95, tz);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.45, 12), mats.steelMat);
      cap.position.set(roomW - 2.4, 3.6, tz);
      local.add(b, gl, cap);
      addWorldCollider(out, wallX, roomCenterZ, side, roomW - 2.4, tz, 1.05, 1.05);
    }
    out.extraPickups.push({ x: wallX + side * 3.5, z: roomCenterZ, kind: 'medkit' });
  } else if (spec.kind === 'cargo') {
    // Tall Cargo Storage Racks & Oversized Industrial Shipping Containers
    for (const cz of [-3.4, 3.4]) {
      const cont = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 4.2), mats.hazardMat);
      cont.position.set(roomW - 3.2, 1.3, cz);
      local.add(cont);
      addWorldCollider(out, wallX, roomCenterZ, side, roomW - 3.2, cz, 1.65, 2.15);
    }
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.4, 5.2), mats.steelMat);
    rack.position.set(4.2, 1.7, 0);
    local.add(rack);
    addWorldCollider(out, wallX, roomCenterZ, side, 4.2, 0, 0.78, 2.65);
    out.extraPickups.push({ x: wallX + side * (roomW * 0.52), z: roomCenterZ, kind: 'fuel' });
  } else if (spec.kind === 'command') {
    // Giant Oval Holo-Briefing War Table with floating wireframe ring!
    const tbl = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.2, 0.95, 20), mats.darkRibMat);
    tbl.position.set(roomW * 0.52, 0.475, 0);
    const holo = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.08, 10, 28), mats.cyanGlowMat);
    holo.rotation.x = Math.PI / 2;
    holo.position.set(roomW * 0.52, 1.55, 0);
    const holoCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), mats.greenGlowMat);
    holoCore.position.set(roomW * 0.52, 1.58, 0);
    local.add(tbl, holo, holoCore);
    addWorldCollider(out, wallX, roomCenterZ, side, roomW * 0.52, 0, 2.4, 2.4);
  } else if (spec.kind === 'reactor_room') {
    // Twin colossal glowing Fusion Reactor Core Turbines!
    for (const tz of [-3.2, 3.2]) {
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, ceilH - 0.3, 14), mats.steelMat);
      coil.position.set(roomW - 3.6, (ceilH - 0.3) / 2, tz);
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, ceilH - 1.2, 12), mats.amberGlowMat);
      glow.position.set(roomW - 3.6, (ceilH - 0.3) / 2, tz);
      local.add(coil, glow);
      addWorldCollider(out, wallX, roomCenterZ, side, roomW - 3.6, tz, 1.4, 1.4);
    }
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.0, 4.2), mats.darkRibMat);
    desk.position.set(3.8, 0.5, 0);
    local.add(desk);
    addWorldCollider(out, wallX, roomCenterZ, side, 3.8, 0, 0.72, 2.2);
  }

  // ---- BUILD REAL WALKABLE 3-LAYER NESTED ROOMS ("ROOM -> INNER SUITE -> DEEP VAULT"!) ----
  if (hasNestedSuite) {
    const sMinX = Math.min(outerX, subOuterX);
    const sMaxX = Math.max(outerX, subOuterX);
    const sMidX = outerX + side * (subDepth / 2);

    const buildSubShell = (
      subName: string,
      subSub: string,
      zc: number,
      len: number,
      accent: number,
      lightColor: number,
      subFloor: THREE.Material,
      withDeepDoor = false,
    ): THREE.Group => {
      const sMinZ = zc - len / 2;
      const sMaxZ = zc + len / 2;
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(subDepth + 0.5, len + 0.3), subFloor);
      fl.rotation.x = -Math.PI / 2;
      fl.position.set(sMidX, 0.022, zc);
      fl.receiveShadow = true;
      roomGroup.add(fl);

      const cl = new THREE.Mesh(new THREE.PlaneGeometry(subDepth + 0.5, len + 0.3), mats.darkRibMat);
      cl.rotation.x = Math.PI / 2;
      cl.position.set(sMidX, ceilH - 0.05, zc);
      roomGroup.add(cl);

      // Split back wall if a 3rd-layer Deep Vault branches off behind this inner suite!
      if (withDeepDoor) {
        const dHalf = 1.65;
        for (const [z0, z1] of [
          [sMinZ, zc - dHalf],
          [zc + dHalf, sMaxZ],
        ]) {
          const segL = z1 - z0;
          if (segL > 0.1) {
            const seg = new THREE.Mesh(new THREE.BoxGeometry(0.42, ceilH, segL), mats.bulkheadMat);
            seg.position.set(subOuterX, ceilH / 2, z0 + segL / 2);
            seg.receiveShadow = true;
            roomGroup.add(seg);
          }
        }
        const lint = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.12, dHalf * 2 + 0.32), mats.darkRibMat);
        lint.position.set(subOuterX, ceilH - 0.56, zc);
        roomGroup.add(lint);
        for (const pz of [zc - dHalf - 0.12, zc + dHalf + 0.12]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.54, ceilH, 0.3), mats.steelMat);
          post.position.set(subOuterX, ceilH / 2, pz);
          roomGroup.add(post);
        }
      } else {
        const backW = new THREE.Mesh(new THREE.BoxGeometry(0.42, ceilH, len + 0.3), mats.bulkheadMat);
        backW.position.set(subOuterX, ceilH / 2, zc);
        backW.receiveShadow = true;
        roomGroup.add(backW);
      }

      for (const ez of [sMinZ, sMaxZ]) {
        const ew = new THREE.Mesh(new THREE.BoxGeometry(subDepth + 0.3, ceilH, 0.36), mats.bulkheadMat);
        ew.position.set(sMidX, ceilH / 2, ez);
        roomGroup.add(ew);
      }

      // Inner backlit doorway sign facing the parent room
      const sSignTex = createRoomSignTexture(subName, subSub, accent);
      const sSignMat = new THREE.MeshBasicMaterial({ map: sSignTex });
      out.disposables.push(sSignTex, sSignMat);
      const sSign = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.66), sSignMat);
      sSign.position.set(outerX - side * 0.28, ceilH - 0.64, zc);
      sSign.rotation.y = side === 1 ? -Math.PI / 2 : Math.PI / 2;
      roomGroup.add(sSign);

      // Dedicated ceiling light tube inside the nested room
      const ltMat = new THREE.MeshBasicMaterial({ color: lightColor });
      out.disposables.push(ltMat);
      const lt = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.09, 0.36), ltMat);
      lt.position.set(sMidX, ceilH - 0.16, zc);
      roomGroup.add(lt);
      out.lightTubes.push({ x: sMidX, z: zc, tubeMat: ltMat, baseInt: 6.4, seed: seedOffset + zc });

      // Glowing floor accent line inside the inner suite
      const sLineMat = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.55, depthWrite: false });
      out.disposables.push(sLineMat);
      const sLine = new THREE.Mesh(new THREE.PlaneGeometry(subDepth - 0.8, 0.12), sLineMat);
      sLine.rotation.x = -Math.PI / 2;
      sLine.position.set(sMidX, 0.028, zc);
      roomGroup.add(sLine);

      // Register inner suite walkZone + doorway threshold connector + minimap rectangle!
      out.walkZones.push({
        minX: sMinX + 0.45,
        maxX: sMaxX - 0.45,
        minZ: sMinZ + 0.45,
        maxZ: sMaxZ - 0.45,
        name: subName,
      });
      out.walkZones.push({
        minX: Math.min(outerX - side * 1.1, outerX + side * 1.1),
        maxX: Math.max(outerX - side * 1.1, outerX + side * 1.1),
        minZ: zc - (subDoorHalfW - 0.25),
        maxZ: zc + (subDoorHalfW - 0.25),
        name: subName,
      });
      out.minimapRooms.push({
        name: subName,
        minX: sMinX,
        maxX: sMaxX,
        minZ: sMinZ,
        maxZ: sMaxZ,
        accent: `#${accent.toString(16).padStart(6, '0')}`,
      });

      const subLocal = new THREE.Group();
      subLocal.position.set(outerX, 0, zc);
      if (side === -1) subLocal.rotation.y = Math.PI;
      roomGroup.add(subLocal);
      return subLocal;
    };

    /** Builds a 3rd-layer deep chamber branching directly off the back wall of an inner suite! */
    const buildDeepVault = (
      vaultName: string,
      vaultSub: string,
      zc: number,
      len: number,
      accent: number,
      lightColor: number,
      floorMatSub: THREE.Material,
    ): THREE.Group => {
      const vMinX = Math.min(subOuterX, vaultOuterX);
      const vMaxX = Math.max(subOuterX, vaultOuterX);
      const vMidX = subOuterX + side * (vaultDepth / 2);
      const vMinZ = zc - len / 2;
      const vMaxZ = zc + len / 2;

      const fl = new THREE.Mesh(new THREE.PlaneGeometry(vaultDepth + 0.5, len + 0.3), floorMatSub);
      fl.rotation.x = -Math.PI / 2;
      fl.position.set(vMidX, 0.025, zc);
      fl.receiveShadow = true;
      roomGroup.add(fl);

      const cl = new THREE.Mesh(new THREE.PlaneGeometry(vaultDepth + 0.5, len + 0.3), mats.darkRibMat);
      cl.rotation.x = Math.PI / 2;
      cl.position.set(vMidX, ceilH - 0.08, zc);
      roomGroup.add(cl);

      const endBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, ceilH, len + 0.3), mats.bulkheadMat);
      endBack.position.set(vaultOuterX, ceilH / 2, zc);
      endBack.receiveShadow = true;
      roomGroup.add(endBack);

      for (const ez of [vMinZ, vMaxZ]) {
        const ew = new THREE.Mesh(new THREE.BoxGeometry(vaultDepth + 0.3, ceilH, 0.36), mats.bulkheadMat);
        ew.position.set(vMidX, ceilH / 2, ez);
        roomGroup.add(ew);
      }

      // Inner backlit sign inside the sub-room pointing into the 3rd-layer deep chamber!
      const vSignTex = createRoomSignTexture(vaultName, vaultSub, accent);
      const vSignMat = new THREE.MeshBasicMaterial({ map: vSignTex });
      out.disposables.push(vSignTex, vSignMat);
      const vSign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.58), vSignMat);
      vSign.position.set(subOuterX - side * 0.28, ceilH - 0.62, zc);
      vSign.rotation.y = side === 1 ? -Math.PI / 2 : Math.PI / 2;
      roomGroup.add(vSign);

      const vtMat = new THREE.MeshBasicMaterial({ color: lightColor });
      out.disposables.push(vtMat);
      const vt = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.09, 0.34), vtMat);
      vt.position.set(vMidX, ceilH - 0.18, zc);
      roomGroup.add(vt);
      out.lightTubes.push({ x: vMidX, z: zc, tubeMat: vtMat, baseInt: 5.8, seed: seedOffset + zc * 1.7 });

      const vLineMat = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.52, depthWrite: false });
      out.disposables.push(vLineMat);
      const vLine = new THREE.Mesh(new THREE.PlaneGeometry(vaultDepth - 0.8, 0.11), vLineMat);
      vLine.rotation.x = -Math.PI / 2;
      vLine.position.set(vMidX, 0.03, zc);
      roomGroup.add(vLine);

      // Register deep chamber walkable zone + doorway connector + minimap footprint!
      out.walkZones.push({
        minX: vMinX + 0.45,
        maxX: vMaxX - 0.45,
        minZ: vMinZ + 0.45,
        maxZ: vMaxZ - 0.45,
        name: vaultName,
      });
      out.walkZones.push({
        minX: Math.min(subOuterX - side * 1.05, subOuterX + side * 1.05),
        maxX: Math.max(subOuterX - side * 1.05, subOuterX + side * 1.05),
        minZ: zc - 1.4,
        maxZ: zc + 1.4,
        name: vaultName,
      });
      out.minimapRooms.push({
        name: vaultName,
        minX: vMinX,
        maxX: vMaxX,
        minZ: vMinZ,
        maxZ: vMaxZ,
        accent: `#${accent.toString(16).padStart(6, '0')}`,
      });

      const vLocal = new THREE.Group();
      vLocal.position.set(subOuterX, 0, zc);
      if (side === -1) vLocal.rotation.y = Math.PI;
      roomGroup.add(vLocal);
      return vLocal;
    };

    if (spec.kind === 'my_quarters') {
      const halfL = subLen / 2 - 0.15;
      // 1. Nested Private Washroom -> Steam Sauna Cell (3 layers deep!)
      const bathZ = roomCenterZ - roomL * 0.24;
      const bathLocal = buildSubShell('Private Washroom', 'Shower · Sauna Door', bathZ, halfL, 0x38bdf8, 0xe8f9ff, mats.kitchenFloorMat, true);
      const vanity = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.92, 1.5), mats.counterTopMat);
      vanity.position.set(2.4, 0.46, -halfL / 2 + 0.95);
      const mirror = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.05), mats.cyanGlowMat);
      mirror.rotation.y = 0;
      mirror.position.set(2.4, 1.65, -halfL / 2 + 0.48);
      bathLocal.add(vanity, mirror);
      addWorldCollider(out, outerX, bathZ, side, 2.4, -halfL / 2 + 0.95, 0.6, 0.85);

      const saunaLocal = buildDeepVault('Steam Sauna', 'Private Inner Room', bathZ, halfL - 0.2, 0x06b6d4, 0xb8eef8, mats.quartersFloorMat);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.52, halfL - 1.4), mats.woodMat);
      bench.position.set(vaultDepth - 1.15, 0.26, 0);
      const heater = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 0.95, 10), mats.darkRibMat);
      heater.position.set(2.2, 0.475, -halfL / 2 + 1.0);
      const glowRock = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), mats.stoveGlowMat);
      glowRock.position.set(2.2, 1.02, -halfL / 2 + 1.0);
      saunaLocal.add(bench, heater, glowRock);
      addWorldCollider(out, subOuterX, bathZ, side, vaultDepth - 1.15, 0, 0.68, (halfL - 1.4) / 2);

      // 2. Nested Private Armory -> Weapons Vault (3 layers deep!)
      const armZ = roomCenterZ + roomL * 0.24;
      const armLocal = buildSubShell('Private Armory', 'Gear · Vault Door', armZ, halfL, 0xf59e0b, 0xffe4b8, mats.roomFloorMat, true);
      const crate1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 1.15), mats.hazardMat);
      crate1.position.set(2.8, 0.36, -halfL / 2 + 1.05);
      const crate2 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 1.15), mats.woodMat);
      crate2.position.set(2.8, 0.36, halfL / 2 - 1.05);
      armLocal.add(crate1, crate2);
      out.extraPickups.push({ x: outerX + side * 3.4, z: armZ, kind: 'fuel' });

      const vaultLocal = buildDeepVault('Weapons Vault', 'Deep Security Room', armZ, halfL - 0.2, 0xef4444, 0xffd0c0, mats.roomFloorMat);
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.35, 3.0), mats.darkRibMat);
      rack.position.set(vaultDepth - 1.0, 1.175, 0);
      const rackTrim = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 3.05), mats.redGlowMat);
      rackTrim.position.set(vaultDepth - 1.0, 2.32, 0);
      vaultLocal.add(rack, rackTrim);
      addWorldCollider(out, subOuterX, armZ, side, vaultDepth - 1.0, 0, 0.55, 1.55);
      out.extraPickups.push({ x: subOuterX + side * 3.1, z: armZ, kind: 'medkit' });
    } else if (spec.kind === 'kitchen') {
      const fzLocal = buildSubShell('Cold Freezer', 'Sub-Zero · Deep Room', roomCenterZ, subLen, 0x06b6d4, 0xc7f2ff, mats.kitchenFloorMat, true);
      for (const rz of [-subLen / 2 + 1.15, subLen / 2 - 1.15]) {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.55, 0.95), mats.kitchenSteelMat);
        shelf.position.set(subDepth * 0.5, 1.275, rz);
        fzLocal.add(shelf);
        addWorldCollider(out, outerX, roomCenterZ, side, subDepth * 0.5, rz, 1.95, 0.55);
      }
      for (let i = -3; i <= 3; i++) {
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.85), mats.glassMat);
        strip.rotation.y = Math.PI / 2;
        strip.position.set(0.28, ceilH - 1.55, i * 0.48);
        fzLocal.add(strip);
      }
      out.extraPickups.push({ x: outerX + side * (subDepth * 0.45), z: roomCenterZ, kind: 'flare' });

      // 3rd Layer: Meat Locker / Ration Vault behind Cold Freezer!
      const lockLocal = buildDeepVault('Ration Vault', 'Deep Freezer Storage', roomCenterZ, 6.8, 0x38bdf8, 0xe0f8ff, mats.kitchenFloorMat);
      const boxA = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.6, 2.0), mats.hazardMat);
      boxA.position.set(vaultDepth - 1.35, 0.8, -1.6);
      const boxB = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.6, 2.0), mats.steelMat);
      boxB.position.set(vaultDepth - 1.35, 0.8, 1.6);
      lockLocal.add(boxA, boxB);
      addWorldCollider(out, subOuterX, roomCenterZ, side, vaultDepth - 1.35, -1.6, 0.85, 1.1);
      addWorldCollider(out, subOuterX, roomCenterZ, side, vaultDepth - 1.35, 1.6, 0.85, 1.1);
      out.extraPickups.push({ x: subOuterX + side * 2.8, z: roomCenterZ, kind: 'fuel' });
    } else if (spec.kind === 'medbay') {
      const isoLocal = buildSubShell('Isolation Lab', 'Containment · Inner Door', roomCenterZ, subLen, 0x38bdf8, 0xd4f4ff, mats.kitchenFloorMat, true);
      const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 2.0), mats.darkRibMat);
      consoleBox.position.set(2.4, 0.575, -subLen / 2 + 1.45);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.52), mats.crtMat);
      scr.rotation.x = -0.35;
      scr.position.set(2.4, 1.32, -subLen / 2 + 1.45);
      isoLocal.add(consoleBox, scr);
      addWorldCollider(out, outerX, roomCenterZ, side, 2.4, -subLen / 2 + 1.45, 0.65, 1.05);
      out.extraPickups.push({ x: outerX + side * 3.1, z: roomCenterZ + 1.6, kind: 'medkit' });

      // 3rd Layer: Specimen Bio-Chamber behind Isolation Lab!
      const bioLocal = buildDeepVault('Specimen Chamber', 'Sealed Bio-Vault', roomCenterZ, 7.0, 0x22d3ee, 0xcffafe, mats.roomFloorMat);
      const podBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.5, 14), mats.darkRibMat);
      podBase.position.set(vaultDepth - 2.3, 0.25, 0);
      const podGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 3.0, 14), mats.glassMat);
      podGlass.position.set(vaultDepth - 2.3, 1.95, 0);
      const podCore = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 1.8, 10), mats.greenGlowMat);
      podCore.position.set(vaultDepth - 2.3, 1.8, 0);
      bioLocal.add(podBase, podGlass, podCore);
      addWorldCollider(out, subOuterX, roomCenterZ, side, vaultDepth - 2.3, 0, 1.2, 1.2);
      out.extraPickups.push({ x: subOuterX + side * 1.9, z: roomCenterZ + 2.0, kind: 'flare' });
    } else if (spec.kind === 'cargo' || spec.kind === 'cryo_hall' || spec.kind === 'reactor_room' || spec.kind === 'command') {
      const subTitle =
        spec.kind === 'cargo'
          ? 'Freight Annex'
          : spec.kind === 'cryo_hall'
            ? 'Stasis Control'
            : spec.kind === 'reactor_room'
              ? 'Cooling Tunnel'
              : 'Server Room';
      const vaultTitle =
        spec.kind === 'cargo'
          ? 'Secret Cargo Vault'
          : spec.kind === 'cryo_hall'
            ? 'Deep Sleep Bay'
            : spec.kind === 'reactor_room'
              ? 'Core Control Booth'
              : 'Black Box Archive';
      const accent =
        spec.kind === 'cargo'
          ? 0xf59e0b
          : spec.kind === 'cryo_hall'
            ? 0x06b6d4
            : spec.kind === 'reactor_room'
              ? 0xef4444
              : 0x10b981;
      const midLocal = buildSubShell(subTitle, 'Inner Annex · Door', roomCenterZ, subLen, accent, 0xe2f0ff, mats.roomFloorMat, true);
      for (const rz of [-subLen / 2 + 1.25, subLen / 2 - 1.25]) {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.35, 1.05), mats.darkRibMat);
        rack.position.set(subDepth * 0.5, 1.175, rz);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.1, 1.08), mats.amberGlowMat);
        strip.position.set(subDepth * 0.5, 2.32, rz);
        midLocal.add(rack, strip);
        addWorldCollider(out, outerX, roomCenterZ, side, subDepth * 0.5, rz, 1.65, 0.62);
      }

      const vLocal = buildDeepVault(vaultTitle, 'Hidden Back Room', roomCenterZ, 6.8, accent, 0xfff0d6, mats.quartersFloorMat);
      if (spec.kind === 'cryo_hall') {
        buildCryoCapsule(vLocal, mats, vaultDepth - 2.3, 0, Math.PI / 2);
        addWorldCollider(out, subOuterX, roomCenterZ, side, vaultDepth - 2.3, 0, 1.55, 0.9);
      } else {
        const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.85, 3.0), mats.steelMat);
        consoleBox.position.set(vaultDepth - 1.25, 0.925, 0);
        const glow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 2.4), mats.cyanGlowMat);
        glow.position.set(vaultDepth - 1.85, 1.25, 0);
        vLocal.add(consoleBox, glow);
        addWorldCollider(out, subOuterX, roomCenterZ, side, vaultDepth - 1.25, 0, 0.7, 1.6);
      }
      out.extraPickups.push({ x: subOuterX + side * 2.4, z: roomCenterZ, kind: spec.kind === 'cargo' ? 'fuel' : 'medkit' });
    } else if (spec.kind === 'crew_dorm') {
      const halfL = subLen / 2 - 0.15;
      // 2-Branching Sub-Suites -> each opens into its own 3rd-layer deep back room!
      const zA = roomCenterZ - roomL * 0.24;
      const zB = roomCenterZ + roomL * 0.24;
      const wingA = buildSubShell('Bunk Wing A', 'Dorm · Inner Bath', zA, halfL, 0x10b981, 0xdcfce7, mats.quartersFloorMat, true);
      buildLargeBed(wingA, mats, 3.6, -halfL / 2 + 1.8, 0);
      addWorldCollider(out, outerX, zA, side, 3.6, -halfL / 2 + 1.8, 1.15, 1.45);
      const backA = buildDeepVault('Crew Washroom', 'Deep Annex Room', zA, halfL - 0.2, 0x38bdf8, 0xdcf7ff, mats.kitchenFloorMat);
      const sinkA = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.92, 2.2), mats.counterTopMat);
      sinkA.position.set(vaultDepth - 1.0, 0.46, 0);
      backA.add(sinkA);
      addWorldCollider(out, subOuterX, zA, side, vaultDepth - 1.0, 0, 0.6, 1.2);

      const wingB = buildSubShell('Rec Lounge', 'Lounge · Locker Room', zB, halfL, 0xf59e0b, 0xffeed0, mats.cafeteriaFloorMat, true);
      const tblB = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.82, 1.4), mats.woodMat);
      tblB.position.set(3.4, 0.41, 0);
      wingB.add(tblB);
      addWorldCollider(out, outerX, zB, side, 3.4, 0, 1.2, 0.8);
      const backB = buildDeepVault('Gear Locker Bay', 'Deep Storage Room', zB, halfL - 0.2, 0xef4444, 0xffe0d0, mats.roomFloorMat);
      const lockB = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.4, 3.2), mats.lockerMat);
      lockB.position.set(vaultDepth - 1.0, 1.2, 0);
      backB.add(lockB);
      addWorldCollider(out, subOuterX, zB, side, vaultDepth - 1.0, 0, 0.6, 1.7);
      out.extraPickups.push({ x: subOuterX + side * 2.7, z: zB, kind: 'flare' });
    }
  }
}
