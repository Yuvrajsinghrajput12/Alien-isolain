import * as THREE from 'three';

export interface FlamethrowerRig {
  group: THREE.Group;
  muzzleAnchor: THREE.Object3D;
  muzzleLight: THREE.PointLight;
  update: (params: {
    dt: number;
    elapsed: number;
    moving: boolean;
    sprinting: boolean;
    crouching: boolean;
    firing: boolean;
    fuel01: number;
    yawVel: number;
    pitchVel: number;
    bobTime: number;
  }) => void;
  dispose: () => void;
}

/**
 * High-detail composite First-Person Industrial Incinerator / Flamethrower Viewmodel
 * held by the hero's scarred exposed forearms, tactical wristwatch, and dark leather gloves.
 * Features brushed gunmetal PBR materials, perforated cooling shroud, pressurized fuel canister
 * with live glowing fuel level gauge, braided copper feed hoses, flickering blue-white pilot flame,
 * and physical spring-damped sway, walk/sprint bob, crouch tuck, and recoil kickback!
 */
export function buildFlamethrowerRig(smokeMap: THREE.Texture): FlamethrowerRig {
  const group = new THREE.Group();
  const gunPivot = new THREE.Group();
  group.add(gunPivot);

  const gunmetalMat = new THREE.MeshPhysicalMaterial({
    color: 0x38414b,
    metalness: 0.92,
    roughness: 0.3,
    anisotropy: 0.7,
    clearcoat: 0.32,
    clearcoatRoughness: 0.25,
    envMapIntensity: 1.5,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x1b2026,
    metalness: 0.85,
    roughness: 0.48,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xb68642,
    metalness: 0.92,
    roughness: 0.28,
  });
  const canisterMat = new THREE.MeshPhysicalMaterial({
    color: 0xc86416,
    metalness: 0.42,
    roughness: 0.34,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc29274,
    roughness: 0.72,
    metalness: 0.04,
  });
  const leatherSleeveMat = new THREE.MeshStandardMaterial({
    color: 0x1b1a1b,
    roughness: 0.48,
    metalness: 0.14,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x181718,
    roughness: 0.62,
    metalness: 0.18,
  });
  const amberTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd98a16,
    roughness: 0.45,
    metalness: 0.22,
  });
  const watchBandMat = new THREE.MeshStandardMaterial({
    color: 0x121316,
    roughness: 0.56,
    metalness: 0.24,
  });
  const watchBezelMat = new THREE.MeshStandardMaterial({
    color: 0x3b424c,
    roughness: 0.34,
    metalness: 0.85,
  });
  const watchDialMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
  });
  const scarMat = new THREE.MeshStandardMaterial({
    color: 0xa12626,
    roughness: 0.58,
    metalness: 0.02,
  });

  // 1. Main Receiver Body + Upper Rail
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.125, 0.48), gunmetalMat);
  receiver.position.set(0, 0, -0.14);
  gunPivot.add(receiver);

  const cheekGuard = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.05, 0.28), darkIronMat);
  cheekGuard.position.set(0, 0.015, -0.02);
  gunPivot.add(cheekGuard);

  // Side heat louver ridges on receiver
  for (let i = 0; i < 4; i++) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.014, 0.036), brassMat);
    slot.position.set(0, 0.032, -0.22 - i * 0.048);
    gunPivot.add(slot);
  }

  // 2. Heavy Barrel + Heat Shield Cooling Rings + Igniter Cage
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.033, 0.58, 14), darkIronMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.018, -0.56);
  gunPivot.add(barrel);

  const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.36, 12, 1, true), gunmetalMat);
  shroud.rotation.x = Math.PI / 2;
  shroud.position.set(0, 0.018, -0.49);
  gunPivot.add(shroud);

  for (let i = 0; i < 5; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.0055, 6, 14), brassMat);
    ring.position.set(0, 0.018, -0.35 - i * 0.068);
    gunPivot.add(ring);
  }

  // Muzzle Nozzle Bell + Dual Igniter Prongs
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.028, 0.085, 14), gunmetalMat);
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.set(0, 0.018, -0.84);
  gunPivot.add(nozzle);

  for (const sx of [-0.022, 0.022]) {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.009, 0.075), brassMat);
    prong.position.set(sx, 0.042, -0.875);
    gunPivot.add(prong);
  }

  // 3. Top Carry Handle & Industrial Iron Sight + Live Fuel Gauge LED Bar
  const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.02, 0.24), darkIronMat);
  handleBar.position.set(0, 0.115, -0.14);
  gunPivot.add(handleBar);
  for (const hz of [-0.04, -0.24]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.06, 0.026), gunmetalMat);
    post.position.set(0, 0.088, hz);
    gunPivot.add(post);
  }
  const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.036, 0.016), amberTrimMat);
  frontSight.position.set(0, 0.072, -0.8);
  gunPivot.add(frontSight);

  // Live glowing pressure/fuel bar on the back-left side facing the player's visor!
  const gaugeHousing = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.032, 0.12), darkIronMat);
  gaugeHousing.position.set(-0.065, 0.032, -0.11);
  gunPivot.add(gaugeHousing);
  const gaugeBarMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const gaugeBar = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.018, 0.1), gaugeBarMat);
  gaugeBar.position.set(-0.075, 0.032, -0.11);
  gunPivot.add(gaugeBar);

  // 4. Pressurized Underslung Fuel Canister + Clamps
  const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.34, 14), canisterMat);
  canister.rotation.x = Math.PI / 2;
  canister.position.set(0.018, -0.092, -0.34);
  gunPivot.add(canister);

  for (const cz of [-0.22, -0.45]) {
    const clamp = new THREE.Mesh(new THREE.TorusGeometry(0.059, 0.008, 6, 14), darkIronMat);
    clamp.position.set(0.018, -0.092, cz);
    gunPivot.add(clamp);
  }

  // 5. Braided Copper Gas Feed Hoses (curved TubeGeometry!)
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.055, -0.09, -0.49),
    new THREE.Vector3(0.095, -0.04, -0.58),
    new THREE.Vector3(0.078, 0.028, -0.68),
    new THREE.Vector3(0.036, 0.022, -0.76),
  ]);
  const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 14, 0.01, 8, false), brassMat);
  gunPivot.add(hose);

  const hoseCurve2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.058, -0.02, -0.22),
    new THREE.Vector3(-0.09, -0.08, -0.32),
    new THREE.Vector3(-0.028, -0.095, -0.42),
  ]);
  const hose2 = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve2, 10, 0.009, 8, false), darkIronMat);
  gunPivot.add(hose2);

  // 6. Hero's Pushed-Up Dark Leather Jacket Sleeves, Scarred Exposed Forearms, Tactical Watch & Gloves!
  const rightHand = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.076, 0.105), gloveMat);
  rightHand.position.set(0.015, -0.082, -0.05);
  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.05, 0.25, 10), skinMat);
  rightArm.rotation.x = Math.PI * 0.42;
  rightArm.rotation.z = -0.24;
  rightArm.position.set(0.082, -0.132, 0.085);
  const rightCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.057, 0.12, 10), leatherSleeveMat);
  rightCuff.rotation.x = Math.PI * 0.42;
  rightCuff.rotation.z = -0.24;
  rightCuff.position.set(0.118, -0.155, 0.185);
  const rightGloveCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.046, 0.032, 10), gloveMat);
  rightGloveCuff.rotation.x = Math.PI * 0.42;
  rightGloveCuff.rotation.z = -0.24;
  rightGloveCuff.position.set(0.046, -0.105, -0.005);
  gunPivot.add(rightHand, rightArm, rightCuff, rightGloveCuff);

  // Left arm group oriented along the forearm axis so the wristwatch & battle scratches sit accurately on the skin!
  const leftHand = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.072, 0.11), gloveMat);
  leftHand.position.set(-0.055, -0.078, -0.36);
  leftHand.rotation.z = 0.25;
  gunPivot.add(leftHand);

  const leftArmRig = new THREE.Group();
  leftArmRig.position.set(-0.18, -0.135, -0.21);
  leftArmRig.rotation.x = Math.PI * 0.39;
  leftArmRig.rotation.z = 0.44;
  gunPivot.add(leftArmRig);

  // Exposed muscular forearm skin
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.32, 12), skinMat);
  leftArmRig.add(leftArm);

  // Pushed-up dark distressed leather jacket cuff behind forearm
  const leftCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.06, 0.16, 12), leatherSleeveMat);
  leftCuff.position.set(0, -0.18, 0);
  leftArmRig.add(leftCuff);

  // Wristband cuff edge of left tactical glove
  const leftGloveCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.044, 0.032, 12), gloveMat);
  leftGloveCuff.position.set(0, 0.145, 0);
  leftArmRig.add(leftGloveCuff);

  // Black tactical wristwatch on left wrist with steel bezel & subtle slate-blue glowing dial
  const watchBand = new THREE.Mesh(new THREE.CylinderGeometry(0.0465, 0.0465, 0.026, 14), watchBandMat);
  watchBand.position.set(0, 0.095, 0);
  leftArmRig.add(watchBand);

  const watchCase = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.022, 0.014, 14), watchBezelMat);
  watchCase.rotation.z = Math.PI / 2;
  watchCase.position.set(-0.046, 0.095, 0.008);
  leftArmRig.add(watchCase);

  const watchDial = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.0155, 14), watchDialMat);
  watchDial.rotation.z = Math.PI / 2;
  watchDial.position.set(-0.047, 0.095, 0.008);
  leftArmRig.add(watchDial);

  // Red battle-scratch scars across exposed left forearm (matching reference action shot!)
  for (let i = 0; i < 3; i++) {
    const scratch = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.055 - i * 0.008, 0.0055), scarMat);
    scratch.position.set(-0.044, -0.02 + i * 0.005, -0.012 + i * 0.013);
    scratch.rotation.y = 0.24;
    scratch.rotation.x = 0.28 + i * 0.05;
    leftArmRig.add(scratch);
  }

  // 7. Live Flickering Ignited Pilot Flame & Nozzle Anchor!
  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.02, -0.92);
  gunPivot.add(muzzleAnchor);

  const pilotMat = new THREE.SpriteMaterial({
    map: smokeMap,
    color: 0x60c8ff,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const pilotSprite = new THREE.Sprite(pilotMat);
  pilotSprite.position.set(0, 0.032, -0.89);
  pilotSprite.scale.set(0.07, 0.085, 1);
  gunPivot.add(pilotSprite);

  // Dynamic intense orange/blue Muzzle Light that lights up the weapon, wet puddles & monster!
  const muzzleLight = new THREE.PointLight(0xff7e26, 0.35, 18, 1.45);
  muzzleLight.position.set(0, 0.04, -0.96);
  gunPivot.add(muzzleLight);

  // Double-layered White-Hot Plasma Core + Outer Blazing Fire Cone surging from nozzle!
  const innerConeGeo = new THREE.ConeGeometry(0.11, 1.35, 12, 1, true);
  innerConeGeo.rotateX(Math.PI / 2);
  innerConeGeo.translate(0, 0, -0.675);
  const innerConeMat = new THREE.MeshBasicMaterial({
    color: 0xfff8d6,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const innerCone = new THREE.Mesh(innerConeGeo, innerConeMat);
  innerCone.position.set(0, 0.02, -0.89);
  gunPivot.add(innerCone);

  const outerConeGeo = new THREE.ConeGeometry(0.28, 2.35, 12, 1, true);
  outerConeGeo.rotateX(Math.PI / 2);
  outerConeGeo.translate(0, 0, -1.175);
  const outerConeMat = new THREE.MeshBasicMaterial({
    color: 0xff6b14,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const outerCone = new THREE.Mesh(outerConeGeo, outerConeMat);
  outerCone.position.set(0, 0.02, -0.89);
  gunPivot.add(outerCone);

  // Glowing pressurized shockwave collar ring around muzzle during active fire
  const shockRingGeo = new THREE.TorusGeometry(0.16, 0.022, 6, 18);
  const shockRingMat = new THREE.MeshBasicMaterial({
    color: 0xffb84a,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shockRing = new THREE.Mesh(shockRingGeo, shockRingMat);
  shockRing.position.set(0, 0.02, -0.94);
  gunPivot.add(shockRing);

  // Spring-damped weapon motion state
  const basePos = new THREE.Vector3(0.28, -0.25, -0.05);
  let swayX = 0;
  let swayY = 0;
  let recoilZ = 0;
  let recoilPitch = 0;
  let sprintAmt = 0;
  let crouchAmt = 0;
  let jetPower = 0;
  let wasFiring = false;
  let ringPhase = 1;

  gunPivot.position.copy(basePos);

  const update: FlamethrowerRig['update'] = ({
    dt,
    elapsed,
    moving,
    sprinting,
    crouching,
    firing,
    fuel01,
    yawVel,
    pitchVel,
    bobTime,
  }) => {
    const activeFire = firing && fuel01 > 0.01;
    if (activeFire && !wasFiring) {
      ringPhase = 0; // instant ignition shockwave burst!
    }
    wasFiring = activeFire;
    jetPower = THREE.MathUtils.damp(jetPower, activeFire ? 1 : 0, activeFire ? 20 : 12, dt);

    // 1. Live Fuel Gauge Bar (shrinks & changes color cyan -> amber -> crimson!)
    const f = THREE.MathUtils.clamp(fuel01, 0.04, 1);
    gaugeBar.scale.z = f;
    gaugeBar.position.z = -0.11 + (1 - f) * 0.05;
    gaugeBarMat.color.setHex(f > 0.5 ? 0x38bdf8 : f > 0.22 ? 0xf59e0b : 0xef4444);

    // 2. Smooth weapon inertia sway from look velocity
    const targetSwayX = THREE.MathUtils.clamp(-yawVel * 0.035, -0.055, 0.055);
    const targetSwayY = THREE.MathUtils.clamp(pitchVel * 0.032, -0.045, 0.045);
    swayX = THREE.MathUtils.damp(swayX, targetSwayX, 9.5, dt);
    swayY = THREE.MathUtils.damp(swayY, targetSwayY, 9.5, dt);

    // 3. Tactical sprint & crouch pose transitions
    sprintAmt = THREE.MathUtils.damp(sprintAmt, sprinting && !firing ? 1 : 0, 8.5, dt);
    crouchAmt = THREE.MathUtils.damp(crouchAmt, crouching ? 1 : 0, 9, dt);

    // 4. Physical Recoil Kickback & Pressurized Valve Shudder when firing!
    const targetRecoilZ = activeFire ? 0.064 + Math.sin(elapsed * 48) * 0.011 : 0;
    const targetRecoilPitch = activeFire ? 0.048 + Math.cos(elapsed * 54) * 0.014 : 0;
    recoilZ = THREE.MathUtils.damp(recoilZ, targetRecoilZ, activeFire ? 22 : 10, dt);
    recoilPitch = THREE.MathUtils.damp(recoilPitch, targetRecoilPitch, activeFire ? 22 : 10, dt);

    // 5. Realistic figure-8 walking bob & calm breathing sway
    const bobAmp = moving ? (sprinting ? 0.022 : crouching ? 0.007 : 0.012) : 0.003;
    const bobX = moving ? Math.cos(bobTime * 0.5) * bobAmp * 1.15 : Math.sin(elapsed * 1.1) * 0.003;
    const bobY = moving ? Math.abs(Math.sin(bobTime)) * bobAmp : Math.sin(elapsed * 2.1) * 0.0035;

    const jitterX = activeFire ? (Math.random() - 0.5) * 0.0075 : 0;
    const jitterY = activeFire ? (Math.random() - 0.5) * 0.0075 : 0;

    gunPivot.position.set(
      basePos.x + swayX + bobX + jitterX - sprintAmt * 0.095 - crouchAmt * 0.032,
      basePos.y + swayY - bobY + jitterY - sprintAmt * 0.045 + crouchAmt * 0.028,
      basePos.z + recoilZ + sprintAmt * 0.03,
    );
    gunPivot.rotation.set(
      recoilPitch - sprintAmt * 0.24 - swayY * 1.4,
      -sprintAmt * 0.42 + swayX * 1.8,
      sprintAmt * 0.14 - swayX * 1.2 + (activeFire ? Math.sin(elapsed * 42) * 0.024 : 0),
    );

    // 6. Live Ignited Pilot Flame, Plasma Jet Cones, Shock Ring & Fierce Muzzle Light!
    const flicker = 0.85 + Math.sin(elapsed * 42) * 0.16 + (Math.random() - 0.5) * 0.2;
    if (jetPower > 0.04) {
      pilotMat.color.setHex(0xfff4c8);
      pilotMat.opacity = Math.min(1, jetPower * 0.96);
      pilotSprite.scale.set(0.38 * jetPower * flicker, 0.38 * jetPower * flicker, 1);

      innerConeMat.opacity = jetPower * 0.62 * flicker;
      innerCone.scale.set(0.85 + flicker * 0.25, 0.85 + flicker * 0.25, 0.75 + jetPower * 0.45 * flicker);
      innerCone.rotation.z = elapsed * 14;

      outerConeMat.opacity = jetPower * 0.34 * flicker;
      outerCone.scale.set(0.9 + flicker * 0.32, 0.9 + flicker * 0.32, 0.7 + jetPower * 0.55 * flicker);
      outerCone.rotation.z = -elapsed * 9;

      muzzleLight.color.setHex(0xff7d22);
      muzzleLight.intensity = 22.0 * jetPower * flicker;
      muzzleLight.distance = 28;
    } else if (fuel01 > 0.01) {
      pilotMat.color.setHex(0x60c8ff);
      pilotMat.opacity = 0.74 * flicker;
      pilotSprite.scale.set(0.068 * flicker, 0.09 * flicker, 1);
      innerConeMat.opacity = 0;
      outerConeMat.opacity = 0;
      muzzleLight.color.setHex(0x4caeff);
      muzzleLight.intensity = 0.48 * flicker;
      muzzleLight.distance = 4.5;
    } else {
      pilotMat.opacity = 0;
      innerConeMat.opacity = 0;
      outerConeMat.opacity = 0;
      muzzleLight.intensity = 0;
    }

    // Expanding pressurized ignition shockwave ring bursts forward on trigger pull!
    if (ringPhase < 1) {
      ringPhase = Math.min(1, ringPhase + dt * 4.4);
      const rScale = 0.45 + ringPhase * 4.6;
      shockRing.scale.set(rScale, rScale, 1);
      shockRing.position.z = -0.94 - ringPhase * 1.9;
      shockRingMat.opacity = (1 - ringPhase) * 0.78;
    } else {
      shockRingMat.opacity = 0;
    }
  };

  return {
    group,
    muzzleAnchor,
    muzzleLight,
    update,
    dispose: () => {
      pilotMat.dispose();
      gaugeBarMat.dispose();
      innerConeMat.dispose();
      outerConeMat.dispose();
      shockRingMat.dispose();
      skinMat.dispose();
      leatherSleeveMat.dispose();
      gloveMat.dispose();
      amberTrimMat.dispose();
      watchBandMat.dispose();
      watchBezelMat.dispose();
      watchDialMat.dispose();
      scarMat.dispose();
      group.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
        }
      });
    },
  };
}
