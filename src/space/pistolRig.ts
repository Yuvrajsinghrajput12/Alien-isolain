import * as THREE from 'three';

export interface PistolRig {
  group: THREE.Group;
  muzzleAnchor: THREE.Object3D;
  update: (opts: {
    dt: number;
    elapsed: number;
    moving: boolean;
    sprinting: boolean;
    bobTime: number;
    recoil: number;
  }) => void;
  dispose: () => void;
}

/** First-person tactical 9mm pistol viewmodel with recoil slide kickback & muzzle anchor */
export function buildPistolRig(): PistolRig {
  const group = new THREE.Group();
  const basePos = new THREE.Vector3(0.28, -0.25, -0.46);
  group.position.copy(basePos);

  const slideMat = new THREE.MeshStandardMaterial({
    color: 0x3b424c,
    roughness: 0.34,
    metalness: 0.86,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x181c22,
    roughness: 0.58,
    metalness: 0.42,
  });
  const sightMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
  const barrelMat = new THREE.MeshStandardMaterial({
    color: 0x6b7280,
    roughness: 0.25,
    metalness: 0.92,
  });

  // Lower polymer/steel receiver frame
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.055, 0.24), frameMat);
  frame.position.set(0, -0.02, -0.04);
  group.add(frame);

  // Angled ergonomic pistol grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.14, 0.072), frameMat);
  grip.position.set(0, -0.095, 0.055);
  grip.rotation.x = 0.26;
  group.add(grip);

  // Trigger guard
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.036, 0.068), frameMat);
  guard.position.set(0, -0.062, -0.018);
  group.add(guard);

  // Recoiling steel slide assembly
  const slideGroup = new THREE.Group();
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.052, 0.248), slideMat);
  slide.position.set(0, 0.024, -0.04);
  slideGroup.add(slide);

  // Barrel tip protruding slightly
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 10), barrelMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.024, -0.175);
  slideGroup.add(barrel);

  // Glowing tritium night sights
  const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.012, 0.01), sightMat);
  frontSight.position.set(0, 0.054, -0.145);
  const rearL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.01), sightMat);
  rearL.position.set(-0.014, 0.054, 0.068);
  const rearR = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.01), sightMat);
  rearR.position.set(0.014, 0.054, 0.068);
  slideGroup.add(frontSight, rearL, rearR);

  group.add(slideGroup);

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.028, -0.22);
  group.add(muzzleAnchor);

  // Gloved right hand holding grip subtly
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.72, metalness: 0.15 });
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.09, 0.12), gloveMat);
  hand.position.set(0.01, -0.11, 0.085);
  hand.rotation.x = 0.24;
  group.add(hand);

  const update: PistolRig['update'] = ({ elapsed, moving, sprinting, bobTime, recoil }) => {
    const breath = Math.sin(elapsed * 2.2) * 0.004;
    const bobX = moving ? Math.cos(bobTime * 0.5) * (sprinting ? 0.018 : 0.009) : 0;
    const bobY = moving ? Math.abs(Math.sin(bobTime * 0.5)) * (sprinting ? 0.02 : 0.009) : 0;
    group.position.set(
      basePos.x + bobX,
      basePos.y + breath - bobY + recoil * 0.024,
      basePos.z + recoil * 0.085,
    );
    group.rotation.set(recoil * 0.24 - (sprinting ? 0.18 : 0), sprinting ? -0.16 : 0, 0);
    slideGroup.position.z = recoil * 0.075;
  };

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
    slideMat.dispose();
    frameMat.dispose();
    sightMat.dispose();
    barrelMat.dispose();
    gloveMat.dispose();
  };

  return { group, muzzleAnchor, update, dispose };
}
