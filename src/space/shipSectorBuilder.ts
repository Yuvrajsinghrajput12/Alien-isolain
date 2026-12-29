import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import type { SpaceTextures } from './textures';
import { SECTORS, type MiniMapRoom, type SectorId, type SectorSpec } from './types';
import {
  buildConnectedRoom,
  createSharedRoomMaterials,
  type RoomBuildOutput,
  type RoomPlacement,
  type SafeRoomDoor,
  type SolidCollider,
  type WalkZone,
} from './roomBuilder';

export interface BlastDoor {
  x: number;
  z: number;
  leftPanel: THREE.Mesh;
  rightPanel: THREE.Mesh;
  open: boolean;
  openAmount: number; // 0..1
  statusMat: THREE.MeshBasicMaterial;
}

export interface HideLocker {
  x: number;
  z: number;
  facingYaw: number;
  doorPivot: THREE.Group;
  openAmt: number;
}

export interface InteractivePickup {
  id: string;
  kind: 'code' | 'fuel' | 'battery' | 'flare' | 'medkit';
  x: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
}

export interface SmokePuff {
  sprite: THREE.Sprite;
  baseX: number;
  baseY: number;
  baseZ: number;
  speed: number;
  seed: number;
  baseScale: number;
}

export interface RippleRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  phase: number;
  speed: number;
  baseX: number;
  baseZ: number;
}

export interface RainSystem {
  lines: THREE.LineSegments;
  positions: Float32Array;
  speeds: Float32Array;
  count: number;
}

export interface BuiltShipSector {
  sector: SectorSpec;
  group: THREE.Group;
  corridorHalfW: number;
  lengthM: number;
  minZ: number;
  maxZ: number;
  doors: BlastDoor[];
  safeDoors: SafeRoomDoor[];
  safeSpawn: { x: number; z: number; yaw: number } | null;
  lockers: HideLocker[];
  pickups: InteractivePickup[];
  walkZones: WalkZone[];
  colliders: SolidCollider[];
  minimapRooms: MiniMapRoom[];
  transitPos: THREE.Vector3;
  codePos: THREE.Vector3 | null;
  shuttlePos: THREE.Vector3 | null;
  flickerLights: Array<{ light: THREE.PointLight; tubeMat: THREE.MeshBasicMaterial; baseInt: number; seed: number }>;
  lightTubes: Array<{ x: number; z: number; tubeMat: THREE.MeshBasicMaterial; baseInt: number; seed: number }>;
  areaLights: THREE.RectAreaLight[];
  ventPoints: THREE.Vector3[];
  smokePuffs: SmokePuff[];
  ripples: RippleRing[];
  rain: RainSystem;
  reflector: Reflector | null;
  setReflectionEnabled: (enabled: boolean) => void;
  dispose: () => void;
}

/** Massive multi-room layouts for each deck of the 15.0 KM starship! */
function getSectorRooms(sectorId: SectorId): RoomPlacement[] {
  if (sectorId === 'docking') {
    return [
      { kind: 'my_quarters', name: 'My Quarters', subtitle: 'Safe Room · Enclosed', side: -1, bayStart: 1, baysWide: 1, depth: 14, accentHex: 0x22c55e, lightHex: 0xffe8c2, isSafeRoom: true },
      { kind: 'cafeteria', name: 'Cafeteria', subtitle: 'Grand Dining Hall', side: 1, bayStart: 2, baysWide: 2, depth: 15, accentHex: 0x10b981, lightHex: 0xfff0d6, hasSpaceWindow: true },
      { kind: 'kitchen', name: 'Kitchen Galley', subtitle: 'Stove · Cold Storage', side: -1, bayStart: 3, baysWide: 1, depth: 14, accentHex: 0xf97316, lightHex: 0xffe8c2 },
      { kind: 'cryo_hall', name: 'Cryo Sleep Bay', subtitle: '4 Hypersleep Pods', side: -1, bayStart: 6, baysWide: 1, depth: 14, accentHex: 0x06b6d4, lightHex: 0xc2f2ff },
      { kind: 'cargo', name: 'Cargo Hold', subtitle: 'Freight & Equipment', side: 1, bayStart: 7, baysWide: 1, depth: 14, accentHex: 0xeab308, lightHex: 0xffe8bd },
      { kind: 'medbay', name: 'Medical Bay', subtitle: 'Infirmary & Bio-Tubes', side: -1, bayStart: 9, baysWide: 1, depth: 14, accentHex: 0x38bdf8, lightHex: 0xd9f4ff },
      { kind: 'command', name: 'Briefing Room', subtitle: 'Holo Star Map', side: 1, bayStart: 12, baysWide: 1, depth: 14, accentHex: 0x22c55e, lightHex: 0xd0fae5, hasSpaceWindow: true },
      { kind: 'crew_dorm', name: 'Crew Dorm', subtitle: 'Bunks & Sleep Pods', side: -1, bayStart: 13, baysWide: 2, depth: 14, accentHex: 0xf59e0b, lightHex: 0xffe9c7 },
    ];
  }
  if (sectorId === 'engineering') {
    return [
      { kind: 'reactor_room', name: 'Reactor Core A', subtitle: 'Fusion Turbines', side: -1, bayStart: 1, baysWide: 1, depth: 14, accentHex: 0xea580c, lightHex: 0xffd09b },
      { kind: 'cargo', name: 'Parts Depot', subtitle: 'Maintenance Cargo', side: 1, bayStart: 2, baysWide: 1, depth: 14, accentHex: 0xf59e0b, lightHex: 0xffe0b2 },
      { kind: 'cafeteria', name: 'Mess Hall', subtitle: 'Crew Cafeteria', side: 1, bayStart: 6, baysWide: 2, depth: 15, accentHex: 0x10b981, lightHex: 0xffe8c2, hasSpaceWindow: true },
      { kind: 'kitchen', name: 'Galley Kitchen', subtitle: 'Hot Meal Prep', side: -1, bayStart: 6, baysWide: 1, depth: 14, accentHex: 0xf97316, lightHex: 0xffe8c2 },
      { kind: 'reactor_room', name: 'Reactor Core B', subtitle: 'Primary Drive', side: -1, bayStart: 11, baysWide: 1, depth: 14, accentHex: 0xef4444, lightHex: 0xffcfb0 },
      { kind: 'my_quarters', name: 'Chief Quarters', subtitle: 'Beds & Capsules', side: 1, bayStart: 12, baysWide: 1, depth: 14, accentHex: 0xf59e0b, lightHex: 0xffe6bd },
    ];
  }
  if (sectorId === 'medical') {
    return [
      { kind: 'medbay', name: 'Trauma Ward', subtitle: 'Exam & Bio-Pods', side: -1, bayStart: 1, baysWide: 1, depth: 14, accentHex: 0x06b6d4, lightHex: 0xd0f4ff },
      { kind: 'my_quarters', name: 'Doctor Room', subtitle: 'Beds & Cryo Pods', side: 1, bayStart: 2, baysWide: 1, depth: 14, accentHex: 0x38bdf8, lightHex: 0xdcf7ff },
      { kind: 'cafeteria', name: 'Lab Cafeteria', subtitle: 'Research Dining', side: 1, bayStart: 6, baysWide: 2, depth: 15, accentHex: 0x10b981, lightHex: 0xe6fff5, hasSpaceWindow: true },
      { kind: 'kitchen', name: 'Med Kitchen', subtitle: 'Nutrition Galley', side: -1, bayStart: 6, baysWide: 1, depth: 14, accentHex: 0xf97316, lightHex: 0xffe8c2 },
      { kind: 'cryo_hall', name: 'Stasis Chamber', subtitle: 'Quarantine Pods', side: -1, bayStart: 11, baysWide: 1, depth: 14, accentHex: 0x06b6d4, lightHex: 0xb8eef8 },
      { kind: 'command', name: 'Bio Control', subtitle: 'Xeno Telemetry', side: 1, bayStart: 12, baysWide: 1, depth: 14, accentHex: 0x22c55e, lightHex: 0xd0fae5 },
    ];
  }
  if (sectorId === 'quarters') {
    return [
      { kind: 'my_quarters', name: 'My Quarters', subtitle: 'Safe Room · Enclosed', side: -1, bayStart: 1, baysWide: 1, depth: 16, accentHex: 0x22c55e, lightHex: 0xffe8c4, isSafeRoom: true },
      { kind: 'cafeteria', name: 'Grand Cafeteria', subtitle: 'Main Dining Deck', side: 1, bayStart: 2, baysWide: 2, depth: 16, accentHex: 0x10b981, lightHex: 0xfff3d9, hasSpaceWindow: true },
      { kind: 'kitchen', name: 'Master Kitchen', subtitle: 'Full Ship Galley', side: -1, bayStart: 3, baysWide: 1, depth: 15, accentHex: 0xf97316, lightHex: 0xffe6bf },
      { kind: 'crew_dorm', name: 'Crew Quarters', subtitle: 'Large Shared Dorm', side: -1, bayStart: 6, baysWide: 2, depth: 15, accentHex: 0x10b981, lightHex: 0xdcfce7 },
      { kind: 'command', name: 'Bridge Deck', subtitle: 'Ship Navigation', side: 1, bayStart: 8, baysWide: 1, depth: 15, accentHex: 0x06b6d4, lightHex: 0xc2f2ff, hasSpaceWindow: true },
      { kind: 'cryo_hall', name: 'VIP Cryo Bay', subtitle: '4 Officer Capsules', side: 1, bayStart: 12, baysWide: 1, depth: 14, accentHex: 0x38bdf8, lightHex: 0xd4f5ff },
    ];
  }
  // flight (Escape Shuttle Bay)
  return [
    { kind: 'cargo', name: 'Evac Armory', subtitle: 'Supply Staging', side: -1, bayStart: 1, baysWide: 1, depth: 14, accentHex: 0xef4444, lightHex: 0xffd1d1 },
    { kind: 'cafeteria', name: 'Pilot Lounge', subtitle: 'Flight Cafeteria', side: 1, bayStart: 2, baysWide: 2, depth: 15, accentHex: 0xf59e0b, lightHex: 0xffe8c2, hasSpaceWindow: true },
    { kind: 'kitchen', name: 'Crew Kitchen', subtitle: 'Galley & Rations', side: -1, bayStart: 4, baysWide: 1, depth: 14, accentHex: 0xf97316, lightHex: 0xffe8c2 },
    { kind: 'my_quarters', name: 'Officer Room', subtitle: 'Beds & Capsules', side: -1, bayStart: 7, baysWide: 1, depth: 14, accentHex: 0xf59e0b, lightHex: 0xffe6bd },
    { kind: 'command', name: 'Launch Control', subtitle: 'Shuttle Telemetry', side: 1, bayStart: 9, baysWide: 1, depth: 14, accentHex: 0x22c55e, lightHex: 0xd0fae5, hasSpaceWindow: true },
    { kind: 'medbay', name: 'Flight Infirmary', subtitle: 'Emergency Care', side: -1, bayStart: 12, baysWide: 1, depth: 14, accentHex: 0x38bdf8, lightHex: 0xd0f4ff },
  ];
}

/** Check if a given bay + side contains a connected room doorway so we carve open the wall cleanly! */
function findRoomCoveringBay(rooms: RoomPlacement[], bay: number, side: -1 | 1): RoomPlacement | null {
  for (const r of rooms) {
    if (r.side === side && bay >= r.bayStart && bay < r.bayStart + r.baysWide) {
      return r;
    }
  }
  return null;
}

/**
 * Generates a colossal, multi-room Sevastopol-style starship deck!
 * 18 rich architectural bays × 12m = 216m playable spine + huge 14–16m deep walk-in rooms
 * (My Quarters with oversized beds & capsules, 24m Grand Cafeteria, Commercial Kitchen,
 * Cryo Sleep Bay, Cargo Hold, Medbay, Briefing/Bridge, Reactor Rooms) stretching 40m+ wide!
 */
export function buildShipSector(
  tex: SpaceTextures,
  sectorIndex: number,
  collectedCodes: Set<string>,
  isSoftwareGl: boolean,
): BuiltShipSector {
  const sector = SECTORS[sectorIndex];
  const group = new THREE.Group();
  const lengthM = 216; // 18 huge bays × 12m!
  const bayLen = 12;
  const bays = lengthM / bayLen;
  const corridorHalfW = 5.4; // Grand 10.8m wide main spine!
  const ceilH = 4.9; // Tall industrial starship ceiling!
  const minZ = -lengthM;
  const maxZ = 0;

  // High-fidelity PBR Bulkhead panels with condensation drip clearcoat sheen!
  const bulkheadMat = new THREE.MeshPhysicalMaterial({
    map: tex.bulkheadMap,
    normalMap: tex.bulkheadNormal,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: tex.bulkheadRough,
    roughness: 0.76,
    metalnessMap: tex.bulkheadMetal,
    metalness: 0.72,
    clearcoat: 0.48,
    clearcoatRoughnessMap: tex.bulkheadRough,
    envMapIntensity: 1.25,
  });

  // Realistic Rain-Soaked Deck Grating (transparent puddle cutouts reveal real-time Reflector mirror on GPU!)
  const floorMat = new THREE.MeshPhysicalMaterial({
    map: tex.grateMap,
    normalMap: tex.grateNormal,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughnessMap: tex.grateRough,
    roughness: 0.68,
    metalnessMap: tex.grateMetal,
    metalness: 0.85,
    clearcoat: 1.0,
    clearcoatRoughnessMap: tex.puddleRough,
    envMapIntensity: isSoftwareGl ? 2.2 : 1.55,
    transparent: !isSoftwareGl,
    alphaMap: !isSoftwareGl ? tex.puddleAlpha : null,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const steelMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b4652,
    roughness: 0.28,
    metalness: 0.92,
    anisotropy: 0.65,
    clearcoat: 0.35,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.45,
  });
  const darkRibMat = new THREE.MeshStandardMaterial({
    color: 0x181e26,
    roughness: 0.54,
    metalness: 0.76,
    envMapIntensity: 1.1,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    map: tex.hazardMap,
    roughness: 0.55,
    metalness: 0.22,
  });
  const crtMat = new THREE.MeshBasicMaterial({ map: tex.crtMap });
  const accentStripMat = new THREE.MeshBasicMaterial({ color: sector.accentHex });
  const lockerMat = new THREE.MeshPhysicalMaterial({
    color: 0x45505a,
    roughness: 0.38,
    metalness: 0.74,
    clearcoat: 0.4,
    clearcoatRoughness: 0.32,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7cb8d4,
    transparent: true,
    opacity: 0.24,
    roughness: 0.05,
    metalness: 0.12,
    clearcoat: 1.0,
    depthWrite: false,
  });

  const sharedMats = createSharedRoomMaterials(
    tex,
    bulkheadMat,
    steelMat,
    darkRibMat,
    hazardMat,
    crtMat,
    glassMat,
    lockerMat,
  );

  const doors: BlastDoor[] = [];
  const lockers: HideLocker[] = [];
  const pickups: InteractivePickup[] = [];
  const flickerLights: BuiltShipSector['flickerLights'] = [];
  const lightTubes: BuiltShipSector['lightTubes'] = [];
  const areaLights: THREE.RectAreaLight[] = [];
  const ventPoints: THREE.Vector3[] = [];
  const smokePuffs: SmokePuff[] = [];
  const ripples: RippleRing[] = [];
  let codePos: THREE.Vector3 | null = null;
  let reflector: Reflector | null = null;

  // Main spine walkable zone!
  const walkZones: WalkZone[] = [
    {
      minX: -corridorHalfW + 0.65,
      maxX: corridorHalfW - 0.65,
      minZ: minZ + 1.2,
      maxZ: maxZ - 1.1,
      name: 'Main Corridor',
    },
  ];
  const colliders: SolidCollider[] = [];
  const minimapRooms: MiniMapRoom[] = [];
  const rooms = getSectorRooms(sector.id);

  const guideMat = new THREE.MeshBasicMaterial({
    color: sector.id === 'flight' ? 0x22c55e : 0x34d399,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });

  // Real-time Wet-Deck Road Reflection Mirror under main spine puddles
  if (!isSoftwareGl) {
    const mirrorGeo = new THREE.PlaneGeometry(corridorHalfW * 2 + 1.0, lengthM + 4);
    reflector = new Reflector(mirrorGeo, {
      clipBias: 0.004,
      textureWidth: 256,
      textureHeight: 256,
      color: 0x708396,
    });
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.set(0, 0.002, -lengthM / 2);
    group.add(reflector);
  }

  // Wet Industrial Main Spine Floor Slab
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(corridorHalfW * 2 + 1.8, lengthM + 8), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.012, -lengthM / 2);
  floor.receiveShadow = true;
  group.add(floor);

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(corridorHalfW * 2 + 1.8, lengthM + 8), darkRibMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, ceilH, -lengthM / 2);
  group.add(ceil);

  // Subtle puddle-sheen fallback pools for software WebGL parity
  const sheenMat = isSoftwareGl
    ? new THREE.MeshBasicMaterial({
        color: sector.lightHex,
        transparent: true,
        opacity: 0.09,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    : null;

  // Build ALL connected walk-in rooms off Port & Starboard walls!
  const roomOut: RoomBuildOutput = {
    walkZones,
    colliders,
    minimapRooms,
    lightTubes,
    safeDoors: [],
    safeSpawn: null,
    disposables: [],
    extraPickups: [],
    extraLockers: [],
  };
  rooms.forEach((rm, idx) => {
    buildConnectedRoom(group, rm, corridorHalfW, bayLen, ceilH, sharedMats, roomOut, idx * 7.3 + sectorIndex * 11);
  });

  // Helper to spawn a pickup mesh cleanly
  const addPickupMesh = (id: string, kind: InteractivePickup['kind'], x: number, z: number) => {
    const col = kind === 'fuel' ? 0xf97316 : kind === 'flare' ? 0xef4444 : 0x38bdf8;
    const pm = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.36, 0.42),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.42, metalness: 0.35, emissive: col, emissiveIntensity: 0.4 }),
    );
    box.position.y = 0.22;
    pm.add(box);
    pm.position.set(x, 0, z);
    group.add(pm);
    pickups.push({ id, kind, x, z, mesh: pm, collected: false });
  };

  // Add extra pickups placed inside connected rooms!
  roomOut.extraPickups.forEach((ep, i) => {
    addPickupMesh(`${sector.id}_rm_${ep.kind}_${i}`, ep.kind, ep.x, ep.z);
  });

  // Build 18 richly sculpted octagonal bays along the main spine!
  for (let i = 0; i < bays; i++) {
    const bz = -i * bayLen - bayLen / 2;
    const hasSideRoom = Boolean(findRoomCoveringBay(rooms, i, -1) || findRoomCoveringBay(rooms, i, 1));
    const isWindowBay = (i === 5 || i === 10 || i === 15) && !findRoomCoveringBay(rooms, i, 1);
    const isDoorBay = (i === 5 || i === 10 || i === 15) && !hasSideRoom;
    const isTransitBay = i === 0;
    const isShuttleBay = sector.id === 'flight' && i === bays - 1;

    // Thick Chamfered Bulkhead Arch Ribs at each bay joint
    const archZ = -i * bayLen;
    for (const sx of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.75, ceilH, 0.72), darkRibMat);
      col.position.set(sx * (corridorHalfW - 0.15), ceilH / 2, archZ);
      group.add(col);

      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.7, 0.62), steelMat);
      strut.position.set(sx * (corridorHalfW - 0.72), ceilH - 0.48, archZ);
      strut.rotation.z = sx * 0.72;
      group.add(strut);

      // Side overhead steam/coolant pipes running full bay length
      for (const py of [ceilH - 0.85, ceilH - 0.5]) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, bayLen, 8), steelMat);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(sx * (corridorHalfW - 0.42), py, bz);
        group.add(pipe);
      }
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(corridorHalfW * 2, 0.54, 0.76), steelMat);
    header.position.set(0, ceilH - 0.14, archZ);
    group.add(header);

    // Side walls — carve WIDE open doorway if a connected room attaches to this bay!
    for (const sx of [-1, 1]) {
      const attached = findRoomCoveringBay(rooms, i, sx as -1 | 1);
      if (attached) {
        const roomCenterZ = -attached.bayStart * bayLen - (attached.baysWide * bayLen) / 2;
        const doorHalfW = 2.4;
        const bayMinZ = bz - bayLen / 2;
        const bayMaxZ = bz + bayLen / 2;
        const holeMinZ = roomCenterZ - doorHalfW;
        const holeMaxZ = roomCenterZ + doorHalfW;

        // Fill solid bulkhead wall segments outside the 4.8m doorway opening!
        if (bayMaxZ > holeMaxZ) {
          const segLen = bayMaxZ - Math.max(bayMinZ, holeMaxZ);
          if (segLen > 0.1) {
            const segZ = Math.max(bayMinZ, holeMaxZ) + segLen / 2;
            const seg = new THREE.Mesh(new THREE.BoxGeometry(0.42, ceilH, segLen), bulkheadMat);
            seg.position.set(sx * corridorHalfW, ceilH / 2, segZ);
            group.add(seg);
          }
        }
        if (bayMinZ < holeMinZ) {
          const segLen = Math.min(bayMaxZ, holeMinZ) - bayMinZ;
          if (segLen > 0.1) {
            const segZ = bayMinZ + segLen / 2;
            const seg = new THREE.Mesh(new THREE.BoxGeometry(0.42, ceilH, segLen), bulkheadMat);
            seg.position.set(sx * corridorHalfW, ceilH / 2, segZ);
            group.add(seg);
          }
        }
        continue;
      }

      if (isWindowBay && sx === 1) {
        const sill = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, bayLen), bulkheadMat);
        sill.position.set(sx * corridorHalfW, 0.475, bz);
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.65, bayLen), steelMat);
        topRail.position.set(sx * corridorHalfW, ceilH - 0.325, bz);
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(bayLen - 0.4, ceilH - 1.55), glassMat);
        pane.rotation.y = -Math.PI / 2;
        pane.position.set(sx * (corridorHalfW + 0.05), 2.55, bz);
        for (const mz of [-3.6, 0, 3.6]) {
          const mul = new THREE.Mesh(new THREE.BoxGeometry(0.24, ceilH - 1.55, 0.2), darkRibMat);
          mul.position.set(sx * corridorHalfW, 2.55, bz + mz);
          group.add(mul);
        }
        group.add(sill, topRail, pane);
      } else {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.42, ceilH, bayLen), bulkheadMat);
        wall.position.set(sx * corridorHalfW, ceilH / 2, bz);
        wall.receiveShadow = true;
        group.add(wall);

        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, bayLen - 0.8), accentStripMat);
        strip.position.set(sx * (corridorHalfW - 0.08), 0.18, bz);
        group.add(strip);

        const hz = new THREE.Mesh(new THREE.PlaneGeometry(bayLen, 0.28), hazardMat);
        hz.rotation.y = sx === 1 ? -Math.PI / 2 : Math.PI / 2;
        hz.position.set(sx * (corridorHalfW - 0.22), 0.42, bz);
        group.add(hz);
      }
    }

    // Ceiling recessed vent grate (Alien drops from here!)
    if (i % 3 === 1) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 1.5), darkRibMat);
      vent.position.set(0, ceilH - 0.06, bz);
      group.add(vent);
      ventPoints.push(new THREE.Vector3(0, ceilH - 0.1, bz));
    }

    // Center recessed directional floor guide strip & forward chevron
    if (i < (sector.id === 'flight' ? bays : 15)) {
      const centerRail = new THREE.Mesh(new THREE.PlaneGeometry(0.16, bayLen - 1.2), guideMat);
      centerRail.rotation.x = -Math.PI / 2;
      centerRail.position.set(0, 0.018, bz);
      group.add(centerRail);

      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.9), guideMat);
        wing.rotation.x = -Math.PI / 2;
        wing.rotation.z = side * 0.65;
        wing.position.set(side * 0.26, 0.022, bz - 2.2);
        group.add(wing);
      }
    }

    // Billowing volumetric smoke / steam plumes
    if (i % 2 === 1) {
      const smMat = new THREE.SpriteMaterial({
        map: tex.smokeMap,
        color: i % 4 === 1 ? 0x99b4c9 : 0x8ea4b5,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      });
      const spr = new THREE.Sprite(smMat);
      const baseX = (i % 4 === 1 ? -1 : 1) * 1.3;
      const baseY = 0.95;
      const baseZ = bz;
      const baseScale = 4.8;
      spr.position.set(baseX, baseY, baseZ);
      spr.scale.set(baseScale, baseScale * 0.68, 1);
      group.add(spr);
      smokePuffs.push({
        sprite: spr,
        baseX,
        baseY,
        baseZ,
        speed: 0.3 + Math.random() * 0.22,
        seed: i * 3.1 + sectorIndex * 4.3,
        baseScale,
      });
    }

    // Glowing overhead fluorescent tube (real lighting driven by fast 4-light 2D pool!)
    const tubeMat = new THREE.MeshBasicMaterial({ color: sector.lightHex });
    const tube = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.1, 0.4), tubeMat);
    tube.position.set(0, ceilH - 0.16, bz);
    group.add(tube);

    if (i % 2 === 0 || isDoorBay || isTransitBay || isShuttleBay) {
      lightTubes.push({ x: 0, z: bz, tubeMat, baseInt: isShuttleBay ? 8.2 : 5.8, seed: i * 1.9 + sectorIndex * 5 });
      if (sheenMat) {
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 8.2), sheenMat);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(0, 0.019, bz);
        group.add(pool);
      }
    }

    // Hydraulic Sliding Blast Doors!
    if (isDoorBay) {
      const dz = bz;
      const frameL = new THREE.Mesh(new THREE.BoxGeometry(3.3, ceilH, 0.58), darkRibMat);
      frameL.position.set(-corridorHalfW + 1.65, ceilH / 2, dz);
      const frameR = frameL.clone();
      frameR.position.x = corridorHalfW - 1.65;
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(corridorHalfW * 2, 1.45, 0.64), darkRibMat);
      lintel.position.set(0, ceilH - 0.72, dz);
      const leftPanel = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.45, 0.24), steelMat);
      leftPanel.position.set(-1.08, 1.72, dz);
      const rightPanel = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.45, 0.24), steelMat);
      rightPanel.position.set(1.08, 1.72, dz);
      const statusMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 0.3), statusMat);
      strip.position.set(0, 3.48, dz + 0.22);
      const stripBack = strip.clone();
      stripBack.position.z = dz - 0.22;
      group.add(frameL, frameR, lintel, leftPanel, rightPanel, strip, stripBack);
      doors.push({ x: 0, z: dz, leftPanel, rightPanel, open: false, openAmount: 0, statusMat });
    }

    // Vented Hiding Lockers along solid corridor wall bays
    if (i === 5 || i === 8 || i === 14) {
      const side = -1;
      if (!findRoomCoveringBay(rooms, i, side)) {
        const lx = side * (corridorHalfW - 0.68);
        const lz = bz + 2.2;
        const lockerGroup = new THREE.Group();
        lockerGroup.position.set(lx, 0, lz);
        lockerGroup.rotation.y = Math.PI / 2;
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.38, 0.85), lockerMat);
        body.position.y = 1.19;
        const top = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.9), darkRibMat);
        top.position.y = 2.42;
        const doorPivot = new THREE.Group();
        doorPivot.position.set(-0.54, 0, 0.44);
        const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.08, 2.28, 0.08), steelMat);
        doorMesh.position.set(0.54, 1.14, 0);
        const ventBadge = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.04), new THREE.MeshBasicMaterial({ color: 0x34d399 }));
        ventBadge.position.set(0.54, 2.02, 0.06);
        doorPivot.add(doorMesh, ventBadge);
        lockerGroup.add(body, top, doorPivot);
        group.add(lockerGroup);
        lockers.push({ x: lx, z: lz, facingYaw: -Math.PI / 2, doorPivot, openAmt: 0 });
      }
    }

    // Retro CRT Console + Access Code Terminal (1 per sector = 5 Escape Codes!)
    if (i === 14) {
      const codeId = `code_${sector.id}`;
      const cx = corridorHalfW - 1.35;
      const cz = bz - 1.6;
      const desk = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.95, 1.65), steelMat);
      desk.position.set(cx, 0.475, cz);
      const mon = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.52, 0.62), darkRibMat);
      mon.position.set(cx, 1.22, cz);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.36), crtMat);
      screen.rotation.y = -Math.PI / 2;
      screen.position.set(cx - 0.285, 1.22, cz);
      group.add(desk, mon, screen);
      colliders.push({ minX: cx - 0.68, maxX: cx + 0.68, minZ: cz - 0.88, maxZ: cz + 0.88 });

      if (!collectedCodes.has(codeId)) {
        codePos = new THREE.Vector3(cx - 0.95, 0, cz + 0.5);
        const card = new THREE.Group();
        const chip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.22), new THREE.MeshBasicMaterial({ color: 0x4ade80 }));
        const beacon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.24, 2.6, 8, 1, true),
          new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.34, depthWrite: false }),
        );
        beacon.position.y = 1.3;
        card.add(chip, beacon);
        card.position.set(cx - 0.35, 1.05, cz + 0.5);
        group.add(card);
        pickups.push({ id: codeId, kind: 'code', x: cx - 0.95, z: cz + 0.5, mesh: card, collected: false });
      }
    }

    // Salvage Supplies along the spine
    if (i === 4 || i === 8 || i === 15) {
      const kind: InteractivePickup['kind'] = i === 4 ? 'fuel' : i === 8 ? 'flare' : 'medkit';
      addPickupMesh(`${sector.id}_${kind}_${i}`, kind, i % 2 === 0 ? -2.4 : 2.4, bz);
    }
  }

  // Front Endcap + High-Speed 15 KM Transit Rail Terminal
  const backEnd = new THREE.Mesh(new THREE.BoxGeometry(corridorHalfW * 2 + 1, ceilH, 0.6), darkRibMat);
  backEnd.position.set(0, ceilH / 2, 0.3);
  group.add(backEnd);

  const transitPos = new THREE.Vector3(-corridorHalfW + 1.15, 0, -4.5);
  const trDesk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 1.6), steelMat);
  trDesk.position.set(transitPos.x, 0.675, transitPos.z);
  const trScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.62), crtMat);
  trScreen.rotation.y = Math.PI / 2;
  trScreen.position.set(transitPos.x + 0.56, 1.05, transitPos.z);
  const trSign = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 1.4), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  trSign.position.set(transitPos.x, 2.35, transitPos.z);
  group.add(trDesk, trScreen, trSign);

  // Far Endcap — Either Airlock Bulkhead OR the 15.0 KM ESCAPE SHUTTLE POD!
  let shuttlePos: THREE.Vector3 | null = null;
  if (sector.id === 'flight') {
    shuttlePos = new THREE.Vector3(0, 0, minZ + 7.5);
    const pod = new THREE.Group();
    pod.position.copy(shuttlePos);
    const hull = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8, 2.4, 5.6, 12),
      new THREE.MeshStandardMaterial({ color: 0xdce3eb, roughness: 0.38, metalness: 0.62 }),
    );
    hull.rotation.x = Math.PI / 2;
    hull.position.y = 2.0;
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, 0.4), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    beacon.position.set(0, 3.85, 2.6);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.32, 0.6), hazardMat);
    stripe.position.set(0, 0.25, 2.7);
    pod.add(hull, beacon, stripe);
    group.add(pod);
  }
  const farEnd = new THREE.Mesh(new THREE.BoxGeometry(corridorHalfW * 2 + 1, ceilH, 0.6), darkRibMat);
  farEnd.position.set(0, ceilH / 2, minZ - 0.3);
  group.add(farEnd);

  // Falling Coolant Rain Storm streaks across the main corridor spine
  const rainCount = 190;
  const rainPositions = new Float32Array(rainCount * 6);
  const rainSpeeds = new Float32Array(rainCount);
  for (let i = 0; i < rainCount; i++) {
    const rx = (Math.random() - 0.5) * (corridorHalfW * 1.85);
    const ry = Math.random() * ceilH;
    const rz = -Math.random() * lengthM;
    const len = 0.3 + Math.random() * 0.28;
    rainPositions[i * 6] = rx;
    rainPositions[i * 6 + 1] = ry;
    rainPositions[i * 6 + 2] = rz;
    rainPositions[i * 6 + 3] = rx;
    rainPositions[i * 6 + 4] = ry - len;
    rainPositions[i * 6 + 5] = rz;
    rainSpeeds[i] = 7.5 + Math.random() * 4.5;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xc2e2fa,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  group.add(rainLines);

  // Animated Expanding Raindrop Ripple Rings across wet deck puddles
  const rippleGeo = new THREE.PlaneGeometry(1.05, 1.05);
  for (let i = 0; i < 16; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      map: tex.rippleMap,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const rm = new THREE.Mesh(rippleGeo, rMat);
    const bx = (Math.random() - 0.5) * (corridorHalfW * 1.65);
    const bz = -4 - Math.random() * (lengthM - 10);
    rm.rotation.x = -Math.PI / 2;
    rm.position.set(bx, 0.025, bz);
    group.add(rm);
    ripples.push({
      mesh: rm,
      mat: rMat,
      phase: Math.random(),
      speed: 0.72 + Math.random() * 0.55,
      baseX: bx,
      baseZ: bz,
    });
  }

  return {
    sector,
    group,
    corridorHalfW,
    lengthM,
    minZ,
    maxZ,
    doors,
    safeDoors: roomOut.safeDoors,
    safeSpawn: roomOut.safeSpawn,
    lockers,
    pickups,
    walkZones,
    colliders,
    minimapRooms,
    transitPos,
    codePos,
    shuttlePos,
    flickerLights,
    lightTubes,
    areaLights,
    ventPoints,
    smokePuffs,
    ripples,
    rain: { lines: rainLines, positions: rainPositions, speeds: rainSpeeds, count: rainCount },
    reflector,
    setReflectionEnabled: (enabled: boolean) => {
      if (reflector) reflector.visible = enabled;
      floorMat.transparent = enabled && !isSoftwareGl;
      floorMat.alphaMap = enabled && !isSoftwareGl ? tex.puddleAlpha : null;
      floorMat.envMapIntensity = enabled && !isSoftwareGl ? 1.55 : 2.2;
      floorMat.needsUpdate = true;
    },
    dispose: () => {
      reflector?.getRenderTarget().dispose();
      rainGeo.dispose();
      rainMat.dispose();
      rippleGeo.dispose();
      for (const r of ripples) r.mat.dispose();
      for (const s of smokePuffs) s.sprite.material.dispose();
      for (const d of roomOut.disposables) d.dispose();
    },
  };
}

/**
 * Builds the breathtaking Deep-Space Void Backdrop outside panoramic windows:
 * dense starfield, colossal swirling Gas Giant planet, orbital ring, and the
 * massive 15.0 KM exterior hull spine stretching across space!
 */
export function buildDeepSpaceBackdrop(tex: SpaceTextures): THREE.Group {
  const space = new THREE.Group();

  const starCount = 1600;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const r = 180 + Math.random() * 60;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xdbeafe, size: 0.72, sizeAttenuation: true, fog: false }),
  );
  space.add(stars);

  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(52, 32, 24),
    new THREE.MeshStandardMaterial({ map: tex.planetMap, roughness: 0.85, metalness: 0.05, fog: false }),
  );
  planet.position.set(126, 16, -98);
  space.add(planet);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(64, 92, 48),
    new THREE.MeshBasicMaterial({
      color: 0xc2a078,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.34,
      fog: false,
    }),
  );
  ring.rotation.x = Math.PI * 0.42;
  ring.rotation.y = 0.25;
  ring.position.copy(planet.position);
  space.add(ring);

  const starLight = new THREE.DirectionalLight(0xfff0d2, 2.2);
  starLight.position.set(60, 45, 40);
  space.add(starLight);

  const hullMat = new THREE.MeshStandardMaterial({ map: tex.hullMap, roughness: 0.55, metalness: 0.75, fog: false });
  const spine = new THREE.Mesh(new THREE.BoxGeometry(12, 18, 300), hullMat);
  spine.position.set(42, -14, -108);
  space.add(spine);
  for (let z = -240; z <= 30; z += 28) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(22, 4, 5), hullMat);
    fin.position.set(42, -4, z);
    const navLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 8, 8),
      new THREE.MeshBasicMaterial({ color: z % 56 === 0 ? 0xef4444 : 0xf59e0b, fog: false }),
    );
    navLight.position.set(53, -2, z);
    space.add(fin, navLight);
  }

  return space;
}
