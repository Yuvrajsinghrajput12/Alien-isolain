import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildXenomorphRig, type XenomorphRig } from './alienRig';
import { SpaceHorrorAudio } from './audio';
import {
  buildDeepSpaceBackdrop,
  buildShipSector,
  type BuiltShipSector,
} from './shipSectorBuilder';
import { buildSpaceSuitRig, type SpaceSuitRig } from './spaceSuit';
import { buildFlamethrowerRig, type FlamethrowerRig } from './flamethrowerRig';
import { buildRpgRig, type RpgRig } from './rpgRig';
import { buildPistolRig, type PistolRig } from './pistolRig';
import { buildOpeningStorySet, type StorySceneSet } from './storyProps';
import { createSpaceTextures, type SpaceTextures } from './textures';
import {
  getStageConfig,
  TOTAL_STAGES,
  type StageConfig,
} from './stages';
import {
  exportSaveToFile,
  loadGameSave,
  writeGameSave,
  type GameSaveData,
} from './saveSystem';
import {
  SECTORS,
  SHIP_LENGTH_KM,
  type AlienState,
  type CameraMode,
  type GamePhase,
  type GraphicsQuality,
  type HudSnapshot,
  type TrackerBlip,
  type WeaponType,
} from './types';

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface FlareEntity {
  mesh: THREE.Group;
  light: THREE.PointLight;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
}

interface FlameParticle {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  kind: 'fire' | 'smoke';
  baseScale: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface RocketEntity {
  group: THREE.Group;
  light: THREE.PointLight;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
}

interface ShockwaveEntity {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
  life: number;
  maxLife: number;
}

interface FirePatch {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  pos: THREE.Vector3;
  life: number;
  maxLife: number;
  baseScale: number;
  seed: number;
}

interface DebrisChunk {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  settled: boolean;
}

const STAND_EYE = 1.72;
const CROUCH_EYE = 1.06;
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _muzzleWorld = new THREE.Vector3();

export class NostrumSpaceEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: HudSnapshot) => void;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private textures: SpaceTextures;
  private audio = new SpaceHorrorAudio();

  private spaceBackdrop: THREE.Group;
  private sectorIndex = 0;
  private currentSector!: BuiltShipSector;
  private collectedCodes = new Set<string>();
  private hemiLight!: THREE.HemisphereLight;
  private suitRig!: SpaceSuitRig;
  private flamerRig!: FlamethrowerRig;
  private rpgRig!: RpgRig;
  private pistolRig!: PistolRig;
  private storySet: StorySceneSet | null = null;
  private alienRig!: XenomorphRig;
  private flashlight!: THREE.SpotLight;
  private flCone!: THREE.Mesh;
  private titleRimLight!: THREE.PointLight;
  private bayLightPool: THREE.PointLight[] = [];
  private overheadAreaLight: THREE.RectAreaLight | null = null;
  private pixelRatio = 1;
  private smoothFrameMs = 16.6;
  private perfTier: 0 | 1 | 2 = 0;
  private lowFpsAccum = 0;
  private bestIdx: number[] = [-1, -1, -1, -1];
  private bestDist: number[] = [Infinity, Infinity, Infinity, Infinity];

  // Game State
  private phase: GamePhase = 'TITLE';
  private cameraMode: CameraMode = 'tpp';
  private weapon: WeaponType = 'none';
  private hasTorch = false;
  private hasPistol = false;
  private monstersActive = false;
  private pistolAmmo = 24;
  private pistolCooldown = 0;
  private pistolRecoil = 0;
  private pistolHits = 0;
  private rpgAmmo = 10;
  private rpgCooldown = 0;
  private rpgRecoil = 0;
  private rpgReloadPlayed = true;
  private muzzleFlashLight!: THREE.PointLight;
  private muzzleFlashIntensity = 0;
  private tppCamDist = 2.48;
  private playerPos = new THREE.Vector3(0, 0, -6);
  private eyeY = STAND_EYE;
  private yaw = 0; // looking toward -Z (down the 15km corridor!)
  private pitch = 0;
  private hp = 100;
  private maxHp = 100;
  private oxygen = 100;
  private battery = 100;
  private fuel = 100;
  private flares = 3;
  private medkits = 2;
  private crouching = false;
  private sprinting = false;
  private hiding = false;
  private hideReturnPos = new THREE.Vector3();
  private hideLockerYaw = 0;
  private flashlightOn = false;
  private trackerOpen = true;
  private transitOpen = false;
  private stagesOpen = false;
  private currentStage = 1;
  private unlockedStage = 1;
  private stageConfig: StageConfig = getStageConfig(1);

  // Alien Stalker AI State (Lead Alien #0 + reusable pool of up to 3 extra 3D Aliens = 4 simultaneous hunters!)
  private alienState: AlienState = 'STALKING';
  private alienPos = new THREE.Vector3(0, 0, -76);
  private alienTarget = new THREE.Vector3(0, 0, -40);
  private alienTimer = 9;
  private alienFootTimer = 0;
  private alienHissTimer = 4;
  private alienSpeed = 2.6;
  private alienStunTimer = 0;
  private extraAliens: Array<{
    rig: XenomorphRig;
    state: AlienState;
    pos: THREE.Vector3;
    target: THREE.Vector3;
    timer: number;
    stun: number;
    speed: number;
  }> = [];

  // Active VFX Entities
  private activeFlares: FlareEntity[] = [];
  private activeRockets: RocketEntity[] = [];
  private activeShockwaves: ShockwaveEntity[] = [];
  private scorchDecals: THREE.Mesh[] = [];
  private activeFires: FirePatch[] = [];
  private activeDebris: DebrisChunk[] = [];
  private fireLightPool: THREE.PointLight[] = [];
  private fireCrackleTimer = 0;
  private debrisGeo = new THREE.BoxGeometry(0.28, 0.14, 0.34);
  private debrisMat = new THREE.MeshStandardMaterial({ color: 0x26211e, roughness: 0.82, metalness: 0.55 });
  private scorchGeo = new THREE.CircleGeometry(1.75, 16);
  private scorchMat = new THREE.MeshBasicMaterial({
    color: 0x090706,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  private shockGeo = new THREE.TorusGeometry(1.0, 0.14, 10, 28);
  private rocketBodyGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.42, 8);
  private rocketNoseGeo = new THREE.ConeGeometry(0.072, 0.22, 8);
  private rocketTailGeo = new THREE.SphereGeometry(0.11, 8, 6);
  private rocketMat = new THREE.MeshStandardMaterial({ color: 0x3b4932, roughness: 0.45, metalness: 0.55 });
  private rocketGlowMat = new THREE.MeshBasicMaterial({ color: 0xffc857 });
  private flameParticles: FlameParticle[] = [];
  private sparkParticles: SparkParticle[] = [];
  private sparkGeo = new THREE.BoxGeometry(0.035, 0.035, 0.14);
  private sparkMat = new THREE.MeshBasicMaterial({ color: 0xffdd78 });
  private emberMat = new THREE.MeshBasicMaterial({ color: 0xff9b38 });
  private sparkTimer = 0.8;
  private prevYaw = 0;
  private prevPitch = 0;

  // Timers & Feedback
  private bobTime = 0;
  private stepTimer = 0;
  private pingTimer = 0.8;
  private breathTimer = 2.5;
  private heartbeatTimer = 0.6;
  private horrorFxTimer = 7.5;
  private lastScareTime = -10;
  private damageFlash = 0;
  private shakeTime = 0;
  private noiseLevel = 0;
  private heartRateBpm = 72;
  private noticeText: string | null = null;
  private noticeTone: HudSnapshot['noticeTone'] = 'info';
  private noticeTimer = 0;
  private elapsed = 0;
  private playTime = 0;
  private introTimer = 0;
  private introDoorOpened = false;
  private introDoorClosed = false;
  private lastHudEmit = 0;
  private lastFrameTime = performance.now();
  private frameId = 0;
  private disposed = false;

  // Input (silky damped velocities for best-in-class controls!)
  private keys = new Set<string>();
  private fireHeld = false;
  private pointerLocked = false;
  private draggingLook = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualSprint = false;
  private touchSensitivity = 1.15;
  private graphicsQuality: GraphicsQuality = 'balanced';
  private useComposer = true;
  private isMobileDevice = false;
  private smoothMoveF = 0;
  private smoothMoveR = 0;
  private resizeObs: ResizeObserver;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundMouseDown: (e: MouseEvent) => void;
  private boundMouseUp: () => void;
  private boundPointerLock: () => void;
  private boundContextLost: (e: Event) => void;
  private boundPageHide: () => void;
  private savedSummary: GameSaveData | null = null;
  private autoSaveTimer = 0;
  private lastSavedRoom = '';

  constructor(container: HTMLElement, onSnapshot: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.isSoftwareGl = detectSoftwareGl();

    const w = Math.max(320, container.clientWidth);
    const h = Math.max(240, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.pixelRatio = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.cursor = 'crosshair';
    container.appendChild(this.renderer.domElement);

    try {
      const saved = Number(window.localStorage.getItem('nostrum15_unlocked_stage') || '1');
      if (Number.isFinite(saved) && saved >= 1) this.unlockedStage = Math.min(TOTAL_STAGES, Math.floor(saved));
    } catch {
      // storage disabled
    }

    this.isMobileDevice =
      typeof navigator !== 'undefined' &&
      (/android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1);
    this.graphicsQuality = this.isMobileDevice ? 'balanced' : 'hdr';
    this.touchSensitivity = this.isMobileDevice ? 1.25 : 1.0;
    try {
      const savedQ = window.localStorage.getItem('nostrum15_quality');
      if (savedQ === 'smooth' || savedQ === 'balanced' || savedQ === 'hdr') {
        this.graphicsQuality = savedQ;
      }
      const savedSens = Number(window.localStorage.getItem('nostrum15_touch_sens'));
      if (Number.isFinite(savedSens) && savedSens >= 0.5 && savedSens <= 2.2) {
        this.touchSensitivity = savedSens;
      }
    } catch {
      // storage disabled
    }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020407);
    this.scene.fog = new THREE.FogExp2(0x030508, 0.032);

    // Studio PMREM reflections toned dark for oppressive survival-horror HDR contrast!
    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
    }
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.48;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(74, w / h, 0.08, 360);
    this.scene.add(this.camera);

    this.hemiLight = new THREE.HemisphereLight(0x3a5470, 0x0a0d12, 0.18);
    this.scene.add(this.hemiLight);

    this.textures = createSpaceTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.spaceBackdrop = buildDeepSpaceBackdrop(this.textures);
    this.scene.add(this.spaceBackdrop);

    // Shadow-casting Headlamp Flashlight + Volumetric Cone attached to camera/visor!
    this.flashlight = new THREE.SpotLight(0xfff0c4, 7.2, 46, 0.52, 0.6, 1.08);
    this.flashlight.position.set(0.22, -0.1, -0.15);
    if (!this.isSoftwareGl) {
      this.flashlight.castShadow = true;
      this.flashlight.shadow.mapSize.set(1024, 1024);
      this.flashlight.shadow.camera.near = 0.4;
      this.flashlight.shadow.camera.far = 42;
      this.flashlight.shadow.bias = -0.0005;
      this.flashlight.shadow.normalBias = 0.02;
    }
    const flTarget = new THREE.Object3D();
    flTarget.position.set(0, -0.05, -14);
    this.camera.add(flTarget);
    this.flashlight.target = flTarget;
    this.camera.add(this.flashlight);

    const cGeo = new THREE.ConeGeometry(2.4, 12.5, 16, 1, true);
    cGeo.translate(0, -6.25, 0);
    cGeo.rotateX(Math.PI / 2);
    this.flCone = new THREE.Mesh(
      cGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffefc2,
        transparent: true,
        opacity: 0.055,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.flCone.position.set(0.22, -0.12, -0.5);
    this.camera.add(this.flCone);

    // First-Person Composite M240 Incinerator Flamethrower Viewmodel (with gloved EVA hands!)
    this.flamerRig = buildFlamethrowerRig(this.textures.smokeMap);
    this.flamerRig.group.visible = false;
    this.camera.add(this.flamerRig.group);

    // First-Person Heavy Tactical RPG-7 Rocket Launcher Viewmodel!
    this.rpgRig = buildRpgRig();
    this.rpgRig.group.visible = false;
    this.camera.add(this.rpgRig.group);

    // First-Person Tactical 9mm Pistol Viewmodel!
    this.pistolRig = buildPistolRig();
    this.pistolRig.group.visible = false;
    this.camera.add(this.pistolRig.group);

    // Dynamic blazing Gun Muzzle Flash Light (illuminates hero, hands & walls when firing!)
    this.muzzleFlashLight = new THREE.PointLight(0xffb347, 0, 20, 1.35);
    this.muzzleFlashLight.position.set(0.28, -0.15, -1.05);
    this.camera.add(this.muzzleFlashLight);

    // Pooled flickering lights for spreading corridor RPG fires (locked 60 FPS!)
    for (let i = 0; i < 3; i++) {
      const fl = new THREE.PointLight(0xff6b1a, 0, 18, 1.35);
      this.scene.add(fl);
      this.fireLightPool.push(fl);
    }

    // Player Full EVA Space Suit Rig (visible in TPP!)
    this.suitRig = buildSpaceSuitRig();
    this.suitRig.setWeapon(this.weapon);
    this.suitRig.group.visible = false;
    this.suitRig.group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    this.scene.add(this.suitRig.group);

    // Iconic Biomechanical Xenomorph Lead Stalker + Reusable 3-Alien Pack Pool (up to 4 simultaneous!)
    this.alienRig = buildXenomorphRig();
    this.alienRig.group.position.copy(this.alienPos);
    this.alienRig.group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    this.alienRig.applySpecies(this.stageConfig.species);
    this.scene.add(this.alienRig.group);

    for (let i = 0; i < 3; i++) {
      const rig = buildXenomorphRig();
      rig.group.visible = false;
      rig.group.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.castShadow = false; // keep 60 FPS locked with multi-Alien packs!
          o.receiveShadow = true;
        }
      });
      rig.applySpecies(this.stageConfig.species);
      this.scene.add(rig.group);
      this.extraAliens.push({
        rig,
        state: 'STALKING',
        pos: new THREE.Vector3(0, 0, -96 - i * 32),
        target: new THREE.Vector3(0, 0, -56 - i * 24),
        timer: 6 + i * 3,
        stun: 0,
        speed: 2.5,
      });
    }

    // Blood-red rim backlight for the terrifying Title Screen silhouette framing
    this.titleRimLight = new THREE.PointLight(0xff1e2d, 10, 18, 1.35);
    this.scene.add(this.titleRimLight);

    // Fast 4-Light Dynamic Bay Pool (tracks the 4 closest overhead tubes to the camera -> 4-6x FPS boost!)
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xffe4b5, 5.2, 28, 1.38);
      pl.position.set(0, 3.75, -10 - i * 16);
      this.scene.add(pl);
      this.bayLightPool.push(pl);
    }
    if (!this.isSoftwareGl) {
      this.overheadAreaLight = new THREE.RectAreaLight(0xffe4b5, 5.5, 2.2, 6.2);
      this.overheadAreaLight.position.set(0, 4.05, -14);
      this.overheadAreaLight.lookAt(0, 0, -14);
      this.scene.add(this.overheadAreaLight);
    }

    this.loadSector(0, -6);

    if (!this.isSoftwareGl) {
      // True Half-Float HDR render target for authentic cinematic bloom & specular highlights!
      const hdrTarget = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        samples: 0,
      });
      this.composer = new EffectComposer(this.renderer, hdrTarget);
      this.composer.setPixelRatio(this.pixelRatio);
      this.composer.setSize(w, h);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      // Half-resolution HDR bloom = silky glowing lamps, plasma, cryo pods & reflections at top FPS!
      const bloom = new UnrealBloomPass(
        new THREE.Vector2(Math.max(160, Math.floor(w / 2)), Math.max(120, Math.floor(h / 2))),
        0.42,
        0.56,
        0.86,
      );
      this.composer.addPass(bloom);
      this.composer.addPass(new OutputPass());
      this.renderer.compile(this.scene, this.camera);
    }
    this.applyGraphicsQuality(this.graphicsQuality, false);

    this.boundKeyDown = this.onKeyDown.bind(this);
    this.boundKeyUp = this.onKeyUp.bind(this);
    this.boundMouseMove = this.onMouseMove.bind(this);
    this.boundMouseDown = this.onMouseDown.bind(this);
    this.boundMouseUp = this.onMouseUp.bind(this);
    this.boundPointerLock = () => {
      this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    };
    this.boundContextLost = (e: Event) => e.preventDefault();
    this.boundPageHide = () => {
      if (this.phase === 'PLAYING' || this.phase === 'PAUSED') {
        this.saveGame(true);
      }
    };
    this.savedSummary = loadGameSave();

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('mousemove', this.boundMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mouseup', this.boundMouseUp);
    document.addEventListener('pointerlockchange', this.boundPointerLock);
    window.addEventListener('pagehide', this.boundPageHide);
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);

    this.resizeObs = new ResizeObserver(() => this.handleResize());
    this.resizeObs.observe(container);

    this.emitHud(true);
    this.scheduleNextFrame();
  }

  private loadSector(index: number, spawnZ: number): void {
    if (this.currentSector) {
      this.scene.remove(this.currentSector.group);
      this.currentSector.dispose();
    }
    this.sectorIndex = THREE.MathUtils.clamp(index, 0, SECTORS.length - 1);
    this.currentSector = buildShipSector(this.textures, this.sectorIndex, this.collectedCodes, this.isSoftwareGl);
    if (this.perfTier >= 2) {
      this.currentSector.setReflectionEnabled(false);
    }
    this.scene.add(this.currentSector.group);

    const spec = this.currentSector.sector;
    this.scene.fog = new THREE.FogExp2(spec.fogHex, 0.024);
    this.playerPos.set(0, 0, spawnZ);
    this.yaw = 0;
    this.pitch = 0;
    this.hiding = false;
    this.transitOpen = false;

    // Clear active flares
    for (const f of this.activeFlares) {
      this.scene.remove(f.mesh);
      this.scene.remove(f.light);
    }
    this.activeFlares = [];

    // Place Alien stalking ahead in this deck (or overhead in vents!)
    this.alienState = 'STALKING';
    this.alienPos.set(0, 0, Math.max(this.currentSector.minZ + 18, spawnZ - 64));
    this.alienTarget.set(0, 0, spawnZ - 26);
    this.alienRig.group.position.copy(this.alienPos);
    this.alienRig.group.visible = true;
    this.alienTimer = 10 + Math.random() * 6;
  }

  // ---- Public Controls ----

  public startGame(torchPickedUp = false): void {
    this.startStage(this.currentStage, torchPickedUp);
  }

  public startStage(stageNum: number, torchPickedUp = false): void {
    this.audio.unlock();
    this.currentStage = THREE.MathUtils.clamp(Math.floor(stageNum), 1, TOTAL_STAGES);
    this.stageConfig = getStageConfig(this.currentStage);
    if (this.currentStage > this.unlockedStage) {
      this.unlockedStage = this.currentStage;
      try {
        window.localStorage.setItem('nostrum15_unlocked_stage', String(this.unlockedStage));
      } catch {
        // storage disabled
      }
    }
    this.stagesOpen = false;
    this.collectedCodes.clear();
    this.hp = 100;
    this.oxygen = 100;
    this.battery = 100;
    this.fuel = 100;
    this.rpgAmmo = 10;
    this.rpgCooldown = 0;
    this.rpgRecoil = 0;
    this.hasTorch = torchPickedUp;
    this.hasPistol = false;
    this.monstersActive = false;
    this.pistolAmmo = 24;
    this.pistolCooldown = 0;
    this.pistolRecoil = 0;
    this.pistolHits = 0;
    this.weapon = 'none';
    this.suitRig?.setWeapon('none');
    this.flares = 3;
    this.medkits = 2;
    this.crouching = false;
    this.sprinting = false;
    this.hiding = false;
    this.flashlightOn = torchPickedUp;
    this.trackerOpen = true;
    this.playTime = 0;
    this.damageFlash = 0;
    this.heartbeatTimer = 0.6;
    this.lastScareTime = -10;
    this.tppCamDist = 2.48;
    this.titleRimLight.visible = false;
    this.renderer.toneMappingExposure = this.stageConfig.species.exposure;

    // Load deck matching stage index & morph ALL Aliens to the 15-level species!
    const targetSector = this.stageConfig.sectorIndex;
    if (this.sectorIndex !== targetSector || !this.currentSector) {
      this.loadSector(targetSector, -6);
    } else {
      this.transitOpen = false;
      for (const d of this.currentSector.doors) {
        d.open = false;
        d.openAmount = 0;
        d.statusMat.color.setHex(0xf59e0b);
      }
      for (const sd of this.currentSector.safeDoors) {
        sd.open = false;
        sd.openAmount = 0;
        sd.statusMat.color.setHex(0x22c55e);
      }
      for (const p of this.currentSector.pickups) {
        p.collected = false;
        p.mesh.visible = true;
      }
      for (const f of this.activeFlares) {
        this.scene.remove(f.mesh);
        this.scene.remove(f.light);
      }
      this.activeFlares.length = 0;
    }
    for (const r of this.activeRockets) {
      this.scene.remove(r.group);
      this.scene.remove(r.light);
    }
    this.activeRockets.length = 0;
    for (const sw of this.activeShockwaves) {
      this.scene.remove(sw.mesh);
      this.scene.remove(sw.light);
      sw.mat.dispose();
    }
    this.activeShockwaves.length = 0;
    for (const sc of this.scorchDecals) {
      this.scene.remove(sc);
    }
    this.scorchDecals.length = 0;
    for (const fp of this.activeFires) {
      this.scene.remove(fp.sprite);
      fp.mat.dispose();
    }
    this.activeFires.length = 0;
    for (const db of this.activeDebris) {
      this.scene.remove(db.mesh);
    }
    this.activeDebris.length = 0;
    for (const fl of this.fireLightPool) {
      fl.intensity = 0;
    }

    const sp = this.currentSector.safeSpawn;
    if (sp) {
      this.playerPos.set(sp.x, 0, sp.z);
      this.yaw = sp.yaw;
      this.prevYaw = sp.yaw;
    } else {
      this.playerPos.set(0, 0, -6);
      this.yaw = 0;
      this.prevYaw = 0;
    }
    this.pitch = 0;
    this.prevPitch = 0;

    // Rebuild Opening Control Room Story Set (fallen crew bodies + blood pools + Torch + Pistol + Lockers!)
    if (this.storySet) {
      this.scene.remove(this.storySet.root);
      this.storySet.dispose();
      this.storySet = null;
    }
    this.storySet = buildOpeningStorySet(
      this.playerPos.x,
      this.playerPos.z,
      this.currentSector.corridorHalfW,
    );
    if (torchPickedUp) {
      const tp = this.storySet.torchPickup;
      tp.collected = true;
      tp.group.visible = false;
      tp.beacon.visible = false;
      tp.light.intensity = 0;
    }
    this.scene.add(this.storySet.root);

    // Keep ALL Aliens completely dormant & hidden until player picks up the Pistol!
    const spec = this.stageConfig.species;
    this.alienRig.applySpecies(spec);
    this.alienState = 'STALKING';
    this.alienPos.set(0, 0, -78);
    this.alienTarget.set(0, 0, -34);
    this.alienRig.group.position.copy(this.alienPos);
    this.alienRig.group.visible = false;
    this.alienTimer = 10 + Math.random() * 5;
    this.alienStunTimer = 0;

    const neededExtras = Math.max(0, this.stageConfig.alienCount - 1);
    for (let i = 0; i < this.extraAliens.length; i++) {
      const ex = this.extraAliens[i];
      ex.rig.applySpecies(spec);
      ex.rig.group.visible = false;
      ex.state = 'STALKING';
      ex.stun = 0;
      ex.pos.set((i % 2 === 0 ? -2.2 : 2.2), 0, -96 - i * 34);
      ex.target.set(0, 0, -48 - i * 26);
      ex.rig.group.position.copy(ex.pos);
      ex.timer = 8 + i * 3;
      void neededExtras;
    }

    // Open Safe Room door slightly so player can walk directly from Control Room toward the Pistol!
    const sd0 = this.currentSector.safeDoors[0];
    if (sd0) {
      sd0.open = true;
      sd0.openAmount = 1;
      sd0.leftPanel.position.z = sd0.z - 1.2 - 2.15;
      sd0.rightPanel.position.z = sd0.z + 1.2 + 2.15;
      sd0.statusMat.color.setHex(0xef4444);
    }

    this.phase = 'PLAYING';
    this.suitRig.group.visible = this.cameraMode === 'tpp';
    this.flamerRig.group.visible = false;
    this.rpgRig.group.visible = false;
    this.pistolRig.group.visible = false;
    this.flCone.visible = torchPickedUp;
    if (torchPickedUp) {
      this.pushNotice('Control Room — Red Alert! Torch ON hai, aage chalkar Pistol dhoondho.', 'warn');
    } else {
      this.pushNotice('Control Room — Andhera hai! Pehle Torch uthao, gun abhi nahi hai.', 'warn');
    }
    this.saveGame(true);
    this.safeRequestPointerLock();
    this.emitHud(true);
  }

  private safeRequestPointerLock(): void {
    const el = this.renderer.domElement;
    if (!el || typeof el.requestPointerLock !== 'function') return;
    const isTouch =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);
    if (isTouch) return;
    const ua = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation;
    if (ua && !ua.isActive) return;
    try {
      const res = el.requestPointerLock() as unknown as Promise<void> | undefined;
      if (res && typeof res.catch === 'function') {
        res.catch(() => {
          // Ignore browser/iframe pointer lock denial when no gesture or sandboxed
        });
      }
    } catch {
      // mobile / iframe safe
    }
  }

  private showStageStartNotice(): void {
    const spec = this.stageConfig.species;
    if (this.stageConfig.isNewTierIntro && this.currentStage > 1) {
      this.pushNotice(
        `NEW ALIEN! LV ${this.currentStage} · ${spec.name.toUpperCase()} (${this.stageConfig.alienCount} Hunters!)`,
        'danger',
      );
    } else {
      this.pushNotice(
        `LV ${this.currentStage}/${TOTAL_STAGES} · ${spec.name} (${this.stageConfig.alienCount} Aliens) — Safe Room [E]`,
        'warn',
      );
    }
  }

  public skipIntro(autoComplete = false): void {
    if (this.phase !== 'INTRO') return;
    this.audio.unlock();
    const sd0 = this.currentSector.safeDoors[0];
    if (sd0) {
      sd0.open = false;
      sd0.statusMat.color.setHex(0x22c55e);
      if (!autoComplete) {
        sd0.openAmount = 0;
        sd0.leftPanel.position.z = sd0.z - 1.2;
        sd0.rightPanel.position.z = sd0.z + 1.2;
      }
    }
    this.tppCamDist = 2.48;
    this.eyeY = STAND_EYE;
    this.phase = 'PLAYING';
    this.showStageStartNotice();
    if (!autoComplete) {
      this.safeRequestPointerLock();
    }
    this.emitHud(true);
  }

  public nextStage(): void {
    const nxt = this.currentStage < TOTAL_STAGES ? this.currentStage + 1 : 1;
    this.startStage(nxt);
  }

  public toggleStagesMenu(): void {
    this.stagesOpen = !this.stagesOpen;
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'PLAYING') {
      this.saveGame(true);
      this.phase = 'PAUSED';
      document.exitPointerLock?.();
      this.emitHud(true);
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.emitHud(true);
    }
  }

  public saveGame(silent = false): GameSaveData | null {
    if (!this.currentSector) return null;
    const room = this.getCurrentRoomName();
    const data: GameSaveData = {
      version: 1,
      savedAt: Date.now(),
      stage: this.currentStage,
      unlockedStage: this.unlockedStage,
      sectorIndex: this.sectorIndex,
      sectorName: this.currentSector.sector.name,
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      yaw: this.yaw,
      pitch: this.pitch,
      hp: Math.round(this.hp),
      oxygen: Math.round(this.oxygen),
      battery: Math.round(this.battery),
      fuel: Math.round(this.fuel),
      flares: this.flares,
      medkits: this.medkits,
      collectedCodes: Array.from(this.collectedCodes),
      hasTorch: this.hasTorch,
      hasPistol: this.hasPistol,
      monstersActive: this.monstersActive,
      weapon: this.weapon,
      pistolAmmo: this.pistolAmmo,
      rpgAmmo: this.rpgAmmo,
      elapsedSec: Math.floor(this.playTime),
      currentRoom: room,
      alienX: this.alienPos.x,
      alienZ: this.alienPos.z,
      alienState: this.alienState,
    };
    const ok = writeGameSave(data);
    if (ok) {
      this.savedSummary = data;
      this.lastSavedRoom = room;
      this.autoSaveTimer = 0;
      if (!silent) {
        this.pushNotice(`Game Saved · LV ${data.stage} (${room})`, 'good');
        this.emitHud(true);
      }
      return data;
    }
    return null;
  }

  public exportSaveFile(): boolean {
    const data =
      this.phase === 'PLAYING' || this.phase === 'PAUSED'
        ? this.saveGame(true)
        : this.savedSummary ?? loadGameSave();
    if (!data) {
      this.pushNotice('Pehle game start karke save karein.', 'warn');
      this.emitHud(true);
      return false;
    }
    const ok = exportSaveToFile(data);
    if (ok) {
      this.pushNotice(`Save file downloaded (LV ${data.stage})!`, 'good');
      this.emitHud(true);
    }
    return ok;
  }

  public continueGame(override?: GameSaveData): boolean {
    const save = override ?? this.savedSummary ?? loadGameSave();
    if (!save) return false;
    this.savedSummary = save;
    this.audio.unlock();
    this.stagesOpen = false;
    this.currentStage = THREE.MathUtils.clamp(Math.floor(save.stage), 1, TOTAL_STAGES);
    this.unlockedStage = Math.max(this.unlockedStage, Math.floor(save.unlockedStage || save.stage));
    this.stageConfig = getStageConfig(this.currentStage);
    this.collectedCodes = new Set(save.collectedCodes ?? []);
    this.loadSector(save.sectorIndex, save.playerZ);

    this.playerPos.set(save.playerX, 0, save.playerZ);
    this.yaw = save.yaw ?? 0;
    this.prevYaw = this.yaw;
    this.pitch = save.pitch ?? 0;
    this.prevPitch = this.pitch;
    this.hp = THREE.MathUtils.clamp(save.hp ?? 100, 10, 100);
    this.oxygen = THREE.MathUtils.clamp(save.oxygen ?? 100, 10, 100);
    this.battery = THREE.MathUtils.clamp(save.battery ?? 100, 0, 100);
    this.fuel = THREE.MathUtils.clamp(save.fuel ?? 100, 0, 100);
    this.flares = save.flares ?? 3;
    this.medkits = save.medkits ?? 2;
    this.hasTorch = Boolean(save.hasTorch);
    this.hasPistol = Boolean(save.hasPistol);
    this.monstersActive = Boolean(save.monstersActive);
    this.weapon = this.hasPistol ? (save.weapon === 'none' ? 'pistol' : save.weapon) : 'none';
    this.pistolAmmo = save.pistolAmmo ?? 24;
    this.rpgAmmo = save.rpgAmmo ?? 10;
    this.playTime = save.elapsedSec ?? 0;
    this.flashlightOn = this.hasTorch;
    this.hiding = false;
    this.crouching = false;
    this.sprinting = false;
    this.damageFlash = 0;
    this.tppCamDist = 2.48;
    this.titleRimLight.visible = false;
    this.suitRig?.setWeapon(this.weapon);
    this.renderer.toneMappingExposure = this.stageConfig.species.exposure;

    // Rebuild story props matching saved Torch/Pistol progress
    if (this.storySet) {
      this.scene.remove(this.storySet.root);
      this.storySet.dispose();
      this.storySet = null;
    }
    const sp = this.currentSector.safeSpawn;
    this.storySet = buildOpeningStorySet(
      sp ? sp.x : 0,
      sp ? sp.z : -6,
      this.currentSector.corridorHalfW,
    );
    if (this.hasTorch) {
      const tp = this.storySet.torchPickup;
      tp.collected = true;
      tp.group.visible = false;
      tp.beacon.visible = false;
      tp.light.intensity = 0;
    }
    if (this.hasPistol) {
      const pp = this.storySet.pistolPickup;
      pp.collected = true;
      pp.group.visible = false;
      pp.beacon.visible = false;
      pp.light.intensity = 0;
    }
    this.scene.add(this.storySet.root);

    // Open Safe Room door so player can walk freely
    const sd0 = this.currentSector.safeDoors[0];
    if (sd0) {
      sd0.open = true;
      sd0.openAmount = 1;
      sd0.leftPanel.position.z = sd0.z - 1.2 - 2.15;
      sd0.rightPanel.position.z = sd0.z + 1.2 + 2.15;
      sd0.statusMat.color.setHex(0xef4444);
    }

    // Restore Alien position/activity faithfully
    const spec = this.stageConfig.species;
    this.alienRig.applySpecies(spec);
    if (this.monstersActive) {
      this.alienState = save.alienState ?? 'STALKING';
      this.alienPos.set(save.alienX ?? 0, 0, save.alienZ ?? this.playerPos.z - 28);
      this.alienTarget.copy(this.playerPos);
      this.alienRig.group.position.copy(this.alienPos);
      this.alienRig.group.visible = true;
    } else {
      this.alienState = 'STALKING';
      this.alienRig.group.visible = false;
    }

    this.phase = 'PLAYING';
    this.suitRig.group.visible = this.cameraMode === 'tpp';
    this.flCone.visible = this.flashlightOn;
    this.lastSavedRoom = this.getCurrentRoomName();
    this.pushNotice(`Continued LV ${this.currentStage} · ${this.lastSavedRoom}`, 'good');
    this.safeRequestPointerLock();
    this.emitHud(true);
    return true;
  }

  public toggleCamera(): void {
    this.cameraMode = this.cameraMode === 'fpp' ? 'tpp' : 'fpp';
    this.pushNotice(this.cameraMode === 'tpp' ? 'TPP View · Hero Over-Shoulder' : 'FPP View · Close Tactical', 'info');
    this.emitHud(true);
  }

  public toggleFlashlight(): void {
    this.audio.unlock();
    if (!this.hasTorch) {
      this.pushNotice('Pehle Control Room se Torch uthao!', 'warn');
      this.emitHud(true);
      return;
    }
    this.flashlightOn = !this.flashlightOn;
    this.audio.flashlightClick();
    this.emitHud(true);
  }

  public toggleTracker(): void {
    this.trackerOpen = !this.trackerOpen;
    this.emitHud(true);
  }

  public toggleCrouch(): void {
    if (this.phase !== 'PLAYING' || this.hiding) return;
    this.crouching = !this.crouching;
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud(true);
  }

  public setVolume(v: number): void {
    this.audio.unlock();
    this.audio.setVolume(v);
    this.emitHud(true);
  }

  public toggleTransitMenu(): void {
    if (this.phase !== 'PLAYING' || this.hiding) return;
    this.transitOpen = !this.transitOpen;
    if (this.transitOpen) document.exitPointerLock?.();
    this.emitHud(true);
  }

  public travelToSector(idx: number): void {
    if (this.phase !== 'PLAYING') return;
    if (idx === this.sectorIndex) {
      this.transitOpen = false;
      this.emitHud(true);
      return;
    }
    this.audio.transitJump();
    this.loadSector(idx, -6);
    this.shakeTime = 0.7;
    this.pushNotice(`Transit Rail · ${this.currentSector.sector.name} (${this.getShipKm().toFixed(1)} km)`, 'info');
    this.emitHud(true);
  }

  public useMedkit(): void {
    if (this.phase !== 'PLAYING' || this.medkits <= 0 || this.hp >= this.maxHp) return;
    this.medkits -= 1;
    this.hp = Math.min(this.maxHp, this.hp + 55);
    this.audio.keycardCollect();
    this.pushNotice('Med-Injector used (+55 HP)', 'good');
    this.emitHud(true);
  }

  public grantReward(placement: 'revive' | 'medkits' | 'fuel' | 'flares'): void {
    this.audio.unlock();
    this.audio.keycardCollect();
    if (placement === 'revive') {
      this.hp = 85;
      this.oxygen = 100;
      this.damageFlash = 0;
      const sp = this.currentSector?.safeSpawn;
      if (sp) {
        this.playerPos.set(sp.x, 0, sp.z);
        this.yaw = sp.yaw;
      }
      if (this.currentSector?.safeDoors[0]) {
        this.currentSector.safeDoors[0].open = false;
        this.currentSector.safeDoors[0].statusMat.color.setHex(0x22c55e);
      }
      this.alienState = 'STALKING';
      this.alienPos.set(0, 0, -82);
      this.alienRig.group.position.copy(this.alienPos);
      this.phase = 'PLAYING';
      this.pushNotice('Revived inside Safe Room (+85 HP)!', 'good');
    } else if (placement === 'medkits') {
      this.medkits += 2;
      this.pushNotice('+2 Med-Injectors added!', 'good');
    } else if (placement === 'fuel') {
      this.fuel = 100;
      this.rpgAmmo += 4;
      this.pushNotice('Flamer Fuel 100% + 4 RPG Rockets!', 'good');
    } else if (placement === 'flares') {
      this.flares += 4;
      this.pushNotice('+4 Flares added!', 'good');
    }
    this.emitHud(true);
  }

  public throwFlare(): void {
    if (this.phase !== 'PLAYING' || this.flares <= 0 || this.hiding) return;
    this.audio.unlock();
    this.flares -= 1;
    this.audio.flareIgnite();

    const fg = new THREE.Group();
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.28, 6),
      new THREE.MeshBasicMaterial({ color: 0xff3b30 }),
    );
    stick.rotation.z = Math.PI / 2;
    fg.add(stick);
    const fl = new THREE.PointLight(0xff2d20, 7.5, 22, 1.4);
    fl.position.y = 0.15;
    fg.position.set(this.playerPos.x, 1.2, this.playerPos.z);
    this.scene.add(fg, fl);

    _forward.set(-Math.sin(this.yaw), 0.12, -Math.cos(this.yaw)).normalize();
    this.activeFlares.push({
      mesh: fg,
      light: fl,
      pos: fg.position.clone(),
      vel: _forward.clone().multiplyScalar(14),
      life: 16,
    });
    this.noiseLevel = Math.min(100, this.noiseLevel + 45);
    this.pushNotice('Flare thrown! Alien distracted toward red glow.', 'warn');
    this.emitHud(true);
  }

  public setWeapon(w: WeaponType): void {
    this.audio.unlock();
    if (w !== 'none' && !this.hasPistol) {
      this.pushNotice('Abhi gun nahi hai — aage chalkar Pistol dhoondho!', 'warn');
      this.emitHud(true);
      return;
    }
    this.weapon = w;
    this.fireHeld = false;
    this.suitRig?.setWeapon(w);
    if (w !== 'none') this.audio.weaponSwitch(w === 'rpg');
    this.pushNotice(
      w === 'pistol'
        ? `Pistol Equipped (${this.pistolAmmo} Ammo)`
        : w === 'rpg'
          ? `RPG-7 Equipped (${this.rpgAmmo} Rockets)`
          : w === 'flamer'
            ? 'Flamethrower Equipped'
            : 'Unarmed',
      w === 'rpg' || w === 'pistol' ? 'warn' : 'info',
    );
    this.emitHud(true);
  }

  public toggleWeapon(): void {
    if (!this.hasPistol) {
      this.pushNotice('Abhi gun nahi hai — aage chalkar Pistol dhoondho!', 'warn');
      this.emitHud(true);
      return;
    }
    if (this.weapon === 'pistol') this.setWeapon('rpg');
    else if (this.weapon === 'rpg') this.setWeapon('flamer');
    else this.setWeapon('pistol');
  }

  public firePistol(): void {
    if (this.phase !== 'PLAYING' || this.hiding || this.transitOpen || !this.hasPistol) return;
    if (this.pistolCooldown > 0) return;
    if (this.pistolAmmo <= 0) {
      this.pushNotice('Pistol ammo khatam! Ammo/Fuel crate lein ya Locker me chhup jao.', 'warn');
      return;
    }
    this.audio.unlock();
    this.pistolAmmo -= 1;
    this.pistolCooldown = 0.28;
    this.pistolRecoil = 1.0;
    this.muzzleFlashIntensity = 18;
    this.shakeTime = Math.max(this.shakeTime, 0.14);
    this.noiseLevel = Math.min(100, this.noiseLevel + 72);
    this.audio.pistolFire();

    // Hitscan check against awakened lead Alien & pack Aliens!
    _forward.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const hitCheck = (ax: number, az: number): { hit: boolean; dist: number } => {
      const dx = ax - this.playerPos.x;
      const dz = az - this.playerPos.z;
      const d = Math.hypot(dx, dz);
      if (d > 30 || d < 0.2) return { hit: false, dist: d };
      const dot = (dx * _forward.x + dz * _forward.z) / d;
      return { hit: dot > 0.88, dist: d };
    };

    if (this.monstersActive) {
      const lead = hitCheck(this.alienPos.x, this.alienPos.z);
      if (lead.hit && this.alienState !== 'VENT_PATROL') {
        this.pistolHits += 1;
        this.alienStunTimer = 0.8;
        this.alienPos.x += _forward.x * 2.4;
        this.alienPos.z += _forward.z * 2.4;
        this.audio.alienHiss(1.0);
        if (this.pistolHits >= 3) {
          this.pistolHits = 0;
          this.alienState = 'RETREATING';
          this.alienTimer = 9;
          this.audio.alienShriek(0.95);
          this.pushNotice('Direct Hit! Monster bhaga — jaldi aage badho ya Locker me chhupo!', 'good');
        } else {
          this.pushNotice('Pistol Shot Hit! Monster stunned!', 'warn');
        }
      }
      for (const ex of this.extraAliens) {
        if (!ex.rig.group.visible) continue;
        const eh = hitCheck(ex.pos.x, ex.pos.z);
        if (eh.hit) {
          ex.stun = 0.8;
          ex.pos.x += _forward.x * 2.0;
          ex.pos.z += _forward.z * 2.0;
          ex.state = 'RETREATING';
          ex.timer = 8;
        }
      }
    }
    this.emitHud(true);
  }

  public triggerFlamer(held: boolean): void {
    this.audio.unlock();
    if (!this.hasPistol || this.weapon === 'none') {
      if (held) this.pushNotice('Abhi gun nahi hai — aage chalkar Pistol dhoondho!', 'warn');
      return;
    }
    if (this.weapon === 'pistol') {
      if (held) this.firePistol();
      return;
    }
    if (this.weapon === 'rpg') {
      if (held) this.fireRpg();
      return;
    }
    this.fireHeld = held;
  }

  public fireRpg(): void {
    if (this.phase !== 'PLAYING' || this.hiding || this.transitOpen) return;
    if (this.rpgCooldown > 0) return;
    if (this.rpgAmmo <= 0) {
      this.pushNotice('RPG Rockets khatam! Fuel/Ammo crate lein ya Flamer use karein.', 'warn');
      return;
    }
    this.audio.unlock();
    this.rpgAmmo -= 1;
    this.rpgCooldown = 0.85;
    this.rpgRecoil = 1.0;
    this.rpgReloadPlayed = false;
    this.muzzleFlashIntensity = 26;
    this.shakeTime = Math.max(this.shakeTime, 0.28);
    this.noiseLevel = Math.min(100, this.noiseLevel + 95);
    this.audio.rpgFire();

    this.camera.updateMatrixWorld();
    const isTpp = this.cameraMode === 'tpp' && !this.hiding;
    const origin = new THREE.Vector3();
    if (isTpp) {
      this.suitRig.flamerMuzzle.getWorldPosition(origin);
    } else {
      this.rpgRig.muzzleAnchor.getWorldPosition(origin);
    }
    _forward.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();

    // Front blazing muzzle blast flash puffs + sparks!
    for (let i = 0; i < 6 && this.flameParticles.length < 130; i++) {
      const isFlash = i < 3;
      const mMat = new THREE.SpriteMaterial({
        map: this.textures.smokeMap,
        color: isFlash ? 0xfff5c0 : 0xff7b29,
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const spr = new THREE.Sprite(mMat);
      spr.position.copy(origin);
      const bs = isFlash ? 0.82 : 0.65;
      spr.scale.set(bs, bs, 1);
      this.scene.add(spr);
      this.flameParticles.push({
        sprite: spr,
        mat: mMat,
        vel: _forward.clone().multiplyScalar(6 + Math.random() * 6).add(
          new THREE.Vector3((Math.random() - 0.5) * 3.5, (Math.random() - 0.5) * 2.5, (Math.random() - 0.5) * 3.5),
        ),
        life: 0.2 + Math.random() * 0.16,
        maxLife: 0.36,
        kind: 'fire',
        baseScale: bs,
      });
    }

    // Authentic RPG-7 REAR backblast smoke cone puff behind the launcher!
    for (let i = 0; i < 4 && this.flameParticles.length < 130; i++) {
      const bMat = new THREE.SpriteMaterial({
        map: this.textures.smokeMap,
        color: i === 0 ? 0xffb347 : 0xd6d3d1,
        transparent: true,
        opacity: i === 0 ? 0.72 : 0.55,
        blending: i === 0 ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: false,
      });
      const bSpr = new THREE.Sprite(bMat);
      bSpr.position.copy(origin).addScaledVector(_forward, -1.15);
      const bScale = 0.75 + Math.random() * 0.45;
      bSpr.scale.set(bScale, bScale, 1);
      this.scene.add(bSpr);
      this.flameParticles.push({
        sprite: bSpr,
        mat: bMat,
        vel: _forward.clone().multiplyScalar(-9 - Math.random() * 6).add(
          new THREE.Vector3((Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 2.2),
        ),
        life: 0.35 + Math.random() * 0.22,
        maxLife: 0.55,
        kind: 'smoke',
        baseScale: bScale,
      });
    }

    // Hot flying muzzle sparks!
    for (let i = 0; i < 6 && this.sparkParticles.length < 70; i++) {
      const spMesh = new THREE.Mesh(this.sparkGeo, i % 2 === 0 ? this.sparkMat : this.emberMat);
      spMesh.position.copy(origin);
      this.scene.add(spMesh);
      this.sparkParticles.push({
        mesh: spMesh,
        vel: _forward.clone().multiplyScalar(14 + Math.random() * 10).add(
          new THREE.Vector3((Math.random() - 0.5) * 5, (Math.random() - 0.2) * 3.5, (Math.random() - 0.5) * 5),
        ),
        life: 0.24 + Math.random() * 0.22,
      });
    }

    const rg = new THREE.Group();
    const body = new THREE.Mesh(this.rocketBodyGeo, this.rocketMat);
    body.rotation.x = Math.PI / 2;
    const nose = new THREE.Mesh(this.rocketNoseGeo, this.rocketMat);
    nose.rotation.x = -Math.PI / 2;
    nose.position.z = -0.3;
    const tailFlame = new THREE.Mesh(this.rocketTailGeo, this.rocketGlowMat);
    tailFlame.position.z = 0.25;
    rg.add(body, nose, tailFlame);
    rg.position.copy(origin);
    rg.lookAt(origin.clone().add(_forward));
    this.scene.add(rg);

    const rLight = new THREE.PointLight(0xffa933, 9.5, 16, 1.5);
    rLight.position.copy(origin);
    this.scene.add(rLight);

    this.activeRockets.push({
      group: rg,
      light: rLight,
      pos: origin.clone(),
      vel: _forward.clone().multiplyScalar(42),
      life: 1.55,
    });

    // Subtle upward recoil kick!
    this.pitch = THREE.MathUtils.clamp(this.pitch + 0.045, -1.05, 1.05);
    this.emitHud(true);
  }

  private detonateRpg(pos: THREE.Vector3): void {
    this.audio.rpgExplode();
    this.shakeTime = Math.max(this.shakeTime, 0.82);
    this.noiseLevel = 100;

    // 1. Expanding blazing shockwave ring + intense dynamic explosion flash light!
    const swMat = new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const swMesh = new THREE.Mesh(this.shockGeo, swMat);
    swMesh.rotation.x = -Math.PI / 2;
    swMesh.position.set(pos.x, Math.max(0.28, Math.min(2.2, pos.y)), pos.z);
    swMesh.scale.setScalar(0.5);
    this.scene.add(swMesh);

    const blastLight = new THREE.PointLight(0xff922b, 42, 34, 1.25);
    blastLight.position.set(pos.x, Math.max(0.8, pos.y), pos.z);
    this.scene.add(blastLight);

    this.activeShockwaves.push({
      mesh: swMesh,
      mat: swMat,
      light: blastLight,
      life: 0.65,
      maxLife: 0.65,
    });

    // 2. Persistent blackened blast scorch crater decal on steel floor (capped at 10!)
    const scorch = new THREE.Mesh(this.scorchGeo, this.scorchMat);
    scorch.rotation.x = -Math.PI / 2;
    scorch.position.set(pos.x, 0.025, pos.z);
    this.scene.add(scorch);
    this.scorchDecals.push(scorch);
    if (this.scorchDecals.length > 10) {
      const old = this.scorchDecals.shift()!;
      this.scene.remove(old);
    }

    // 3. Massive fireball + scorching smoke cloud puffs!
    const puffCount = this.isMobileDevice ? 14 : 22;
    for (let i = 0; i < puffCount && this.flameParticles.length < 130; i++) {
      const isFire = i < puffCount * 0.6;
      const pMat = new THREE.SpriteMaterial({
        map: this.textures.smokeMap,
        color: isFire ? (i % 2 === 0 ? 0xfff3b0 : 0xff6b22) : 0x2a2625,
        transparent: true,
        opacity: isFire ? 0.96 : 0.72,
        blending: isFire ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: false,
      });
      const spr = new THREE.Sprite(pMat);
      spr.position.set(
        pos.x + (Math.random() - 0.5) * 1.1,
        Math.max(0.35, pos.y + (Math.random() - 0.5) * 0.8),
        pos.z + (Math.random() - 0.5) * 1.1,
      );
      const baseScale = isFire ? 1.15 + Math.random() * 1.2 : 1.7 + Math.random() * 1.5;
      spr.scale.set(baseScale, baseScale, 1);
      this.scene.add(spr);
      const ang = Math.random() * Math.PI * 2;
      const spd = (isFire ? 3.5 : 2.2) + Math.random() * 7.5;
      this.flameParticles.push({
        sprite: spr,
        mat: pMat,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 1.5 + Math.random() * 5.2, Math.sin(ang) * spd),
        life: 0.48 + Math.random() * 0.75,
        maxLife: 1.2,
        kind: isFire ? 'fire' : 'smoke',
        baseScale,
      });
    }

    // 4. Molten shrapnel / hot sparks scattering across the corridor!
    const sparkCount = this.isMobileDevice ? 12 : 20;
    for (let i = 0; i < sparkCount && this.sparkParticles.length < 70; i++) {
      const m = new THREE.Mesh(this.sparkGeo, i % 2 === 0 ? this.sparkMat : this.emberMat);
      m.position.set(pos.x, Math.max(0.4, pos.y), pos.z);
      const ang = Math.random() * Math.PI * 2;
      const spd = 6 + Math.random() * 13;
      this.scene.add(m);
      this.sparkParticles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 2.5 + Math.random() * 8.5, Math.sin(ang) * spd),
        life: 0.55 + Math.random() * 0.65,
      });
    }

    // 5. SPREADING CORRIDOR INFERNO! (8 lingering burning fire patches across the blast area!)
    const fireCount = this.isMobileDevice ? 6 : 9;
    for (let i = 0; i < fireCount; i++) {
      const r = i === 0 ? 0.2 : 1.1 + Math.random() * 4.4;
      const a = Math.random() * Math.PI * 2;
      const fx = pos.x + Math.cos(a) * r;
      const fz = pos.z + Math.sin(a) * r;
      const fMat = new THREE.SpriteMaterial({
        map: this.textures.smokeMap,
        color: i % 3 === 0 ? 0xffe066 : i % 2 === 0 ? 0xff6b1a : 0xff4500,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const fSpr = new THREE.Sprite(fMat);
      const baseScale = 1.15 + Math.random() * 1.15;
      fSpr.position.set(fx, baseScale * 0.44, fz);
      fSpr.scale.set(baseScale, baseScale * 1.35, 1);
      this.scene.add(fSpr);
      this.activeFires.push({
        sprite: fSpr,
        mat: fMat,
        pos: new THREE.Vector3(fx, 0, fz),
        life: 10 + Math.random() * 5,
        maxLife: 14,
        baseScale,
        seed: Math.random() * 100,
      });
    }
    // Cap active fire patches so mobile FPS stays locked at 60!
    while (this.activeFires.length > 26) {
      const old = this.activeFires.shift()!;
      this.scene.remove(old.sprite);
      old.mat.dispose();
    }
    this.audio.fireCrackle();

    // 6. Shattered Steel Wreckage & Burning Debris chunks scattered across the deck!
    const debrisCount = this.isMobileDevice ? 8 : 14;
    for (let i = 0; i < debrisCount; i++) {
      const dMesh = new THREE.Mesh(this.debrisGeo, this.debrisMat);
      const sc = 0.65 + Math.random() * 1.15;
      dMesh.scale.set(sc, sc * (0.6 + Math.random() * 0.7), sc);
      dMesh.position.set(pos.x, Math.max(0.45, pos.y), pos.z);
      const ang = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 10;
      this.scene.add(dMesh);
      this.activeDebris.push({
        mesh: dMesh,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 2.8 + Math.random() * 6.5, Math.sin(ang) * spd),
        rotVel: new THREE.Vector3((Math.random() - 0.5) * 11, (Math.random() - 0.5) * 11, (Math.random() - 0.5) * 11),
        settled: false,
      });
    }
    while (this.activeDebris.length > 36) {
      const old = this.activeDebris.shift()!;
      this.scene.remove(old.mesh);
    }

    // 7. Blow Open Nearby Hydraulic Blast Doors off their locks!
    for (const d of this.currentSector.doors) {
      if (!d.open && Math.hypot(d.x - pos.x, d.z - pos.z) < 10.5) {
        d.open = true;
        d.statusMat.color.setHex(0xef4444);
      }
    }

    // 8. Chain-Reaction Explosion! Uncollected Fuel crates near the blast EXPLODE TOO!
    const chainCrates: THREE.Vector3[] = [];
    for (const p of this.currentSector.pickups) {
      if (!p.collected && p.kind === 'fuel' && Math.hypot(p.x - pos.x, p.z - pos.z) < 9.5) {
        p.collected = true;
        p.mesh.visible = false;
        chainCrates.push(new THREE.Vector3(p.x, 0.7, p.z));
      }
    }

    // 9. MASSIVE 13.5m Splash Destruction against Lead Alien + Pack Extras!
    let hitCount = 0;
    const blastRadius = 13.5;
    const leadDist = Math.hypot(this.alienPos.x - pos.x, this.alienPos.z - pos.z);
    if (leadDist < blastRadius) {
      hitCount += 1;
      const awayZ = this.alienPos.z <= this.playerPos.z ? -1 : 1;
      this.alienPos.z = Math.max(-this.currentSector.lengthM + 8, Math.min(-10, this.alienPos.z + awayZ * 18));
      this.alienState = 'RETREATING';
      this.alienTimer = 9.0;
      this.alienStunTimer = 0;
      this.alienRig.group.position.copy(this.alienPos);
      this.audio.alienShriek(1.0);
    }
    for (const ex of this.extraAliens) {
      if (!ex.rig.group.visible) continue;
      const ed = Math.hypot(ex.pos.x - pos.x, ex.pos.z - pos.z);
      if (ed < blastRadius) {
        hitCount += 1;
        const awayZ = ex.pos.z <= this.playerPos.z ? -1 : 1;
        ex.pos.z = Math.max(-this.currentSector.lengthM + 8, Math.min(-10, ex.pos.z + awayZ * 18));
        ex.state = 'RETREATING';
        ex.timer = 9.0;
        ex.stun = 0;
        ex.rig.group.position.copy(ex.pos);
      }
    }
    if (hitCount > 0) {
      this.pushNotice(`INFERNO BLAST! ${hitCount} Alien BURNED Back!`, 'good');
    } else if (chainCrates.length > 0) {
      this.pushNotice(`CHAIN EXPLOSION! ${chainCrates.length} Fuel Crate Ignited!`, 'warn');
    } else {
      this.pushNotice('AREA ON FIRE! Corridor engulfed in flames!', 'warn');
    }

    // Trigger secondary chain-reaction blasts slightly after!
    for (const cp of chainCrates) {
      window.setTimeout(() => {
        if (!this.disposed && this.phase === 'PLAYING') {
          this.detonateRpg(cp);
        }
      }, 220);
    }
  }

  public setVirtualMove(x: number, y: number): void {
    this.virtualMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.virtualMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setVirtualSprint(active: boolean): void {
    this.virtualSprint = active;
  }

  public setTouchSensitivity(val: number): void {
    this.touchSensitivity = THREE.MathUtils.clamp(val, 0.5, 2.2);
    try {
      window.localStorage.setItem('nostrum15_touch_sens', this.touchSensitivity.toFixed(2));
    } catch {
      // ignore
    }
    this.emitHud(true);
  }

  public setGraphicsQuality(q: GraphicsQuality): void {
    this.applyGraphicsQuality(q, true);
  }

  private applyGraphicsQuality(q: GraphicsQuality, notify: boolean): void {
    this.graphicsQuality = q;
    try {
      window.localStorage.setItem('nostrum15_quality', q);
    } catch {
      // ignore
    }
    const dpr = window.devicePixelRatio || 1;
    if (this.isSoftwareGl || q === 'smooth') {
      this.pixelRatio = 1;
      this.useComposer = false;
      this.flashlight.castShadow = false;
      if (this.overheadAreaLight) this.overheadAreaLight.visible = false;
      this.currentSector?.setReflectionEnabled(false);
    } else if (q === 'balanced') {
      this.pixelRatio = Math.min(dpr, 1.25);
      this.useComposer = true;
      this.flashlight.castShadow = false;
      if (this.overheadAreaLight) this.overheadAreaLight.visible = false;
      this.currentSector?.setReflectionEnabled(false);
    } else {
      this.pixelRatio = Math.min(dpr, 1.5);
      this.useComposer = true;
      this.flashlight.castShadow = true;
      if (this.overheadAreaLight) this.overheadAreaLight.visible = true;
      this.currentSector?.setReflectionEnabled(true);
    }
    this.renderer.setPixelRatio(this.pixelRatio);
    this.composer?.setPixelRatio(this.pixelRatio);
    if (notify) {
      const label =
        q === 'smooth'
          ? 'Graphics: Smooth (Phone 60 FPS)'
          : q === 'balanced'
            ? 'Graphics: Balanced HDR'
            : 'Graphics: Ultra HDR';
      this.pushNotice(label, 'good');
      this.emitHud(true);
    }
  }

  public addLookDelta(dx: number, dy: number): void {
    if (this.phase !== 'PLAYING') return;
    const s = this.touchSensitivity;
    this.yaw -= dx * 0.0044 * s;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0038 * s, -1.05, 1.05);
  }

  public interact(): void {
    if (this.phase !== 'PLAYING') return;
    this.audio.unlock();

    // Exit locker if hiding
    if (this.hiding) {
      this.hiding = false;
      this.playerPos.copy(this.hideReturnPos);
      this.audio.lockerToggle();
      this.pushNotice('Locker exited — stay quiet!', 'info');
      this.emitHud(true);
      return;
    }

    // 1. Escape Shuttle Launch Pod (at 15.0 km!)
    if (this.currentSector.shuttlePos) {
      const ds = Math.hypot(
        this.playerPos.x - this.currentSector.shuttlePos.x,
        this.playerPos.z - this.currentSector.shuttlePos.z,
      );
      if (ds < 6.5) {
        if (this.collectedCodes.size >= SECTORS.length) {
          this.phase = 'ESCAPED';
          this.audio.transitJump();
          document.exitPointerLock?.();
          this.emitHud(true);
          return;
        }
        this.pushNotice(`Shuttle Locked! ${SECTORS.length - this.collectedCodes.size} Access Codes और चाहिए!`, 'danger');
        this.emitHud(true);
        return;
      }
    }

    // 2. Transit Rail Terminal (fast-travel across the 15 km ship!)
    const dt = Math.hypot(
      this.playerPos.x - this.currentSector.transitPos.x,
      this.playerPos.z - this.currentSector.transitPos.z,
    );
    if (dt < 4.2) {
      this.toggleTransitMenu();
      return;
    }

    // 2.5 Safe Room Sealed Blast Doors (My Quarters!)
    for (const sd of this.currentSector.safeDoors) {
      if (Math.hypot(this.playerPos.x - sd.x, this.playerPos.z - sd.z) < 5.2) {
        sd.open = !sd.open;
        sd.statusMat.color.setHex(sd.open ? 0xf59e0b : 0x22c55e);
        this.audio.blastDoor(sd.open);
        if (sd.open) {
          this.pushNotice('Safe Room Door OPEN — सावधान, Alien बाहर घूम रहा है!', 'warn');
        } else {
          this.pushNotice('Safe Room SEALED — आप चारों तरफ़ से सुरक्षित हैं!', 'good');
        }
        this.emitHud(true);
        return;
      }
    }

    // 3. Hydraulic Blast Doors
    for (const d of this.currentSector.doors) {
      if (Math.hypot(this.playerPos.x - d.x, this.playerPos.z - d.z) < 5.0) {
        d.open = !d.open;
        d.statusMat.color.setHex(d.open ? 0x22c55e : 0xf59e0b);
        this.audio.blastDoor(d.open);
        this.noiseLevel = Math.min(100, this.noiseLevel + 32);
        this.alertAlienTo(d.x, d.z, false);
        this.emitHud(true);
        return;
      }
    }

    // 0. Story Pickups (Torch & Pistol!)
    if (this.storySet) {
      const tp = this.storySet.torchPickup;
      if (!tp.collected && Math.hypot(this.playerPos.x - tp.x, this.playerPos.z - tp.z) < 3.0) {
        this.collectTorch();
        return;
      }
      const pp = this.storySet.pistolPickup;
      if (!pp.collected && Math.hypot(this.playerPos.x - pp.x, this.playerPos.z - pp.z) < 3.0) {
        this.collectPistol();
        return;
      }
    }

    // 4. Vented Hiding Lockers (sector + extra Control Room / corridor lockers!)
    const allLockers = this.storySet
      ? [...this.currentSector.lockers, ...this.storySet.lockers]
      : this.currentSector.lockers;
    for (const l of allLockers) {
      if (Math.hypot(this.playerPos.x - l.x, this.playerPos.z - l.z) < 3.6) {
        this.hiding = true;
        this.hideReturnPos.copy(this.playerPos);
        this.hideLockerYaw = l.facingYaw;
        this.playerPos.set(l.x, 0, l.z);
        this.yaw = l.facingYaw;
        this.pitch = 0;
        this.crouching = false;
        this.sprinting = false;
        this.audio.lockerToggle();
        this.pushNotice('Hidden inside locker — hold still, don’t move!', 'good');
        this.emitHud(true);
        return;
      }
    }
  }

  private collectTorch(): void {
    if (!this.storySet || this.storySet.torchPickup.collected) return;
    const tp = this.storySet.torchPickup;
    tp.collected = true;
    tp.group.visible = false;
    tp.beacon.visible = false;
    tp.light.intensity = 0;
    this.hasTorch = true;
    this.flashlightOn = true;
    this.battery = 100;
    this.audio.torchPickup();
    this.audio.flashlightClick();
    this.pushNotice('Torch mil gayi! Aage chalkar Pistol dhoondho — Monster abhi nahi hai.', 'good');
    this.saveGame(true);
    this.emitHud(true);
  }

  private collectPistol(): void {
    if (!this.storySet || this.storySet.pistolPickup.collected) return;
    const pp = this.storySet.pistolPickup;
    pp.collected = true;
    pp.group.visible = false;
    pp.beacon.visible = false;
    pp.light.intensity = 0;
    this.hasPistol = true;
    this.weapon = 'pistol';
    this.pistolAmmo = 24;
    this.suitRig?.setWeapon('pistol');
    this.audio.pistolReload();

    // Instant horror awakening: GUN UTHATE HI MONSTER AA GAYA!!
    this.monstersActive = true;
    this.alienState = 'HUNTING';
    const spawnAheadZ = Math.max(this.currentSector.minZ + 12, this.playerPos.z - 22);
    this.alienPos.set(0, 0, spawnAheadZ);
    this.alienTarget.set(this.playerPos.x, 0, this.playerPos.z);
    this.alienRig.group.position.copy(this.alienPos);
    this.alienRig.group.visible = true;
    this.alienTimer = 24;

    this.audio.scareSting();
    this.audio.alienShriek(1.0);
    this.shakeTime = 0.85;
    this.damageFlash = 0.36;
    this.pushNotice('WARNING! MONSTER AA GAYA! Pistol chalao ya Locker [E] me chhupo!', 'danger');
    this.saveGame(true);
    this.emitHud(true);
  }

  private pushNotice(text: string, tone: HudSnapshot['noticeTone']): void {
    this.noticeText = text;
    this.noticeTone = tone;
    this.noticeTimer = 3.6;
  }

  private getShipKm(): number {
    const spec = this.currentSector.sector;
    const progress = THREE.MathUtils.clamp(-this.playerPos.z / this.currentSector.lengthM, 0, 1);
    return THREE.MathUtils.lerp(spec.startKm, spec.endKm, progress);
  }

  private alertAlienTo(x: number, z: number, immediateHunt: boolean): void {
    if (this.alienState === 'RETREATING') return;
    if (immediateHunt) {
      this.alienState = 'HUNTING';
      this.audio.alienShriek(1.0);
    } else if (this.alienState === 'STALKING' || this.alienState === 'VENT_PATROL') {
      this.alienState = 'INVESTIGATING';
      this.audio.alienHiss(0.75);
    }
    this.alienTarget.set(x, 0, z);
  }

  // ---- Input Handlers ----

  private onKeyDown(e: KeyboardEvent): void {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (this.phase === 'INTRO') {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        this.skipIntro(false);
      }
      return;
    }
    this.keys.add(e.code);
    if (e.code === 'KeyP' || e.code === 'Escape') this.togglePause();
    else if (e.code === 'KeyE') this.interact();
    else if (e.code === 'KeyC') this.toggleCrouch();
    else if (e.code === 'KeyL' || e.code === 'KeyF') this.toggleFlashlight();
    else if (e.code === 'KeyM') this.toggleTracker();
    else if (e.code === 'KeyV') this.toggleCamera();
    else if (e.code === 'Digit1') this.setWeapon('pistol');
    else if (e.code === 'Digit2') this.setWeapon('flamer');
    else if (e.code === 'Digit3') this.setWeapon('rpg');
    else if (e.code === 'KeyR' || e.code === 'Tab') {
      e.preventDefault();
      this.toggleWeapon();
    }
    else if (e.code === 'KeyG') this.throwFlare();
    else if (e.code === 'KeyH') this.useMedkit();
    else if (e.code === 'KeyT') this.toggleTransitMenu();
    else if (e.code === 'Space' || e.code === 'KeyQ') {
      this.audio.unlock();
      if (!this.hasPistol || this.weapon === 'none') {
        this.pushNotice('Abhi gun nahi hai — aage chalkar Pistol dhoondho!', 'warn');
      } else if (this.weapon === 'pistol') {
        this.firePistol();
      } else if (this.weapon === 'rpg') {
        this.fireRpg();
      } else {
        this.fireHeld = true;
      }
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
    if (e.code === 'Space' || e.code === 'KeyQ') {
      this.fireHeld = false;
    }
  }

  private onMouseMove(e: MouseEvent): void {
    if (this.phase !== 'PLAYING' || this.transitOpen) return;
    if (this.pointerLocked) {
      this.yaw -= e.movementX * 0.0026;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.0024, -1.05, 1.05);
    } else if (this.draggingLook) {
      this.addLookDelta(e.clientX - this.lastDragX, e.clientY - this.lastDragY);
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
  }

  private onMouseDown(e: MouseEvent): void {
    if (this.phase !== 'PLAYING' || this.transitOpen) return;
    this.audio.unlock();
    if (e.button === 0) {
      // Only fire on Left-Click when pointer-locked! Otherwise drag cleanly turns the camera without wasting fuel.
      if (this.pointerLocked) {
        this.fireHeld = true;
      } else {
        this.draggingLook = true;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
      }
    } else if (e.button === 2) {
      // Right-click hold fires Flamethrower cleanly even without pointer lock!
      this.fireHeld = true;
    }
  }

  private onMouseUp(): void {
    this.draggingLook = false;
    this.fireHeld = false;
  }

  private handleResize(): void {
    const w = Math.max(320, this.container.clientWidth);
    const h = Math.max(240, this.container.clientHeight);
    this.pixelRatio = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(this.pixelRatio);
      this.composer.setSize(w, h);
    }
  }

  // ---- Main Simulation Loop ----

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => this.tick(), 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawMs = now - this.lastFrameTime;
    const dt = Math.min(0.05, Math.max(0.001, rawMs / 1000));
    this.lastFrameTime = now;
    this.elapsed += dt;

    // Silent auto-adaptive anti-lag governor (only steps down if real GPU lags < ~34 FPS)
    if (!this.isSoftwareGl && this.elapsed > 1.2 && rawMs < 200) {
      this.smoothFrameMs = this.smoothFrameMs * 0.9 + rawMs * 0.1;
      if (this.smoothFrameMs > 29 && this.perfTier < 2) {
        this.lowFpsAccum += dt;
        if (this.lowFpsAccum > 1.6) {
          this.lowFpsAccum = 0;
          if (this.perfTier === 0) {
            this.perfTier = 1;
            this.pixelRatio = 1;
            this.renderer.setPixelRatio(1);
            this.composer?.setPixelRatio(1);
            this.flashlight.castShadow = false;
            if (this.overheadAreaLight) this.overheadAreaLight.visible = false;
          } else if (this.perfTier === 1) {
            this.perfTier = 2;
            this.currentSector.setReflectionEnabled(false);
          }
        }
      } else {
        this.lowFpsAccum = 0;
      }
    }

    this.updateFlickerLights();
    this.updateWeatherEffects(dt);

    if (this.phase === 'TITLE') {
      // Spine-chilling low-angle silhouette framing of the 2.75m Xenomorph backlit in crimson!
      const cz = -14 - Math.sin(this.elapsed * 0.14) * 4;
      this.camera.position.set(Math.sin(this.elapsed * 0.22) * 0.42, 1.48, cz);
      this.camera.lookAt(0.45, 1.65, cz - 24);
      this.alienRig.group.visible = true;
      this.alienRig.group.position.set(-0.62, 0, cz - 14.2);
      this.alienRig.group.rotation.y = 0.24 + Math.sin(this.elapsed * 0.32) * 0.16;
      this.alienRig.updateAnimation(dt, this.elapsed, 'STALKING', 0.24);
      this.titleRimLight.visible = true;
      this.titleRimLight.position.set(-0.45, 2.85, cz - 16.6);
      this.titleRimLight.intensity = 15.5 + Math.sin(this.elapsed * 3.8) * 4.2;
      if (this.scene.fog instanceof THREE.FogExp2) this.scene.fog.density = 0.032;
      this.flashlight.position.set(0.22, -0.1, -0.15);
      this.flashlight.intensity = 1.4;
      this.flCone.visible = false;
      this.flamerRig.group.visible = false;
      this.rpgRig.group.visible = false;
      // Show a SECOND lurking Alien deeper in the darkness on Title Screen!
      if (this.extraAliens[0]) {
        this.extraAliens[0].rig.group.visible = true;
        this.extraAliens[0].rig.group.position.set(1.8, 0, cz - 24);
        this.extraAliens[0].rig.group.rotation.y = -0.18;
        this.extraAliens[0].rig.updateAnimation(dt, this.elapsed + 1.4, 'STALKING', 0.2);
      }
      // Showcase the redesigned hero in the foreground facing the distant Xenomorph when in TPP!
      const showTitleHero = this.cameraMode === 'tpp';
      this.suitRig.group.visible = showTitleHero;
      if (showTitleHero) {
        this.suitRig.group.position.set(1.08, 0, cz - 3.1);
        this.suitRig.group.rotation.y = -0.46 + Math.sin(this.elapsed * 0.28) * 0.06;
        this.suitRig.updateGait(0, false, false, false, true, true, false, this.elapsed);
        // Reuse bayLightPool[0] as a warm soft key fill so the hero's face, hair & fur collar read cleanly!
        if (this.bayLightPool[0]) {
          this.bayLightPool[0].position.set(0.1, 2.35, cz - 1.1);
          this.bayLightPool[0].color.setHex(0xffeed6);
          this.bayLightPool[0].intensity = 6.2;
        }
      }
    } else if (this.phase === 'INTRO') {
      this.titleRimLight.visible = false;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.density = this.stageConfig.species.fogDensity;
      }
      this.updateIntro(dt);
    } else if (this.phase === 'PLAYING') {
      this.titleRimLight.visible = false;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.density = this.stageConfig.species.fogDensity;
      }
      this.updateGameplay(dt);
    }

    if (this.composer && this.useComposer && !this.isSoftwareGl) this.composer.render();
    else this.renderer.render(this.scene, this.camera);

    this.scheduleNextFrame();
  }

  private updateWeatherEffects(dt: number): void {
    const alienDist = Math.hypot(this.alienPos.x - this.playerPos.x, this.alienPos.z - this.playerPos.z);
    const alertActive = this.phase === 'PLAYING' && (this.alienState === 'HUNTING' || alienDist < 17);

    // 1. Falling Coolant / Ruptured-Pipe Rain Storm streaks
    const rain = this.currentSector.rain;
    const posAttr = rain.lines.geometry.attributes.position as THREE.BufferAttribute;
    const arr = rain.positions;
    for (let i = 0; i < rain.count; i++) {
      const sp = rain.speeds[i] * dt;
      arr[i * 6 + 1] -= sp;
      arr[i * 6 + 4] -= sp;
      if (arr[i * 6 + 1] < 0) {
        const len = 0.28 + (i % 5) * 0.06;
        const resetY = 4.2 + (i % 3) * 0.1;
        arr[i * 6 + 1] = resetY;
        arr[i * 6 + 4] = resetY - len;
      }
    }
    posAttr.needsUpdate = true;

    // 2. Expanding Raindrop Ripple Rings inside wet puddles!
    for (const r of this.currentSector.ripples) {
      r.phase += r.speed * dt;
      if (r.phase > 1) r.phase -= 1;
      const sc = 0.22 + r.phase * 1.45;
      r.mesh.scale.setScalar(sc);
      r.mat.opacity = (1 - r.phase) * 0.42;
      r.mat.color.setHex(alertActive ? 0xffa6a6 : 0xcde8ff);
    }

    // 3. Billowing Volumetric Smoke & Steam Plumes (tinted red when alert active!)
    for (const p of this.currentSector.smokePuffs) {
      p.sprite.position.x = p.baseX + Math.sin(this.elapsed * p.speed + p.seed) * 1.15;
      p.sprite.position.y = p.baseY + Math.cos(this.elapsed * p.speed * 0.7 + p.seed) * 0.22;
      const breathe = 1 + Math.sin(this.elapsed * 0.6 + p.seed) * 0.14;
      p.sprite.scale.set(p.baseScale * breathe, p.baseScale * 0.72 * breathe, 1);
      (p.sprite.material as THREE.SpriteMaterial).color.setHex(alertActive ? 0xc26868 : 0x8ea4b5);
    }

    // 4. Electrical Hazard Sparks showering from damaged overhead conduits!
    this.sparkTimer -= dt;
    if (this.sparkTimer <= 0 && this.sparkParticles.length < 36) {
      this.sparkTimer = 0.4 + Math.random() * 1.6;
      const camZ = this.camera.position.z;
      const sz = camZ - 6 - Math.random() * 18;
      const sx = (Math.random() > 0.5 ? 1 : -1) * (this.currentSector.corridorHalfW - 0.5);
      for (let k = 0; k < 6; k++) {
        const sm = new THREE.Mesh(this.sparkGeo, this.sparkMat);
        sm.position.set(sx, 3.85, sz);
        this.scene.add(sm);
        this.sparkParticles.push({
          mesh: sm,
          vel: new THREE.Vector3((Math.random() - 0.5) * 3.8, -0.5 + Math.random() * 1.5, (Math.random() - 0.5) * 3.8),
          life: 0.42 + Math.random() * 0.35,
        });
      }
    }
    // Zero-allocation top-4 swap update for sparks
    let spWrite = 0;
    for (let i = 0; i < this.sparkParticles.length; i++) {
      const s = this.sparkParticles[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        continue;
      }
      s.vel.y -= 9.8 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      if (s.mesh.position.y < 0.03) {
        s.mesh.position.y = 0.03;
        s.vel.y = Math.abs(s.vel.y) * 0.45;
      }
      this.sparkParticles[spWrite++] = s;
    }
    this.sparkParticles.length = spWrite;
  }

  private updateFlickerLights(): void {
    const alienDist = Math.hypot(this.alienPos.x - this.playerPos.x, this.alienPos.z - this.playerPos.z);
    const inSafe = this.isPlayerInSafeRoom();
    const openingRedAlert = this.phase === 'PLAYING' && !this.monstersActive;
    const alertActive =
      openingRedAlert ||
      (this.phase === 'PLAYING' && this.monstersActive && !inSafe && (this.alienState === 'HUNTING' || alienDist < 17));
    const baseColor = alertActive ? 0xdc2626 : this.currentSector.sector.lightHex;
    const sweep = alertActive
      ? 0.42 + Math.abs(Math.sin(this.elapsed * (openingRedAlert ? 3.2 : 4.2))) * (openingRedAlert ? 0.85 : 0.72)
      : 1.0;

    // Keep the starting Control Room genuinely pitch dark with flashing red glow until Torch is picked up!
    if (this.phase === 'PLAYING' && !this.hasTorch) {
      this.hemiLight.intensity = 0.14;
    } else if (this.phase === 'PLAYING') {
      this.hemiLight.intensity = 0.42;
    }

    const camX = this.camera.position.x;
    const camZ = this.camera.position.z;
    const tubes = this.currentSector.lightTubes;

    // Reset pre-allocated top-4 buffers (ZERO garbage collection!)
    const bi = this.bestIdx;
    const bd = this.bestDist;
    bi[0] = bi[1] = bi[2] = bi[3] = -1;
    bd[0] = bd[1] = bd[2] = bd[3] = Infinity;

    for (let i = 0; i < tubes.length; i++) {
      tubes[i].tubeMat.color.setHex(baseColor);
      const dx = tubes[i].x - camX;
      const dz = tubes[i].z - camZ;
      const d = dx * dx + dz * dz;
      for (let k = 0; k < 4; k++) {
        if (d < bd[k]) {
          for (let m = 3; m > k; m--) {
            bd[m] = bd[m - 1];
            bi[m] = bi[m - 1];
          }
          bd[k] = d;
          bi[k] = i;
          break;
        }
      }
    }

    for (let i = 0; i < this.bayLightPool.length; i++) {
      const slot = this.bayLightPool[i];
      const idx = bi[i];
      if (idx < 0) {
        slot.intensity = 0;
        continue;
      }
      const t = tubes[idx];
      const wave = Math.sin(this.elapsed * 7.2 + t.seed) * Math.sin(this.elapsed * 19.3 + t.seed * 2);
      const buzz = wave > 0.72 ? 0.08 : 0.76 + Math.sin(this.elapsed * 2.1 + t.seed) * 0.22;
      slot.position.set(t.x, 4.2, t.z);
      slot.color.setHex(baseColor);
      slot.intensity = t.baseInt * 0.64 * buzz * sweep;
    }

    if (this.overheadAreaLight && this.overheadAreaLight.visible && bi[0] >= 0) {
      const t0 = tubes[bi[0]];
      this.overheadAreaLight.position.set(t0.x, 4.55, t0.z);
      this.overheadAreaLight.lookAt(t0.x, 0, t0.z);
      this.overheadAreaLight.color.setHex(baseColor);
      this.overheadAreaLight.intensity = (alertActive ? 5.2 : 3.4) * sweep;
    }
  }

  private updateIntro(dt: number): void {
    const DURATION = 3.6;
    this.introTimer += dt;
    const t = this.introTimer;
    const sd = this.currentSector.safeDoors[0];
    if (!sd) {
      this.skipIntro(true);
      return;
    }

    // Trigger hydraulic Safe Room blast door opening at 0.45s
    if (t >= 0.45 && !this.introDoorOpened) {
      this.introDoorOpened = true;
      sd.open = true;
      sd.statusMat.color.setHex(0xf59e0b);
      this.audio.blastDoor(true);
    }

    // Reseal blast door behind the hero once camera is safely inside
    if (t >= 2.75 && !this.introDoorClosed) {
      this.introDoorClosed = true;
      sd.open = false;
      sd.statusMat.color.setHex(0x22c55e);
      this.audio.blastDoor(false);
    }

    // Smoothly slide Safe Room blast door panels
    for (const d of this.currentSector.safeDoors) {
      d.openAmount = THREE.MathUtils.damp(d.openAmount, d.open ? 1 : 0, 5.4, dt);
      d.leftPanel.position.z = d.z - 1.2 - d.openAmount * 2.15;
      d.rightPanel.position.z = d.z + 1.2 + d.openAmount * 2.15;
    }

    // Keep hero standing ready inside the Safe Room with subtle breathing idle
    const showHero = this.cameraMode === 'tpp';
    this.suitRig.group.visible = showHero;
    if (showHero) {
      this.suitRig.group.position.copy(this.playerPos);
      this.suitRig.group.rotation.y = this.yaw + Math.PI;
      this.suitRig.updateGait(0, false, false, false, this.flashlightOn, true, false, this.elapsed);
    }
    this.flamerRig.group.visible = false;
    this.rpgRig.group.visible = false;
    this.flCone.visible = false;

    // Gentle distant stalking motion for ambient threat
    this.alienRig.updateAnimation(dt, this.elapsed, 'STALKING', 0.25);

    // Exact landing pose matches PLAYING frame 1 seamlessly
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rgtX = Math.cos(this.yaw);
    const rgtZ = -Math.sin(this.yaw);
    const endX = showHero ? this.playerPos.x - fwdX * 2.48 + rgtX * 0.6 : this.playerPos.x;
    const endZ = showHero ? this.playerPos.z - fwdZ * 2.48 + rgtZ * 0.6 : this.playerPos.z;
    const endY = showHero ? STAND_EYE + 0.34 : STAND_EYE;

    // Starting establishing pose in the dark corridor straight in front of the blast door
    const startX = sd.x - sd.side * 5.0;
    const startZ = sd.z;
    const startY = 1.72;

    // Ease camera through the opening doorway into the Safe Room
    const glideRaw = THREE.MathUtils.clamp((t - 0.52) / 2.42, 0, 1);
    const glide = glideRaw < 0.5 ? 4 * glideRaw * glideRaw * glideRaw : 1 - Math.pow(-2 * glideRaw + 2, 3) / 2;

    // Slight forward creep during the pre-open hold for cinematic tension
    const holdCreep = THREE.MathUtils.clamp(t / 0.52, 0, 1) * 0.38;
    const cx = THREE.MathUtils.lerp(startX + sd.side * holdCreep, endX, glide);
    const cz = THREE.MathUtils.lerp(startZ, endZ, glide);
    const cy = THREE.MathUtils.lerp(startY, endY, glide);

    // Subtle hydraulic rumble shake while steel blast door slides open/closes
    let sx = 0;
    let sy = 0;
    if ((t > 0.45 && t < 1.32) || (t > 2.75 && t < 3.45)) {
      sx = (Math.random() - 0.5) * 0.032;
      sy = (Math.random() - 0.5) * 0.028;
    }

    this.camera.position.set(cx + sx, cy + sy, cz);

    const lookDoorX = sd.x + sd.side * 0.8;
    const lookDoorY = 1.56;
    const lookDoorZ = sd.z;
    const lookEndX = endX + fwdX * 8;
    const lookEndY = endY;
    const lookEndZ = endZ + fwdZ * 8;

    this.camera.lookAt(
      THREE.MathUtils.lerp(lookDoorX, lookEndX, glide),
      THREE.MathUtils.lerp(lookDoorY, lookEndY, glide),
      THREE.MathUtils.lerp(lookDoorZ, lookEndZ, glide),
    );

    // Spotlight shines cleanly onto the opening blast door then relaxes inside room
    this.flashlight.position.set(0.22, -0.1, -0.15);
    this.flashlight.intensity = THREE.MathUtils.lerp(4.4, 2.6, glide);

    if (t >= DURATION) {
      this.skipIntro(true);
    }
  }

  private updateGameplay(dt: number): void {
    this.playTime += dt;
    this.autoSaveTimer += dt;
    const nowRoom = this.getCurrentRoomName();
    if (this.autoSaveTimer >= 5.0 || (nowRoom !== this.lastSavedRoom && this.playTime > 2)) {
      this.saveGame(true);
    }
    if (this.noticeTimer > 0) {
      this.noticeTimer -= dt;
      if (this.noticeTimer <= 0) this.noticeText = null;
    }
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);
    this.noiseLevel = Math.max(0, this.noiseLevel - dt * 24);

    // Space suit flashlight battery drain (slow, tension-building)
    if (this.flashlightOn) {
      this.battery = Math.max(0, this.battery - dt * 0.45);
      if (this.battery <= 0.1) this.flashlightOn = false;
    } else {
      this.battery = Math.min(100, this.battery + dt * 1.4);
    }

    // Smooth ArrowLeft / ArrowRight camera turning (trackpad & keyboard friendly!)
    if (!this.transitOpen) {
      if (this.keys.has('ArrowLeft')) this.yaw += 2.05 * dt;
      if (this.keys.has('ArrowRight')) this.yaw -= 2.05 * dt;
    }

    // Player movement with silky exponential acceleration & stopping inertia!
    let targetF = 0;
    let targetR = 0;
    if (!this.hiding && !this.transitOpen) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) targetF += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) targetF -= 1;
      if (this.keys.has('KeyD')) targetR += 1;
      if (this.keys.has('KeyA')) targetR -= 1;
      targetF += this.virtualMoveY;
      targetR += this.virtualMoveX;
    }
    const inputLen = Math.hypot(targetF, targetR);
    if (inputLen > 1) {
      targetF /= inputLen;
      targetR /= inputLen;
    }
    const dampRate = inputLen > 0.05 ? 14 : 11;
    this.smoothMoveF = THREE.MathUtils.damp(this.smoothMoveF, targetF, dampRate, dt);
    this.smoothMoveR = THREE.MathUtils.damp(this.smoothMoveR, targetR, dampRate, dt);

    const moveMag = Math.hypot(this.smoothMoveF, this.smoothMoveR);
    const moving = moveMag > 0.04;
    this.sprinting =
      moving &&
      !this.crouching &&
      !this.hiding &&
      (this.virtualSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) &&
      this.oxygen > 5;
    if (this.sprinting) this.oxygen = Math.max(0, this.oxygen - dt * 15);
    else this.oxygen = Math.min(100, this.oxygen + dt * 10);

    const speed = (this.crouching ? 2.6 : this.sprinting ? 7.8 : 4.55) * Math.min(1, moveMag);
    if (moving) {
      const mf = this.smoothMoveF / Math.max(0.001, moveMag);
      const mr = this.smoothMoveR / Math.max(0.001, moveMag);
      _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      // Smooth sliding walk-zone + solid furniture collision check (lets you freely explore ALL side rooms!)
      const nextX = this.playerPos.x + (_forward.x * mf + _right.x * mr) * speed * dt;
      const nextZ = this.playerPos.z + (_forward.z * mf + _right.z * mr) * speed * dt;

      if (this.canStandAt(nextX, this.playerPos.z)) {
        this.playerPos.x = nextX;
      }
      let allowZ = this.canStandAt(this.playerPos.x, nextZ);
      if (allowZ && Math.abs(this.playerPos.x) < this.currentSector.corridorHalfW) {
        for (const d of this.currentSector.doors) {
          if (!d.open && d.openAmount < 0.65) {
            if (Math.abs(this.playerPos.z - d.z) >= 0.5 && Math.abs(nextZ - d.z) < 0.78) {
              allowZ = false;
              break;
            }
          }
        }
      }
      if (allowZ) {
        this.playerPos.z = nextZ;
      }

      this.bobTime += dt * (this.sprinting ? 13 : this.crouching ? 5.6 : 8.5);
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.audio.metalFootstep(this.sprinting, this.crouching);
        this.stepTimer = this.sprinting ? 0.27 : this.crouching ? 0.62 : 0.44;
        if (this.sprinting) this.noiseLevel = Math.min(100, this.noiseLevel + 24);
        else if (!this.crouching) this.noiseLevel = Math.min(100, this.noiseLevel + 7);
      }
    }

    // Animate hydraulic blast doors, Safe Room seal doors, & lockers
    for (const d of this.currentSector.doors) {
      d.openAmount = THREE.MathUtils.damp(d.openAmount, d.open ? 1 : 0, 7, dt);
      d.leftPanel.position.x = -1.02 - d.openAmount * 1.9;
      d.rightPanel.position.x = 1.02 + d.openAmount * 1.9;
    }
    for (const sd of this.currentSector.safeDoors) {
      sd.openAmount = THREE.MathUtils.damp(sd.openAmount, sd.open ? 1 : 0, 6.5, dt);
      sd.leftPanel.position.z = sd.z - 1.2 - sd.openAmount * 2.15;
      sd.rightPanel.position.z = sd.z + 1.2 + sd.openAmount * 2.15;
    }
    for (const l of this.currentSector.lockers) {
      l.doorPivot.rotation.y = THREE.MathUtils.damp(l.doorPivot.rotation.y, 0, 8, dt);
    }

    // Collect pickups & Escape Access Codes automatically when close!
    for (const p of this.currentSector.pickups) {
      if (p.collected) continue;
      p.mesh.rotation.y += dt * 1.6;
      if (Math.hypot(this.playerPos.x - p.x, this.playerPos.z - p.z) < 2.2) {
        p.collected = true;
        p.mesh.visible = false;
        this.audio.keycardCollect();
        if (p.kind === 'code') {
          this.collectedCodes.add(p.id);
          if (this.currentStage >= this.unlockedStage && this.currentStage < TOTAL_STAGES) {
            this.unlockedStage = this.currentStage + 1;
            try {
              window.localStorage.setItem('nostrum15_unlocked_stage', String(this.unlockedStage));
            } catch {
              // ignore
            }
          }
          if (this.currentStage >= TOTAL_STAGES) {
            this.phase = 'ESCAPED';
            this.pushNotice('सभी 60 Stages क्लियर! आप NOSTRUM-15 से ज़िंदा बच निकले!', 'good');
          } else {
            this.phase = 'STAGE_CLEAR';
            this.pushNotice(`Stage ${this.currentStage} Clear! Next Level Unlocked!`, 'good');
          }
          document.exitPointerLock?.();
          this.saveGame(true);
          this.emitHud(true);
          return;
        } else if (p.kind === 'fuel') {
          this.fuel = Math.min(100, this.fuel + 45);
          this.rpgAmmo += 2;
          this.pushNotice('Fuel +45% & RPG Rockets +2!', 'good');
        } else if (p.kind === 'flare') {
          this.flares += 2;
          this.pushNotice('Distraction Flares +2', 'info');
        } else if (p.kind === 'medkit') {
          this.medkits += 1;
          this.pushNotice('Med-Injector +1', 'good');
        }
      }
    }

    // Animate & auto-collect glowing Story Pickups (Torch in Control Room -> Pistol in corridor!)
    if (this.storySet) {
      const tp = this.storySet.torchPickup;
      if (!tp.collected) {
        tp.group.rotation.y += dt * 1.9;
        tp.group.position.y = 0.92 + Math.sin(this.elapsed * 3.1) * 0.08;
        tp.light.intensity = 4.6 + Math.sin(this.elapsed * 5.2) * 1.1;
        if (Math.hypot(this.playerPos.x - tp.x, this.playerPos.z - tp.z) < 2.15) {
          this.collectTorch();
        }
      }
      const pp = this.storySet.pistolPickup;
      if (!pp.collected) {
        pp.group.rotation.y += dt * 2.1;
        pp.group.position.y = 0.96 + Math.sin(this.elapsed * 3.6) * 0.09;
        pp.light.intensity = 5.4 + Math.sin(this.elapsed * 6.0) * 1.4;
        if (Math.hypot(this.playerPos.x - pp.x, this.playerPos.z - pp.z) < 2.2) {
          this.collectPistol();
        }
      }
    }

    // Update Pistol & RPG Cooldown, Reload Audio Snap, Recoil, Muzzle Flash Light & Flying Rockets!
    if (this.pistolCooldown > 0) this.pistolCooldown = Math.max(0, this.pistolCooldown - dt);
    this.pistolRecoil = THREE.MathUtils.damp(this.pistolRecoil, 0, 14, dt);

    if (this.rpgCooldown > 0) {
      this.rpgCooldown = Math.max(0, this.rpgCooldown - dt);
      if (!this.rpgReloadPlayed && this.rpgCooldown < 0.36 && this.rpgAmmo > 0) {
        this.rpgReloadPlayed = true;
        this.audio.rpgReload();
      }
    }
    this.rpgRecoil = THREE.MathUtils.damp(this.rpgRecoil, 0, 9.5, dt);
    this.muzzleFlashIntensity = THREE.MathUtils.damp(this.muzzleFlashIntensity, 0, 22, dt);
    const flamerLit = this.weapon === 'flamer' && this.fireHeld && !this.hiding && this.fuel > 0 && !this.transitOpen;
    this.muzzleFlashLight.intensity = flamerLit
      ? 11 + Math.sin(this.elapsed * 48) * 3.5
      : this.muzzleFlashIntensity;

    for (let i = this.activeRockets.length - 1; i >= 0; i--) {
      const r = this.activeRockets[i];
      r.life -= dt;
      r.pos.addScaledVector(r.vel, dt);
      r.group.position.copy(r.pos);
      r.light.position.copy(r.pos);

      // Thick blazing smoke/fire exhaust trail behind the rocket!
      if (this.flameParticles.length < 130) {
        const tm = new THREE.SpriteMaterial({
          map: this.textures.smokeMap,
          color: Math.random() < 0.45 ? 0xffa938 : 0xd6d3d1,
          transparent: true,
          opacity: 0.65,
          blending: Math.random() < 0.45 ? THREE.AdditiveBlending : THREE.NormalBlending,
          depthWrite: false,
        });
        const sp = new THREE.Sprite(tm);
        sp.position.copy(r.pos);
        const bs = 0.42 + Math.random() * 0.28;
        sp.scale.set(bs, bs, 1);
        this.scene.add(sp);
        this.flameParticles.push({
          sprite: sp,
          mat: tm,
          vel: new THREE.Vector3((Math.random() - 0.5) * 1.1, 0.6 + Math.random() * 0.8, (Math.random() - 0.5) * 1.1),
          life: 0.42,
          maxLife: 0.42,
          kind: 'smoke',
          baseScale: bs,
        });
      }

      const hitLead = Math.hypot(r.pos.x - this.alienPos.x, r.pos.z - this.alienPos.z) < 2.25 && r.pos.y < 3.4;
      let hitExtra = false;
      for (const ex of this.extraAliens) {
        if (ex.rig.group.visible && Math.hypot(r.pos.x - ex.pos.x, r.pos.z - ex.pos.z) < 2.25 && r.pos.y < 3.4) {
          hitExtra = true;
          break;
        }
      }
      const hitWall =
        r.life < 1.49 &&
        (r.pos.y <= 0.15 ||
          r.pos.y >= 4.4 ||
          !this.isInsideWalkZone(r.pos.x, r.pos.z));

      if (hitLead || hitExtra || hitWall || r.life <= 0) {
        const boomPos = r.pos.clone();
        this.scene.remove(r.group);
        this.scene.remove(r.light);
        this.activeRockets.splice(i, 1);
        this.detonateRpg(boomPos);
      }
    }

    for (let i = this.activeShockwaves.length - 1; i >= 0; i--) {
      const sw = this.activeShockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.scene.remove(sw.mesh);
        this.scene.remove(sw.light);
        sw.mat.dispose();
        this.activeShockwaves.splice(i, 1);
        continue;
      }
      const prog = 1 - sw.life / sw.maxLife;
      const sc = 0.6 + prog * 11.5;
      sw.mesh.scale.setScalar(sc);
      sw.mat.opacity = (1 - prog) * 0.9;
      sw.light.intensity = (1 - prog) * 42;
    }

    // Update Spreading Corridor Fires (flickering flames, smoke plumes, Alien burn & pooled lights!)
    this.fireCrackleTimer -= dt;
    let closestFireDist = Infinity;
    for (let i = this.activeFires.length - 1; i >= 0; i--) {
      const fp = this.activeFires[i];
      fp.life -= dt;
      if (fp.life <= 0) {
        this.scene.remove(fp.sprite);
        fp.mat.dispose();
        this.activeFires.splice(i, 1);
        continue;
      }
      const fade = Math.min(1, fp.life / 2.2);
      const flick = 0.86 + Math.sin(this.elapsed * 16 + fp.seed) * 0.18 + Math.cos(this.elapsed * 27 + fp.seed) * 0.1;
      fp.sprite.scale.set(fp.baseScale * flick * (0.65 + fade * 0.4), fp.baseScale * 1.45 * flick * (0.65 + fade * 0.4), 1);
      fp.sprite.position.y = fp.baseScale * 0.44 * flick * (0.65 + fade * 0.4);
      fp.mat.opacity = 0.88 * fade;

      const dp = Math.hypot(fp.pos.x - this.playerPos.x, fp.pos.z - this.playerPos.z);
      if (dp < closestFireDist) closestFireDist = dp;

      // Occasional billowing black smoke rising from burning patches
      if (this.flameParticles.length < 130 && Math.random() < dt * 2.2) {
        const smMat = new THREE.SpriteMaterial({
          map: this.textures.smokeMap,
          color: 0x292524,
          transparent: true,
          opacity: 0.48 * fade,
          depthWrite: false,
        });
        const sm = new THREE.Sprite(smMat);
        sm.position.set(fp.pos.x + (Math.random() - 0.5) * 0.4, 1.15, fp.pos.z + (Math.random() - 0.5) * 0.4);
        sm.scale.setScalar(1.25);
        this.scene.add(sm);
        this.flameParticles.push({
          sprite: sm,
          mat: smMat,
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.4 + Math.random() * 1.2, (Math.random() - 0.5) * 0.6),
          life: 1.1,
          maxLife: 1.1,
          kind: 'smoke',
          baseScale: 1.25,
        });
      }

      // Burn any Alien that walks into the blazing fire!
      if (this.alienState !== 'RETREATING' && Math.hypot(this.alienPos.x - fp.pos.x, this.alienPos.z - fp.pos.z) < 2.2) {
        this.alienState = 'RETREATING';
        this.alienTimer = 6.5;
        this.audio.alienShriek(0.85);
      }
      for (const ex of this.extraAliens) {
        if (ex.rig.group.visible && ex.state !== 'RETREATING' && Math.hypot(ex.pos.x - fp.pos.x, ex.pos.z - fp.pos.z) < 2.2) {
          ex.state = 'RETREATING';
          ex.timer = 6.5;
        }
      }
    }

    // Update 3 pooled flickering lights onto the most recent active fires
    for (let i = 0; i < this.fireLightPool.length; i++) {
      const fl = this.fireLightPool[i];
      const fp = this.activeFires[this.activeFires.length - 1 - i * 2];
      if (fp) {
        fl.position.set(fp.pos.x, 1.3, fp.pos.z);
        fl.intensity = (9 + Math.sin(this.elapsed * 21 + fp.seed) * 3.5) * Math.min(1, fp.life / 2.2);
      } else {
        fl.intensity = 0;
      }
    }
    if (closestFireDist < 16 && this.fireCrackleTimer <= 0) {
      this.fireCrackleTimer = 1.15 + Math.random() * 0.6;
      this.audio.fireCrackle();
    }

    // Update shattered burning steel wreckage chunks bouncing across the corridor!
    for (const db of this.activeDebris) {
      if (db.settled) continue;
      db.vel.y -= 18 * dt;
      db.mesh.position.addScaledVector(db.vel, dt);
      db.mesh.rotation.x += db.rotVel.x * dt;
      db.mesh.rotation.y += db.rotVel.y * dt;
      db.mesh.rotation.z += db.rotVel.z * dt;
      if (db.mesh.position.y <= 0.1) {
        db.mesh.position.y = 0.1;
        db.vel.y = Math.abs(db.vel.y) * 0.34;
        db.vel.x *= 0.62;
        db.vel.z *= 0.62;
        db.rotVel.multiplyScalar(0.6);
        if (Math.hypot(db.vel.x, db.vel.z) < 0.25 && Math.abs(db.vel.y) < 0.5) {
          db.settled = true;
        }
      }
    }

    // Flamethrower burst! (Repels the Alien into ceiling vents!)
    if (this.weapon === 'flamer' && this.fireHeld && !this.hiding && this.fuel > 0 && !this.transitOpen) {
      this.fuel = Math.max(0, this.fuel - dt * 26);
      this.noiseLevel = Math.min(100, this.noiseLevel + dt * 60);
      if (Math.random() < 0.35) this.audio.flamethrowerBurst();
      this.spawnFlameBurst();

      const dx = this.alienPos.x - this.playerPos.x;
      const dz = this.alienPos.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const dot = (dx * _forward.x + dz * _forward.z) / Math.max(0.01, dist);
      if (this.alienState !== 'VENT_PATROL' && this.alienState !== 'RETREATING' && dist < 11.5 && dot > 0.65) {
        this.alienStunTimer += dt;
        // Dramatic blazing impact fireball & embers splashing off the Xenomorph!
        if (this.flameParticles.length < 110 && Math.random() < 0.72) {
          const hitMat = new THREE.SpriteMaterial({
            map: this.textures.smokeMap,
            color: 0xfff0b2,
            transparent: true,
            opacity: 0.96,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const hitSpr = new THREE.Sprite(hitMat);
          hitSpr.position.set(
            this.alienPos.x + (Math.random() - 0.5) * 0.7,
            1.45 + (Math.random() - 0.5) * 0.6,
            this.alienPos.z + (Math.random() - 0.5) * 0.7,
          );
          hitSpr.scale.set(0.85, 0.85, 1);
          this.scene.add(hitSpr);
          this.flameParticles.push({
            sprite: hitSpr,
            mat: hitMat,
            vel: new THREE.Vector3((Math.random() - 0.5) * 3.5, 2.2 + Math.random() * 2.2, (Math.random() - 0.5) * 3.5),
            life: 0.45,
            maxLife: 0.45,
            kind: 'fire',
            baseScale: 0.85,
          });
        }
        if (this.alienStunTimer > this.stageConfig.species.stunSec) {
          this.alienState = 'RETREATING';
          this.alienStunTimer = 0;
          this.alienTimer = 10;
          this.shakeTime = 0.42;
          this.audio.alienShriek(1.1);
          this.pushNotice(`${this.stageConfig.species.name} burned! Fled into the vents!`, 'good');
        }
      }
      // Flamethrower also burns & repels ALL extra pack Aliens!
      for (const ex of this.extraAliens) {
        if (!ex.rig.group.visible || ex.state === 'VENT_PATROL' || ex.state === 'RETREATING') continue;
        const edx = ex.pos.x - this.playerPos.x;
        const edz = ex.pos.z - this.playerPos.z;
        const edist = Math.hypot(edx, edz);
        const edot = (edx * _forward.x + edz * _forward.z) / Math.max(0.01, edist);
        if (edist < 11.5 && edot > 0.65) {
          ex.stun += dt;
          if (ex.stun > this.stageConfig.species.stunSec) {
            ex.state = 'RETREATING';
            ex.stun = 0;
            ex.timer = 11;
            this.audio.alienShriek(0.95);
          }
        }
      }
    }

    this.updateFlaresAndFlames(dt);
    this.updateAlienAI(dt);

    // Space suit breathing, pounding heartbeat, & motion tracker pings (calm inside sealed Safe Room!)
    const inSafe = this.isPlayerInSafeRoom();
    const alienDist = Math.hypot(this.alienPos.x - this.playerPos.x, this.alienPos.z - this.playerPos.z);
    const tension = inSafe ? 0 : THREE.MathUtils.clamp(1 - alienDist / 38, 0, 1);
    this.audio.setTension(tension);
    this.heartRateBpm = inSafe
      ? 68
      : Math.round(70 + tension * 85 + (this.sprinting ? 22 : 0) + (this.alienState === 'HUNTING' ? 28 : 0));

    if (!inSafe) {
      // Periodic chilling echoing horror FX while exploring outside the sealed Safe Room!
      this.horrorFxTimer -= dt;
      if (this.horrorFxTimer <= 0) {
        const roll = Math.random();
        if (roll < 0.36) this.audio.horrorHullGroan();
        else if (roll < 0.7) this.audio.horrorWhisperWind();
        else this.audio.horrorDreadSwell();
        this.horrorFxTimer = 9 + Math.random() * 8;
      }
      if (alienDist < 24 || this.alienState === 'HUNTING') {
        this.heartbeatTimer -= dt;
        if (this.heartbeatTimer <= 0) {
          const beatUrg = this.alienState === 'HUNTING' ? Math.max(0.75, tension) : tension;
          this.audio.heartbeat(beatUrg);
          this.heartbeatTimer = THREE.MathUtils.lerp(1.12, 0.42, beatUrg);
        }
      }
    }

    this.breathTimer -= dt;
    if (this.breathTimer <= 0) {
      this.audio.suitBreath(tension > 0.45 || this.sprinting);
      this.breathTimer = tension > 0.6 ? 1.8 : this.sprinting ? 2.1 : 3.9;
    }

    if (this.trackerOpen && alienDist < 42) {
      this.pingTimer -= dt;
      if (this.pingTimer <= 0) {
        const urg = THREE.MathUtils.clamp(1 - alienDist / 34, 0, 1);
        this.audio.motionPing(urg);
        this.pingTimer = THREE.MathUtils.lerp(1.35, 0.2, urg);
      }
    }

    // Update Camera (FPP inside visor OR TPP showing complete EVA Space Suit!)
    const targetEye = this.crouching ? CROUCH_EYE : STAND_EYE;
    this.eyeY = THREE.MathUtils.damp(this.eyeY, targetEye, 11, dt);
    const bob = moving ? Math.sin(this.bobTime) * (this.sprinting ? 0.065 : 0.032) : 0;
    let sx = 0;
    let sy = 0;
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      sx = (Math.random() - 0.5) * 0.14;
      sy = (Math.random() - 0.5) * 0.14;
    }

    const isTpp = this.cameraMode === 'tpp' && !this.hiding;
    this.suitRig.group.visible = isTpp;
    if (isTpp) {
      this.suitRig.group.position.copy(this.playerPos);
      this.suitRig.group.rotation.y = this.yaw + Math.PI;
      this.suitRig.updateGait(
        this.bobTime,
        moving,
        this.sprinting,
        this.crouching,
        this.flashlightOn,
        this.trackerOpen,
        this.fireHeld,
        this.elapsed,
      );
      // Smooth collision-safe over-the-shoulder TPP camera (checks walls only — never jitters on low furniture!)
      const maxBack = this.crouching ? 2.05 : 2.52;
      const shoulder = this.crouching ? 0.5 : 0.6;
      const fwdX = -Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      const rgtX = Math.cos(this.yaw);
      const rgtZ = -Math.sin(this.yaw);
      let safeDist = 0.92;
      for (let i = 1; i <= 8; i++) {
        const t = i / 8;
        const d = maxBack * t;
        const tx = this.playerPos.x - fwdX * d + rgtX * (shoulder * t);
        const tz = this.playerPos.z - fwdZ * d + rgtZ * (shoulder * t);
        if (this.isInsideWalkZone(tx, tz)) {
          safeDist = d;
        } else {
          break;
        }
      }
      this.tppCamDist = THREE.MathUtils.damp(this.tppCamDist, safeDist, 14, dt);
      const frac = this.tppCamDist / maxBack;
      const camX = this.playerPos.x - fwdX * this.tppCamDist + rgtX * (shoulder * frac);
      const camZ = this.playerPos.z - fwdZ * this.tppCamDist + rgtZ * (shoulder * frac);
      const camY = Math.min(3.75, this.eyeY + (this.crouching ? 0.42 : 0.34) + bob * 0.3);
      this.camera.position.set(camX + sx, camY + sy, camZ);
      // Push flashlight forward past the hero's shoulder in TPP so it NEVER blasts/shadows the hero's own back!
      this.flashlight.position.set(0.28, -0.22, -(this.tppCamDist + 0.15));
      this.flashlight.intensity = this.flashlightOn ? 7.6 : 0;
      this.flCone.visible = false;
    } else {
      this.camera.position.set(this.playerPos.x + sx, this.eyeY + bob + sy, this.playerPos.z);
      this.flashlight.position.set(0.22, -0.1, -0.15);
      this.flashlight.intensity = this.flashlightOn ? 7.2 : 0;
      this.flCone.visible = this.flashlightOn && !this.hiding;
    }
    _euler.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);

    // Update First-Person Weapon Viewmodel (Pistol, Flamethrower, or RPG-7!)
    const showFppGun = !isTpp && !this.hiding && this.phase === 'PLAYING' && this.hasPistol;
    this.flamerRig.group.visible = showFppGun && this.weapon === 'flamer';
    this.rpgRig.group.visible = showFppGun && this.weapon === 'rpg';
    this.pistolRig.group.visible = showFppGun && this.weapon === 'pistol';
    const yawVel = (this.yaw - this.prevYaw) / Math.max(0.008, dt);
    const pitchVel = (this.pitch - this.prevPitch) / Math.max(0.008, dt);
    this.prevYaw = this.yaw;
    this.prevPitch = this.pitch;
    this.flamerRig.update({
      dt,
      elapsed: this.elapsed,
      moving,
      sprinting: this.sprinting,
      crouching: this.crouching,
      firing: this.weapon === 'flamer' && this.fireHeld && !this.hiding && !this.transitOpen,
      fuel01: this.fuel / 100,
      yawVel,
      pitchVel,
      bobTime: this.bobTime,
    });
    this.rpgRig.update({
      dt,
      elapsed: this.elapsed,
      moving,
      sprinting: this.sprinting,
      bobTime: this.bobTime,
      recoil: this.rpgRecoil,
      hasAmmo: this.rpgAmmo > 0,
      reloadProgress: this.rpgCooldown > 0 ? 1 - this.rpgCooldown / 0.85 : 1,
    });
    this.pistolRig.update({
      dt,
      elapsed: this.elapsed,
      moving,
      sprinting: this.sprinting,
      bobTime: this.bobTime,
      recoil: this.pistolRecoil,
    });

    if (this.weapon === 'flamer' && this.fireHeld && !this.hiding && this.fuel > 0 && !this.transitOpen) {
      // Subtle physical camera vibration while spraying pressurized napalm!
      this.pitch = THREE.MathUtils.clamp(this.pitch + (Math.random() - 0.35) * 0.0022, -1.05, 1.05);
    }

    if (this.elapsed - this.lastHudEmit > 0.12) this.emitHud(false);
  }

  private spawnFlameBurst(): void {
    // Emit from exact 3D nozzle of the FPP gun viewmodel OR TPP suit's flamethrower muzzle!
    this.camera.updateMatrixWorld();
    const isTpp = this.cameraMode === 'tpp' && !this.hiding;
    if (isTpp) {
      this.suitRig.flamerMuzzle.getWorldPosition(_muzzleWorld);
    } else {
      this.flamerRig.muzzleAnchor.getWorldPosition(_muzzleWorld);
    }

    _forward.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();

    // Layer A: Volumetric billowing flame puffs (white-hot -> yellow -> orange -> crimson! Capped at 48 for locked 60 FPS!)
    if (this.flameParticles.length < 48) {
      const fMat = new THREE.SpriteMaterial({
        map: this.textures.smokeMap,
        color: 0xfff6cf,
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const spr = new THREE.Sprite(fMat);
      spr.position.copy(_muzzleWorld);
      const baseScale = 0.34 + Math.random() * 0.16;
      spr.scale.set(baseScale, baseScale, 1);
      this.scene.add(spr);
      const vel = _forward.clone().multiplyScalar(12 + Math.random() * 5);
      vel.x += (Math.random() - 0.5) * 1.45;
      vel.y += (Math.random() - 0.5) * 1.15;
      vel.z += (Math.random() - 0.5) * 1.45;
      this.flameParticles.push({
        sprite: spr,
        mat: fMat,
        vel,
        life: 0.48 + Math.random() * 0.2,
        maxLife: 0.68,
        kind: 'fire',
        baseScale,
      });

      // Layer B: Dark trailing combustion smoke rising behind the flame jet
      if (Math.random() < 0.38) {
        const sMat = new THREE.SpriteMaterial({
          map: this.textures.smokeMap,
          color: 0x2a2422,
          transparent: true,
          opacity: 0.44,
          blending: THREE.NormalBlending,
          depthWrite: false,
        });
        const sSpr = new THREE.Sprite(sMat);
        sSpr.position.copy(_muzzleWorld).addScaledVector(_forward, 0.5);
        sSpr.scale.set(0.55, 0.55, 1);
        this.scene.add(sSpr);
        const sVel = _forward.clone().multiplyScalar(5.5 + Math.random() * 2.5);
        sVel.y += 1.4 + Math.random() * 0.8;
        this.flameParticles.push({
          sprite: sSpr,
          mat: sMat,
          vel: sVel,
          life: 0.78 + Math.random() * 0.28,
          maxLife: 1.06,
          kind: 'smoke',
          baseScale: 0.62,
        });
      }
    }

    // Layer C: Glowing white-orange flying embers bouncing across wet floor puddles!
    if (this.sparkParticles.length < 36 && Math.random() < 0.5) {
      const em = new THREE.Mesh(this.sparkGeo, this.emberMat);
      em.position.copy(_muzzleWorld);
      this.scene.add(em);
      const vel = _forward.clone().multiplyScalar(13 + Math.random() * 6);
      vel.x += (Math.random() - 0.5) * 2.8;
      vel.y += (Math.random() - 0.2) * 2.2;
      vel.z += (Math.random() - 0.5) * 2.8;
      this.sparkParticles.push({ mesh: em, vel, life: 0.45 + Math.random() * 0.45 });
    }
  }

  private updateFlaresAndFlames(dt: number): void {
    this.flameParticles = this.flameParticles.filter((p) => {
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.sprite);
        p.mat.dispose();
        return false;
      }
      const age = THREE.MathUtils.clamp(1 - p.life / p.maxLife, 0, 1);
      // Aerodynamic drag + hot buoyancy lifting flames & smoke upward!
      const drag = Math.exp(-(p.kind === 'fire' ? 2.1 : 1.6) * dt);
      p.vel.multiplyScalar(drag);
      p.vel.y += (p.kind === 'fire' ? 2.8 : 2.1) * dt;
      p.sprite.position.addScaledVector(p.vel, dt);
      if (p.sprite.position.y > 4.05) p.sprite.position.y = 4.05;
      if (p.sprite.position.y < 0.14) p.sprite.position.y = 0.14;

      if (p.kind === 'fire') {
        const sc = p.baseScale + age * 2.15;
        p.sprite.scale.set(sc, sc * 0.92, 1);
        // Realistic blackbody flame cooling curve: white-hot -> gold -> deep orange -> crimson ember!
        if (age < 0.18) p.mat.color.setHex(0xfff4c2);
        else if (age < 0.42) p.mat.color.setHex(0xffb42a);
        else if (age < 0.72) p.mat.color.setHex(0xff5212);
        else p.mat.color.setHex(0x9e1c0a);
        p.mat.opacity = (1 - age * age) * 0.88;
      } else {
        const sc = p.baseScale + age * 2.45;
        p.sprite.scale.set(sc, sc * 0.86, 1);
        p.mat.opacity = (1 - age) * 0.42;
      }
      return true;
    });

    this.activeFlares = this.activeFlares.filter((f) => {
      f.life -= dt;
      if (f.life <= 0) {
        this.scene.remove(f.mesh);
        this.scene.remove(f.light);
        return false;
      }
      f.vel.y -= 16 * dt;
      f.pos.addScaledVector(f.vel, dt);
      if (f.pos.y < 0.08) {
        f.pos.y = 0.08;
        f.vel.multiplyScalar(0.3);
        f.vel.y = 0;
      }
      f.pos.x = THREE.MathUtils.clamp(f.pos.x, -this.currentSector.corridorHalfW + 0.4, this.currentSector.corridorHalfW - 0.4);
      f.mesh.position.copy(f.pos);
      f.light.position.set(f.pos.x, f.pos.y + 0.2, f.pos.z);
      f.light.intensity = 6.5 + Math.sin(this.elapsed * 28) * 1.8;
      return true;
    });
  }

  private updateAlienAI(dt: number): void {
    // ZERO MONSTERS until player picks up the Pistol down the corridor!
    if (!this.monstersActive) {
      this.alienRig.group.visible = false;
      for (const ex of this.extraAliens) ex.rig.group.visible = false;
      return;
    }

    const activeFlare = this.activeFlares[0];
    const targetX = activeFlare ? activeFlare.pos.x : this.playerPos.x;
    const targetZ = activeFlare ? activeFlare.pos.z : this.playerPos.z;
    const distToPlayer = Math.hypot(this.playerPos.x - this.alienPos.x, this.playerPos.z - this.alienPos.z);

    this.alienTimer -= dt;
    this.alienHissTimer -= dt;

    if (this.alienState === 'VENT_PATROL') {
      this.alienRig.group.visible = false;
      // Overhead metallic vent thuds!
      if (this.alienHissTimer <= 0) {
        this.audio.ventThud(THREE.MathUtils.clamp(1 - distToPlayer / 45, 0.2, 0.9));
        this.alienHissTimer = 2.6 + Math.random() * 2.2;
      }
      if (this.alienTimer <= 0 || this.noiseLevel > 48) {
        // Drop down from nearest vent ahead/behind player!
        const vp = this.currentSector.ventPoints[Math.floor(Math.random() * this.currentSector.ventPoints.length)];
        this.alienPos.set(vp.x, 0, vp.z);
        this.alienRig.group.position.copy(this.alienPos);
        this.alienRig.group.visible = true;
        this.alienState = this.noiseLevel > 48 ? 'INVESTIGATING' : 'STALKING';
        this.alienTarget.set(this.playerPos.x, 0, this.playerPos.z);
        this.alienTimer = 18;
        this.audio.alienHiss(0.85);
      }
      return;
    }

    this.alienRig.group.visible = true;

    if (this.alienState === 'RETREATING') {
      this.alienSpeed = 8.5;
      const fleeZ = this.alienPos.z > this.playerPos.z ? this.currentSector.maxZ - 8 : this.currentSector.minZ + 10;
      const dir = Math.sign(fleeZ - this.alienPos.z) || 1;
      this.alienPos.z += dir * this.alienSpeed * dt;
      this.alienRig.group.rotation.y = dir > 0 ? 0 : Math.PI;
      if (this.alienTimer <= 0 || Math.abs(this.alienPos.z - this.playerPos.z) > 48) {
        this.alienState = 'VENT_PATROL';
        this.alienTimer = 10 + Math.random() * 8;
        this.audio.ventThud(0.8);
      }
    } else {
      // Detect player cleanly based on sight, noise, hiding locker, Safe Room seal & flare distraction!
      const inSafe = this.isPlayerInSafeRoom();
      const detectRange = this.hiding || inSafe ? 0 : this.crouching ? 10 : this.sprinting ? 32 : 20;
      if (!activeFlare && !this.hiding && !inSafe && (distToPlayer < detectRange || this.noiseLevel > 58)) {
        if (this.alienState !== 'HUNTING') {
          this.alienState = 'HUNTING';
          if (this.elapsed - this.lastScareTime > 6) {
            this.audio.scareSting();
            this.lastScareTime = this.elapsed;
          }
          this.audio.alienShriek(1.0);
          this.shakeTime = 0.58;
          this.pushNotice('भयानक खतरा! वो देख चुका है — भागो या Flamer चलाओ!', 'danger');
        }
        this.alienTarget.set(this.playerPos.x, 0, this.playerPos.z);
      } else if (activeFlare) {
        this.alienState = 'INVESTIGATING';
        this.alienTarget.set(activeFlare.pos.x, 0, activeFlare.pos.z);
      } else if ((this.hiding || inSafe) && this.alienState === 'HUNTING') {
        this.alienState = 'INVESTIGATING';
        this.alienTarget.set(0, 0, this.playerPos.z - 22);
        this.alienTimer = 8;
      }

      this.alienSpeed =
        (this.alienState === 'HUNTING' ? 7.2 : this.alienState === 'INVESTIGATING' ? 3.8 : 2.5) *
        this.stageConfig.species.speedMult;
      const dx = this.alienTarget.x - this.alienPos.x;
      const dz = this.alienTarget.z - this.alienPos.z;
      const d = Math.hypot(dx, dz);
      if (d > 1.2) {
        this.alienPos.x += (dx / d) * this.alienSpeed * dt;
        this.alienPos.z += (dz / d) * this.alienSpeed * dt;
        // Prevent Alien from clipping through bulkheads or entering sealed Safe Rooms!
        const safeMargin = this.currentSector.corridorHalfW - 0.9;
        this.alienPos.x = THREE.MathUtils.clamp(this.alienPos.x, -safeMargin, safeMargin);
        this.alienPos.z = THREE.MathUtils.clamp(this.alienPos.z, this.currentSector.minZ + 6, this.currentSector.maxZ - 4);
        this.alienRig.group.rotation.y = Math.atan2(dx, dz);
        this.alienFootTimer -= dt;
        if (this.alienFootTimer <= 0) {
          this.audio.alienStomp(THREE.MathUtils.clamp(1 - distToPlayer / 34, 0.1, 1.0));
          this.alienFootTimer = this.alienState === 'HUNTING' ? 0.25 : 0.62;
        }
      } else if (this.alienState === 'STALKING' || this.alienState === 'INVESTIGATING') {
        if (this.alienTimer <= 0) {
          this.alienState = 'VENT_PATROL';
          this.alienTimer = 9 + Math.random() * 8;
          this.audio.ventThud(0.85);
        } else {
          this.alienTarget.set((Math.random() - 0.5) * 4, 0, THREE.MathUtils.clamp(this.playerPos.z + (Math.random() - 0.5) * 44, this.currentSector.minZ + 12, this.currentSector.maxZ - 8));
        }
      }

      // Menacing close hiss
      if (distToPlayer < 16 && this.alienHissTimer <= 0) {
        this.audio.alienHiss(THREE.MathUtils.clamp(1 - distToPlayer / 16, 0.2, 0.9));
        this.alienHissTimer = 3.5 + Math.random() * 3;
      }

      // Deadly Xenomorph Attack (never attacks inside sealed Safe Room!)
      if (!this.hiding && !inSafe && distToPlayer < 1.95 && !activeFlare) {
        this.hp -= this.stageConfig.damage;
        this.damageFlash = 0.95;
        this.shakeTime = 0.65;
        this.audio.alienAttack();
        if (this.hp <= 0) {
          this.hp = 0;
          this.phase = 'DEAD';
          document.exitPointerLock?.();
        } else {
          this.alienState = 'RETREATING';
          this.alienTimer = 8;
          this.pushNotice(`CRITICAL HIT! ${this.stageConfig.species.name} slashed you — heal or seal Safe Room!`, 'danger');
        }
        this.emitHud(true);
      }
      void targetX;
      void targetZ;
    }

    this.alienRig.group.position.copy(this.alienPos);
    this.alienRig.updateAnimation(dt, this.elapsed, this.alienState, this.alienSpeed);

    // Update ALL extra pack Aliens simultaneously (stalk, flank, hunt, flee vents!)
    const extraCount = Math.max(0, this.stageConfig.alienCount - 1);
    const inSafeEx = this.isPlayerInSafeRoom();
    const safeMarginEx = this.currentSector.corridorHalfW - 0.9;
    for (let i = 0; i < this.extraAliens.length; i++) {
      const ex = this.extraAliens[i];
      if (i >= extraCount) {
        ex.rig.group.visible = false;
        continue;
      }
      const edist = Math.hypot(this.playerPos.x - ex.pos.x, this.playerPos.z - ex.pos.z);
      ex.timer -= dt;
      if (ex.state === 'VENT_PATROL') {
        ex.rig.group.visible = false;
        if (ex.timer <= 0) {
          const vp = this.currentSector.ventPoints[(i + Math.floor(Math.random() * this.currentSector.ventPoints.length)) % this.currentSector.ventPoints.length];
          ex.pos.set(vp.x, 0, vp.z);
          ex.state = 'STALKING';
          ex.timer = 14 + Math.random() * 6;
          ex.rig.group.visible = true;
        }
        continue;
      }
      ex.rig.group.visible = true;
      if (ex.state === 'RETREATING') {
        ex.speed = 8.2 * this.stageConfig.species.speedMult;
        const dir = Math.sign((ex.pos.z > this.playerPos.z ? this.currentSector.maxZ - 8 : this.currentSector.minZ + 10) - ex.pos.z) || 1;
        ex.pos.z += dir * ex.speed * dt;
        ex.rig.group.rotation.y = dir > 0 ? 0 : Math.PI;
        if (ex.timer <= 0 || Math.abs(ex.pos.z - this.playerPos.z) > 52) {
          ex.state = 'VENT_PATROL';
          ex.timer = 9 + Math.random() * 6;
        }
      } else {
        const detectR = this.hiding || inSafeEx ? 0 : this.crouching ? 9 : this.sprinting ? 28 : 17;
        if (!activeFlare && !this.hiding && !inSafeEx && edist < detectR) {
          ex.state = 'HUNTING';
          ex.target.set(this.playerPos.x, 0, this.playerPos.z);
        } else if (activeFlare) {
          ex.state = 'INVESTIGATING';
          ex.target.set(activeFlare.pos.x, 0, activeFlare.pos.z);
        } else if ((this.hiding || inSafeEx) && ex.state === 'HUNTING') {
          ex.state = 'STALKING';
          ex.target.set((i % 2 === 0 ? -2.4 : 2.4), 0, THREE.MathUtils.clamp(this.playerPos.z - 28 - i * 12, this.currentSector.minZ + 12, this.currentSector.maxZ - 12));
        }
        ex.speed = (ex.state === 'HUNTING' ? 6.4 : ex.state === 'INVESTIGATING' ? 3.5 : 2.4) * this.stageConfig.species.speedMult;
        const edx = ex.target.x - ex.pos.x;
        const edz = ex.target.z - ex.pos.z;
        const ed = Math.hypot(edx, edz);
        if (ed > 1.3) {
          ex.pos.x = THREE.MathUtils.clamp(ex.pos.x + (edx / ed) * ex.speed * dt, -safeMarginEx, safeMarginEx);
          ex.pos.z = THREE.MathUtils.clamp(ex.pos.z + (edz / ed) * ex.speed * dt, this.currentSector.minZ + 6, this.currentSector.maxZ - 4);
          ex.rig.group.rotation.y = Math.atan2(edx, edz);
        } else {
          ex.target.set((Math.random() - 0.5) * 6, 0, THREE.MathUtils.clamp(this.playerPos.z + (Math.random() - 0.5) * 60, this.currentSector.minZ + 12, this.currentSector.maxZ - 8));
        }
        if (!this.hiding && !inSafeEx && edist < 1.9 && !activeFlare) {
          this.hp -= Math.round(this.stageConfig.damage * 0.85);
          this.damageFlash = 0.9;
          this.shakeTime = 0.6;
          this.audio.alienAttack();
          if (this.hp <= 0) {
            this.hp = 0;
            this.phase = 'DEAD';
            document.exitPointerLock?.();
          } else {
            ex.state = 'RETREATING';
            ex.timer = 9;
            this.pushNotice(`${this.stageConfig.species.name} pack ambushed you!`, 'danger');
          }
          this.emitHud(true);
        }
      }
      ex.rig.group.position.copy(ex.pos);
      ex.rig.updateAnimation(dt, this.elapsed + i * 1.9, ex.state, ex.speed);
    }
  }

  private getInteractPrompt(): string | null {
    if (this.hiding) return '[E] Exit Locker';
    if (this.currentSector.shuttlePos) {
      if (Math.hypot(this.playerPos.x - this.currentSector.shuttlePos.x, this.playerPos.z - this.currentSector.shuttlePos.z) < 6.5) {
        return this.collectedCodes.size >= SECTORS.length
          ? '[E] Launch Escape Shuttle!'
          : `Shuttle Locked (${this.collectedCodes.size}/${SECTORS.length} Codes)`;
      }
    }
    if (Math.hypot(this.playerPos.x - this.currentSector.transitPos.x, this.playerPos.z - this.currentSector.transitPos.z) < 4.2) {
      return '[E] 15 KM Transit Rail';
    }
    for (const sd of this.currentSector.safeDoors) {
      if (Math.hypot(this.playerPos.x - sd.x, this.playerPos.z - sd.z) < 5.2) {
        return sd.open ? '[E] Seal Safe Room Door' : '[E] Open Safe Room Door';
      }
    }
    for (const d of this.currentSector.doors) {
      if (Math.hypot(this.playerPos.x - d.x, this.playerPos.z - d.z) < 5.0) {
        return d.open ? '[E] Close Blast Door' : '[E] Open Blast Door';
      }
    }
    if (this.storySet) {
      const tp = this.storySet.torchPickup;
      if (!tp.collected && Math.hypot(this.playerPos.x - tp.x, this.playerPos.z - tp.z) < 3.0) {
        return '[E] Pick Up Torch';
      }
      const pp = this.storySet.pistolPickup;
      if (!pp.collected && Math.hypot(this.playerPos.x - pp.x, this.playerPos.z - pp.z) < 3.0) {
        return '[E] Pick Up Pistol';
      }
    }
    const allLockers = this.storySet
      ? [...this.currentSector.lockers, ...this.storySet.lockers]
      : this.currentSector.lockers;
    for (const l of allLockers) {
      if (Math.hypot(this.playerPos.x - l.x, this.playerPos.z - l.z) < 3.6) {
        return '[E] Hide Inside Locker';
      }
    }
    return null;
  }

  private computeObjective(): { text: string; distM: number } {
    if (!this.hasTorch && this.storySet && !this.storySet.torchPickup.collected) {
      const tp = this.storySet.torchPickup;
      return {
        text: 'Torch uthao (Control Room)',
        distM: Math.round(Math.hypot(this.playerPos.x - tp.x, this.playerPos.z - tp.z)),
      };
    }
    if (!this.hasPistol && this.storySet && !this.storySet.pistolPickup.collected) {
      const pp = this.storySet.pistolPickup;
      return {
        text: 'Aage chalkar Pistol dhoondho',
        distM: Math.round(Math.hypot(this.playerPos.x - pp.x, this.playerPos.z - pp.z)),
      };
    }
    const codeId = `code_${this.currentSector.sector.id}`;
    if (!this.collectedCodes.has(codeId) && this.currentSector.codePos) {
      return {
        text: 'Access Code लो (CRT Terminal)',
        distM: Math.round(Math.hypot(this.playerPos.x - this.currentSector.codePos.x, this.playerPos.z - this.currentSector.codePos.z)),
      };
    }
    if (this.collectedCodes.size < SECTORS.length) {
      return {
        text: 'Transit Rail [T] से अगला Deck जाओ',
        distM: Math.round(Math.hypot(this.playerPos.x - this.currentSector.transitPos.x, this.playerPos.z - this.currentSector.transitPos.z)),
      };
    }
    if (this.currentSector.sector.id !== 'flight' || !this.currentSector.shuttlePos) {
      return {
        text: 'Transit Rail [T] → Escape Shuttle (15 km)',
        distM: Math.round(Math.hypot(this.playerPos.x - this.currentSector.transitPos.x, this.playerPos.z - this.currentSector.transitPos.z)),
      };
    }
    return {
      text: 'Escape Shuttle लॉन्च करो [E]',
      distM: Math.round(Math.hypot(this.playerPos.x - this.currentSector.shuttlePos.x, this.playerPos.z - this.currentSector.shuttlePos.z)),
    };
  }

  private computeTrackerBlips(): TrackerBlip[] {
    if (!this.monstersActive) return [];
    const out: TrackerBlip[] = [];
    const cos = Math.cos(this.yaw);
    const sin = Math.sin(this.yaw);
    const scale = 1 / 42;
    const specColor = this.stageConfig.species.accentHex;
    const pushBlip = (ax: number, az: number, inVent: boolean) => {
      const dx = ax - this.playerPos.x;
      const dz = az - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 54) return;
      const rx = dx * cos - dz * sin;
      const rz = dx * sin + dz * cos;
      out.push({
        x: THREE.MathUtils.clamp(rx * scale, -0.92, 0.92),
        y: THREE.MathUtils.clamp(rz * scale, -0.92, 0.92),
        distanceM: Math.round(dist),
        intensity: THREE.MathUtils.clamp(1 - dist / 48, 0.25, 1),
        inVent,
        speciesColor: specColor,
      });
    };
    pushBlip(this.alienPos.x, this.alienPos.z, this.alienState === 'VENT_PATROL');
    const extraCount = Math.max(0, this.stageConfig.alienCount - 1);
    for (let i = 0; i < extraCount && i < this.extraAliens.length; i++) {
      const ex = this.extraAliens[i];
      pushBlip(ex.pos.x, ex.pos.z, ex.state === 'VENT_PATROL');
    }
    return out;
  }

  private computeTrackerBlip(): TrackerBlip | null {
    const blips = this.computeTrackerBlips();
    if (blips.length === 0) return null;
    blips.sort((a, b) => a.distanceM - b.distanceM);
    return blips[0];
  }

  private canStandAt(x: number, z: number): boolean {
    let insideZone = false;
    const zones = this.currentSector.walkZones;
    for (let i = 0; i < zones.length; i++) {
      const zn = zones[i];
      if (x >= zn.minX && x <= zn.maxX && z >= zn.minZ && z <= zn.maxZ) {
        insideZone = true;
        break;
      }
    }
    if (!insideZone) return false;
    const r = 0.42;
    const cols = this.currentSector.colliders;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        return false;
      }
    }
    // Sealed Safe Room blast doors physically enclose all 4 sides!
    const sds = this.currentSector.safeDoors;
    for (let i = 0; i < sds.length; i++) {
      const sd = sds[i];
      if (!sd.open && sd.openAmount < 0.65) {
        if (Math.abs(x - sd.x) < 0.6 && Math.abs(z - sd.z) < 2.6) {
          return false;
        }
      }
    }
    return true;
  }

  /** Checks outer room/corridor walls & closed safe doors ONLY (ignores low furniture for smooth camera!) */
  private isInsideWalkZone(x: number, z: number): boolean {
    const zones = this.currentSector.walkZones;
    let inside = false;
    for (let i = 0; i < zones.length; i++) {
      const zn = zones[i];
      if (x >= zn.minX - 0.15 && x <= zn.maxX + 0.15 && z >= zn.minZ - 0.15 && z <= zn.maxZ + 0.15) {
        inside = true;
        break;
      }
    }
    if (!inside) return false;
    const sds = this.currentSector.safeDoors;
    for (let i = 0; i < sds.length; i++) {
      const sd = sds[i];
      if (!sd.open && sd.openAmount < 0.65) {
        if (Math.abs(x - sd.x) < 0.52 && Math.abs(z - sd.z) < 2.5) {
          return false;
        }
      }
    }
    return true;
  }

  private isPlayerInSafeRoom(): boolean {
    const x = this.playerPos.x;
    const z = this.playerPos.z;
    const sds = this.currentSector.safeDoors;
    for (let i = 0; i < sds.length; i++) {
      const sd = sds[i];
      if (!sd.open && x >= sd.bounds.minX && x <= sd.bounds.maxX && z >= sd.bounds.minZ && z <= sd.bounds.maxZ) {
        return true;
      }
    }
    return false;
  }

  private getCurrentRoomName(): string {
    const x = this.playerPos.x;
    const z = this.playerPos.z;
    const zones = this.currentSector.walkZones;
    for (let i = zones.length - 1; i >= 0; i--) {
      const zn = zones[i];
      if (x >= zn.minX && x <= zn.maxX && z >= zn.minZ && z <= zn.maxZ) {
        return zn.name;
      }
    }
    return 'Main Corridor';
  }

  private emitHud(force: boolean): void {
    if (!force && this.elapsed - this.lastHudEmit < 0.12) return;
    this.lastHudEmit = this.elapsed;
    const alienDistM = Math.round(Math.hypot(this.alienPos.x - this.playerPos.x, this.alienPos.z - this.playerPos.z));
    const obj = this.computeObjective();
    const inSafe = this.isPlayerInSafeRoom();
    const alertActive =
      this.phase === 'PLAYING' &&
      this.monstersActive &&
      !inSafe &&
      (this.alienState === 'HUNTING' || alienDistM < 17);
    const blips = this.computeTrackerBlips();
    blips.sort((a, b) => a.distanceM - b.distanceM);
    const nearestBlip = blips[0] ?? null;
    this.onSnapshot({
      phase: this.phase,
      cameraMode: this.cameraMode,
      sectorName: this.currentSector.sector.name,
      sectorSubtitle: this.currentSector.sector.subtitle,
      shipKm: Number(this.getShipKm().toFixed(2)),
      shipLengthKm: SHIP_LENGTH_KM,
      hullDeckLabel: `Deck ${this.sectorIndex + 1} · ${this.currentSector.sector.name}`,
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      oxygen: Math.round(this.oxygen),
      battery: Math.round(this.battery),
      fuel: Math.round(this.fuel),
      flares: this.flares,
      medkits: this.medkits,
      codesCollected: this.collectedCodes.size,
      codesTotal: SECTORS.length,
      crouching: this.crouching,
      sprinting: this.sprinting,
      hiding: this.hiding,
      flashlightOn: this.flashlightOn,
      trackerOpen: this.trackerOpen,
      alienState: this.alienState,
      alienDistM,
      trackerBlip: nearestBlip,
      trackerBlips: blips,
      interactPrompt: this.getInteractPrompt(),
      transitOpen: this.transitOpen,
      transitStations: SECTORS.map((s) => ({
        label: s.name,
        km: s.startKm,
        unlocked: true,
      })),
      noiseLevel: Math.round(this.noiseLevel),
      heartRateBpm: this.heartRateBpm,
      damageFlash: this.damageFlash,
      muted: this.audio.isMuted(),
      noticeText: this.noticeText,
      noticeTone: this.noticeTone,
      elapsedSec: Math.floor(this.playTime),
      objectiveText: obj.text,
      objectiveDistM: obj.distM,
      alertActive,
      currentRoom: this.getCurrentRoomName(),
      roomCount: this.currentSector.minimapRooms.length,
      minimapRooms: this.currentSector.minimapRooms,
      playerMapX: this.playerPos.x,
      playerMapZ: this.playerPos.z,
      playerYaw: this.yaw,
      sectorLengthM: this.currentSector.lengthM,
      inSafeRoom: inSafe,
      volume: this.audio.getVolume(),
      stage: this.currentStage,
      totalStages: TOTAL_STAGES,
      unlockedStage: this.unlockedStage,
      alienCount: this.stageConfig.alienCount,
      alienSpeciesName: this.stageConfig.species.name,
      alienSpeciesTag: `T${this.stageConfig.species.tier} · LV ${this.stageConfig.species.minStage}-${this.stageConfig.species.maxStage}`,
      alienTier: this.stageConfig.species.tier,
      alienAccentHex: this.stageConfig.species.accentHex,
      stagesOpen: this.stagesOpen,
      graphicsQuality: this.graphicsQuality,
      touchSensitivity: this.touchSensitivity,
      weapon: this.weapon,
      rpgAmmo: this.rpgAmmo,
      pistolAmmo: this.pistolAmmo,
      hasTorch: this.hasTorch,
      hasPistol: this.hasPistol,
      monstersActive: this.monstersActive,
      hasSave: Boolean(this.savedSummary),
      savedStage: this.savedSummary?.stage ?? 1,
      savedRoom: this.savedSummary?.currentRoom ?? 'Control Room',
      savedHp: this.savedSummary?.hp ?? 100,
      savedAt: this.savedSummary?.savedAt ?? null,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('mousemove', this.boundMouseMove);
    this.renderer.domElement.removeEventListener('mousedown', this.boundMouseDown);
    window.removeEventListener('mouseup', this.boundMouseUp);
    document.removeEventListener('pointerlockchange', this.boundPointerLock);
    window.removeEventListener('pagehide', this.boundPageHide);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);
    this.resizeObs.disconnect();
    this.currentSector?.dispose();
    this.storySet?.dispose();
    this.flamerRig?.dispose();
    this.rpgRig?.dispose();
    this.pistolRig?.dispose();
    for (const p of this.flameParticles) p.mat.dispose();
    for (const sw of this.activeShockwaves) sw.mat.dispose();
    this.scorchGeo.dispose();
    this.scorchMat.dispose();
    this.debrisGeo.dispose();
    this.debrisMat.dispose();
    for (const fp of this.activeFires) fp.mat.dispose();
    this.shockGeo.dispose();
    this.rocketBodyGeo.dispose();
    this.rocketNoseGeo.dispose();
    this.rocketTailGeo.dispose();
    this.rocketMat.dispose();
    this.rocketGlowMat.dispose();
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.emberMat.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
