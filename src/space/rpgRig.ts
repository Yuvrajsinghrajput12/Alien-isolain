import * as THREE from 'three';

export interface RpgRig {
  group: THREE.Group;
  muzzleAnchor: THREE.Object3D;
  warhead: THREE.Group;
  update: (params: {
    dt: number;
    elapsed: number;
    moving: boolean;
    sprinting: boolean;
    bobTime: number;
    recoil: number;
    hasAmmo: boolean;
    reloadProgress: number;
  }) => void;
  dispose: () => void;
}

export function buildRpgRig(): RpgRig {
  const group = new THREE.Group();
  const root = new THREE.Group();
  // Positioned like a chunky shoulder-mounted RPG-7 in the lower-right FPP corner
  root.position.set(0.32, -0.26, -0.44);
  group.add(root);

  const disposables: Array<{ dispose: () => void }> = [];
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const gunmetalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x262d31, roughness: 0.42, metalness: 0.82 }),
  );
  const oliveMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b4932, roughness: 0.58, metalness: 0.35 }),
  );
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6b3f20, roughness: 0.72, metalness: 0.08 }),
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc2933e, roughness: 0.32, metalness: 0.86 }),
  );
  const scopeGlassMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
  );

  // Main Launch Tube
  const tube = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.96, 12)), gunmetalMat);
  tube.rotation.x = Math.PI / 2;
  root.add(tube);

  // Wooden Mid Heat Shield Grip
  const heatShield = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.34, 12)),
    woodMat,
  );
  heatShield.rotation.x = Math.PI / 2;
  heatShield.position.z = 0.04;
  root.add(heatShield);

  // Ribbed Steel Clamps
  for (const z of [-0.14, 0.22, -0.34]) {
    const clamp = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.025, 12)),
      gunmetalMat,
    );
    clamp.rotation.x = Math.PI / 2;
    clamp.position.z = z;
    root.add(clamp);
  }

  // Rear Flared Exhaust Venturi Cone
  const rearFlare = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.036, 0.072, 0.22, 12)),
    gunmetalMat,
  );
  rearFlare.rotation.x = Math.PI / 2;
  rearFlare.position.z = 0.56;
  root.add(rearFlare);

  // Front Grip + Trigger Handle
  const frontGrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.038, 0.14, 0.048)), woodMat);
  frontGrip.position.set(0, -0.095, -0.22);
  frontGrip.rotation.x = 0.22;
  root.add(frontGrip);

  const rearGrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.12, 0.042)), woodMat);
  rearGrip.position.set(0, -0.088, 0.02);
  rearGrip.rotation.x = -0.18;
  root.add(rearGrip);

  // Side PGO-7 Optical Scope
  const scopeMount = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.025, 0.07, 0.08)), gunmetalMat);
  scopeMount.position.set(-0.048, 0.04, -0.08);
  const scopeBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.02, 0.18, 10)), oliveMat);
  scopeBody.rotation.x = Math.PI / 2;
  scopeBody.position.set(-0.064, 0.075, -0.08);
  const scopeLens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.017, 12)), scopeGlassMat);
  scopeLens.position.set(-0.064, 0.075, 0.012);
  root.add(scopeMount, scopeBody, scopeLens);

  // Loaded PG-7V Warhead Nose protruding out the muzzle
  const warhead = new THREE.Group();
  warhead.position.set(0, 0, -0.5);
  const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.12, 10)), oliveMat);
  stem.rotation.x = Math.PI / 2;
  const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.062, 12, 10)), oliveMat);
  bulb.scale.set(1, 1, 1.85);
  bulb.position.z = -0.11;
  const tip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.02, 0.075, 8)), brassMat);
  tip.rotation.x = Math.PI / 2;
  tip.position.z = -0.23;
  const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.056, 0.007, 8, 16)), brassMat);
  ring.position.z = -0.11;
  warhead.add(stem, bulb, tip, ring);
  root.add(warhead);

  // Dark gloved hand holding forward grip
  const gloveMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x16191d, roughness: 0.8, metalness: 0.1 }),
  );
  const hand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.075, 0.085, 0.085)), gloveMat);
  hand.position.set(0, -0.115, -0.22);
  root.add(hand);

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0, -0.78);
  root.add(muzzleAnchor);

  const update: RpgRig['update'] = ({ moving, sprinting, bobTime, recoil, hasAmmo, reloadProgress }) => {
    const bobAmp = moving ? (sprinting ? 0.018 : 0.009) : 0.0025;
    const bx = Math.cos(bobTime * 0.5) * bobAmp;
    const by = Math.abs(Math.sin(bobTime)) * bobAmp * 1.1;

    // Kickback recoil & tilt during launch/reload
    const kickZ = recoil * 0.18;
    const kickPitch = recoil * 0.19;
    root.position.set(0.32 + bx, -0.26 - by - recoil * 0.025, -0.44 + kickZ);
    root.rotation.set(kickPitch, -0.05, 0);

    // Warhead visibility & slide-in reload animation
    warhead.visible = hasAmmo;
    if (hasAmmo) {
      warhead.position.z = -0.5 - (1 - reloadProgress) * 0.18;
    }
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return { group, muzzleAnchor, warhead, update, dispose };
}
