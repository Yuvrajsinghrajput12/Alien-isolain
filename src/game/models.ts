import * as THREE from 'three';
import type { ProceduralTextures } from './textures';
import type { ColliderBox, ZombieKind } from './types';

export interface ZombieActor {
  id: number;
  kind: ZombieKind;
  displayName: string;
  group: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  head: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackCooldown: number;
  attackTimer: number;
  rangedCooldown: number;
  slamCooldown: number;
  phase: number;
  hitFlash: number;
  stagger: number;
  leiReward: number;
  dead: boolean;
  deathTimer: number;
  radius: number;
  growlTimer: number;
  homeX: number;
  homeZ: number;
  active: boolean;
}

export interface VillageWorld {
  colliders: ColliderBox[];
  lanternFlames: Array<{ mesh: THREE.Mesh; light?: THREE.PointLight; phase: number; baseIntensity: number }>;
  gateBars: THREE.Group;
  gateSigils: THREE.MeshStandardMaterial[];
  gateColliderIndex: number;
  dispose: () => void;
}

function makeGableRoofGeo(width: number, height: number, depth: number): THREE.ExtrudeGeometry {
  const hw = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(0, height);
  shape.lineTo(hw, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

export interface EnterableHouse {
  group: THREE.Group;
  doorPivot: THREE.Group;
  doorWidth: number;
}

export function buildCottage(
  tex: ProceduralTextures,
  w: number,
  h: number,
  d: number,
  hasWarmWindow = true,
): EnterableHouse {
  const group = new THREE.Group();
  const wallT = 0.28;
  const doorW = 1.75;
  const doorH = 2.45;
  const sideW = Math.max(0.8, (w - doorW) / 2);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: tex.castleStone,
    bumpMap: tex.castleBump,
    bumpScale: 0.08,
    roughness: 0.9,
    metalness: 0.05,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.cottageWall,
    bumpMap: tex.cottageBump,
    bumpScale: 0.055,
    roughness: 0.88,
    metalness: 0.02,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: tex.darkTimber,
    bumpMap: tex.timberBump,
    bumpScale: 0.05,
    roughness: 0.82,
    metalness: 0.06,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: tex.roofSlate,
    bumpMap: tex.roofBump,
    bumpScale: 0.09,
    roughness: 0.78,
    metalness: 0.08,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    map: tex.barrelWood,
    roughness: 0.86,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x262c34,
    metalness: 0.85,
    roughness: 0.38,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a346,
    metalness: 0.9,
    roughness: 0.24,
  });
  const winMat = new THREE.MeshStandardMaterial({
    color: hasWarmWindow ? 0xffe4a8 : 0x5c7288,
    emissive: hasWarmWindow ? 0xd99b38 : 0x000000,
    emissiveIntensity: hasWarmWindow ? 0.55 : 0,
    roughness: 0.28,
    metalness: 0.2,
  });

  // 1. Hollow Wooden Interior Floor (low step so players walk straight in!)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.12, d + 0.1), floorMat);
  floor.position.y = 0.06;
  floor.receiveShadow = true;
  group.add(floor);

  // Cozy rug inside
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.42, 0.03, d * 0.42),
    new THREE.MeshStandardMaterial({ color: 0x6b2824, roughness: 0.95 }),
  );
  rug.position.set(0, 0.135, -0.3);
  rug.receiveShadow = true;
  group.add(rug);

  // 2. Four Separate Hollow Outer Walls (walkable doorway in front +Z wall!)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, wallT), wallMat);
  backWall.position.set(0, h / 2, -d / 2);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, d), wallMat);
  leftWall.position.set(-w / 2, h / 2, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, d), wallMat);
  rightWall.position.set(w / 2, h / 2, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  group.add(rightWall);

  // Front wall split around real open doorway
  const frontL = new THREE.Mesh(new THREE.BoxGeometry(sideW, h, wallT), wallMat);
  frontL.position.set(-(doorW / 2 + sideW / 2), h / 2, d / 2);
  frontL.castShadow = true;
  frontL.receiveShadow = true;
  group.add(frontL);

  const frontR = new THREE.Mesh(new THREE.BoxGeometry(sideW, h, wallT), wallMat);
  frontR.position.set(doorW / 2 + sideW / 2, h / 2, d / 2);
  frontR.castShadow = true;
  frontR.receiveShadow = true;
  group.add(frontR);

  const lintelH = Math.max(0.5, h - doorH);
  const frontTop = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.12, lintelH, wallT), wallMat);
  frontTop.position.set(0, doorH + lintelH / 2, d / 2);
  frontTop.castShadow = true;
  group.add(frontTop);

  // Low stone porch step
  const porch = new THREE.Mesh(new THREE.BoxGeometry(doorW + 1.0, 0.1, 1.0), stoneMat);
  porch.position.set(0, 0.05, d / 2 + 0.52);
  porch.receiveShadow = true;
  group.add(porch);

  // 3. Doorframe Trim & Working Hinged Wooden Door!
  const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.16, doorH + 0.12, wallT + 0.1), timberMat);
  frameL.position.set(-doorW / 2, doorH / 2, d / 2);
  const frameR = frameL.clone();
  frameR.position.x = doorW / 2;
  const frameT = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.34, 0.18, wallT + 0.12), timberMat);
  frameT.position.set(0, doorH + 0.06, d / 2);
  group.add(frameL, frameR, frameT);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-doorW / 2 + 0.08, 0, d / 2);
  const doorSlab = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.16, doorH - 0.06, 0.11), timberMat);
  doorSlab.position.set((doorW - 0.16) / 2, doorH / 2, 0);
  doorSlab.castShadow = true;
  doorSlab.receiveShadow = true;
  // Iron straps & brass handle on both sides so it looks realistic in/out
  for (const sy of [0.55, 1.9]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(doorW * 0.65, 0.09, 0.13), ironMat);
    strap.position.set(doorW * 0.34, sy, 0);
    doorPivot.add(strap);
  }
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), brassMat);
  knob.position.set(doorW - 0.34, 1.08, 0.09);
  const knobIn = knob.clone();
  knobIn.position.z = -0.09;
  doorPivot.add(doorSlab, knob, knobIn);
  group.add(doorPivot);

  // 4. Corner Timber Posts & Exterior Framing
  const postGeo = new THREE.BoxGeometry(0.32, h + 0.1, 0.32);
  for (const [cx, cz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]]) {
    const p = new THREE.Mesh(postGeo, timberMat);
    p.position.set(cx, h / 2, cz);
    p.castShadow = true;
    group.add(p);
  }
  const eave = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.22, d + 0.35), timberMat);
  eave.position.y = h;
  group.add(eave);

  // 5. FULL REALISTIC HOUSE FURNISHINGS: TV, AC/AV Unit, Sofa, Bed, Kitchen, Fridge, Bathroom, Bookshelf & Hiding Closet!
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.72 });
  const fabricMat = new THREE.MeshStandardMaterial({ color: 0x3b495c, roughness: 0.92 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xd9d4cb, roughness: 0.88 });
  const blanketMat = new THREE.MeshStandardMaterial({ color: 0x7c2d2d, roughness: 0.9 });
  const applianceMat = new THREE.MeshStandardMaterial({ color: 0xdce2ea, roughness: 0.34, metalness: 0.25 });
  const counterMat = new THREE.MeshStandardMaterial({ color: 0x8f969e, roughness: 0.42, metalness: 0.15 });
  const tvScreenMat = new THREE.MeshBasicMaterial({ color: hasWarmWindow ? 0x38bdf8 : 0x0f172a });
  const ledGreenMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
  const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xbcd4e6, metalness: 0.92, roughness: 0.12 });

  // Living Room: Cushioned L-Sofa + Coffee Table facing TV Console
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.42, 0.95), fabricMat);
  sofaBase.position.set(-w * 0.22, 0.31, d * 0.08);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.62, 0.22), fabricMat);
  sofaBack.position.set(-w * 0.22, 0.66, d * 0.08 + 0.38);
  const sofaArmL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.48, 0.95), fabricMat);
  sofaArmL.position.set(-w * 0.22 - 1.24, 0.56, d * 0.08);
  const sofaArmR = sofaArmL.clone();
  sofaArmR.position.x = -w * 0.22 + 1.24;
  group.add(sofaBase, sofaBack, sofaArmL, sofaArmR);

  // Coffee table in front of sofa
  const coffeeTop = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.09, 0.72), darkWoodMat);
  coffeeTop.position.set(-w * 0.22, 0.48, -d * 0.09);
  for (const lx of [-0.58, 0.58]) {
    for (const lz of [-0.26, 0.26]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.07), ironMat);
      leg.position.set(-w * 0.22 + lx, 0.24, -d * 0.09 + lz);
      group.add(leg);
    }
  }
  group.add(coffeeTop);

  // Media Console + Large Flat-Screen TV + Glowing Ambient Screen + AV Box
  const tvConsole = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.62, 0.52), darkWoodMat);
  tvConsole.position.set(-w * 0.22, 0.38, -d / 2 + 0.55);
  const tvFrame = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.18, 0.09), ironMat);
  tvFrame.position.set(-w * 0.22, 1.56, -d / 2 + 0.34);
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.04), tvScreenMat);
  tvScreen.position.set(-w * 0.22, 1.56, -d / 2 + 0.39);
  const avBox = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.32), ironMat);
  avBox.position.set(-w * 0.22, 0.76, -d / 2 + 0.58);
  const avLed = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.02), ledGreenMat);
  avLed.position.set(-w * 0.22 + 0.22, 0.76, -d / 2 + 0.75);
  group.add(tvConsole, tvFrame, tvScreen, avBox, avLed);

  // Wall-mounted Split AC Unit (high on left wall!)
  const acBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 1.48), applianceMat);
  acBody.position.set(-w / 2 + 0.32, h - 0.78, -d * 0.08);
  const acVent = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 1.28), ironMat);
  acVent.position.set(-w / 2 + 0.47, h - 0.89, -d * 0.08);
  const acLed = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.08), ledGreenMat);
  acLed.position.set(-w / 2 + 0.49, h - 0.72, -d * 0.08 + 0.5);
  group.add(acBody, acVent, acLed);

  // Cozy Bedroom Corner (right back): Double Bed + Headboard + Blanket + Pillows
  const bedBase = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.36, 2.35), darkWoodMat);
  bedBase.position.set(w * 0.26, 0.28, -d * 0.26);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.22, 2.18), pillowMat);
  mattress.position.set(w * 0.26, 0.54, -d * 0.26);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.24, 1.42), blanketMat);
  blanket.position.set(w * 0.26, 0.56, -d * 0.26 + 0.38);
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.98, 0.14), darkWoodMat);
  headboard.position.set(w * 0.26, 0.65, -d * 0.26 - 1.15);
  for (const px of [-0.46, 0.46]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.44), pillowMat);
    pil.position.set(w * 0.26 + px, 0.7, -d * 0.26 - 0.72);
    group.add(pil);
  }
  group.add(bedBase, mattress, blanket, headboard);

  // Kitchen Counter + Sink + Tall Refrigerator (right side)
  const kitchenCounter = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.92, 2.2), counterMat);
  kitchenCounter.position.set(w / 2 - 0.62, 0.52, d * 0.18);
  const sinkBasin = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.62), ironMat);
  sinkBasin.position.set(w / 2 - 0.62, 0.99, d * 0.18);
  const fridge = new THREE.Mesh(new THREE.BoxGeometry(0.88, 2.15, 0.88), applianceMat);
  fridge.position.set(w / 2 - 0.64, 1.14, d / 2 - 0.78);
  const fridgeHandle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.65, 0.06), ironMat);
  fridgeHandle.position.set(w / 2 - 1.1, 1.38, d / 2 - 0.58);
  group.add(kitchenCounter, sinkBasin, fridge, fridgeHandle);

  // Tall Bookshelf (left back corner)
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.46, 2.25, 1.65), darkWoodMat);
  shelf.position.set(-w / 2 + 0.42, 1.2, -d * 0.26);
  group.add(shelf);
  const bookColors = [0x8b2635, 0x264653, 0x3b6e4c, 0xb8860b];
  for (let s = 0; s < 3; s++) {
    const books = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.28, 1.32),
      new THREE.MeshStandardMaterial({ color: bookColors[s % bookColors.length], roughness: 0.82 }),
    );
    books.position.set(-w / 2 + 0.48, 0.68 + s * 0.54, -d * 0.26);
    group.add(books);
  }

  // Bathroom Vanity Mirror & Washbasin (front-left corner)
  const vanity = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.82, 0.6), applianceMat);
  vanity.position.set(-w / 2 + 1.0, 0.46, d / 2 - 0.55);
  const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.82, 0.06), mirrorMat);
  mirror.position.set(-w / 2 + 1.0, 1.56, d / 2 - 0.28);
  group.add(vanity, mirror);

  // Hiding Wardrobe / Closet (press E near it to hide inside safely from zombies!)
  const closetGroup = new THREE.Group();
  const closetMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.78 });
  const closetBody = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.35, 0.95), closetMat);
  closetBody.position.y = 1.175;
  closetBody.castShadow = true;
  const closetTop = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.14, 1.06), timberMat);
  closetTop.position.y = 2.38;
  for (const sx of [-0.34, 0.34]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.64, 2.1, 0.08), timberMat);
    panel.position.set(sx, 1.14, 0.48);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xd4a947, metalness: 0.85, roughness: 0.28 }),
    );
    knob.position.set(sx * 0.22, 1.12, 0.54);
    closetGroup.add(panel, knob);
  }
  const hideBadge = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.08, 0.06),
    new THREE.MeshBasicMaterial({ color: 0x34d399 }),
  );
  hideBadge.position.set(0, 2.08, 0.52);
  closetGroup.add(closetBody, closetTop, hideBadge);
  closetGroup.position.set(w * 0.34, 0, -d * 0.32);

  // Ceiling Fan + Warm Hanging Bulb
  const lampCord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6), ironMat);
  lampCord.position.set(0, h - 0.3, 0);
  const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 10), ironMat);
  fanHub.position.set(0, h - 0.58, 0);
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.04, 0.22), darkWoodMat);
    blade.position.set(0, h - 0.58, 0);
    blade.rotation.y = (b * Math.PI) / 2;
    group.add(blade);
  }
  const lampBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd580 }),
  );
  lampBulb.position.set(0, h - 0.72, 0);
  group.add(closetGroup, lampCord, fanHub, lampBulb);

  // 6. Mossy Gable Roof & Stone Chimney
  const roofH = Math.max(2.3, w * 0.4);
  const roof = new THREE.Mesh(makeGableRoofGeo(w + 1.2, roofH, d + 1.2), roofMat);
  roof.position.y = h - 0.08;
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.92, roofH + 1.2, 0.92), stoneMat);
  chim.position.set(w * 0.26, h + roofH * 0.4, -d * 0.2);
  chim.castShadow = true;
  group.add(chim);

  // 7. Mullioned Windows on outside faces
  const addWindow = (wx: number, wy: number, wz: number, rotY: number) => {
    const wg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.2, 0.14), timberMat);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.98, 0.16), winMat);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.19), timberMat);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.04, 0.19), timberMat);
    wg.add(frame, glass, crossH, crossV);
    wg.position.set(wx, wy, wz);
    wg.rotation.y = rotY;
    group.add(wg);
  };
  if (w >= 5.2) {
    addWindow(-w * 0.28, h * 0.54, d / 2 + 0.15, 0);
    addWindow(w * 0.28, h * 0.54, d / 2 + 0.15, 0);
  }
  addWindow(w / 2 + 0.15, h * 0.54, 0, Math.PI / 2);
  addWindow(-w / 2 - 0.15, h * 0.54, 0, -Math.PI / 2);

  return { group, doorPivot, doorWidth: doorW };
}

export function buildCastleGate(tex: ProceduralTextures): {
  group: THREE.Group;
  gateBars: THREE.Group;
  sigils: THREE.MeshStandardMaterial[];
} {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: tex.castleStone,
    bumpMap: tex.castleBump,
    bumpScale: 0.11,
    roughness: 0.88,
    metalness: 0.06,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: tex.roofSlate,
    bumpMap: tex.roofBump,
    bumpScale: 0.09,
    roughness: 0.7,
    metalness: 0.14,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x20252c,
    roughness: 0.42,
    metalness: 0.85,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    map: tex.snowCap,
    roughness: 0.95,
  });

  // Flanking massive stone turrets
  const turretXs = [-7.2, 7.2];
  for (const tx of turretXs) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 14, 10), stoneMat);
    tower.position.set(tx, 7, 0);
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 2.7, 1.2, 10), stoneMat);
    rim.position.set(tx, 14.1, 0);
    group.add(rim);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(3.35, 8.2, 10), roofMat);
    spire.position.set(tx, 18.8, 0);
    spire.castShadow = true;
    group.add(spire);

    // Tall lit gothic arrow-slit window
    const slit = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 2.2, 0.25),
      new THREE.MeshStandardMaterial({
        color: 0xffb35c,
        emissive: 0xff7b1f,
        emissiveIntensity: 1.5,
      }),
    );
    slit.position.set(tx, 10.5, 2.68);
    group.add(slit);
  }

  // Outer curtain walls extending into mountain ridge
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(18, 9.5, 2.4), stoneMat);
    wall.position.set(side * 18, 4.75, 0);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(18, 0.45, 2.65), snowMat);
    cap.position.set(side * 18, 9.65, 0);
    group.add(cap);
  }

  // Overhead lintel bridge spanning the gate arch
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(10.5, 4.4, 3.0), stoneMat);
  archTop.position.set(0, 8.8, 0);
  archTop.castShadow = true;
  group.add(archTop);

  // Side jamb piers framing the gate opening (opening width = ~7.6m)
  for (const side of [-1, 1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, 7.2, 3.1), stoneMat);
    pier.position.set(side * 4.5, 3.6, 0);
    pier.castShadow = true;
    group.add(pier);
  }

  // 3 Relic Sigil Lock Emblems above the gate
  const sigils: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x3b2c2c,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.75,
    });
    sigils.push(mat);
    const ring = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), mat);
    ring.position.set((i - 1) * 2.15, 8.7, 1.75);
    group.add(ring);
  }

  // Wrought iron portcullis gate bars (slides UP when unlocked!)
  const gateBars = new THREE.Group();
  for (let x = -3.4; x <= 3.41; x += 0.68) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 6.7, 8), ironMat);
    bar.position.set(x, 3.35, 0);
    gateBars.add(bar);
  }
  for (let y = 1.1; y <= 5.8; y += 1.55) {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.16, 0.22), ironMat);
    cross.position.set(0, y, 0);
    gateBars.add(cross);
  }
  group.add(gateBars);

  // Towering Castle Keep Silhouette behind the gate (pure RE8 Dimitrescu drama!)
  const keepGroup = new THREE.Group();
  keepGroup.position.set(0, 0, -28);
  const keepBase = new THREE.Mesh(new THREE.BoxGeometry(24, 24, 16), stoneMat);
  keepBase.position.y = 12;
  keepGroup.add(keepBase);
  const mainSpireBase = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 34, 8), stoneMat);
  mainSpireBase.position.set(0, 22, 0);
  keepGroup.add(mainSpireBase);
  const mainSpireRoof = new THREE.Mesh(new THREE.ConeGeometry(5.1, 14, 8), roofMat);
  mainSpireRoof.position.set(0, 46, 0);
  keepGroup.add(mainSpireRoof);

  for (const sx of [-11, 11]) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.2, 26, 8), stoneMat);
    st.position.set(sx, 18, 2);
    keepGroup.add(st);
    const sr = new THREE.Mesh(new THREE.ConeGeometry(3.5, 10, 8), roofMat);
    sr.position.set(sx, 36, 2);
    keepGroup.add(sr);
  }
  // Glowing high castle windows
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffc06a,
    emissive: 0xff7722,
    emissiveIntensity: 1.6,
  });
  for (const wx of [-6, 0, 6]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 0.4), glowMat);
    w.position.set(wx, 20, 8.1);
    keepGroup.add(w);
  }
  group.add(keepGroup);

  return { group, gateBars, sigils };
}

export function buildVillageWell(tex: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.castleStone, roughness: 0.9 });
  const timberMat = new THREE.MeshStandardMaterial({ map: tex.darkTimber, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ map: tex.roofSlate, roughness: 0.78 });

  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.85, 1.25, 12), stoneMat);
  wall.position.y = 0.625;
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  const darkWater = new THREE.Mesh(
    new THREE.CircleGeometry(1.38, 12),
    new THREE.MeshStandardMaterial({ color: 0x09131f, roughness: 0.12, metalness: 0.4 }),
  );
  darkWater.rotation.x = -Math.PI / 2;
  darkWater.position.y = 1.05;
  g.add(darkWater);

  for (const sx of [-1.45, 1.45]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.7, 0.24), timberMat);
    post.position.set(sx, 2.35, 0);
    post.castShadow = true;
    g.add(post);
  }

  const roof = new THREE.Mesh(makeGableRoofGeo(3.9, 1.5, 2.8), roofMat);
  roof.position.y = 3.55;
  roof.castShadow = true;
  g.add(roof);

  return g;
}

export function buildLanternPost(
  tex: ProceduralTextures,
  withLight: boolean,
): { group: THREE.Group; flame: THREE.Mesh; light?: THREE.PointLight } {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x222830,
    roughness: 0.45,
    metalness: 0.82,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.45, 8), ironMat);
  base.position.y = 0.225;
  group.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.8, 8), ironMat);
  pole.position.y = 2.1;
  pole.castShadow = true;
  group.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.08), ironMat);
  arm.position.set(0.36, 3.85, 0);
  group.add(arm);

  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.26, 6), ironMat);
  hood.position.set(0.68, 3.72, 0);
  group.add(hood);

  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffd78a,
    emissive: 0xff8b24,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const flame = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.32, 6), flameMat);
  flame.position.set(0.68, 3.45, 0);
  group.add(flame);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex.softGlow,
      color: 0xffa64d,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  halo.scale.set(2.4, 2.4, 1);
  halo.position.set(0.68, 3.45, 0);
  group.add(halo);

  let light: THREE.PointLight | undefined;
  if (withLight) {
    light = new THREE.PointLight(0xff9b40, 14, 18, 1.8);
    light.position.set(0.68, 3.45, 0);
    group.add(light);
  }

  return { group, flame, light };
}

export function buildPineTree(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3624, roughness: 0.94 });
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x244c26, roughness: 0.88 });
  const leafLight = new THREE.MeshStandardMaterial({ color: 0x35692e, roughness: 0.85 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.4, 2.6, 6), trunkMat);
  trunk.position.y = 1.3;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const tiers = [
    { y: 3.1, r: 2.35, h: 2.8, mat: leafDark },
    { y: 4.8, r: 1.85, h: 2.5, mat: leafLight },
    { y: 6.2, r: 1.32, h: 2.2, mat: leafDark },
    { y: 7.4, r: 0.82, h: 1.6, mat: leafLight },
  ];
  for (const t of tiers) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 7), t.mat);
    cone.position.y = t.y;
    cone.castShadow = true;
    cone.receiveShadow = true;
    g.add(cone);
  }

  g.scale.setScalar(scale);
  return g;
}

export function buildChapelRuin(tex: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.castleStone, roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ map: tex.roofSlate, roughness: 0.76 });

  const nave = new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.6, 8.6), stoneMat);
  nave.position.y = 2.3;
  nave.castShadow = true;
  nave.receiveShadow = true;
  g.add(nave);

  const roof = new THREE.Mesh(makeGableRoofGeo(7.6, 3.0, 9.2), roofMat);
  roof.position.y = 4.5;
  roof.castShadow = true;
  g.add(roof);

  // Bell steeple tower
  const tower = new THREE.Mesh(new THREE.BoxGeometry(2.6, 9.2, 2.6), stoneMat);
  tower.position.set(0, 4.6, -3.5);
  tower.castShadow = true;
  g.add(tower);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4.2, 4), roofMat);
  spire.rotation.y = Math.PI / 4;
  spire.position.set(0, 11.3, -3.5);
  g.add(spire);

  // Cross silhouette on top
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x22262d, metalness: 0.8, roughness: 0.4 });
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.14), ironMat);
  crossV.position.set(0, 13.8, -3.5);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.14), ironMat);
  crossH.position.set(0, 14.0, -3.5);
  g.add(crossV, crossH);

  return g;
}

export function buildTombstone(tex: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: tex.castleStone, roughness: 0.92 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.25, 0.55), mat);
  base.position.y = 0.125;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.15, 0.24), mat);
  slab.position.y = 0.8;
  slab.castShadow = true;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.375, 0.24, 8), mat);
  cap.rotation.x = Math.PI / 2;
  cap.position.y = 1.36;
  g.add(base, slab, cap);
  return g;
}

export function buildExplosiveBarrel(): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xa82820,
    roughness: 0.58,
    metalness: 0.25,
    emissive: 0x2e0805,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1e2329,
    roughness: 0.4,
    metalness: 0.85,
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.15, 12), redMat);
  body.position.y = 0.575;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  for (const ry of [0.22, 0.575, 0.93]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.425, 0.032, 6, 14), ironMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = ry;
    g.add(hoop);
  }
  return g;
}

export function buildRelicMesh(colorHex: number, tex: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.castleStone, roughness: 0.85 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.9,
    roughness: 0.22,
    metalness: 0.92,
  });

  // Pedestal base
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.65, 1.05, 8), stoneMat);
  ped.position.y = 0.525;
  ped.castShadow = true;
  g.add(ped);

  // Floating relic emblem
  const relic = new THREE.Group();
  relic.name = 'relicOrb';
  relic.position.y = 1.65;

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), goldMat);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.055, 8, 18), goldMat);
  relic.add(core, ring);
  g.add(relic);

  // Subtle guiding beacon beam rising into the twilight sky
  const beamMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, 22, 8, 1, true), beamMat);
  beam.position.y = 11.5;
  g.add(beam);

  return g;
}

export function buildHerbMesh(): THREE.Group {
  const g = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: 0x7c4b32, roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x36c46a,
    emissive: 0x155d2f,
    emissiveIntensity: 0.7,
    roughness: 0.55,
  });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.28, 8), potMat);
  pot.position.y = 0.14;
  g.add(pot);

  for (let i = 0; i < 4; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.48, 5), leafMat);
    const a = (i / 4) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 0.12, 0.42, Math.sin(a) * 0.12);
    leaf.rotation.z = Math.cos(a) * 0.42;
    leaf.rotation.x = Math.sin(a) * 0.42;
    g.add(leaf);
  }
  return g;
}

export function buildAmmoCrate(): THREE.Group {
  const g = new THREE.Group();
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x4b5638, roughness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6b653,
    emissive: 0x6e4e10,
    emissiveIntensity: 0.5,
    metalness: 0.8,
    roughness: 0.28,
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.4), crateMat);
  box.position.y = 0.17;
  box.castShadow = true;
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.08, 0.14), brassMat);
  strap.position.y = 0.34;
  g.add(box, strap);
  return g;
}

export function buildShotgunPickup(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x5c361d, roughness: 0.65 });
  const steel = new THREE.MeshStandardMaterial({
    color: 0x6a7a8f,
    emissive: 0x1e2c3d,
    emissiveIntensity: 0.5,
    metalness: 0.9,
    roughness: 0.24,
  });
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.48), wood);
  stock.position.set(0, 0.85, 0.32);
  stock.rotation.x = -0.18;
  const barrel1 = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.92, 8), steel);
  barrel1.rotation.x = Math.PI / 2;
  barrel1.position.set(-0.04, 0.95, -0.25);
  const barrel2 = barrel1.clone();
  barrel2.position.x = 0.04;
  g.add(stock, barrel1, barrel2);

  // Subtle amber ring beneath so player notices the upgrade weapon
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 24),
    new THREE.MeshBasicMaterial({
      color: 0xf4be5e,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.04;
  g.add(halo);
  return g;
}

export function buildZombieActor(
  id: number,
  kind: ZombieKind,
  x: number,
  z: number,
): ZombieActor {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const isBoss = kind === 'boss';
  const isBrute = kind === 'brute';
  const isSpitter = kind === 'spitter';
  const isRunner = kind === 'runner';

  const scale = isBoss ? 1.9 : isBrute ? 1.38 : isSpitter ? 1.02 : isRunner ? 0.96 : 1.05;

  const skinColor = isBoss
    ? 0x3b3f47
    : isBrute
      ? 0x4b5563
      : isSpitter
        ? 0x4e7a48
        : isRunner
          ? 0x454144
          : 0x6c7a6b;
  const coatColor = isBoss
    ? 0x22262c
    : isBrute
      ? 0x2b3544
      : isSpitter
        ? 0x233827
        : isRunner
          ? 0x2e2121
          : 0x43362a;
  const eyeColor = isBoss
    ? 0xff2a2a
    : isBrute
      ? 0x38bdf8
      : isSpitter
        ? 0x6bff48
        : isRunner
          ? 0xff6224
          : 0xffcc44;

  const shirtPalette = [0x4b5563, 0x5c3a2b, 0x2f4858, 0x4b3f35, 0x542c2c, 0x3b4d36];
  const pantsPalette = [0x1f2937, 0x27303f, 0x332b24, 0x1e242c];
  const skinPalette = [0x9e9785, 0x8d8b79, 0xa89b84, 0x8a917a];
  const pickedCoat = isBoss || isBrute ? coatColor : shirtPalette[id % shirtPalette.length];
  const pickedSkin = isBoss || isBrute ? skinColor : skinPalette[id % skinPalette.length];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: pickedCoat,
    roughness: isBoss || isBrute ? 0.42 : 0.88,
    metalness: isBoss ? 0.78 : isBrute ? 0.65 : 0.06,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: isBoss || isBrute ? coatColor : pantsPalette[id % pantsPalette.length],
    roughness: 0.9,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x181512,
    roughness: 0.72,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: pickedSkin,
    roughness: 0.82,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: id % 3 === 0 ? 0x1f1916 : id % 3 === 1 ? 0x3d2a1c : 0x2a2420,
    roughness: 0.95,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: eyeColor,
    emissive: eyeColor,
    emissiveIntensity: 1.9,
  });

  // Human-like articulated legs (rounded thigh/calf cylinders + boots!)
  const makeLeg = (lx: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.88, 0);
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(isBrute || isBoss ? 0.14 : 0.105, isBrute || isBoss ? 0.12 : 0.088, 0.78, 8),
      pantsMat,
    );
    mesh.position.y = -0.39;
    mesh.castShadow = true;
    mesh.userData = { zombieId: id, part: 'body' };
    const boot = new THREE.Mesh(
      new THREE.BoxGeometry(isBrute || isBoss ? 0.24 : 0.18, 0.14, isBrute || isBoss ? 0.34 : 0.28),
      bootMat,
    );
    boot.position.set(0, -0.82, 0.05);
    leg.add(mesh, boot);
    return leg;
  };
  const leftLeg = makeLeg(isBrute || isBoss ? -0.22 : -0.17);
  const rightLeg = makeLeg(isBrute || isBoss ? 0.22 : 0.17);
  group.add(leftLeg, rightLeg);

  // Torso
  const torsoW = isBoss ? 0.86 : isBrute ? 0.78 : isSpitter ? 0.66 : 0.56;
  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(torsoW, 0.78, isSpitter ? 0.46 : isBoss || isBrute ? 0.48 : 0.34),
    bodyMat,
  );
  torso.position.y = 1.24;
  torso.castShadow = true;
  torso.userData = { zombieId: id, part: 'body' };
  group.add(torso);

  // Broad articulated details & threat silhouettes
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x3b424d,
    metalness: 0.85,
    roughness: 0.34,
  });
  const bloodMat = new THREE.MeshStandardMaterial({
    color: 0x5d1111,
    roughness: 0.72,
    metalness: 0.08,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xd8d1c2,
    roughness: 0.65,
  });

  // Heavy tattered belt & bloodied apron/skirt on torso base
  const belt = new THREE.Mesh(
    new THREE.BoxGeometry(torsoW + 0.06, 0.12, isBoss || isBrute ? 0.52 : 0.38),
    isBoss || isBrute ? darkMetal : new THREE.MeshStandardMaterial({ color: 0x261c16, roughness: 0.92 }),
  );
  belt.position.y = 0.92;
  group.add(belt);
  if (!isBoss) {
    const rag = new THREE.Mesh(new THREE.BoxGeometry(torsoW * 0.72, 0.24, 0.08), bloodMat);
    rag.position.set(0, 0.82, (isBrute ? 0.26 : 0.19));
    group.add(rag);
  }

  if (isBoss) {
    const pauldronGeo = new THREE.SphereGeometry(0.35, 10, 8);
    const spikeGeo = new THREE.ConeGeometry(0.09, 0.44, 5);
    const pL = new THREE.Mesh(pauldronGeo, darkMetal);
    pL.position.set(-0.6, 1.56, 0);
    const pR = pL.clone();
    pR.position.x = 0.6;
    const spL = new THREE.Mesh(spikeGeo, darkMetal);
    spL.position.set(-0.7, 1.94, 0);
    spL.rotation.z = 0.38;
    const spR = new THREE.Mesh(spikeGeo, darkMetal);
    spR.position.set(0.7, 1.94, 0);
    spR.rotation.z = -0.38;
    // Glowing magma core chestplate
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshStandardMaterial({ color: 0xff3b2f, emissive: 0xff2600, emissiveIntensity: 2.2 }),
    );
    core.position.set(0, 1.32, 0.26);
    core.userData = { zombieId: id, part: 'body' };
    // Crown horns
    const crownL = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 5), darkMetal);
    crownL.position.set(-0.18, 2.22, 0.04);
    crownL.rotation.z = 0.26;
    const crownR = crownL.clone();
    crownR.position.x = 0.18;
    crownR.rotation.z = -0.26;
    const helmCrest = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.3, 0.5), darkMetal);
    helmCrest.position.set(0, 2.12, 0);
    group.add(pL, pR, spL, spR, core, crownL, crownR, helmCrest);
  } else if (isBrute) {
    // Broad steel riot armor plates + horned visor helmet
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.56, 0.56), darkMetal);
    chest.position.y = 1.32;
    chest.castShadow = true;
    chest.userData = { zombieId: id, part: 'body' };
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.46), darkMetal);
    pL.position.set(-0.54, 1.56, 0);
    const pR = pL.clone();
    pR.position.x = 0.54;
    const reactor = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.18, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 2.0 }),
    );
    reactor.position.set(0, 1.35, 0.3);
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.26, 5), darkMetal);
    hornL.position.set(-0.2, 2.1, 0);
    hornL.rotation.z = 0.42;
    const hornR = hornL.clone();
    hornR.position.x = 0.2;
    hornR.rotation.z = -0.42;
    group.add(chest, pL, pR, reactor, hornL, hornR);
  } else if (isSpitter) {
    // Glowing toxic acid sacs + hunched back ridge
    const podMat = new THREE.MeshStandardMaterial({
      color: 0x5eff3b,
      emissive: 0x22cc18,
      emissiveIntensity: 1.9,
      roughness: 0.22,
    });
    const pod1 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), podMat);
    pod1.position.set(-0.24, 1.48, 0.2);
    pod1.userData = { zombieId: id, part: 'body' };
    const pod2 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), podMat);
    pod2.position.set(0.22, 1.38, -0.2);
    pod2.userData = { zombieId: id, part: 'body' };
    const pod3 = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 8), podMat);
    pod3.position.set(0.24, 1.58, 0.16);
    pod3.userData = { zombieId: id, part: 'body' };
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.29, 8, 8), podMat);
    hump.position.set(0, 1.58, -0.22);
    hump.userData = { zombieId: id, part: 'body' };
    group.add(pod1, pod2, pod3, hump);
  } else if (isRunner) {
    // Lycan dorsal fur spines & hunched feral collar
    const spineMat = new THREE.MeshStandardMaterial({ color: 0x241818, roughness: 0.96 });
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 4), spineMat);
      sp.position.set(0, 1.56 - sIdx * 0.16, -0.2);
      sp.rotation.x = -0.9;
      group.add(sp);
    }
    const furCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.26, 7), spineMat);
    furCollar.position.set(0, 1.58, 0.06);
    group.add(furCollar);
  } else {
    // Tattered villager cloak & chest bone/blood detail
    const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.46, 0.3, 7), bodyMat);
    cloak.position.y = 1.52;
    const stain = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.04), bloodMat);
    stain.position.set(0.06, 1.28, 0.18);
    group.add(cloak, stain);
  }

  // Realistic Human-Like Head (sculpted rounded cranium, neck, hair, ears, nose, jaw!)
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.105, 0.16, 8),
    isBoss || isBrute ? bodyMat : skinMat,
  );
  neck.position.set(0, 1.66, 0);
  group.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 1.86, isRunner ? 0.12 : 0.02);
  const skull = new THREE.Mesh(
    new THREE.SphereGeometry(isBoss || isBrute ? 0.24 : 0.185, 12, 10),
    isBoss || isBrute ? bodyMat : skinMat,
  );
  skull.scale.set(0.92, 1.08, 0.96);
  skull.castShadow = true;
  skull.userData = { zombieId: id, part: 'head' };
  head.add(skull);

  if (isBoss || isBrute) {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.08), eyeMat);
    visor.position.set(0, 0.02, 0.21);
    visor.userData = { zombieId: id, part: 'head' };
    head.add(visor);
  } else {
    // Hair cap + ears + nose + natural jawline
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.195, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
    );
    hair.position.y = 0.025;
    hair.scale.set(0.94, 1.02, 1.02);
    const earL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), skinMat);
    earL.position.set(-0.17, 0.0, 0);
    const earR = earL.clone();
    earR.position.x = 0.17;
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.075, 0.06), skinMat);
    nose.position.set(0, -0.01, 0.185);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.1, 0.18), skinMat);
    jaw.position.set(0, -0.11, 0.055);
    // Sunken glowing infected eyes
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), eyeMat);
    eyeL.position.set(-0.068, 0.04, 0.16);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.068;
    const mouthCavity = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.03), bloodMat);
    mouthCavity.position.set(0, -0.088, 0.165);
    head.add(hair, earL, earR, nose, jaw, eyeL, eyeR, mouthCavity);
  }
  group.add(head);

  // Articulated arms with forearm wraps/claws
  const makeArm = (ax: number, withClub: boolean): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(ax, 1.54, 0);
    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(isBoss || isBrute ? 0.26 : 0.18, isBoss || isBrute ? 0.5 : 0.4, isBoss || isBrute ? 0.26 : 0.18),
      bodyMat,
    );
    upper.position.y = -0.2;
    upper.castShadow = true;
    upper.userData = { zombieId: id, part: 'body' };
    const forearm = new THREE.Mesh(
      new THREE.BoxGeometry(isBoss || isBrute ? 0.24 : 0.16, isBoss || isBrute ? 0.42 : 0.36, isBoss || isBrute ? 0.24 : 0.16),
      isBoss || isBrute ? darkMetal : skinMat,
    );
    forearm.position.set(0, -0.56, 0.05);
    forearm.castShadow = true;
    forearm.userData = { zombieId: id, part: 'body' };
    arm.add(upper, forearm);

    if (isRunner) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.22, 4), boneMat);
      claw.position.set(0, -0.78, 0.12);
      claw.rotation.x = Math.PI * 0.85;
      arm.add(claw);
    }

    // Brutal melee weapons in EVERY zombie's hands (no guns!)
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x523620, roughness: 0.88 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x7b8694, metalness: 0.85, roughness: 0.32 });
    const rustMat = new THREE.MeshStandardMaterial({ color: 0x5f3425, metalness: 0.58, roughness: 0.65 });

    if (withClub && isBoss) {
      // Colossal Executioner Greataxe!
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 2.0, 6), woodMat);
      handle.position.set(0, -0.82, 0.5);
      handle.rotation.x = Math.PI / 2.25;
      const bladeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.52), steelMat);
      bladeL.position.set(0, -1.04, 1.32);
      bladeL.rotation.x = Math.PI / 2.25;
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.84, 0.14), bloodMat);
      edge.position.set(0, -1.04, 1.56);
      edge.rotation.x = Math.PI / 2.25;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 4), darkMetal);
      spike.position.set(0, -1.18, 1.72);
      spike.rotation.x = Math.PI / 2.1;
      arm.add(handle, bladeL, edge, spike);
    } else if (withClub && isBrute) {
      // Heavy Steel Sledgehammer!
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 1.35, 6), woodMat);
      handle.position.set(0, -0.78, 0.32);
      handle.rotation.x = Math.PI / 2.2;
      const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.52), steelMat);
      hammerHead.position.set(0, -0.92, 0.92);
      hammerHead.rotation.x = Math.PI / 2.2;
      arm.add(handle, hammerHead);
    } else if (withClub && isSpitter) {
      // Toxic Glowing Bone Staff / Sickle!
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 1.45, 6), boneMat);
      staff.position.set(0, -0.76, 0.34);
      staff.rotation.x = Math.PI / 2.3;
      const toxicBlade = new THREE.Mesh(
        new THREE.TorusGeometry(0.2, 0.04, 6, 12, Math.PI * 1.15),
        new THREE.MeshStandardMaterial({ color: 0x5eff3b, emissive: 0x22cc18, emissiveIntensity: 1.9 }),
      );
      toxicBlade.position.set(0, -0.94, 0.94);
      toxicBlade.rotation.y = Math.PI / 2;
      arm.add(staff, toxicBlade);
    } else if (isRunner) {
      // Jagged Butcher Knives / Curved Blades in BOTH hands!
      const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.06), woodMat);
      hilt.position.set(0, -0.74, 0.14);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.52), steelMat);
      blade.position.set(0, -0.78, 0.4);
      const redEdge = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.035, 0.52), bloodMat);
      redEdge.position.set(0, -0.83, 0.4);
      arm.add(hilt, blade, redEdge);
    } else if (withClub) {
      // Shambler varied weapons: Axe, Rusty Iron Pipe/Crowbar, or Grave Shovel!
      const wVariant = id % 3;
      if (wVariant === 0) {
        // Woodcutter Axe
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.05, 6), woodMat);
        handle.position.set(0, -0.78, 0.28);
        handle.rotation.x = Math.PI / 2.25;
        const headAxe = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.34, 0.24), steelMat);
        headAxe.position.set(0, -0.88, 0.72);
        const bloodTip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.06), bloodMat);
        bloodTip.position.set(0, -0.88, 0.84);
        arm.add(handle, headAxe, bloodTip);
      } else if (wVariant === 1) {
        // Rusty Iron Crowbar / Pipe
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 6), rustMat);
        pipe.position.set(0, -0.78, 0.36);
        pipe.rotation.x = Math.PI / 2.25;
        const hook = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.08), rustMat);
        hook.position.set(0, -0.94, 0.88);
        arm.add(pipe, hook);
      } else {
        // Grave Shovel
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.2, 6), woodMat);
        handle.position.set(0, -0.78, 0.36);
        handle.rotation.x = Math.PI / 2.25;
        const spade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.32), rustMat);
        spade.position.set(0, -0.92, 0.94);
        spade.rotation.x = 0.2;
        arm.add(handle, spade);
      }
    }
    return arm;
  };

  const armX = isBoss ? 0.6 : isBrute ? 0.56 : 0.4;
  const leftArm = makeArm(-armX, false);
  const rightArm = makeArm(armX, true);
  group.add(leftArm, rightArm);

  group.scale.setScalar(scale);

  const stats: Record<
    ZombieKind,
    { name: string; hp: number; speed: number; dmg: number; lei: number; r: number; cd: number }
  > = {
    shambler: { name: 'Armed Zombie · हथियारबंद ज़ॉम्बी', hp: 95, speed: 2.55, dmg: 14, lei: 100, r: 0.52, cd: 0.95 },
    runner: { name: 'Knife Lycan · खंजर धावक', hp: 75, speed: 5.3, dmg: 18, lei: 145, r: 0.52, cd: 0.78 },
    spitter: { name: 'Plague Spitter · ज़हरीला स्पिटर', hp: 110, speed: 2.2, dmg: 15, lei: 175, r: 0.58, cd: 1.15 },
    brute: { name: 'Hammer Brute · हथौड़ा दैत्य', hp: 260, speed: 2.8, dmg: 26, lei: 320, r: 0.78, cd: 1.1 },
    boss: { name: 'Forest Warden · जंगल बॉस', hp: 1100, speed: 4.1, dmg: 34, lei: 1800, r: 1.05, cd: 1.05 },
  };
  const s = stats[kind];

  return {
    id,
    kind,
    displayName: s.name,
    group,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    head,
    bodyMat,
    hp: s.hp,
    maxHp: s.hp,
    speed: s.speed,
    damage: s.dmg,
    attackCooldown: s.cd,
    attackTimer: 0,
    rangedCooldown: 2.2 + Math.random() * 1.5,
    slamCooldown: 5.0,
    phase: Math.random() * Math.PI * 2,
    hitFlash: 0,
    stagger: 0,
    leiReward: s.lei,
    dead: false,
    deathTimer: 0,
    radius: s.r,
    growlTimer: 3 + Math.random() * 6,
    homeX: x,
    homeZ: z,
    active: false,
  };
}

export function buildWeaponViewmodel(): {
  root: THREE.Group;
  pistol: THREE.Group;
  shotgun: THREE.Group;
  smg: THREE.Group;
  rifle: THREE.Group;
  knife: THREE.Group;
  muzzleFlash: THREE.Mesh;
} {
  const root = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x222830,
    metalness: 0.9,
    roughness: 0.28,
  });
  const slideMetal = new THREE.MeshStandardMaterial({
    color: 0x4f5a69,
    metalness: 0.94,
    roughness: 0.2,
  });
  const walnut = new THREE.MeshStandardMaterial({
    color: 0x5c381f,
    roughness: 0.62,
    metalness: 0.08,
  });
  const olivePoly = new THREE.MeshStandardMaterial({
    color: 0x2f3b36,
    roughness: 0.68,
    metalness: 0.18,
  });
  const sightGlow = new THREE.MeshBasicMaterial({ color: 0x7ef2a6 });
  const scopeGlass = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    emissive: 0x1e3a8a,
    emissiveIntensity: 0.5,
    roughness: 0.1,
    metalness: 0.9,
  });

  // 1. M1911 Tactical Pistol
  const pistol = new THREE.Group();
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.17, 0.085), walnut);
  grip.position.set(0, -0.09, 0.05);
  grip.rotation.x = 0.22;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.045, 0.26), darkMetal);
  frame.position.set(0, -0.015, -0.05);
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.058, 0.27), slideMetal);
  slide.position.set(0, 0.032, -0.055);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.06, 8), darkMetal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.032, -0.2);
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.012, 0.012), sightGlow);
  sight.position.set(0, 0.065, -0.17);
  pistol.add(grip, frame, slide, barrel, sight);

  // 2. Double-Barrel Combat Shotgun
  const shotgun = new THREE.Group();
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.12, 0.34), walnut);
  stock.position.set(0, -0.075, 0.12);
  stock.rotation.x = 0.16;
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.078, 0.18), darkMetal);
  receiver.position.set(0, 0.015, -0.03);
  const barL = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.52, 8), slideMetal);
  barL.rotation.x = Math.PI / 2;
  barL.position.set(-0.024, 0.034, -0.34);
  const barR = barL.clone();
  barR.position.x = 0.024;
  const forend = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.052, 0.24), walnut);
  forend.position.set(0, -0.008, -0.24);
  shotgun.add(stock, receiver, barL, barR, forend);
  shotgun.visible = false;

  // 3. MP5 Tactical SMG
  const smg = new THREE.Group();
  const smgBody = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.088, 0.36), olivePoly);
  smgBody.position.set(0, 0.02, -0.06);
  const smgMag = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.19, 0.052), darkMetal);
  smgMag.position.set(0, -0.09, -0.14);
  smgMag.rotation.x = 0.15;
  const smgBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 8), darkMetal);
  smgBarrel.rotation.x = Math.PI / 2;
  smgBarrel.position.set(0, 0.03, -0.34);
  const smgSuppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.14, 8), slideMetal);
  smgSuppressor.rotation.x = Math.PI / 2;
  smgSuppressor.position.set(0, 0.03, -0.42);
  const smgHolo = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.038, 0.065), darkMetal);
  smgHolo.position.set(0, 0.078, -0.04);
  const smgDot = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), new THREE.MeshBasicMaterial({ color: 0xff4444 }));
  smgDot.position.set(0, 0.082, -0.072);
  smg.add(smgBody, smgMag, smgBarrel, smgSuppressor, smgHolo, smgDot);
  smg.visible = false;

  // 4. Scoped Hunting Rifle (Sniper)
  const rifle = new THREE.Group();
  const rStock = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.1, 0.56), walnut);
  rStock.position.set(0, -0.025, 0.02);
  const rBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.72, 8), darkMetal);
  rBarrel.rotation.x = Math.PI / 2;
  rBarrel.position.set(0, 0.038, -0.36);
  const rScope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.28, 10), slideMetal);
  rScope.rotation.x = Math.PI / 2;
  rScope.position.set(0, 0.088, -0.14);
  const rLens = new THREE.Mesh(new THREE.CircleGeometry(0.025, 10), scopeGlass);
  rLens.position.set(0, 0.088, -0.002);
  const rBolt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.02), slideMetal);
  rBolt.position.set(0.048, 0.038, -0.02);
  rifle.add(rStock, rBarrel, rScope, rLens, rBolt);
  rifle.visible = false;

  // 5. Combat Knife (Melee slash viewmodel)
  const knife = new THREE.Group();
  const kHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.18, 8), olivePoly);
  kHandle.rotation.x = Math.PI / 2.2;
  kHandle.position.set(-0.22, -0.06, -0.06);
  const kGuard = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.018, 0.022), darkMetal);
  kGuard.position.set(-0.22, -0.05, -0.15);
  const kBlade = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.042, 0.28), slideMetal);
  kBlade.position.set(-0.22, -0.05, -0.29);
  knife.add(kHandle, kGuard, kBlade);
  knife.visible = false;

  // Muzzle flash star burst
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffd27a,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const muzzleFlash = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), flashMat);
  muzzleFlash.scale.set(1.1, 1.1, 2.2);
  muzzleFlash.position.set(0, 0.038, -0.42);
  muzzleFlash.visible = false;

  root.add(pistol, shotgun, smg, rifle, knife, muzzleFlash);
  root.position.set(0.26, -0.22, -0.44);
  return { root, pistol, shotgun, smg, rifle, knife, muzzleFlash };
}

export function buildBrazier(
  tex: ProceduralTextures,
  withLight: boolean,
): { group: THREE.Group; flame: THREE.Mesh; light?: THREE.PointLight } {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x20242a,
    roughness: 0.42,
    metalness: 0.85,
  });

  // Iron tripod legs
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 1.28, 6), ironMat);
    leg.position.set(Math.cos(a) * 0.34, 0.6, Math.sin(a) * 0.34);
    leg.rotation.z = Math.cos(a) * 0.24;
    leg.rotation.x = -Math.sin(a) * 0.24;
    leg.castShadow = true;
    group.add(leg);
  }

  // Hammered fire bowl
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.34, 0.42, 8), ironMat);
  bowl.position.y = 1.18;
  bowl.castShadow = true;
  group.add(bowl);

  // Glowing ember coal bed
  const coals = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.42, 0.14, 8),
    new THREE.MeshStandardMaterial({
      color: 0xff5a18,
      emissive: 0xff4500,
      emissiveIntensity: 1.8,
      roughness: 0.7,
    }),
  );
  coals.position.y = 1.38;
  group.add(coals);

  // Flickering fire core
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.85, 6),
    new THREE.MeshStandardMaterial({
      color: 0xffcf6e,
      emissive: 0xff7b1c,
      emissiveIntensity: 2.3,
      roughness: 0.2,
    }),
  );
  flame.position.y = 1.75;
  group.add(flame);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex.softGlow,
      color: 0xff8c32,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  halo.scale.set(3.2, 3.2, 1);
  halo.position.y = 1.78;
  group.add(halo);

  let light: THREE.PointLight | undefined;
  if (withLight) {
    light = new THREE.PointLight(0xff7e2e, 18, 22, 1.7);
    light.position.y = 2.05;
    group.add(light);
  }
  return { group, flame, light };
}

export function buildWagon(tex: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const timber = new THREE.MeshStandardMaterial({
    map: tex.darkTimber,
    bumpMap: tex.timberBump,
    bumpScale: 0.05,
    roughness: 0.86,
  });
  const iron = new THREE.MeshStandardMaterial({
    color: 0x24282e,
    roughness: 0.48,
    metalness: 0.82,
  });
  const snow = new THREE.MeshStandardMaterial({
    map: tex.snowCap,
    roughness: 0.96,
  });

  // Cart bed
  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 3.6), timber);
  bed.position.y = 0.88;
  bed.castShadow = true;
  bed.receiveShadow = true;
  g.add(bed);

  // Side rails
  for (const sx of [-1.02, 1.02]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.65, 3.5), timber);
    side.position.set(sx, 1.32, 0);
    side.castShadow = true;
    g.add(side);
  }

  // Snow pile inside wagon
  const mound = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.28, 2.8), snow);
  mound.position.y = 1.08;
  g.add(mound);

  // Iron-rimmed wooden wheels
  const wheelGeo = new THREE.TorusGeometry(0.58, 0.08, 6, 14);
  for (const sx of [-1.18, 1.18]) {
    for (const sz of [-1.15, 1.15]) {
      const w = new THREE.Mesh(wheelGeo, iron);
      w.rotation.y = Math.PI / 2;
      w.position.set(sx, 0.62, sz);
      w.castShadow = true;
      g.add(w);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.18, 8), timber);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(sx, 0.62, sz);
      g.add(hub);
    }
  }

  // Slumped wooden pull shafts
  for (const sx of [-0.55, 0.55]) {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 2.1), timber);
    shaft.position.set(sx, 0.54, 2.7);
    shaft.rotation.x = 0.26;
    g.add(shaft);
  }

  return g;
}

export function buildVillageArch(tex: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const timber = new THREE.MeshStandardMaterial({
    map: tex.darkTimber,
    bumpMap: tex.timberBump,
    bumpScale: 0.06,
    roughness: 0.85,
  });
  const roof = new THREE.MeshStandardMaterial({
    map: tex.roofSlate,
    bumpMap: tex.roofBump,
    bumpScale: 0.08,
    roughness: 0.78,
  });

  for (const sx of [-4.2, 4.2]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.2, 0.55), timber);
    post.position.set(sx, 2.6, 0);
    post.castShadow = true;
    g.add(post);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.8, 0.28), timber);
    brace.position.set(sx > 0 ? sx - 0.65 : sx + 0.65, 4.15, 0);
    brace.rotation.z = sx > 0 ? -0.78 : 0.78;
    g.add(brace);
  }

  const beam = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.55, 0.65), timber);
  beam.position.y = 4.95;
  beam.castShadow = true;
  g.add(beam);

  const capRoof = new THREE.Mesh(makeGableRoofGeo(10.6, 1.5, 1.9), roof);
  capRoof.position.y = 5.15;
  capRoof.castShadow = true;
  g.add(capRoof);
  return g;
}

export function buildIronFence(length: number): THREE.Group {
  const g = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({
    color: 0x1e242b,
    roughness: 0.44,
    metalness: 0.85,
  });
  const stone = new THREE.MeshStandardMaterial({
    color: 0x3b424c,
    roughness: 0.9,
  });
  const railTop = new THREE.Mesh(new THREE.BoxGeometry(length, 0.1, 0.1), iron);
  railTop.position.y = 1.65;
  const railBot = new THREE.Mesh(new THREE.BoxGeometry(length, 0.1, 0.1), iron);
  railBot.position.y = 0.45;
  g.add(railTop, railBot);

  const count = Math.floor(length / 0.65);
  for (let i = 0; i <= count; i++) {
    const x = -length / 2 + (i / count) * length;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.85, 5), iron);
    bar.position.set(x, 0.925, 0);
    g.add(bar);
  }
  for (const px of [-length / 2, length / 2]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.25, 0.55), stone);
    pillar.position.set(px, 1.125, 0);
    pillar.castShadow = true;
    g.add(pillar);
  }
  return g;
}

export function buildMerchantStall(
  tex: ProceduralTextures,
): { group: THREE.Group; light: THREE.PointLight } {
  const g = new THREE.Group();
  const timber = new THREE.MeshStandardMaterial({
    map: tex.darkTimber,
    bumpMap: tex.timberBump,
    bumpScale: 0.05,
    roughness: 0.82,
  });
  const velvet = new THREE.MeshStandardMaterial({
    color: 0x7c1d23,
    roughness: 0.88,
  });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xf4be4e,
    emissive: 0xb87a14,
    emissiveIntensity: 0.8,
    metalness: 0.9,
    roughness: 0.25,
  });

  // Heavy covered wagon deck
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.0, 2.4), timber);
  base.position.y = 0.72;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Corner awning posts
  for (const sx of [-2.0, 2.0]) {
    for (const sz of [-1.05, 1.05]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.7, 0.18), timber);
      post.position.set(sx, 2.15, sz);
      post.castShadow = true;
      g.add(post);
    }
  }

  // Crimson canvas awning roof
  const awning = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.22, 2.9), velvet);
  awning.position.y = 3.55;
  awning.rotation.x = 0.12;
  awning.castShadow = true;
  g.add(awning);

  // Glowing golden merchant lanterns hanging on front corners
  for (const sx of [-1.95, 1.95]) {
    const lant = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.14, 0.34, 6),
      new THREE.MeshStandardMaterial({
        color: 0xffe49e,
        emissive: 0xffaa2b,
        emissiveIntensity: 2.2,
      }),
    );
    lant.position.set(sx, 3.05, 1.32);
    g.add(lant);
  }

  // Merchant figure silhouette (hat + broad cloak) behind counter
  const merchMat = new THREE.MeshStandardMaterial({ color: 0x2a1f24, roughness: 0.85 });
  const merchBody = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 1.35, 8), merchMat);
  merchBody.position.set(0, 1.85, -0.35);
  const merchHead = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), new THREE.MeshStandardMaterial({ color: 0xd4b299, roughness: 0.7 }));
  merchHead.position.set(0, 2.68, -0.35);
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.06, 10), merchMat);
  hatBrim.position.set(0, 2.86, -0.35);
  g.add(merchBody, merchHead, hatBrim);

  // Display gold coin chest & weapon crate on counter
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.42, 0.52), gold);
  chest.position.set(-1.1, 1.43, 0.68);
  g.add(chest);

  // Tall subtle gold beacon so player can easily find the Shop from anywhere!
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.48, 18, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xf4be4e,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  beam.position.y = 9.5;
  g.add(beam);

  const light = new THREE.PointLight(0xffb84d, 20, 22, 1.6);
  light.position.set(0, 3.0, 1.8);
  g.add(light);

  return { group: g, light };
}

export function buildWatchtower(tex: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const timber = new THREE.MeshStandardMaterial({
    map: tex.darkTimber,
    bumpMap: tex.timberBump,
    bumpScale: 0.06,
    roughness: 0.85,
  });
  const roof = new THREE.MeshStandardMaterial({
    map: tex.roofSlate,
    bumpMap: tex.roofBump,
    bumpScale: 0.08,
    roughness: 0.78,
  });

  // 4 tall corner support legs
  for (const sx of [-1.7, 1.7]) {
    for (const sz of [-1.7, 1.7]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 9.2, 0.36), timber);
      leg.position.set(sx, 4.6, sz);
      leg.castShadow = true;
      g.add(leg);
    }
  }

  // Elevated lookout deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 4.4), timber);
  deck.position.y = 6.2;
  deck.castShadow = true;
  g.add(deck);

  // Railing skirt
  const rail = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.95, 4.4), timber);
  rail.position.y = 6.8;
  g.add(rail);

  // Pointed watchtower roof
  const cap = new THREE.Mesh(new THREE.ConeGeometry(3.6, 3.1, 4), roof);
  cap.rotation.y = Math.PI / 4;
  cap.position.y = 10.6;
  cap.castShadow = true;
  g.add(cap);

  return g;
}

export function buildGoldChest(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x4b2f1b, roughness: 0.72 });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xf4be4e,
    emissive: 0xa16a0e,
    emissiveIntensity: 0.85,
    metalness: 0.92,
    roughness: 0.22,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.44, 0.56), wood);
  base.position.y = 0.22;
  base.castShadow = true;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.12, 0.6), gold);
  trim.position.y = 0.46;
  g.add(base, trim);
  return g;
}

export interface PartnerActor {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  rightArm: THREE.Group;
  leftArm: THREE.Group;
  muzzleFlash: THREE.Mesh;
  muzzleTip: THREE.Object3D;
  phase: number;
  fireCooldown: number;
  muzzleTimer: number;
  recoil: number;
}

export function buildPartnerActor(): PartnerActor {
  const group = new THREE.Group();

  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.68,
  });
  const coatMat = new THREE.MeshStandardMaterial({
    color: 0x2a3342,
    roughness: 0.78,
    metalness: 0.14,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4be4e,
    emissive: 0x7c4a0a,
    emissiveIntensity: 0.35,
    metalness: 0.92,
    roughness: 0.22,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc99c7c,
    roughness: 0.72,
  });

  // Legs
  const makeLeg = (lx: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.88, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.24), coatMat);
    thigh.position.y = -0.28;
    thigh.castShadow = true;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.3), armorMat);
    boot.position.set(0, -0.72, 0.04);
    boot.castShadow = true;
    leg.add(thigh, boot);
    return leg;
  };
  const leftLeg = makeLeg(-0.17);
  const rightLeg = makeLeg(0.17);
  group.add(leftLeg, rightLeg);

  // Armored tactical torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.76, 0.36), coatMat);
  torso.position.y = 1.24;
  torso.castShadow = true;
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.52, 0.4), armorMat);
  vest.position.y = 1.3;
  vest.castShadow = true;
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.38), goldMat);
  belt.position.y = 0.94;
  // Backpack + glowing cyan shoulder beacon so player spots Viktor easily
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.18), armorMat);
  pack.position.set(0, 1.34, -0.25);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), visorMat);
  beacon.position.set(-0.24, 1.66, -0.14);
  const pLight = new THREE.PointLight(0x38bdf8, 0.85, 6);
  pLight.position.set(0, 1.9, 0);
  // Gold shoulder armor
  const pL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.36), goldMat);
  pL.position.set(-0.37, 1.54, 0);
  const pR = pL.clone();
  pR.position.x = 0.37;
  group.add(torso, vest, belt, pack, beacon, pLight, pL, pR);

  // Head + tactical helmet + glowing cyan visor
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), skinMat);
  head.position.set(0, 1.8, 0);
  head.castShadow = true;
  const helm = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.38), armorMat);
  helm.position.set(0, 1.92, -0.01);
  helm.castShadow = true;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.085, 0.08), visorMat);
  visor.position.set(0, 1.81, 0.16);
  group.add(head, helm, visor);

  // Left arm (relaxed tactical)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.39, 1.5, 0);
  const lMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.66, 0.18), armorMat);
  lMesh.position.y = -0.3;
  lMesh.castShadow = true;
  leftArm.add(lMesh);
  group.add(leftArm);

  // Right arm holding ultra-strong Gold-Trimmed Heavy Magnum Pistol!
  const rightArm = new THREE.Group();
  rightArm.position.set(0.39, 1.5, 0);
  const rMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.66, 0.18), armorMat);
  rMesh.position.y = -0.28;
  rMesh.castShadow = true;
  rightArm.add(rMesh);

  // Heavy Magnum Pistol pointing along +Z (forward of partner group)
  const gun = new THREE.Group();
  gun.position.set(0, -0.58, 0.12);
  gun.rotation.x = Math.PI / 2;
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.11, 0.56), goldMat);
  barrel.position.set(0, 0.04, 0.28);
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.24), armorMat);
  receiver.position.set(0, 0.03, 0.06);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.09), armorMat);
  grip.position.set(0, -0.09, -0.01);
  grip.rotation.x = 0.25;
  const energyStrip = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.024, 0.42), visorMat);
  energyStrip.position.set(0, 0.06, 0.28);
  gun.add(barrel, receiver, grip, energyStrip);

  const muzzleTip = new THREE.Object3D();
  muzzleTip.position.set(0, 0.05, 0.62);
  gun.add(muzzleTip);

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe484 }),
  );
  muzzleFlash.position.copy(muzzleTip.position);
  muzzleFlash.visible = false;
  gun.add(muzzleFlash);

  rightArm.add(gun);
  group.add(rightArm);

  return {
    group,
    leftLeg,
    rightLeg,
    rightArm,
    leftArm,
    muzzleFlash,
    muzzleTip,
    phase: 0,
    fireCooldown: 0.4,
    muzzleTimer: 0,
    recoil: 0,
  };
}

export function buildSafeZoneWall(length: number, tex: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const timber = new THREE.MeshStandardMaterial({
    map: tex.darkTimber,
    bumpMap: tex.timberBump,
    bumpScale: 0.07,
    roughness: 0.85,
  });
  const iron = new THREE.MeshStandardMaterial({
    color: 0x263238,
    metalness: 0.78,
    roughness: 0.42,
  });

  const postCount = Math.max(2, Math.floor(length / 0.9));
  const postGeo = new THREE.CylinderGeometry(0.22, 0.26, 2.7, 6);
  const spikeGeo = new THREE.ConeGeometry(0.22, 0.65, 6);
  for (let i = 0; i <= postCount; i++) {
    const px = -length / 2 + (i / postCount) * length;
    const hVar = 1 + ((i * 7) % 3) * 0.08;
    const post = new THREE.Mesh(postGeo, timber);
    post.position.set(px, 1.35 * hVar, 0);
    post.scale.y = hVar;
    post.castShadow = true;
    post.receiveShadow = true;
    const spike = new THREE.Mesh(spikeGeo, iron);
    spike.position.set(px, 2.7 * hVar + 0.3, 0);
    g.add(post, spike);
  }

  const rail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.24, 0.36), timber);
  rail.position.y = 1.15;
  const railTop = new THREE.Mesh(new THREE.BoxGeometry(length, 0.24, 0.36), timber);
  railTop.position.y = 2.05;
  g.add(rail, railTop);
  return g;
}

export function buildBeaconPillar(tex: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: tex.castleStone,
    bumpMap: tex.castleBump,
    bumpScale: 0.1,
    roughness: 0.82,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x6ee7b7,
    emissive: 0x10b981,
    emissiveIntensity: 2.5,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.3, 0.55, 8), stoneMat);
  base.position.y = 0.275;
  base.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.12, 8, 24), coreMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.62;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.35, 36, 12, 1, true), glowMat);
  beam.position.y = 18;
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), coreMat);
  orb.position.y = 2.4;
  orb.name = 'beaconOrb';
  const light = new THREE.PointLight(0x34d399, 3.2, 22);
  light.position.y = 3.2;

  g.add(base, ring, beam, orb, light);
  return g;
}
