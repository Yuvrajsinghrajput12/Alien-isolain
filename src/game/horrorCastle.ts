import * as THREE from 'three';
import type { ProceduralTextures } from './textures';

/**
 * Massive Fully Enclosed 3-Floor × 40-Room = 120-Room Grand Horror Castle.
 * Built with InstancedMesh for smooth 60 FPS WebGL rendering + nearest-6 real torch PointLight pool.
 */
export const CASTLE_FLOORS = 3;
export const CASTLE_COLS = 8; // 8 × 5 = 40 rooms per floor × 3 floors = 120 rooms!
export const CASTLE_ROWS = 5;
export const ROOM_SIZE = 7.0; // 56m × 35m colossal footprint
export const FLOOR_HEIGHT = 4.8; // 14.4m+ enclosed multi-floor interior!
export const WALL_THICK = 0.52;
export const DOOR_WIDTH = 2.6;
export const DOOR_HEIGHT = 3.1;

export type CastleRoomTheme =
  | 'grand_hall'
  | 'prison_cell'
  | 'guard_room'
  | 'armory'
  | 'storage'
  | 'dining'
  | 'kitchen'
  | 'library'
  | 'alchemy'
  | 'quarters'
  | 'royal'
  | 'crypt'
  | 'war_room'
  | 'vault'
  | 'sanctum'
  | 'stair_well';

export interface CastleRoomInfo {
  roomNumber: number; // 1..120
  floor: number; // 1..3
  col: number;
  row: number;
  theme: CastleRoomTheme;
  label: string;
  isMetalFloor: boolean;
  centerX: number;
  centerY: number;
  centerZ: number;
}

export interface GrandHorrorCastle {
  group: THREE.Group;
  centerX: number;
  centerZ: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  gateWorldX: number;
  gateWorldZ: number;
  rooms: CastleRoomInfo[];
  torchPositions: THREE.Vector3[];
  torchLights: THREE.PointLight[];
  bossSpawnPos: THREE.Vector3;
  lootPositions: THREE.Vector3[];
  patrolSpawns: THREE.Vector3[];
  isInside(x: number, z: number, pad?: number): boolean;
  getFloorHeight(x: number, z: number, currentFootY: number): number | null;
  resolveCollision(pos: THREE.Vector3, radius: number, footY: number): void;
  getRoomInfo(x: number, footY: number, z: number): CastleRoomInfo | null;
  updateLights(playerX: number, playerY: number, playerZ: number, time: number, intensityScale: number): void;
}

function themeLabel(theme: CastleRoomTheme): string {
  switch (theme) {
    case 'grand_hall': return 'Grand Entrance Hall';
    case 'prison_cell': return 'Prison Dungeon Cell';
    case 'guard_room': return 'Guard Barracks';
    case 'armory': return 'Weapon Armory';
    case 'storage': return 'Dark Supply Vault';
    case 'dining': return 'Banquet Dining Hall';
    case 'kitchen': return 'Medieval Kitchen';
    case 'library': return 'Cursed Library';
    case 'alchemy': return 'Alchemy Laboratory';
    case 'quarters': return 'Knight Quarters';
    case 'royal': return 'Royal Bedchamber';
    case 'crypt': return 'Crypt Gallery';
    case 'war_room': return 'War Command Room';
    case 'vault': return 'Gilded Treasure Vault';
    case 'sanctum': return 'Boss Sanctum';
    case 'stair_well': return 'Grand Staircase';
  }
}

function pickTheme(floorIdx: number, col: number, row: number): CastleRoomTheme {
  // Stairwells at fixed mirrored positions connecting all 3 floors cleanly
  if (floorIdx === 0 && ((col === 0 && row === 2) || (col === 7 && row === 2))) return 'stair_well';
  if (floorIdx === 1 && ((col === 0 && row === 2) || (col === 7 && row === 2) || (col === 3 && row === 0) || (col === 4 && row === 0))) return 'stair_well';
  if (floorIdx === 2 && ((col === 3 && row === 0) || (col === 4 && row === 0))) return 'stair_well';

  if (floorIdx === 0) {
    // Ground floor: Grand entrance at bottom center, Prison wing on West/North-West, Armory East
    if (row === 4 && (col === 3 || col === 4)) return 'grand_hall';
    if (col <= 2 && row <= 3) return 'prison_cell';
    if (col >= 5 && row <= 1) return 'armory';
    if (row === 0 && col >= 3 && col <= 4) return 'guard_room';
    if ((col + row) % 3 === 0) return 'storage';
    return 'guard_room';
  }
  if (floorIdx === 1) {
    // Floor 2: Library, Dining Hall, Kitchen, Alchemy Labs, Knight Quarters
    if (col >= 2 && col <= 5 && row === 2) return 'dining';
    if (col <= 1 && row >= 3) return 'kitchen';
    if (col >= 5 && row <= 1) return 'alchemy';
    if (col <= 2 && row <= 1) return 'library';
    return 'quarters';
  }
  // Floor 3: Boss Sanctum center-north, Crypt Gallery, Royal Chambers, Treasure Vaults
  if (col >= 3 && col <= 4 && row >= 1 && row <= 2) return 'sanctum';
  if (col <= 1 && row <= 1) return 'vault';
  if (col >= 6 && row <= 1) return 'vault';
  if (row === 4) return 'crypt';
  if (col >= 2 && col <= 5 && row === 3) return 'war_room';
  return 'royal';
}

export function buildGrandHorrorCastle(
  tex: ProceduralTextures,
  centerX: number,
  centerZ: number,
): GrandHorrorCastle {
  const group = new THREE.Group();
  group.position.set(centerX, 0, centerZ);

  const totalW = CASTLE_COLS * ROOM_SIZE; // 56m
  const totalD = CASTLE_ROWS * ROOM_SIZE; // 35m
  const halfW = totalW / 2;
  const halfD = totalD / 2;
  const minX = centerX - halfW;
  const maxX = centerX + halfW;
  const minZ = centerZ - halfD;
  const maxZ = centerZ + halfD;
  const gateLocalZ = halfD; // South face (+Z) faces spawn road!

  const stoneMat = new THREE.MeshStandardMaterial({
    map: tex.castleStone,
    bumpMap: tex.castleBump,
    bumpScale: 0.14,
    normalMap: tex.castleNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.9,
    metalness: 0.06,
    color: 0xbec5d1,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    map: tex.cobbleStone,
    bumpMap: tex.cobbleBump,
    bumpScale: 0.09,
    normalMap: tex.cobbleNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.92,
    color: 0x9aa2b0,
  });
  const ceilMat = new THREE.MeshStandardMaterial({
    color: 0x262b35,
    roughness: 0.96,
    metalness: 0.04,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2a303c,
    roughness: 0.42,
    metalness: 0.88,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: tex.darkTimber,
    bumpMap: tex.timberBump,
    bumpScale: 0.06,
    roughness: 0.82,
    color: 0x7c5b40,
  });
  const clothRedMat = new THREE.MeshStandardMaterial({ color: 0x6b1d26, roughness: 0.88 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a43f, roughness: 0.28, metalness: 0.86 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa63d });
  const alchemyMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
  const bloodMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const roofMat = new THREE.MeshStandardMaterial({
    map: tex.roofSlate,
    bumpMap: tex.roofBump,
    bumpScale: 0.08,
    roughness: 0.82,
  });

  // Collect transforms for InstancedMesh batching (ultra fast!)
  const wallMatrices: THREE.Matrix4[] = [];
  const barMatrices: THREE.Matrix4[] = [];
  const torchMatrices: THREE.Matrix4[] = [];
  const flameMatrices: THREE.Matrix4[] = [];
  const tableMatrices: THREE.Matrix4[] = [];
  const crateMatrices: THREE.Matrix4[] = [];
  const shelfMatrices: THREE.Matrix4[] = [];
  const altarMatrices: THREE.Matrix4[] = [];
  const bedMatrices: THREE.Matrix4[] = [];
  const flaskGreenMatrices: THREE.Matrix4[] = [];
  const flaskRedMatrices: THREE.Matrix4[] = [];
  const bannerMatrices: THREE.Matrix4[] = [];
  const stepMatrices: THREE.Matrix4[] = [];

  const torchPositions: THREE.Vector3[] = [];
  const lootPositions: THREE.Vector3[] = [];
  const patrolSpawns: THREE.Vector3[] = [];
  const rooms: CastleRoomInfo[] = [];

  const dummy = new THREE.Object3D();
  const pushBox = (arr: THREE.Matrix4[], x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    arr.push(dummy.matrix.clone());
  };

  // Room coordinate helpers (local to group)
  const roomLocalCenter = (col: number, row: number): [number, number] => [
    -halfW + (col + 0.5) * ROOM_SIZE,
    -halfD + (row + 0.5) * ROOM_SIZE,
  ];

  // Solid Outer Walls + Full Roof Slabs + Floor Slabs (completely enclosed/packed!)
  for (let f = 0; f < CASTLE_FLOORS; f++) {
    const baseY = f * FLOOR_HEIGHT;
    const isTop = f === CASTLE_FLOORS - 1;
    const isGround = f === 0;

    // Floor slabs per room (skip slab above staircase opening so player climbs cleanly!)
    for (let row = 0; row < CASTLE_ROWS; row++) {
      for (let col = 0; col < CASTLE_COLS; col++) {
        const [rx, rz] = roomLocalCenter(col, row);
        const roomNumber = f * (CASTLE_COLS * CASTLE_ROWS) + row * CASTLE_COLS + col + 1;
        const theme = pickTheme(f, col, row);

        const isHoleBelowStair =
          (f === 1 && ((col === 0 && row === 2) || (col === 7 && row === 2))) ||
          (f === 2 && ((col === 3 && row === 0) || (col === 4 && row === 0)));

        if (!isHoleBelowStair) {
          const slab = new THREE.Mesh(
            new THREE.BoxGeometry(ROOM_SIZE + 0.06, 0.24, ROOM_SIZE + 0.06),
            floorMat,
          );
          slab.position.set(rx, baseY + (isGround ? 0.05 : -0.1), rz);
          slab.receiveShadow = true;
          group.add(slab);
        }

        // Enclosed ceiling slab on top floor (fully packed roof!)
        if (isTop) {
          const cSlab = new THREE.Mesh(
            new THREE.BoxGeometry(ROOM_SIZE + 0.08, 0.34, ROOM_SIZE + 0.08),
            ceilMat,
          );
          cSlab.position.set(rx, baseY + FLOOR_HEIGHT, rz);
          group.add(cSlab);
        }

        rooms.push({
          roomNumber,
          floor: f + 1,
          col,
          row,
          theme,
          label: themeLabel(theme),
          isMetalFloor: theme === 'prison_cell' || theme === 'armory' || theme === 'stair_well',
          centerX: centerX + rx,
          centerY: baseY,
          centerZ: centerZ + rz,
        });

        // Add Grand Walkable Stone Staircase going UP to next floor
        if (f === 0 && ((col === 0 && row === 2) || (col === 7 && row === 2))) {
          // Staircase climbs North (-Z) from z = rz + 3.1 to rz - 3.1
          const steps = 12;
          for (let s = 0; s < steps; s++) {
            const t = (s + 0.5) / steps;
            const sy = baseY + t * FLOOR_HEIGHT;
            const sz = rz + (ROOM_SIZE / 2 - 0.5) - t * (ROOM_SIZE - 1.0);
            pushBox(stepMatrices, rx, sy * 0.5 + baseY * 0.5, sz, 3.6, sy - baseY + 0.2, (ROOM_SIZE - 1.0) / steps + 0.12);
          }
        }
        if (f === 1 && ((col === 3 && row === 0) || (col === 4 && row === 0))) {
          // Staircase climbs South (+Z) from z = rz - 3.1 to rz + 3.1
          const steps = 12;
          for (let s = 0; s < steps; s++) {
            const t = (s + 0.5) / steps;
            const sy = baseY + t * FLOOR_HEIGHT;
            const sz = rz - (ROOM_SIZE / 2 - 0.5) + t * (ROOM_SIZE - 1.0);
            pushBox(stepMatrices, rx, (sy + baseY) * 0.5, sz, 3.6, sy - baseY + 0.2, (ROOM_SIZE - 1.0) / steps + 0.12);
          }
        }

        // Interior themed furnishings (kept clear of center doorway paths!)
        const cornerX = col % 2 === 0 ? -1 : 1;
        const cornerZ = row % 2 === 0 ? -1 : 1;
        if (theme === 'prison_cell') {
          // Iron jail cell cage divider inside the room (with open gate!)
          for (let b = -3; b <= 3; b++) {
            if (Math.abs(b) === 0 || b === 1) continue; // open walkable jail door!
            pushBox(barMatrices, rx + b * 0.65, baseY + 1.8, rz - 0.6, 0.08, 3.6, 0.08);
          }
          // Prison bed cot
          pushBox(bedMatrices, rx - 2.1, baseY + 0.35, rz - 2.1, 1.8, 0.45, 0.95);
          // Iron chain table / bucket crate
          pushBox(crateMatrices, rx + 2.2, baseY + 0.42, rz - 2.2, 0.72, 0.72, 0.72);
        } else if (theme === 'library') {
          pushBox(shelfMatrices, rx - 2.4, baseY + 1.45, rz - 2.2, 1.5, 2.9, 0.55);
          pushBox(shelfMatrices, rx + 2.4, baseY + 1.45, rz - 2.2, 1.5, 2.9, 0.55);
          pushBox(tableMatrices, rx + 1.8, baseY + 0.45, rz + 1.8, 1.5, 0.85, 0.9);
        } else if (theme === 'dining') {
          pushBox(tableMatrices, rx, baseY + 0.48, rz, 2.8, 0.88, 1.15);
          pushBox(bannerMatrices, rx, baseY + 0.93, rz, 2.3, 0.05, 0.8);
        } else if (theme === 'kitchen' || theme === 'armory' || theme === 'storage') {
          pushBox(tableMatrices, rx + cornerX * 2.0, baseY + 0.46, rz + cornerZ * 2.0, 1.6, 0.88, 0.85);
          pushBox(crateMatrices, rx - cornerX * 2.1, baseY + 0.44, rz - cornerZ * 2.1, 0.9, 0.85, 0.9);
          pushBox(crateMatrices, rx - cornerX * 2.1, baseY + 1.25, rz - cornerZ * 2.1, 0.65, 0.65, 0.65);
        } else if (theme === 'alchemy') {
          pushBox(tableMatrices, rx - 1.9, baseY + 0.48, rz - 1.9, 1.7, 0.9, 0.85);
          pushBox(flaskGreenMatrices, rx - 2.2, baseY + 1.15, rz - 1.9, 0.24, 0.48, 0.24);
          pushBox(flaskRedMatrices, rx - 1.6, baseY + 1.12, rz - 1.9, 0.22, 0.42, 0.22);
        } else if (theme === 'royal' || theme === 'quarters') {
          pushBox(bedMatrices, rx + cornerX * 2.0, baseY + 0.4, rz + cornerZ * 1.9, 1.9, 0.56, 2.2);
          pushBox(shelfMatrices, rx - cornerX * 2.3, baseY + 1.2, rz + cornerZ * 2.2, 1.3, 2.3, 0.5);
        } else if (theme === 'crypt') {
          pushBox(altarMatrices, rx, baseY + 0.48, rz - 1.6, 2.1, 0.9, 1.0);
        } else if (theme === 'vault') {
          pushBox(crateMatrices, rx - 1.8, baseY + 0.45, rz - 1.8, 1.1, 0.82, 0.85);
          pushBox(flaskGreenMatrices, rx + 1.8, baseY + 0.5, rz - 1.8, 0.42, 0.42, 0.42);
        } else if (theme === 'sanctum') {
          pushBox(altarMatrices, rx, baseY + 0.55, rz - 1.5, 2.4, 1.0, 1.3);
          pushBox(flaskRedMatrices, rx, baseY + 1.35, rz - 1.5, 0.46, 0.6, 0.46);
        } else if (theme === 'war_room') {
          pushBox(tableMatrices, rx, baseY + 0.48, rz, 2.4, 0.88, 1.6);
        }

        // Flickering wall torch in ~every other room for authentic horror light rhythm
        if ((col + row + f) % 2 === 0 || theme === 'grand_hall' || theme === 'sanctum' || theme === 'stair_well') {
          const tx = rx + (col < CASTLE_COLS / 2 ? -ROOM_SIZE / 2 + 0.44 : ROOM_SIZE / 2 - 0.44);
          const tz = rz;
          const ty = baseY + 2.65;
          pushBox(torchMatrices, tx, ty - 0.25, tz, 0.14, 0.52, 0.14);
          pushBox(flameMatrices, tx, ty + 0.12, tz, 0.22, 0.28, 0.22);
          torchPositions.push(new THREE.Vector3(centerX + tx, ty + 0.15, centerZ + tz));
        }

        // Generous castle loot & zombie patrol spots
        if ((roomNumber % 5 === 0 || theme === 'vault' || theme === 'armory' || theme === 'sanctum') && f < 3) {
          lootPositions.push(new THREE.Vector3(centerX + rx + 1.5, baseY + 0.18, centerZ + rz + 1.2));
        }
        if (theme !== 'grand_hall' && theme !== 'stair_well' && (col + row * 2 + f) % 3 === 0) {
          patrolSpawns.push(new THREE.Vector3(centerX + rx, baseY, centerZ + rz));
        }

        // --- Interior Open-Doorway Partition Walls ---
        const sideSeg = (ROOM_SIZE - DOOR_WIDTH) / 2;
        const lintelH = FLOOR_HEIGHT - DOOR_HEIGHT;

        // East dividing wall (between col and col+1)
        if (col < CASTLE_COLS - 1) {
          const wx = rx + ROOM_SIZE / 2;
          pushBox(wallMatrices, wx, baseY + FLOOR_HEIGHT / 2, rz - (DOOR_WIDTH / 2 + sideSeg / 2), WALL_THICK, FLOOR_HEIGHT, sideSeg);
          pushBox(wallMatrices, wx, baseY + FLOOR_HEIGHT / 2, rz + (DOOR_WIDTH / 2 + sideSeg / 2), WALL_THICK, FLOOR_HEIGHT, sideSeg);
          pushBox(wallMatrices, wx, baseY + DOOR_HEIGHT + lintelH / 2, rz, WALL_THICK, lintelH, DOOR_WIDTH + 0.1);
        }

        // South dividing wall (between row and row+1)
        if (row < CASTLE_ROWS - 1) {
          const wz = rz + ROOM_SIZE / 2;
          pushBox(wallMatrices, rx - (DOOR_WIDTH / 2 + sideSeg / 2), baseY + FLOOR_HEIGHT / 2, wz, sideSeg, FLOOR_HEIGHT, WALL_THICK);
          pushBox(wallMatrices, rx + (DOOR_WIDTH / 2 + sideSeg / 2), baseY + FLOOR_HEIGHT / 2, wz, sideSeg, FLOOR_HEIGHT, WALL_THICK);
          pushBox(wallMatrices, rx, baseY + DOOR_HEIGHT + lintelH / 2, wz, DOOR_WIDTH + 0.1, lintelH, WALL_THICK);
        }
      }
    }

    // Thick SOLID Outer Walls on all 4 sides (leaves grand front arched entrance open on Ground Floor!)
    const wallH = FLOOR_HEIGHT;
    const outerT = 1.25;
    // North outer wall
    pushBox(wallMatrices, 0, baseY + wallH / 2, -halfD, totalW + outerT, wallH, outerT);
    // West & East outer walls
    pushBox(wallMatrices, -halfW, baseY + wallH / 2, 0, outerT, wallH, totalD + outerT);
    pushBox(wallMatrices, halfW, baseY + wallH / 2, 0, outerT, wallH, totalD + outerT);

    // South outer wall (front gate opening centered at X=0 on Floor 1)
    if (isGround) {
      const gateW = 6.2;
      const sideW = (totalW - gateW) / 2;
      pushBox(wallMatrices, -(gateW / 2 + sideW / 2), baseY + wallH / 2, gateLocalZ, sideW, wallH, outerT);
      pushBox(wallMatrices, gateW / 2 + sideW / 2, baseY + wallH / 2, gateLocalZ, sideW, wallH, outerT);
      pushBox(wallMatrices, 0, baseY + 3.9, gateLocalZ, gateW + 0.6, 1.8, outerT + 0.25);
      // Raised portcullis teeth above grand entrance
      for (let i = -3; i <= 3; i++) {
        pushBox(barMatrices, i * 0.85, baseY + 3.15, gateLocalZ, 0.12, 1.0, 0.12);
      }
    } else {
      pushBox(wallMatrices, 0, baseY + wallH / 2, gateLocalZ, totalW + outerT, wallH, outerT);
    }
  }

  // Helper to commit InstancedMeshes
  const addInstanced = (geo: THREE.BufferGeometry, mat: THREE.Material, matrices: THREE.Matrix4[], cast = false, receive = true) => {
    if (matrices.length === 0) return;
    const im = new THREE.InstancedMesh(geo, mat, matrices.length);
    for (let i = 0; i < matrices.length; i++) im.setMatrixAt(i, matrices[i]);
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = cast;
    im.receiveShadow = receive;
    group.add(im);
  };

  addInstanced(new THREE.BoxGeometry(1, 1, 1), stoneMat, wallMatrices, false, true);
  addInstanced(new THREE.BoxGeometry(1, 1, 1), ironMat, barMatrices, false, false);
  addInstanced(new THREE.BoxGeometry(1, 1, 1), ironMat, torchMatrices, false, false);
  addInstanced(new THREE.OctahedronGeometry(0.55, 0), flameMat, flameMatrices, false, false);
  addInstanced(new THREE.BoxGeometry(1, 1, 1), woodMat, tableMatrices, false, true);
  addInstanced(new THREE.BoxGeometry(1, 1, 1), woodMat, crateMatrices, false, true);
  addInstanced(new THREE.BoxGeometry(1, 1, 1), woodMat, shelfMatrices, false, true);
  addInstanced(new THREE.BoxGeometry(1, 1, 1), stoneMat, altarMatrices, false, true);
  addInstanced(new THREE.BoxGeometry(1, 1, 1), clothRedMat, bedMatrices, false, true);
  addInstanced(new THREE.BoxGeometry(1, 1, 1), alchemyMat, flaskGreenMatrices, false, false);
  addInstanced(new THREE.BoxGeometry(1, 1, 1), bloodMat, flaskRedMatrices, false, false);
  addInstanced(new THREE.BoxGeometry(1, 1, 1), clothRedMat, bannerMatrices, false, false);
  addInstanced(new THREE.BoxGeometry(1, 1, 1), stoneMat, stepMatrices, false, true);

  // Monumental Exterior Gothic Roof Battlements, 4 Corner Towers & Grand Entrance Keep
  const fullH = CASTLE_FLOORS * FLOOR_HEIGHT;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const tx = sx * halfW;
      const tz = sz * halfD;
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.9, fullH + 9, 12), stoneMat);
      turret.position.set(tx, (fullH + 9) / 2, tz);
      turret.castShadow = true;
      turret.receiveShadow = true;
      group.add(turret);

      const cone = new THREE.Mesh(new THREE.ConeGeometry(4.5, 7.2, 12), roofMat);
      cone.position.set(tx, fullH + 12.2, tz);
      group.add(cone);

      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 3.5, 6), ironMat);
      spire.position.set(tx, fullH + 16.8, tz);
      group.add(spire);
    }
  }

  // Towering Central Keep Roof & Dramatic Sky Banner
  const centralKeep = new THREE.Mesh(new THREE.BoxGeometry(18, 11, 12), stoneMat);
  centralKeep.position.set(0, fullH + 5.5, -6);
  group.add(centralKeep);
  const keepCone = new THREE.Mesh(new THREE.ConeGeometry(13.5, 9, 4), roofMat);
  keepCone.position.set(0, fullH + 15.2, -6);
  keepCone.rotation.y = Math.PI / 4;
  group.add(keepCone);

  // Glowing Front Entrance Braziers & Crimson Banners (impossible to miss in the dark!)
  for (const sx of [-1, 1]) {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.52, 1.8, 8), ironMat);
    stand.position.set(sx * 4.4, 0.9, gateLocalZ + 2.2);
    group.add(stand);
    const fireOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), flameMat);
    fireOrb.position.set(sx * 4.4, 2.2, gateLocalZ + 2.2);
    group.add(fireOrb);
    const banner = new THREE.Mesh(new THREE.BoxGeometry(1.5, 5.2, 0.12), clothRedMat);
    banner.position.set(sx * 4.5, 7.8, gateLocalZ + 0.8);
    group.add(banner);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.4, 0.16), goldMat);
    trim.position.set(sx * 4.5, 10.3, gateLocalZ + 0.8);
    group.add(trim);
  }

  // Nearest-6 Real PointLight Pool snapping dynamically to closest flickering torches!
  const torchLights: THREE.PointLight[] = [];
  for (let i = 0; i < 6; i++) {
    const pl = new THREE.PointLight(0xff8f3d, 0, 17, 1.65);
    torchLights.push(pl);
  }

  // Grand Boss Sanctum altar marker on Floor 3
  const bossSpawnPos = new THREE.Vector3(centerX, 2 * FLOOR_HEIGHT, centerZ - 4.5);

  const getRoomCoords = (x: number, y: number, z: number) => {
    const lx = x - centerX;
    const lz = z - centerZ;
    if (lx < -halfW || lx > halfW || lz < -halfD || lz > halfD) return null;
    const col = Math.min(CASTLE_COLS - 1, Math.max(0, Math.floor((lx + halfW) / ROOM_SIZE)));
    const row = Math.min(CASTLE_ROWS - 1, Math.max(0, Math.floor((lz + halfD) / ROOM_SIZE)));
    const f = Math.min(CASTLE_FLOORS - 1, Math.max(0, Math.floor((y + 0.6) / FLOOR_HEIGHT)));
    return { f, col, row, lx, lz };
  };

  const isInside = (x: number, z: number, pad = 0): boolean =>
    x >= minX - pad && x <= maxX + pad && z >= minZ - pad && z <= maxZ + pad;

  const getFloorHeight = (x: number, z: number, currentFootY: number): number | null => {
    const info = getRoomCoords(x, currentFootY, z);
    if (!info) return null;
    const { lx, lz, col, row } = info;
    const [rx, rz] = roomLocalCenter(col, row);

    // Check Floor 1 <-> Floor 2 Stairwells (col 0 or 7, row 2)
    if ((col === 0 || col === 7) && row === 2 && Math.abs(lx - rx) < 2.2) {
      if (currentFootY < FLOOR_HEIGHT + 1.4) {
        const t = THREE.MathUtils.clamp((rz + (ROOM_SIZE / 2 - 0.5) - lz) / (ROOM_SIZE - 1.0), 0, 1);
        return t * FLOOR_HEIGHT;
      }
    }
    // Check Floor 2 <-> Floor 3 Stairwells (col 3 or 4, row 0)
    if ((col === 3 || col === 4) && row === 0 && Math.abs(lx - rx) < 2.2) {
      if (currentFootY >= FLOOR_HEIGHT - 1.4) {
        const t = THREE.MathUtils.clamp((lz - (rz - (ROOM_SIZE / 2 - 0.5))) / (ROOM_SIZE - 1.0), 0, 1);
        return FLOOR_HEIGHT + t * FLOOR_HEIGHT;
      }
    }
    return info.f * FLOOR_HEIGHT + 0.16;
  };

  const resolveCollision = (pos: THREE.Vector3, radius: number, footY: number): void => {
    if (!isInside(pos.x, pos.z, 2.2)) return;
    if (footY > CASTLE_FLOORS * FLOOR_HEIGHT + 0.8) return; // flying above roof!

    const lx = pos.x - centerX;
    const lz = pos.z - centerZ;
    const outerLimitX = halfW - 0.72 - radius;
    const outerLimitZ = halfD - 0.72 - radius;
    const isNearGate = footY < 3.2 && Math.abs(lx) < 2.6;

    // Approaching from outside -> block outer walls except grand entrance gate!
    if (Math.abs(lx) > halfW || Math.abs(lz) > halfD) {
      if (!isNearGate && Math.abs(lx) < halfW + radius && Math.abs(lz) < halfD + radius) {
        // Push back out gently
        if (Math.abs(lx) - halfW > Math.abs(lz) - halfD) {
          pos.x = centerX + Math.sign(lx) * (halfW + 0.72 + radius);
        } else {
          pos.z = centerZ + Math.sign(lz) * (halfD + 0.72 + radius);
        }
      }
      return;
    }

    // Inside castle -> clamp to outer stone walls (except open south gate)
    if (lx < -outerLimitX) pos.x = centerX - outerLimitX;
    if (lx > outerLimitX) pos.x = centerX + outerLimitX;
    if (lz < -outerLimitZ) pos.z = centerZ - outerLimitZ;
    if (lz > outerLimitZ && !isNearGate) pos.z = centerZ + outerLimitZ;

    // Interior dividing walls with OPEN 2.6m centered doorways!
    const col = Math.min(CASTLE_COLS - 1, Math.max(0, Math.floor((lx + halfW) / ROOM_SIZE)));
    const row = Math.min(CASTLE_ROWS - 1, Math.max(0, Math.floor((lz + halfD) / ROOM_SIZE)));
    const [rx, rz] = roomLocalCenter(col, row);
    const localDx = lx - rx;
    const localDz = lz - rz;
    const wallEdge = ROOM_SIZE / 2 - WALL_THICK / 2 - radius;
    const doorHalf = DOOR_WIDTH / 2 - radius * 0.65;

    if (Math.abs(localDx) > wallEdge && Math.abs(localDz) > doorHalf) {
      const clamped = Math.sign(localDx) * wallEdge;
      pos.x = centerX + rx + clamped;
    }
    if (Math.abs(localDz) > wallEdge && Math.abs(localDx) > doorHalf) {
      const clamped = Math.sign(localDz) * wallEdge;
      pos.z = centerZ + rz + clamped;
    }
  };

  const getRoomInfo = (x: number, footY: number, z: number): CastleRoomInfo | null => {
    const info = getRoomCoords(x, footY, z);
    if (!info) return null;
    const idx = info.f * (CASTLE_COLS * CASTLE_ROWS) + info.row * CASTLE_COLS + info.col;
    return rooms[idx] ?? null;
  };

  // Pre-allocated sort array to avoid GC churn every frame
  const distPairs: Array<{ idx: number; d: number }> = torchPositions.map((_, idx) => ({ idx, d: 0 }));

  const updateLights = (
    playerX: number,
    playerY: number,
    playerZ: number,
    time: number,
    intensityScale: number,
  ): void => {
    if (!isInside(playerX, playerZ, 28) || intensityScale <= 0.01) {
      for (const pl of torchLights) pl.intensity = 0;
      return;
    }
    for (let i = 0; i < torchPositions.length; i++) {
      const p = torchPositions[i];
      const dx = p.x - playerX;
      const dy = (p.y - playerY) * 1.4;
      const dz = p.z - playerZ;
      distPairs[i].idx = i;
      distPairs[i].d = dx * dx + dy * dy + dz * dz;
    }
    distPairs.sort((a, b) => a.d - b.d);

    for (let i = 0; i < torchLights.length; i++) {
      const pair = distPairs[i];
      const pl = torchLights[i];
      if (!pair) {
        pl.intensity = 0;
        continue;
      }
      const p = torchPositions[pair.idx];
      pl.position.set(p.x - centerX, p.y, p.z - centerZ);
      const flicker = 0.86 + Math.sin(time * 9.5 + pair.idx * 2.1) * 0.12 + Math.cos(time * 17.3 + pair.idx) * 0.06;
      pl.intensity = 3.2 * intensityScale * flicker;
    }
  };

  // Add torchLights into group so their local coordinates match centerX/centerZ
  for (const pl of torchLights) group.add(pl);

  return {
    group,
    centerX,
    centerZ,
    minX,
    maxX,
    minZ,
    maxZ,
    gateWorldX: centerX,
    gateWorldZ: centerZ + gateLocalZ,
    rooms,
    torchPositions,
    torchLights,
    bossSpawnPos,
    lootPositions,
    patrolSpawns,
    isInside,
    getFloorHeight,
    resolveCollision,
    getRoomInfo,
    updateLights,
  };
}
