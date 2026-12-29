import * as THREE from 'three';
import type { HeroMode } from './types';

export interface PlayerAvatarRig {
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
  torso: THREE.Mesh;
  headGroup: THREE.Group;
  head: THREE.Mesh;
  hair: THREE.Mesh;
  visor: THREE.Mesh;
  reactor: THREE.Mesh;
  cape: THREE.Mesh;
  doomHalo: THREE.Mesh;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  wingsRoot: THREE.Group;
  hornsRoot: THREE.Group;
  gunProp: THREE.Mesh;
  mjolnirProp: THREE.Group;
  torchProp: THREE.Group;
  torchLensMat: THREE.MeshBasicMaterial;
  pack: THREE.Mesh;
  torsoMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  armMat: THREE.MeshStandardMaterial;
}

export function buildPlayerAvatar(): PlayerAvatarRig {
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const torsoMat = new THREE.MeshStandardMaterial({
    color: 0x263242,
    roughness: 0.58,
    metalness: 0.22,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1b212c,
    roughness: 0.84,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd9ad86,
    roughness: 0.7,
  });
  const armMat = new THREE.MeshStandardMaterial({
    color: 0x2f3d50,
    roughness: 0.58,
    metalness: 0.22,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x14171d, roughness: 0.82 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.75 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.85 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.7 });

  // Articulated Human Legs (Hip -> Thigh -> Knee Pivot -> Shin -> Sneaker!)
  const makeLeg = (lx: number): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(lx, 0.9, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.088, 0.44, 10), pantsMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.44, 0);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.068, 0.41, 10), pantsMat);
    shin.position.y = -0.2;
    shin.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.27), shoeMat);
    shoe.position.set(0, -0.41, 0.055);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.032, 0.275), soleMat);
    sole.position.set(0, -0.46, 0.055);
    knee.add(shin, shoe, sole);
    hip.add(knee);
    return { hip, knee };
  };
  const lLeg = makeLeg(-0.145);
  const rLeg = makeLeg(0.145);
  bodyRoot.add(lLeg.hip, rLeg.hip);

  // Pelvis / Belt
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.27), beltMat);
  pelvis.position.set(0, 0.94, 0);
  bodyRoot.add(pelvis);

  // Tapered Human Torso (jacket shoulders wider than waist)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.215, 0.62, 10), torsoMat);
  torso.scale.set(1.12, 1, 0.68);
  torso.position.y = 1.28;
  torso.castShadow = true;
  bodyRoot.add(torso);

  // Jacket collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.08, 10), torsoMat);
  collar.position.set(0, 1.61, 0);
  bodyRoot.add(collar);

  // Arc reactor chest core (Iron Man mode)
  const reactor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, 0.055, 14),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
  );
  reactor.rotation.x = Math.PI / 2;
  reactor.position.set(0, 1.36, 0.185);
  reactor.visible = false;
  bodyRoot.add(reactor);

  // Tactical backpack for human mode
  const pack = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.42, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x3b352c, roughness: 0.88 }),
  );
  pack.position.set(0, 1.29, -0.22);
  bodyRoot.add(pack);

  // Head Group with Neck, Face, Hair Cap & Eyes
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.64, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.08, 0.14, 10), skinMat);
  neck.position.set(0, 0.05, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), skinMat);
  head.scale.set(0.95, 1.06, 0.98);
  head.position.set(0, 0.21, 0);
  head.castShadow = true;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.176, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.scale.set(0.97, 1.04, 1.01);
  hair.position.set(0, 0.22, -0.01);
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.075, 0.05),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
  );
  visor.position.set(0, 0.22, 0.16);
  visor.visible = false;
  headGroup.add(neck, head, hair, visor);
  bodyRoot.add(headGroup);

  // Articulated Arms (Shoulder -> Upper Arm -> Elbow Pivot -> Forearm -> Hand!)
  const makeArm = (ax: number): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(ax, 1.54, 0);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), armMat);
    shoulder.add(cap);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.3, 10), armMat);
    upper.position.y = -0.15;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.3, 0);
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.056, 0.29, 10), armMat);
    fore.position.y = -0.145;
    fore.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), skinMat);
    hand.position.y = -0.3;
    elbow.add(fore, hand);
    shoulder.add(elbow);
    return { shoulder, elbow };
  };
  const lArm = makeArm(-0.34);
  const rArm = makeArm(0.34);

  // Left-hand flashlight/torch prop!
  const torchProp = new THREE.Group();
  torchProp.position.set(0, -0.3, 0.1);
  const torchBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.03, 0.26, 8),
    new THREE.MeshStandardMaterial({ color: 0x1e242c, metalness: 0.78, roughness: 0.3 }),
  );
  torchBody.rotation.x = Math.PI / 2;
  const torchLensMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  const torchLens = new THREE.Mesh(new THREE.CircleGeometry(0.036, 10), torchLensMat);
  torchLens.position.set(0, 0, 0.135);
  torchProp.add(torchBody, torchLens);
  lArm.elbow.add(torchProp);

  // Right-hand Rifle / Gun Prop
  const gunProp = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.1, 0.62),
    new THREE.MeshStandardMaterial({ color: 0x1e242e, metalness: 0.85, roughness: 0.25 }),
  );
  gunProp.position.set(0, -0.26, 0.26);
  rArm.elbow.add(gunProp);

  // Thor Mjolnir hammer prop
  const mjolnirProp = new THREE.Group();
  mjolnirProp.position.set(0, -0.28, 0.22);
  const mHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.48, 8),
    new THREE.MeshStandardMaterial({ color: 0x5b3a22, roughness: 0.78 }),
  );
  mHandle.rotation.x = Math.PI * 0.45;
  const mHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.22, 0.36),
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.92,
      roughness: 0.16,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.72,
    }),
  );
  mHead.position.set(0, 0.03, 0.22);
  mjolnirProp.add(mHandle, mHead);
  mjolnirProp.visible = false;
  rArm.elbow.add(mjolnirProp);
  bodyRoot.add(lArm.shoulder, rArm.shoulder);

  // Cape & Doom Rune Halo
  const cape = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 1.38, 0.07),
    new THREE.MeshStandardMaterial({
      color: 0x065f46,
      roughness: 0.7,
      emissive: 0x10b981,
      emissiveIntensity: 0.28,
    }),
  );
  cape.position.set(0, 1.0, -0.24);
  cape.rotation.x = 0.14;
  cape.visible = false;
  bodyRoot.add(cape);

  const doomHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.035, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.82 }),
  );
  doomHalo.position.set(0, 1.55, -0.32);
  doomHalo.visible = false;
  bodyRoot.add(doomHalo);

  // Devil Union Wings & Horns
  const wingsRoot = new THREE.Group();
  wingsRoot.position.set(0, 1.4, -0.22);
  wingsRoot.visible = false;
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0x0d0d14,
    roughness: 0.35,
    metalness: 0.65,
    emissive: 0x991b1b,
    emissiveIntensity: 0.55,
    side: THREE.DoubleSide,
  });
  const veinMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const makeWing = (side: -1 | 1): THREE.Group => {
    const wg = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(side * 1.15, 0.75);
    shape.lineTo(side * 1.95, 0.42);
    shape.lineTo(side * 1.42, 0);
    shape.lineTo(side * 1.65, -0.38);
    shape.lineTo(side * 0.92, -0.22);
    shape.lineTo(side * 0.65, -0.58);
    shape.lineTo(side * 0.15, -0.2);
    shape.closePath();
    const mem = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false }), wingMat);
    const spar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.08), veinMat);
    spar.position.set(side * 0.68, 0.38, 0.04);
    spar.rotation.z = side * 0.5;
    wg.add(mem, spar);
    return wg;
  };
  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);
  wingsRoot.add(leftWing, rightWing);
  bodyRoot.add(wingsRoot);

  const hornsRoot = new THREE.Group();
  hornsRoot.position.set(0, 0.42, 0);
  hornsRoot.visible = false;
  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.34, 6), wingMat);
    horn.position.set(sx * 0.16, 0.12, 0);
    horn.rotation.z = sx * -0.45;
    hornsRoot.add(horn);
  }
  headGroup.add(hornsRoot);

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
    torso,
    headGroup,
    head,
    hair,
    visor,
    reactor,
    cape,
    doomHalo,
    leftWing,
    rightWing,
    wingsRoot,
    hornsRoot,
    gunProp,
    mjolnirProp,
    torchProp,
    torchLensMat,
    pack,
    torsoMat,
    pantsMat,
    skinMat,
    armMat,
  };
}

export function applyAvatarAppearance(
  rig: PlayerAvatarRig,
  heroMode: HeroMode,
  devilActive: boolean,
  flashlightOn = false,
): void {
  rig.wingsRoot.visible = devilActive;
  rig.hornsRoot.visible = devilActive;
  rig.reactor.visible = heroMode === 'ironman';
  rig.visor.visible = heroMode === 'ironman' || heroMode === 'doom';
  rig.hair.visible = heroMode === 'normal' || heroMode === 'thor' || heroMode === 'hulk';
  rig.pack.visible = heroMode === 'normal';
  rig.torchProp.visible = heroMode === 'normal';
  rig.torchLensMat.color.setHex(flashlightOn ? 0xfff8d6 : 0x334155);
  rig.cape.visible = heroMode === 'doom' || heroMode === 'thor';
  rig.doomHalo.visible = heroMode === 'doom';
  rig.gunProp.visible = heroMode === 'normal';
  rig.mjolnirProp.visible = heroMode === 'thor';

  if (heroMode === 'ironman') {
    rig.group.scale.setScalar(1.08);
    rig.torsoMat.color.setHex(0x991b1b);
    rig.torsoMat.metalness = 0.85;
    rig.torsoMat.roughness = 0.22;
    rig.armMat.color.setHex(0xd4a43f);
    rig.armMat.metalness = 0.88;
    rig.pantsMat.color.setHex(0x991b1b);
    rig.skinMat.color.setHex(0xd4a43f);
  } else if (heroMode === 'hulk') {
    rig.group.scale.set(1.62, 1.54, 1.62);
    rig.torsoMat.color.setHex(0x22c55e);
    rig.torsoMat.metalness = 0.05;
    rig.torsoMat.roughness = 0.72;
    rig.armMat.color.setHex(0x16a34a);
    rig.armMat.metalness = 0.05;
    rig.pantsMat.color.setHex(0x581c87);
    rig.skinMat.color.setHex(0x22c55e);
  } else if (heroMode === 'doom') {
    rig.group.scale.setScalar(1.16);
    rig.torsoMat.color.setHex(0x475569);
    rig.torsoMat.metalness = 0.9;
    rig.torsoMat.roughness = 0.26;
    rig.armMat.color.setHex(0x64748b);
    rig.armMat.metalness = 0.88;
    rig.pantsMat.color.setHex(0x334155);
    rig.skinMat.color.setHex(0x94a3b8);
    (rig.cape.material as THREE.MeshStandardMaterial).color.setHex(0x065f46);
    (rig.cape.material as THREE.MeshStandardMaterial).emissive.setHex(0x10b981);
  } else if (heroMode === 'thor') {
    rig.group.scale.setScalar(1.12);
    rig.torsoMat.color.setHex(0x1e293b);
    rig.torsoMat.metalness = 0.65;
    rig.torsoMat.roughness = 0.34;
    rig.armMat.color.setHex(0x334155);
    rig.armMat.metalness = 0.6;
    rig.pantsMat.color.setHex(0x0f172a);
    rig.skinMat.color.setHex(0xd9ad86);
    (rig.cape.material as THREE.MeshStandardMaterial).color.setHex(0x991b1b);
    (rig.cape.material as THREE.MeshStandardMaterial).emissive.setHex(0x7f1d1d);
  } else {
    rig.group.scale.setScalar(1.0);
    rig.torsoMat.color.setHex(0x263242);
    rig.torsoMat.metalness = 0.22;
    rig.torsoMat.roughness = 0.58;
    rig.armMat.color.setHex(0x2f3d50);
    rig.armMat.metalness = 0.22;
    rig.pantsMat.color.setHex(0x1b212c);
    rig.skinMat.color.setHex(0xd9ad86);
  }
}

export function updateAvatarGait(
  rig: PlayerAvatarRig,
  bobTime: number,
  moving: boolean,
  sprinting: boolean,
  crouching: boolean,
  flying: boolean,
  flashlightOn: boolean,
  attackPose: boolean,
  elapsed: number,
): void {
  const amp = flying ? 0 : moving ? (sprinting ? 0.72 : crouching ? 0.34 : 0.48) : 0;
  const s = Math.sin(bobTime);
  const c = Math.cos(bobTime);

  // Legs: smooth thigh swing + natural knee bend on recovery phase!
  rig.leftLeg.rotation.x = flying ? 0.22 : s * amp;
  rig.rightLeg.rotation.x = flying ? 0.32 : -s * amp;
  rig.leftShin.rotation.x = flying ? 0.28 : crouching ? 0.45 : moving ? Math.max(0, -s * amp * 0.92 + 0.08) : 0.03;
  rig.rightShin.rotation.x = flying ? 0.22 : crouching ? 0.45 : moving ? Math.max(0, s * amp * 0.92 + 0.08) : 0.03;

  // Arms: natural elbow bend + holding flashlight forward when on!
  if (flashlightOn && rig.torchProp.visible) {
    rig.leftArm.rotation.x = -0.95 + Math.sin(elapsed * 2.2) * 0.03;
    rig.leftForearm.rotation.x = -0.42;
  } else {
    rig.leftArm.rotation.x = flying ? -0.35 : -s * amp * 0.65;
    rig.leftForearm.rotation.x = moving ? -0.36 - Math.abs(c) * 0.2 : -0.14;
  }
  rig.rightArm.rotation.x = attackPose ? -1.45 : flying ? -0.35 : s * amp * 0.55;
  rig.rightForearm.rotation.x = attackPose ? -0.35 : rig.gunProp.visible ? -0.52 : -0.25;

  // Body Posture: crouch drop, sprint forward lean, subtle breathing sway & hip bob!
  const targetDrop = crouching && !flying ? -0.34 : moving ? Math.abs(s) * (sprinting ? 0.045 : 0.022) : Math.sin(elapsed * 2.1) * 0.01;
  rig.bodyRoot.position.y = targetDrop;
  rig.bodyRoot.rotation.x = flying ? 0.28 : crouching ? 0.24 : moving ? (sprinting ? 0.16 : 0.06) : 0;
  rig.bodyRoot.rotation.z = moving && !flying ? c * (sprinting ? 0.04 : 0.02) : 0;
  rig.headGroup.rotation.y = moving && !flying ? -c * 0.05 : Math.sin(elapsed * 0.9) * 0.03;
}
