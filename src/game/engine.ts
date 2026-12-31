import * as THREE from 'three';
import {
  ANIME_POWERS,
  buildAntiMagicSlash,
  buildDevilWingsRig,
  buildGear5ThunderSlam,
  buildHollowPurpleSphere,
  buildKamehamehaBeam,
  buildMalevolentShrine,
  buildShadowClone,
  buildShadowSoldier,
  buildShockRing,
  type ActiveBeamVfx,
  type ActiveGear5Slam,
  type ActivePurpleOrb,
  type ActiveShockRing,
  type ActiveShrineDomain,
  type ActiveSlashWave,
  type AnimeAllyActor,
  type DevilWingsRig,
} from './animePowers';
import {
  buildDoomRig,
  buildHulkRig,
  buildIronManRig,
  buildLightningBolt,
  buildMjolnirRig,
  buildSiphonLine,
  type DoomRig,
  type HulkRig,
  type IronManRig,
  type LightningBoltVfx,
  type MjolnirRig,
  type SiphonLineVfx,
} from './marvelPowers';
import {
  HERO_ATTACKS,
  HERO_KITS,
  ZOMBIE_ARCHETYPES,
  type HeroAttackDef,
  type HeroKitId,
  type ZombieFeature,
} from './heroCatalog';
import {
  applyAvatarAppearance,
  buildPlayerAvatar,
  updateAvatarGait,
  type PlayerAvatarRig,
} from './playerAvatar';
import {
  buildGrandHorrorCastle,
  type GrandHorrorCastle,
} from './horrorCastle';
import { VillageAudio } from './audio';
import {
  COLOR_GRADE_PRESETS,
  DEFAULT_REALISM_TOGGLES,
  PlanarReflectionPool,
  VolumetricFogSystem,
  WorldParticleSystem,
  createPostProcessingPipeline,
  createProceduralHDRI,
  type PostProcessingRig,
  type RealismToggles,
} from './graphicsFX';
import {
  buildAmmoCrate,
  buildBeaconPillar,
  buildCottage,
  buildExplosiveBarrel,
  buildGoldChest,
  buildHerbMesh,
  buildLanternPost,
  buildMerchantStall,
  buildPartnerActor,
  buildPineTree,
  buildSafeZoneWall,
  buildWeaponViewmodel,
  buildZombieActor,
  type PartnerActor,
  type ZombieActor,
} from './models';
import {
  BOSS_TIERS,
  VEHICLE_SPECS,
  buildCarModel,
  buildOpenCastle,
  buildStreetLamp,
  buildSuperBossActor,
  type CarActor,
  type SquadMember,
  type SuperBossActor,
} from './openWorldModels';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import type {
  AnimePowerId,
  BossTier,
  ColliderBox,
  ColorGradePreset,
  GameHudSnapshot,
  GamePhase,
  GraphicsQuality,
  HeroMode,
  HudNotification,
  ObjectiveKind,
  RadarPoint,
  TargetEnemyInfo,
  VehicleKind,
  WeaponId,
  ZombieKind,
} from './types';

const STORAGE_BEST_KEY = 'ashen_openworld_best_v1';
const STORAGE_QUALITY_KEY = 'ashen_village_quality_v1';
const PLAYER_STAND_HEIGHT = 1.72;
const PLAYER_CROUCH_HEIGHT = 1.08;
const PLAYER_RADIUS = 0.62;

// Infinite Open-World Grid Constants
const CHUNK_SIZE = 72;
const LOAD_RADIUS = 2; // 5x5 chunks streamed around player (360m x 360m live!)
const UNLOAD_RADIUS = 3;
const ROAD_EVERY = 2; // Highway road every 2 chunks (144m grid)
const ROAD_WIDTH = 11.2;
const SAFE_RADIUS = 16.5;
const MAX_ACTIVE_ZOMBIES = 38;

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function makeChunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

// Deterministic seeded PRNG per chunk so infinite world stays consistent on revisit
function createChunkRng(cx: number, cz: number): () => number {
  let seed = Math.imul(cx, 374761393) + Math.imul(cz, 668265263) + 1442695041;
  seed = (seed ^ (seed >>> 13)) >>> 0;
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface HouseEntry {
  chunkKey: string;
  doorPivot: THREE.Group;
  doorOpen: boolean;
  doorAngle: number;
  doorCollider: ChunkCollider;
  doorWorldX: number;
  doorWorldZ: number;
  closetWorldX: number;
  closetWorldZ: number;
  closetFacingYaw: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface ChunkCollider extends ColliderBox {
  chunkKey: string;
  active: boolean;
}

interface PickupItem {
  chunkKey: string;
  kind: 'herb' | 'ammo' | 'chest';
  x: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
  big?: boolean;
}

interface BarrelItem {
  chunkKey: string;
  x: number;
  z: number;
  mesh: THREE.Group;
  exploded: boolean;
  hp: number;
}

interface SafeZoneEntry {
  chunkKey: string;
  cx: number;
  cz: number;
  x: number;
  z: number;
  radius: number;
  shopX: number;
  shopZ: number;
}

interface CastleEntry {
  chunkKey: string;
  x: number;
  z: number;
  tier: BossTier;
  bossDefeated: boolean;
}

interface LoadedChunk {
  key: string;
  cx: number;
  cz: number;
  group: THREE.Group;
  kind: 'spawn' | 'safe' | 'castle' | 'village' | 'road';
  castle?: CastleEntry;
  safe?: SafeZoneEntry;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface AcidProjectile {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  damage: number;
}

interface TracerBeam {
  line: THREE.Line;
  life: number;
}

export interface WeaponSpec {
  id: WeaponId;
  label: string;
  damage: number;
  magSize: number;
  reloadTime: number;
  fireDelay: number;
  pellets: number;
  spread: number;
  range: number;
  adsFov: number;
  auto: boolean;
  cost: number;
  ammoCost: number;
  ammoPack: number;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  pistol: {
    id: 'pistol',
    label: 'M1911 Pistol',
    damage: 68,
    magSize: 12,
    reloadTime: 0.95,
    fireDelay: 0.2,
    pellets: 1,
    spread: 0.007,
    range: 80,
    adsFov: 52,
    auto: false,
    cost: 0,
    ammoCost: 120,
    ammoPack: 30,
  },
  shotgun: {
    id: 'shotgun',
    label: 'Combat Shotgun',
    damage: 48,
    magSize: 6,
    reloadTime: 1.4,
    fireDelay: 0.58,
    pellets: 6,
    spread: 0.065,
    range: 42,
    adsFov: 56,
    auto: false,
    cost: 550,
    ammoCost: 210,
    ammoPack: 16,
  },
  smg: {
    id: 'smg',
    label: 'MP5 SMG',
    damage: 46,
    magSize: 30,
    reloadTime: 1.25,
    fireDelay: 0.088,
    pellets: 1,
    spread: 0.02,
    range: 70,
    adsFov: 50,
    auto: true,
    cost: 850,
    ammoCost: 220,
    ammoPack: 75,
  },
  rifle: {
    id: 'rifle',
    label: 'Hunting Rifle',
    damage: 265,
    magSize: 5,
    reloadTime: 1.45,
    fireDelay: 0.78,
    pellets: 1,
    spread: 0.0018,
    range: 145,
    adsFov: 28,
    auto: false,
    cost: 1200,
    ammoCost: 280,
    ammoPack: 18,
  },
};

export type ShopItemId =
  | 'shotgun'
  | 'smg'
  | 'rifle'
  | 'ammo_pistol'
  | 'ammo_shotgun'
  | 'ammo_smg'
  | 'ammo_rifle'
  | 'herb'
  | 'upgrade_damage'
  | 'upgrade_armor';

function readBestScore(): number {
  try {
    const val = window.localStorage.getItem(STORAGE_BEST_KEY);
    const n = val ? parseInt(val, 10) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function writeBestScore(score: number): void {
  try {
    window.localStorage.setItem(STORAGE_BEST_KEY, String(Math.floor(score)));
  } catch {
    // ignore
  }
}

function readQuality(): GraphicsQuality {
  try {
    const val = window.localStorage.getItem(STORAGE_QUALITY_KEY);
    if (val === 'high' || val === 'balanced' || val === 'lite') return val;
  } catch {
    // ignore
  }
  const isTouch =
    typeof window !== 'undefined' &&
    window.matchMedia('(pointer: coarse)').matches;
  return isTouch ? 'balanced' : 'high';
}

function writeQuality(q: GraphicsQuality): void {
  try {
    window.localStorage.setItem(STORAGE_QUALITY_KEY, q);
  } catch {
    // ignore
  }
}

function detectSoftwareGl(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function disposeGroupResources(group: THREE.Object3D, skipMaterials?: Set<THREE.Material>): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && (!skipMaterials || !skipMaterials.has(m))) m.dispose();
      }
    }
  });
}

function isSuperBoss(z: ZombieActor): z is SuperBossActor {
  return z.kind === 'boss' && 'bossTier' in z;
}

export class AshenVillageEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: GameHudSnapshot) => void;
  public audio = new VillageAudio();

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextures;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private lastHudEmit = 0;

  // Dynamic infinite world tracking objects
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private fillLight!: THREE.DirectionalLight;
  private skyDome!: THREE.Mesh;
  private sunDisc!: THREE.Mesh;
  private sunHalo!: THREE.Sprite;
  private groundMesh!: THREE.Mesh;
  private particleFX!: WorldParticleSystem;
  private volumetricFog!: VolumetricFogSystem;
  private planarReflect!: PlanarReflectionPool;
  private postFX: PostProcessingRig | null = null;
  private colorGrade: ColorGradePreset = 'horror';
  private timeMode: 'horror_night' | 'day' = 'horror_night';
  private horrorCastle!: GrandHorrorCastle;
  private castleFootY = 0;
  private zombieGrowlTimer = 2.8;
  private flashlightCone!: THREE.Mesh;

  // Shared road geometries/materials (never disposed on chunk unload!)
  private roadMat!: THREE.MeshStandardMaterial;
  private roadInterMat!: THREE.MeshStandardMaterial;
  private curbMat!: THREE.MeshStandardMaterial;

  // Streamed chunk state
  private chunks = new Map<string, LoadedChunk>();
  private colliders: ChunkCollider[] = [];
  private houses: HouseEntry[] = [];
  private pickups: PickupItem[] = [];
  private barrels: BarrelItem[] = [];
  private safeZones: SafeZoneEntry[] = [];
  private cars: CarActor[] = [];
  private defeatedCastleKeys = new Set<string>();
  private collectedPickupKeys = new Set<string>();
  private nextCarId = 1;

  // Player rig & FX
  private weaponModel!: ReturnType<typeof buildWeaponViewmodel>;
  private partner!: PartnerActor;
  private squad: SquadMember[] = [];
  private decoyCooldown = 0;
  private hiding = false;
  private hideReturnPos = new THREE.Vector3();
  private hideHouse: HouseEntry | null = null;
  private jumpVelY = 0;
  private jumpOffsetY = 0;
  private drawAnim = 0;
  private flashlight!: THREE.SpotLight;
  private muzzleLight!: THREE.PointLight;
  private raycaster = new THREE.Raycaster();

  private zombies: ZombieActor[] = [];
  private particles: BurstParticle[] = [];
  private projectiles: AcidProjectile[] = [];
  private tracers: TracerBeam[] = [];
  private nextZombieId = 1;
  private zombieSpawnTimer = 0.8;
  private particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  private acidGeo = new THREE.SphereGeometry(0.28, 8, 8);
  private acidMat = new THREE.MeshBasicMaterial({ color: 0x5eff3b });

  // Game State
  private phase: GamePhase = 'TITLE_MENU';
  private quality: GraphicsQuality = readQuality();
  private playerPos = new THREE.Vector3(0, PLAYER_STAND_HEIGHT, 10);
  private currentEyeY = PLAYER_STAND_HEIGHT;
  private yaw = 0;
  private pitch = 0;
  private hp = 120;
  private maxHp = 120;
  private stamina = 100;
  private maxStamina = 100;
  private herbs = 3;
  private lei = 500;
  private damageLevel = 1;
  private armorLevel = 1;

  // Vehicle driving state
  private activeCar: CarActor | null = null;
  private driveThrottle = 0;
  private driveSteer = 0;
  private driveBoost = false;
  private camPosSmooth = new THREE.Vector3(0, 4, 18);
  private camLookSmooth = new THREE.Vector3(0, 1.5, 10);

  // Strictly LIMITED Ammo!
  private weapon: WeaponId = 'pistol';
  private ownedWeapons: Set<WeaponId> = new Set(['pistol']);
  private ammoInMag: Record<WeaponId, number> = { pistol: 12, shotgun: 0, smg: 0, rifle: 0 };
  private reserveAmmo: Record<WeaponId, number> = { pistol: 48, shotgun: 0, smg: 0, rifle: 0 };
  private reloading = false;
  private reloadTimer = 0;
  private adsActive = false;
  private adsLerp = 0;
  private crouching = false;
  private sprinting = false;
  private fireCooldown = 0;
  private knifeTimer = 0;
  private muzzleTimer = 0;
  private recoil = 0;
  private bobTime = 0;
  private stepTimer = 0;
  private flashlightOn = true; // Working horror torch ON by default!
  private shakeTime = 0;
  private shakeMag = 0;

  private kills = 0;
  private partnerKills = 0;
  private headshots = 0;
  private bossesDefeated = 0;
  private score = 0;
  private bestScore = readBestScore();
  private playTime = 0;
  private damageFlash = 0;
  private hitMarker = 0;
  private hitMarkerHeadshot = false;
  private targetEnemy: TargetEnemyInfo | null = null;
  private targetEnemyTimer = 0;
  private notification: HudNotification | null = null;
  private notifyTimer = 0;

  // Anime Superpowers State
  private animeCooldowns: Record<AnimePowerId, number> = {
    clones: 0,
    arise: 0,
    devil: 0,
    kamehameha: 0,
    shrine: 0,
    purple: 0,
    gear5: 0,
  };
  private animeAllies: AnimeAllyActor[] = [];
  private devilRig!: DevilWingsRig;
  private devilActive = false;
  private devilTimer = 0;
  private devilHeightY = PLAYER_STAND_HEIGHT;
  private flyVerticalInput = 0;
  private activeBeams: ActiveBeamVfx[] = [];
  private activePurpleOrbs: ActivePurpleOrb[] = [];
  private activeSlashes: ActiveSlashWave[] = [];
  private activeShrines: ActiveShrineDomain[] = [];
  private activeGear5Slams: ActiveGear5Slam[] = [];
  private activeShockRings: ActiveShockRing[] = [];
  private animeFlashColor: string | null = null;
  private animeFlashAlpha = 0;
  private slashCooldown = 0;

  // Marvel Avengers / Thor / Iron Man / Hulk / Doctor Doom State
  private heroMode: HeroMode = 'ironman';
  private heroTimer = 9999;
  private selectedHeroKit: HeroKitId = 'ironman';
  private selectedAttackIndex = 0;
  private transformHero: HeroKitId | null = null;
  private transformTimer = 0;
  private transformDuration = 2.0;
  private transformGroup: THREE.Group | null = null;
  private transformPieces: Array<{
    mesh: THREE.Object3D;
    start: THREE.Vector3;
    end: THREE.Vector3;
    rotSpeed: number;
  }> = [];
  private transformRings: THREE.Mesh[] = [];
  private transformPillar: THREE.Mesh | null = null;
  private mjolnirRig!: MjolnirRig;
  private ironManRig!: IronManRig;
  private hulkRig!: HulkRig;
  private doomRig!: DoomRig;
  private mjolnirCooldown = 0;
  private mjolnirSwingTimer = 0;
  private siphonCooldown = 0;
  private hulkCapsules = 99;
  private powersAbsorbed = 0;
  private doomPowerPct = 100;
  private doomAttackIndex = 0;
  private heroAttackCooldown = 0;
  private heroPunchTimer = 0;
  private heroPunchSide = 1;
  private lightningBolts: LightningBoltVfx[] = [];
  private siphonLines: SiphonLineVfx[] = [];
  private cameraMode: 'tpp' | 'fpp' = 'tpp'; // Default TPP so player always sees their full hero!
  private playerAvatar!: PlayerAvatarRig;
  private realism: RealismToggles = { ...DEFAULT_REALISM_TOGGLES };
  private hdriEnvMap: THREE.Texture | null = null;
  private prevCamYaw = 0;
  private prevCamPitch = 0;
  private motionVelX = 0;
  private motionVelY = 0;
  private motionRadial = 0;
  private notifySeq = 1;

  // Input
  private keys = new Set<string>();
  private pointerLocked = false;
  private draggingLook = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private fireHeld = false;
  private resizeObs: ResizeObserver;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundWheel: (e: WheelEvent) => void;
  private boundPointerLockChange: () => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundMouseDown: (e: MouseEvent) => void;
  private boundMouseUp: () => void;
  private boundContextLost: (e: Event) => void;

  constructor(container: HTMLElement, onSnapshot: (snap: GameHudSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.isSoftwareGl = detectSoftwareGl();

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    const dprCap = this.quality === 'high' ? 2 : this.quality === 'balanced' ? 1.5 : 1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, dprCap));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.quality !== 'lite';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.cursor = 'crosshair';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const grade = COLOR_GRADE_PRESETS[this.colorGrade];
    this.scene.background = new THREE.Color(grade.fogColor);
    this.scene.fog = new THREE.FogExp2(grade.fogColor, grade.fogDensity);

    // Real Floating-Point Procedural HDRI Sky Lighting (crisp golden sun reflections on cars & guns!)
    this.hdriEnvMap = createProceduralHDRI(this.renderer);
    this.scene.environment = this.hdriEnvMap;
    this.scene.environmentIntensity = 1.15;

    this.camera = new THREE.PerspectiveCamera(72, width / height, 0.1, 320);
    this.scene.add(this.camera);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.asphaltRoad,
      roughnessMap: this.textures.asphaltRoughness,
      roughness: 0.92,
      metalness: 0.08,
    });
    this.roadInterMat = new THREE.MeshStandardMaterial({
      color: 0x2d3035,
      roughness: 0.9,
      metalness: 0.08,
    });
    this.curbMat = new THREE.MeshStandardMaterial({
      color: 0x727875,
      roughness: 0.92,
    });

    this.setupLighting();
    this.buildSkyAndInfiniteGround();

    // 4-Layer Particle System (pollen, falling forest leaves, tire dust/sparks)
    this.particleFX = new WorldParticleSystem();
    this.scene.add(this.particleFX.group);
    this.scene.add(this.particleFX.dustPoints);

    // Volumetric Fog & Sun God-Rays (light shafts + low ground mist)
    this.volumetricFog = new VolumetricFogSystem();
    this.volumetricFog.setPreset(this.colorGrade);
    this.scene.add(this.volumetricFog.group);

    // Real-Time Planar Reflections (wet mirror puddles near intersections)
    this.planarReflect = new PlanarReflectionPool(this.isSoftwareGl, this.quality);
    this.scene.add(this.planarReflect.group);

    // EffectComposer Post-Processing: Subtle Bloom + Filmic Color Grading (bypassed on software WebGL)
    if (!this.isSoftwareGl) {
      this.postFX = createPostProcessingPipeline(
        this.renderer,
        this.scene,
        this.camera,
        width,
        height,
        this.colorGrade,
      );
    }

    this.setupPlayerRig();
    this.buildGrandCastleLandmark();
    this.spawnStarterCars();
    this.updateChunkStreaming(true);
    this.applyAtmosphereLighting(false, false);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.boundKeyDown = this.onKeyDown.bind(this);
    this.boundKeyUp = this.onKeyUp.bind(this);
    this.boundWheel = this.onWheel.bind(this);
    this.boundPointerLockChange = this.onPointerLockChange.bind(this);
    this.boundMouseMove = this.onMouseMove.bind(this);
    this.boundMouseDown = this.onMouseDown.bind(this);
    this.boundMouseUp = this.onMouseUp.bind(this);
    this.boundContextLost = (e: Event) => e.preventDefault();

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('wheel', this.boundWheel, { passive: true });
    document.addEventListener('pointerlockchange', this.boundPointerLockChange);
    window.addEventListener('mousemove', this.boundMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mouseup', this.boundMouseUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);

    this.resizeObs = new ResizeObserver(() => this.handleResize());
    this.resizeObs.observe(container);

    this.emitHud(true);
    this.startLoop();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0x4b638f, 0x1a1d24, 0.52);
    this.scene.add(hemi);
    this.hemiLight = hemi;

    const sun = new THREE.DirectionalLight(0x9fb8e8, 0.95);
    sun.position.set(55, 88, 48);
    if (!this.isSoftwareGl) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.left = -85;
      sun.shadow.camera.right = 85;
      sun.shadow.camera.top = 85;
      sun.shadow.camera.bottom = -85;
      sun.shadow.camera.near = 10;
      sun.shadow.camera.far = 220;
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.04;
    }
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sunLight = sun;

    const fill = new THREE.DirectionalLight(0x4f6c9a, 0.28);
    fill.position.set(-40, 28, -80);
    this.scene.add(fill);
    this.fillLight = fill;
  }

  private buildGrandCastleLandmark(): void {
    // Massive 3-floor 120-room fully enclosed Horror Castle straight ahead from spawn!
    this.horrorCastle = buildGrandHorrorCastle(this.textures, 0, -68);
    this.scene.add(this.horrorCastle.group);

    // Place rich loot crates/chests inside armory, vault & sanctum rooms across all 3 floors
    for (let i = 0; i < this.horrorCastle.lootPositions.length; i++) {
      const lp = this.horrorCastle.lootPositions[i];
      const kind: PickupItem['kind'] = i % 3 === 0 ? 'chest' : i % 3 === 1 ? 'ammo' : 'herb';
      const mesh =
        kind === 'herb'
          ? buildHerbMesh()
          : kind === 'chest'
            ? buildGoldChest()
            : buildAmmoCrate();
      mesh.position.set(lp.x, lp.y, lp.z);
      mesh.scale.setScalar(1.22);
      const pid = `horror_castle_loot_${i}`;
      mesh.userData.pickupId = pid;
      this.scene.add(mesh);
      this.pickups.push({ chunkKey: 'horror_castle', kind, x: lp.x, z: lp.z, mesh, collected: false, big: true });
    }

    // Spawn patrolling horror zombies across all 3 floors of the 120-room castle!
    const kinds: ZombieKind[] = ['shambler', 'runner', 'brute', 'spitter'];
    for (let i = 0; i < Math.min(18, this.horrorCastle.patrolSpawns.length); i++) {
      const sp = this.horrorCastle.patrolSpawns[i];
      const k = kinds[i % kinds.length];
      const z = buildZombieActor(this.nextZombieId++, k, sp.x, sp.z);
      z.group.position.y = sp.y + 0.14;
      const arch = ZOMBIE_ARCHETYPES[i % ZOMBIE_ARCHETYPES.length];
      z.hp = arch.hp;
      z.maxHp = arch.hp;
      z.speed = arch.speed;
      z.damage = arch.damage;
      z.displayName = `Lv.${arch.level} ${arch.name}`;
      z.bodyMat.color.setHex(arch.outfitColor);
      z.bodyMat.emissive.setHex(arch.accentColor);
      z.bodyMat.emissiveIntensity = 0.22;
      this.attachZombieFeature(z.group, arch.feature, arch.accentColor);
      this.scene.add(z.group);
      this.zombies.push(z);
    }

    // Grand Floor 3 Boss Sanctum encounter!
    const bs = this.horrorCastle.bossSpawnPos;
    const boss = buildSuperBossActor(this.nextZombieId++, 3, bs.x, bs.z);
    boss.group.position.y = bs.y + 0.16;
    boss.group.scale.setScalar(0.88);
    boss.displayName = `Sanctum Warden · ${BOSS_TIERS[3].name}`;
    this.scene.add(boss.group);
    this.zombies.push(boss);
  }

  public toggleTimeMode(): void {
    this.timeMode = this.timeMode === 'horror_night' ? 'day' : 'horror_night';
    if (this.timeMode === 'horror_night' && !this.flashlightOn) {
      this.flashlightOn = true;
    }
    this.audio.flashlightClick();
    this.pushNotify(
      this.timeMode === 'horror_night' ? 'Horror Night / Dusk · टॉर्च ऑन!' : 'Daylight Mode · दिन की रोशनी!',
      this.timeMode === 'horror_night' ? 'danger' : 'gold',
    );
    this.emitHud(true);
  }

  private applyAtmosphereLighting(inCastle: boolean, inHouse: boolean): void {
    const isNight = this.timeMode === 'horror_night';
    const fog = this.scene.fog as THREE.FogExp2 | null;
    if (inCastle) {
      // Deep chilling darkness inside the 120-room enclosed castle!
      this.scene.background = new THREE.Color(0x05070c);
      if (fog) {
        fog.color.setHex(0x06080e);
        fog.density = 0.042;
      }
      this.hemiLight.color.setHex(0x2d3b54);
      this.hemiLight.groundColor.setHex(0x0e0c0b);
      this.hemiLight.intensity = 0.24;
      this.sunLight.intensity = 0.08;
      this.fillLight.intensity = 0.08;
      this.scene.environmentIntensity = 0.14;
      this.sunDisc.visible = false;
      this.sunHalo.visible = false;
    } else if (inHouse) {
      this.scene.background = new THREE.Color(isNight ? 0x0b101a : 0x6f8ca8);
      if (fog) {
        fog.color.setHex(isNight ? 0x0f1522 : 0x7c9ab4);
        fog.density = isNight ? 0.024 : 0.008;
      }
      this.hemiLight.intensity = isNight ? 0.42 : 0.85;
      this.sunLight.intensity = isNight ? 0.25 : 1.1;
      this.fillLight.intensity = 0.2;
      this.scene.environmentIntensity = isNight ? 0.35 : 0.72;
    } else if (isNight) {
      // Moody Dusk / Horror Night outdoors!
      this.scene.background = new THREE.Color(0x0d1526);
      if (fog) {
        fog.color.setHex(0x111a2c);
        fog.density = 0.0125;
      }
      this.hemiLight.color.setHex(0x526b99);
      this.hemiLight.groundColor.setHex(0x181c22);
      this.hemiLight.intensity = 0.52;
      this.sunLight.color.setHex(0x9fb8e8);
      this.sunLight.intensity = 0.88;
      this.fillLight.intensity = 0.26;
      this.scene.environmentIntensity = 0.42;
      this.sunDisc.visible = true;
      (this.sunDisc.material as THREE.MeshBasicMaterial).color.setHex(0xcce0ff);
      this.sunHalo.visible = true;
      (this.sunHalo.material as THREE.SpriteMaterial).color.setHex(0x6488c4);
      (this.sunHalo.material as THREE.SpriteMaterial).opacity = 0.28;
    } else {
      // Bright Daylight Forest!
      this.scene.background = new THREE.Color(0x88b2d6);
      if (fog) {
        fog.color.setHex(0x9fc2de);
        fog.density = 0.0042;
      }
      this.hemiLight.color.setHex(0xdcedff);
      this.hemiLight.groundColor.setHex(0x435b32);
      this.hemiLight.intensity = 1.2;
      this.sunLight.color.setHex(0xfff2cf);
      this.sunLight.intensity = 2.2;
      this.fillLight.intensity = 0.5;
      this.scene.environmentIntensity = 1.15;
      this.sunDisc.visible = true;
      (this.sunDisc.material as THREE.MeshBasicMaterial).color.setHex(0xfff8dc);
      this.sunHalo.visible = true;
      (this.sunHalo.material as THREE.SpriteMaterial).color.setHex(0xffe299);
      (this.sunHalo.material as THREE.SpriteMaterial).opacity = 0.45;
    }
  }

  private buildSkyAndInfiniteGround(): void {
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(270, 24, 16),
      new THREE.MeshBasicMaterial({ map: this.textures.skyDome, side: THREE.BackSide, fog: false }),
    );
    this.scene.add(this.skyDome);

    this.sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(12, 24),
      new THREE.MeshBasicMaterial({ color: 0xfff8dc, fog: false }),
    );
    this.sunDisc.position.set(95, 110, -155);
    this.scene.add(this.sunDisc);

    this.sunHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.softGlow,
        color: 0xffe299,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        fog: false,
      }),
    );
    this.sunHalo.scale.set(42, 42, 1);
    this.scene.add(this.sunHalo);

    // Infinite sliding forest terrain plane (textures offset smoothly by world coords!)
    this.textures.snowGround.repeat.set(48, 48);
    this.textures.snowBump.repeat.set(48, 48);
    this.textures.snowNormal.repeat.set(48, 48);
    this.textures.snowRoughness.repeat.set(48, 48);
    const groundGeo = new THREE.PlaneGeometry(520, 520);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.snowGround,
      normalMap: this.textures.snowNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: this.textures.snowRoughness,
      roughness: 0.96,
      metalness: 0.02,
    });
    this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);
  }

  private setupPlayerRig(): void {
    this.weaponModel = buildWeaponViewmodel();
    this.camera.add(this.weaponModel.root);
    this.syncWeaponVisibility();

    // Upgraded focused Horror Flashlight with soft Volumetric Beam Cone!
    this.flashlight = new THREE.SpotLight(0xfff3d4, 5.2, 52, 0.48, 0.58, 1.1);
    this.flashlight.position.set(0.24, -0.18, -0.2);
    const flTarget = new THREE.Object3D();
    flTarget.position.set(0, -0.08, -14);
    this.camera.add(flTarget);
    this.flashlight.target = flTarget;
    this.camera.add(this.flashlight);

    const coneGeo = new THREE.ConeGeometry(2.6, 13.5, 16, 1, true);
    coneGeo.translate(0, -6.75, 0);
    coneGeo.rotateX(Math.PI / 2);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xfff0c8,
      transparent: true,
      opacity: 0.065,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.flashlightCone = new THREE.Mesh(coneGeo, coneMat);
    this.flashlightCone.position.set(0.26, -0.22, -0.6);
    this.camera.add(this.flashlightCone);

    this.muzzleLight = new THREE.PointLight(0xffb454, 0, 14, 1.6);
    this.muzzleLight.position.set(0.2, -0.14, -0.8);
    this.camera.add(this.muzzleLight);

    // SOLO MODE: No AI teammates — only the player wields all supreme hero powers!
    this.partner = buildPartnerActor();
    this.partner.group.visible = false;
    this.scene.add(this.partner.group);
    this.squad = [];

    // Asta Devil Union Wings Rig attached to player camera
    this.devilRig = buildDevilWingsRig();
    this.camera.add(this.devilRig.root);

    // Marvel Hero Rigs attached to player camera
    this.mjolnirRig = buildMjolnirRig();
    this.ironManRig = buildIronManRig();
    this.hulkRig = buildHulkRig();
    this.doomRig = buildDoomRig();
    this.camera.add(this.mjolnirRig.root, this.ironManRig.root, this.hulkRig.root, this.doomRig.root);

    // Transforming 3D Third-Person Player Avatar (Normal, Iron Man, Hulk, Dr. Doom, Devil Wings!)
    this.playerAvatar = buildPlayerAvatar();
    this.scene.add(this.playerAvatar.group);
    this.syncWeaponVisibility();
  }

  public toggleCameraMode(): void {
    this.cameraMode = this.cameraMode === 'tpp' ? 'fpp' : 'tpp';
    this.syncWeaponVisibility();
    this.pushNotify(
      this.cameraMode === 'tpp' ? '📷 TPP · थर्ड-पर्सन व्यू (आपका पूरा हीरो दिखेगा!)' : '📷 FPP · फर्स्ट-पर्सन व्यू',
      'neutral',
    );
    this.emitHud(true);
  }

  private syncWeaponVisibility(): void {
    const wm = this.weaponModel;
    const isTpp = this.cameraMode === 'tpp';
    const hideGuns = isTpp || this.devilActive || this.heroMode !== 'normal' || this.mjolnirSwingTimer > 0 || Boolean(this.activeCar) || this.hiding;
    wm.root.visible = !hideGuns;
    wm.pistol.visible = this.weapon === 'pistol';
    wm.shotgun.visible = this.weapon === 'shotgun';
    wm.smg.visible = this.weapon === 'smg';
    wm.rifle.visible = this.weapon === 'rifle';
    wm.knife.visible = this.knifeTimer > 0;
    if (this.ironManRig) this.ironManRig.root.visible = !isTpp && this.heroMode === 'ironman' && !this.activeCar;
    if (this.hulkRig) this.hulkRig.root.visible = !isTpp && this.heroMode === 'hulk' && !this.activeCar;
    if (this.doomRig) this.doomRig.root.visible = !isTpp && this.heroMode === 'doom' && !this.activeCar;
    if (this.mjolnirRig) this.mjolnirRig.root.visible = !isTpp && (this.mjolnirSwingTimer > 0 || this.heroMode === 'thor') && !this.activeCar;
    if (this.devilRig) this.devilRig.root.visible = !isTpp && this.devilActive && !this.activeCar;
    if (this.playerAvatar) {
      this.playerAvatar.group.visible = isTpp && !this.activeCar && !this.hiding;
      applyAvatarAppearance(this.playerAvatar, this.heroMode, this.devilActive);
    }
  }

  private spawnStarterCars(): void {
    // 6 bulletproof vehicles right at spawn road: Lamborghinis + Off-Road Monster 4x4 + Hypercars!
    this.createCar('lamborghini', 0x84cc16, -3.5, 3, 0, 'static', true); // Neon Lime Lamborghini Aventador SVJ
    this.createCar('lamborghini', 0xf59e0b, 3.5, 2, 0, 'static', false); // Gold Lamborghini Aventador SVJ
    this.createCar('offroad', 0xdc2626, -3.6, -9, Math.PI, 'static', false); // Crimson Off-Road Monster 4x4
    this.createCar('hyper', 0x0284c7, 3.5, -10, Math.PI, 'static', false); // Electric Blue Apex Hypercar V12
    this.createCar('muscle', 0x7c3aed, -3.5, -20, Math.PI, 'static', false); // Violet GT V8 Interceptor
    this.createCar('suv', 0x3b4d36, 3.5, -21, Math.PI, 'static', false); // Armored Tactical SUV
  }

  private createCar(
    kind: VehicleKind,
    colorHex: number,
    x: number,
    z: number,
    yaw: number,
    chunkKey: string,
    attachLight = false,
  ): CarActor {
    const model = buildCarModel(kind, colorHex, attachLight);
    model.group.position.set(x, 0, z);
    model.group.rotation.y = yaw;
    this.scene.add(model.group);
    const car: CarActor = {
      id: this.nextCarId++,
      ...model,
      x,
      z,
      yaw,
      speed: 0,
      steerAngle: 0,
      boost: 100,
      ramCooldown: 0,
      chunkKey,
    };
    this.cars.push(car);
    return car;
  }

  // Determine exact deterministic boss tier for a castle chunk (10K, 20K, 30K, 40K, 50K!)
  private getCastleBossTier(cx: number, cz: number, rng: () => number): BossTier {
    if (cx === 1 && cz === -1) return 1; // 10,000 HP near spawn NE
    if (cx === -1 && cz === -1) return 2; // 20,000 HP NW
    if (cx === 1 && cz === 1) return 3; // 30,000 HP SE
    if (cx === -1 && cz === 1) return 4; // 40,000 HP SW
    if (cx === 3 && cz === -1) return 5; // 50,000 HP East
    const dist = Math.hypot(cx, cz);
    if (dist < 3.5) return (1 + Math.floor(rng() * 2)) as BossTier;
    if (dist < 6) return (2 + Math.floor(rng() * 3)) as BossTier;
    return (3 + Math.floor(rng() * 3)) as BossTier; // 30k-50k far out!
  }

  private getChunkKind(cx: number, cz: number, rng: () => number): LoadedChunk['kind'] {
    if (cx === 0 && cz === 0) return 'spawn';
    const hasNS = mod(cx, ROAD_EVERY) === 0;
    const hasEW = mod(cz, ROAD_EVERY) === 0;

    // Guaranteed Castles near spawn so all 5 boss tiers (10k-50k) are discoverable fast!
    if (
      (cx === 1 && cz === -1) ||
      (cx === -1 && cz === -1) ||
      (cx === 1 && cz === 1) ||
      (cx === -1 && cz === 1) ||
      (cx === 3 && cz === -1)
    ) {
      return 'castle';
    }

    // Multiple Safe Outposts along highway intersections across the infinite world!
    if (hasNS && hasEW) {
      if (rng() < 0.45) return 'safe';
      return 'road';
    }

    // Periodic infinite procedural Castles in non-road interior chunks
    if (!hasNS && !hasEW && rng() < 0.34) {
      return 'castle';
    }

    if (hasNS || hasEW) return 'road';
    return 'village';
  }

  private updateChunkStreaming(force = false): void {
    const px = this.activeCar ? this.activeCar.x : this.playerPos.x;
    const pz = this.activeCar ? this.activeCar.z : this.playerPos.z;
    const pcx = Math.round(px / CHUNK_SIZE);
    const pcz = Math.round(pz / CHUNK_SIZE);

    if (!force && this.chunks.size > 0) {
      // Check if player moved into a different chunk
      let needsWork = false;
      for (let dz = -LOAD_RADIUS; dz <= LOAD_RADIUS; dz++) {
        for (let dx = -LOAD_RADIUS; dx <= LOAD_RADIUS; dx++) {
          if (!this.chunks.has(makeChunkKey(pcx + dx, pcz + dz))) {
            needsWork = true;
            break;
          }
        }
        if (needsWork) break;
      }
      if (!needsWork) return;
    }

    // Load missing chunks within LOAD_RADIUS
    for (let dz = -LOAD_RADIUS; dz <= LOAD_RADIUS; dz++) {
      for (let dx = -LOAD_RADIUS; dx <= LOAD_RADIUS; dx++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        const key = makeChunkKey(cx, cz);
        if (!this.chunks.has(key)) {
          this.loadChunk(cx, cz);
        }
      }
    }

    // Unload far chunks beyond UNLOAD_RADIUS
    for (const [key, chunk] of this.chunks) {
      if (
        Math.abs(chunk.cx - pcx) > UNLOAD_RADIUS ||
        Math.abs(chunk.cz - pcz) > UNLOAD_RADIUS
      ) {
        this.unloadChunk(key, chunk);
      }
    }
  }

  private addChunkCollider(chunkKey: string, minX: number, maxX: number, minZ: number, maxZ: number): ChunkCollider {
    const col: ChunkCollider = { chunkKey, active: true, minX, maxX, minZ, maxZ };
    this.colliders.push(col);
    return col;
  }

  private addEnterableHouseToChunk(
    chunkKey: string,
    parent: THREE.Group,
    wx: number,
    wz: number,
    w: number,
    h: number,
    d: number,
    rotY: number,
    rng: () => number,
    lootBonus = false,
  ): void {
    const house = buildCottage(this.textures, w, h, d, true);
    house.group.position.set(wx, 0, wz);
    house.group.rotation.y = rotY;
    parent.add(house.group);

    const wallT = 0.36;
    const doorW = house.doorWidth;
    const sideW = Math.max(0.8, (w - doorW) / 2);

    const cos = Math.round(Math.cos(rotY));
    const sin = Math.round(Math.sin(rotY));
    const toWorld = (lx: number, lz: number): [number, number] => [
      wx + lx * cos + lz * sin,
      wz - lx * sin + lz * cos,
    ];
    const addLocalWall = (lx: number, lz: number, lw: number, ld: number): ChunkCollider => {
      const [cx, cz] = toWorld(lx, lz);
      const sx = Math.abs(cos) === 1 ? lw : ld;
      const sz = Math.abs(cos) === 1 ? ld : lw;
      return this.addChunkCollider(chunkKey, cx - sx / 2, cx + sx / 2, cz - sz / 2, cz + sz / 2);
    };

    // 4 outer walls + toggleable front door
    addLocalWall(0, -d / 2, w, wallT);
    addLocalWall(-w / 2, 0, wallT, d);
    addLocalWall(w / 2, 0, wallT, d);
    addLocalWall(-doorW / 2 - sideW / 2, d / 2, sideW, wallT);
    addLocalWall(doorW / 2 + sideW / 2, d / 2, sideW, wallT);
    const doorCollider = addLocalWall(0, d / 2, doorW, 0.45);
    const [dwx, dwz] = toWorld(0, d / 2);
    const [clx, clz] = toWorld(w * 0.32, -d * 0.32);

    const minX = wx - (Math.abs(cos) === 1 ? w / 2 : d / 2);
    const maxX = wx + (Math.abs(cos) === 1 ? w / 2 : d / 2);
    const minZ = wz - (Math.abs(cos) === 1 ? d / 2 : w / 2);
    const maxZ = wz + (Math.abs(cos) === 1 ? d / 2 : w / 2);

    this.houses.push({
      chunkKey,
      doorPivot: house.doorPivot,
      doorOpen: false,
      doorAngle: 0,
      doorCollider,
      doorWorldX: dwx,
      doorWorldZ: dwz,
      closetWorldX: clx,
      closetWorldZ: clz,
      closetFacingYaw: rotY,
      minX,
      maxX,
      minZ,
      maxZ,
    });

    // GENEROUS INTERIOR LOOT inside EVERY house!
    const [aX, aZ] = toWorld(-w * 0.24, -d * 0.22);
    this.spawnPickup(chunkKey, parent, 'ammo', aX, aZ, `${chunkKey}:h:${Math.round(wx)}:${Math.round(wz)}:a`, lootBonus);
    const [bX, bZ] = toWorld(w * 0.24, -d * 0.16);
    const secondKind = rng() < 0.52 ? 'chest' : 'herb';
    this.spawnPickup(chunkKey, parent, secondKind, bX, bZ, `${chunkKey}:h:${Math.round(wx)}:${Math.round(wz)}:b`);
    if (lootBonus || rng() < 0.55) {
      const [cX, cZ] = toWorld(0, -d * 0.3);
      this.spawnPickup(chunkKey, parent, rng() < 0.65 ? 'ammo' : 'chest', cX, cZ, `${chunkKey}:h:${Math.round(wx)}:${Math.round(wz)}:c`, true);
    }
  }

  private spawnPickup(
    chunkKey: string,
    parent: THREE.Group,
    kind: PickupItem['kind'],
    x: number,
    z: number,
    pickupId: string,
    big = false,
  ): void {
    if (this.collectedPickupKeys.has(pickupId)) return;
    const mesh =
      kind === 'herb'
        ? buildHerbMesh()
        : kind === 'chest'
          ? buildGoldChest()
          : buildAmmoCrate();
    mesh.position.set(x, 0.08, z);
    if (big) mesh.scale.setScalar(1.28);
    mesh.userData.pickupId = pickupId;
    parent.add(mesh);
    this.pickups.push({ chunkKey, kind, x, z, mesh, collected: false, big });
  }

  private loadChunk(cx: number, cz: number): void {
    const key = makeChunkKey(cx, cz);
    const rng = createChunkRng(cx, cz);
    const kind = this.getChunkKind(cx, cz, rng);
    const group = new THREE.Group();
    const ox = cx * CHUNK_SIZE;
    const oz = cz * CHUNK_SIZE;
    const hasNS = mod(cx, ROAD_EVERY) === 0;
    const hasEW = mod(cz, ROAD_EVERY) === 0;

    // 1. Endless Asphalt Highway Roads + Street Lamps!
    if (hasNS) {
      const nsRoad = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, CHUNK_SIZE), this.roadMat);
      nsRoad.rotation.x = -Math.PI / 2;
      nsRoad.position.set(ox, 0.03, oz);
      nsRoad.receiveShadow = true;
      group.add(nsRoad);
      // Curbs
      for (const sx of [-1, 1]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, CHUNK_SIZE), this.curbMat);
        curb.position.set(ox + sx * (ROAD_WIDTH / 2 + 0.2), 0.07, oz);
        group.add(curb);
      }
      // Highway streetlights
      const lamp = buildStreetLamp();
      lamp.position.set(ox - ROAD_WIDTH / 2 - 1.0, 0, oz + 12);
      group.add(lamp);
      const lamp2 = buildStreetLamp();
      lamp2.position.set(ox + ROAD_WIDTH / 2 + 1.0, 0, oz - 14);
      lamp2.rotation.y = Math.PI;
      group.add(lamp2);
    }

    if (hasEW) {
      const ewRoad = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, CHUNK_SIZE), this.roadMat);
      ewRoad.rotation.x = -Math.PI / 2;
      ewRoad.rotation.z = Math.PI / 2;
      ewRoad.position.set(ox, 0.035, oz);
      ewRoad.receiveShadow = true;
      group.add(ewRoad);
      for (const sz of [-1, 1]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(CHUNK_SIZE, 0.14, 0.45), this.curbMat);
        curb.position.set(ox, 0.07, oz + sz * (ROAD_WIDTH / 2 + 0.2));
        group.add(curb);
      }
    }

    if (hasNS && hasEW) {
      const inter = new THREE.Mesh(
        new THREE.PlaneGeometry(ROAD_WIDTH + 0.4, ROAD_WIDTH + 0.4),
        this.roadInterMat,
      );
      inter.rotation.x = -Math.PI / 2;
      inter.position.set(ox, 0.042, oz);
      inter.receiveShadow = true;
      group.add(inter);
    }

    const loaded: LoadedChunk = { key, cx, cz, group, kind };

    // 2. Chunk Content
    if (kind === 'spawn' || kind === 'safe') {
      const safeX = ox + (kind === 'spawn' ? 14 : 18);
      const safeZ = oz + (kind === 'spawn' ? 14 : 18);
      const safeR = kind === 'spawn' ? SAFE_RADIUS : 13.5;

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(safeR - 0.65, safeR, 36),
        new THREE.MeshBasicMaterial({
          color: 0x34d399,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(safeX, 0.09, safeZ);
      group.add(ring);

      const beacon = buildBeaconPillar(this.textures);
      beacon.position.set(safeX, 0, safeZ);
      beacon.scale.setScalar(0.65);
      group.add(beacon);

      const shopX = safeX + 3.2;
      const shopZ = safeZ - 2.2;
      const stall = buildMerchantStall(this.textures);
      stall.group.position.set(shopX, 0, shopZ);
      stall.group.rotation.y = -Math.PI * 0.72;
      group.add(stall.group);
      this.addChunkCollider(key, shopX - 2.1, shopX + 2.1, shopZ - 1.4, shopZ + 1.4);

      // Low protective stone corner markers around safe zone
      for (const sx of [-1, 1]) {
        const w = buildSafeZoneWall(6, this.textures);
        w.position.set(safeX + sx * (safeR - 3), 0, safeZ + safeR - 1);
        group.add(w);
      }
      const lantern = buildLanternPost(this.textures, true);
      lantern.group.position.set(safeX - 4, 0, safeZ - 3);
      group.add(lantern.group);

      const safeEntry: SafeZoneEntry = {
        chunkKey: key,
        cx,
        cz,
        x: safeX,
        z: safeZ,
        radius: safeR,
        shopX,
        shopZ,
      };
      this.safeZones.push(safeEntry);
      loaded.safe = safeEntry;

      // Put 2 large richly furnished enterable loot houses across the road in spawn/safe chunks!
      this.addEnterableHouseToChunk(key, group, ox - 19, oz + 19, 11.4, 4.5, 9.4, Math.PI / 2, rng, true);
      this.addEnterableHouseToChunk(key, group, ox - 19, oz - 19, 11.0, 4.4, 9.2, 0, rng, true);

      // Park a fresh car at every remote Safe Outpost!
      if (kind === 'safe') {
        const vKinds: VehicleKind[] = ['lamborghini', 'offroad', 'hyper', 'suv', 'muscle'];
        const vColors = [0x84cc16, 0xdc2626, 0x0284c7, 0x3b4d36, 0xf59e0b];
        const idx = Math.floor(rng() * vKinds.length);
        this.createCar(vKinds[idx], vColors[idx], ox + 2.8, oz - 14, 0, key, false);
      }
    } else if (kind === 'castle') {
      const tier = this.getCastleBossTier(cx, cz, rng);
      const castle = buildOpenCastle(this.textures, ox, oz, tier);
      group.add(castle.group);
      for (const col of castle.colliders) {
        this.addChunkCollider(key, col.minX, col.maxX, col.minZ, col.maxZ);
      }

      // Massive loot inside the castle courtyard!
      this.spawnPickup(key, group, 'ammo', ox - 7, oz - 5, `${key}:cas:a1`, true);
      this.spawnPickup(key, group, 'ammo', ox + 7, oz - 5, `${key}:cas:a2`, true);
      this.spawnPickup(key, group, 'ammo', ox, oz + 6, `${key}:cas:a3`, true);
      this.spawnPickup(key, group, 'chest', ox - 9, oz + 4, `${key}:cas:c1`, true);
      this.spawnPickup(key, group, 'chest', ox + 9, oz + 4, `${key}:cas:c2`, true);
      this.spawnPickup(key, group, 'herb', ox - 5, oz - 9, `${key}:cas:h1`);
      this.spawnPickup(key, group, 'herb', ox + 5, oz - 9, `${key}:cas:h2`);

      // Explosive barrels inside castle for tactical boss damage!
      for (const [bx, bz] of [[-5, 2], [5, 2], [0, -7]]) {
        const bm = buildExplosiveBarrel();
        bm.position.set(ox + bx, 0, oz + bz);
        group.add(bm);
        this.barrels.push({ chunkKey: key, x: ox + bx, z: oz + bz, mesh: bm, exploded: false, hp: 40 });
      }

      // Park a getaway car outside the castle gate!
      const vKinds: VehicleKind[] = ['raider', 'muscle', 'suv'];
      const vColors = [0xd97706, 0x991b1b, 0x2f3b31];
      const pick = Math.floor(rng() * 3);
      this.createCar(vKinds[pick], vColors[pick], ox + 9.5, oz + 22, -Math.PI / 2, key, false);

      const castleEntry: CastleEntry = {
        chunkKey: key,
        x: ox,
        z: oz,
        tier,
        bossDefeated: this.defeatedCastleKeys.has(key),
      };
      loaded.castle = castleEntry;

      // Spawn the colossal 10K-50K HP Boss right inside the castle courtyard!
      if (!castleEntry.bossDefeated) {
        const boss = buildSuperBossActor(this.nextZombieId++, tier, ox, oz - 2);
        this.scene.add(boss.group);
        this.zombies.push(boss);
      }
    } else if (kind === 'road') {
      // Highway corridor with enterable loot houses on both sides!
      const slots: Array<[number, number, number]> = [];
      if (hasNS && !hasEW) {
        slots.push([ox - 19, oz - 16, Math.PI / 2]);
        slots.push([ox - 19, oz + 16, Math.PI / 2]);
        slots.push([ox + 19, oz - 14, -Math.PI / 2]);
        slots.push([ox + 19, oz + 16, -Math.PI / 2]);
      } else if (hasEW && !hasNS) {
        slots.push([ox - 16, oz - 19, 0]);
        slots.push([ox + 16, oz - 19, 0]);
        slots.push([ox - 16, oz + 19, Math.PI]);
        slots.push([ox + 16, oz + 19, Math.PI]);
      } else {
        // 4-way intersection corners
        slots.push([ox - 19, oz - 19, Math.PI / 2]);
        slots.push([ox + 19, oz - 19, -Math.PI / 2]);
        slots.push([ox - 19, oz + 19, 0]);
        slots.push([ox + 19, oz + 19, Math.PI]);
      }
      for (const [hx, hz, rot] of slots) {
        if (rng() < 0.78) {
          this.addEnterableHouseToChunk(
            key,
            group,
            hx,
            hz,
            10.4 + rng() * 2.0,
            4.3 + rng() * 0.5,
            8.8 + rng() * 1.4,
            rot,
            rng,
          );
        }
      }
      // Park a bulletproof Lamborghini / Off-Road 4x4 / Hypercar on roads!
      if (rng() < 0.85) {
        const vKinds: VehicleKind[] = ['lamborghini', 'offroad', 'hyper', 'muscle', 'suv', 'raider'];
        const vColors = [0x84cc16, 0xf59e0b, 0x0284c7, 0xdc2626, 0x111827, 0x7c3aed];
        const vKind = vKinds[Math.floor(rng() * vKinds.length)];
        const vCol = vColors[Math.floor(rng() * vColors.length)];
        const vx = hasNS ? ox + (rng() < 0.5 ? -2.8 : 2.8) : ox + (rng() - 0.5) * 32;
        const vz = hasNS ? oz + (rng() - 0.5) * 32 : oz + (rng() < 0.5 ? -2.8 : 2.8);
        const vyaw = hasNS ? (rng() < 0.5 ? 0 : Math.PI) : (rng() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
        this.createCar(vKind, vCol, vx, vz, vyaw, key, false);
      }
    } else {
      // Rich Village Chunk: 4-5 enterable houses + trees + loot!
      const spots: Array<[number, number, number]> = [
        [ox - 16, oz - 16, 0],
        [ox + 16, oz - 16, 0],
        [ox - 16, oz + 16, Math.PI],
        [ox + 16, oz + 16, Math.PI],
      ];
      for (const [hx, hz, rot] of spots) {
        if (rng() < 0.88) {
          this.addEnterableHouseToChunk(
            key,
            group,
            hx,
            hz,
            10.6 + rng() * 2.0,
            4.3 + rng() * 0.5,
            9.0 + rng() * 1.4,
            rot,
            rng,
          );
        }
      }
      // Outdoor explosive barrel
      if (rng() < 0.65) {
        const bm = buildExplosiveBarrel();
        bm.position.set(ox + (rng() - 0.5) * 14, 0, oz + (rng() - 0.5) * 14);
        group.add(bm);
        this.barrels.push({
          chunkKey: key,
          x: bm.position.x,
          z: bm.position.z,
          mesh: bm,
          exploded: false,
          hp: 40,
        });
      }
    }

    // 3. Lush Daytime Forest Pine Trees (keeping roads, safe zones, & castle courtyards clear!)
    const treeCount = kind === 'castle' ? 10 : 12;
    for (let i = 0; i < treeCount; i++) {
      const tx = ox + (rng() - 0.5) * (CHUNK_SIZE - 8);
      const tz = oz + (rng() - 0.5) * (CHUNK_SIZE - 8);
      if (hasNS && Math.abs(tx - ox) < ROAD_WIDTH * 0.85 + 2) continue;
      if (hasEW && Math.abs(tz - oz) < ROAD_WIDTH * 0.85 + 2) continue;
      if (kind === 'castle' && Math.abs(tx - ox) < 22 && Math.abs(tz - oz) < 24) continue;
      if ((kind === 'spawn' || kind === 'safe') && Math.hypot(tx - (ox + 14), tz - (oz + 14)) < 18) continue;
      // Avoid clipping inside houses
      let insideHouse = false;
      for (const h of this.houses) {
        if (h.chunkKey !== key) continue;
        if (tx > h.minX - 2.2 && tx < h.maxX + 2.2 && tz > h.minZ - 2.2 && tz < h.maxZ + 2.2) {
          insideHouse = true;
          break;
        }
      }
      if (insideHouse) continue;

      const scale = 0.85 + rng() * 0.7;
      const tree = buildPineTree(scale);
      tree.position.set(tx, 0, tz);
      group.add(tree);
      this.addChunkCollider(key, tx - 0.55, tx + 0.55, tz - 0.55, tz + 0.55);
    }

    this.scene.add(group);
    this.chunks.set(key, loaded);
  }

  private unloadChunk(key: string, chunk: LoadedChunk): void {
    this.scene.remove(chunk.group);
    disposeGroupResources(chunk.group, new Set<THREE.Material>([this.roadMat, this.roadInterMat, this.curbMat]));

    this.colliders = this.colliders.filter((c) => c.chunkKey !== key);
    this.houses = this.houses.filter((h) => h.chunkKey !== key);
    this.pickups = this.pickups.filter((p) => p.chunkKey !== key);
    this.barrels = this.barrels.filter((b) => b.chunkKey !== key);
    this.safeZones = this.safeZones.filter((s) => s.chunkKey !== key);

    // Unload parked cars belonging to this chunk (NEVER unload the car the player is driving!)
    this.cars = this.cars.filter((c) => {
      if (c.chunkKey === key && c !== this.activeCar) {
        this.scene.remove(c.group);
        disposeGroupResources(c.group);
        return false;
      }
      return true;
    });

    // If a castle boss belonged to this chunk and wasn't killed, unload it so it cleanly respawns later
    if (chunk.kind === 'castle' && chunk.castle) {
      const cx = chunk.castle.x;
      const cz = chunk.castle.z;
      this.zombies = this.zombies.filter((z) => {
        if (z.kind === 'boss' && Math.hypot(z.homeX - cx, z.homeZ - cz) < 8) {
          this.scene.remove(z.group);
          return false;
        }
        return true;
      });
    }

    this.chunks.delete(key);
  }

  // ---- Public API called by React UI ----

  public setQuality(q: GraphicsQuality): void {
    this.quality = q;
    writeQuality(q);
    const dprCap = q === 'high' ? 2 : q === 'balanced' ? 1.5 : 1;
    const pr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, dprCap);
    this.renderer.setPixelRatio(pr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && q !== 'lite';
    this.particleFX.setVisible(q !== 'lite');
    this.volumetricFog.group.visible = q !== 'lite';
    this.planarReflect.setEnabled(q !== 'lite');
    if (this.postFX) {
      this.postFX.setSize(
        Math.max(320, this.container.clientWidth),
        Math.max(240, this.container.clientHeight),
        pr,
      );
    }
    this.emitHud(true);
  }

  public setColorGrade(preset: ColorGradePreset): void {
    this.colorGrade = preset;
    const g = COLOR_GRADE_PRESETS[preset];
    this.scene.background = new THREE.Color(g.fogColor);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(g.fogColor);
      this.scene.fog.density = g.fogDensity;
    }
    this.volumetricFog.setPreset(preset);
    if (this.postFX) this.postFX.setPreset(preset);
    this.emitHud(true);
  }

  public toggleRealismEffect(key: keyof RealismToggles): void {
    this.realism = { ...this.realism, [key]: !this.realism[key] };
    this.applyRealismToggles();
    this.emitHud(true);
  }

  public setAllRealismEffects(enabled: boolean): void {
    this.realism = {
      proceduralNoise: enabled,
      normalMaps: enabled,
      roughness: enabled,
      ambientOcclusion: enabled,
      hdriSky: enabled,
      softShadows: enabled,
      planarReflection: enabled,
      particles: enabled,
      subsurfaceScattering: enabled,
      volumetricLight: enabled,
      motionBlur: enabled,
      colorGrade: enabled,
    };
    this.applyRealismToggles();
    this.emitHud(true);
  }

  private applyRealismToggles(): void {
    const r = this.realism;
    // 1. Procedural Noise + 2. Normal Maps + 3. Roughness on Ground & Road
    const gMat = this.groundMesh?.material as THREE.MeshStandardMaterial | undefined;
    if (gMat) {
      gMat.map = r.proceduralNoise ? this.textures.snowGround : null;
      gMat.color.setHex(r.proceduralNoise ? 0xffffff : 0x456036);
      gMat.normalMap = r.normalMaps ? this.textures.snowNormal : null;
      gMat.roughnessMap = r.roughness ? this.textures.snowRoughness : null;
      gMat.roughness = r.roughness ? 0.96 : 0.65;
      gMat.needsUpdate = true;
    }
    if (this.roadMat) {
      this.roadMat.map = r.proceduralNoise ? this.textures.asphaltRoad : null;
      this.roadMat.color.setHex(r.proceduralNoise ? 0xffffff : 0x31363d);
      this.roadMat.roughnessMap = r.roughness ? this.textures.asphaltRoughness : null;
      this.roadMat.roughness = r.roughness ? 0.92 : 0.55;
      this.roadMat.needsUpdate = true;
    }
    // 5. HDRI Sky Lighting
    this.scene.environment = r.hdriSky ? this.hdriEnvMap : null;
    // 6. Soft Shadows
    this.sunLight.castShadow = r.softShadows && !this.isSoftwareGl && this.quality !== 'lite';
    this.renderer.shadowMap.enabled = r.softShadows && !this.isSoftwareGl && this.quality !== 'lite';
    // 7. Planar Reflection
    this.planarReflect.setEnabled(r.planarReflection);
    // 8. World Particles
    this.particleFX.setVisible(r.particles);
    // 9. Subsurface Scattering (subtle warm organic wrap on skin/soft materials only!)
    if (this.playerAvatar) {
      this.playerAvatar.skinMat.emissive.setHex(r.subsurfaceScattering ? 0x3f1e14 : 0x000000);
      this.playerAvatar.skinMat.emissiveIntensity = r.subsurfaceScattering ? 0.22 : 0;
    }
    // 10. Volumetric Light & God-Rays
    this.volumetricFog.group.visible = r.volumetricLight;
    // 12. Color Grade Exposure
    this.renderer.toneMappingExposure = r.colorGrade ? 1.18 : 1.0;
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud(true);
  }

  public startGame(): void {
    this.audio.unlock();
    this.resetWorldState();
    this.phase = 'PLAYING';
    this.startHeroTransformation(this.selectedHeroKit);
    this.pushNotify('SOLO HERO MODE! नीचे Fire के पास 15 अटैक आइकन चुनें और मारें!', 'gold');
    this.requestLockIfDesktop();
    this.emitHud(true);
  }

  public resumeGame(): void {
    if (this.phase === 'PAUSED' || this.phase === 'SHOP') {
      this.phase = 'PLAYING';
      this.requestLockIfDesktop();
      this.emitHud(true);
    }
  }

  public pauseGame(): void {
    if (this.phase === 'PLAYING' || this.phase === 'SHOP') {
      this.phase = 'PAUSED';
      this.keys.clear();
      this.fireHeld = false;
      this.adsActive = false;
      this.audio.setCarEngine(false, 0, false);
      if (document.pointerLockElement) document.exitPointerLock();
      this.emitHud(true);
    }
  }

  public togglePause(): void {
    if (this.phase === 'PLAYING') this.pauseGame();
    else if (this.phase === 'PAUSED') this.resumeGame();
  }

  public openShop(): void {
    if (this.phase !== 'PLAYING' && this.phase !== 'PAUSED') return;
    this.phase = 'SHOP';
    this.keys.clear();
    this.fireHeld = false;
    this.adsActive = false;
    this.audio.setCarEngine(false, 0, false);
    if (document.pointerLockElement) document.exitPointerLock();
    this.emitHud(true);
  }

  public closeShop(): void {
    if (this.phase === 'SHOP') {
      this.phase = 'PLAYING';
      this.requestLockIfDesktop();
      this.emitHud(true);
    }
  }

  public buyShopItem(itemId: ShopItemId): void {
    const fail = (msg: string) => {
      this.audio.emptyClick();
      this.pushNotify(msg, 'danger');
      this.emitHud(true);
    };

    if (itemId === 'shotgun' || itemId === 'smg' || itemId === 'rifle') {
      if (this.ownedWeapons.has(itemId)) return;
      const spec = WEAPONS[itemId];
      if (this.lei < spec.cost) return fail(`पर्याप्त Lei नहीं! (${spec.cost} Lei चाहिए)`);
      this.lei -= spec.cost;
      this.ownedWeapons.add(itemId);
      this.ammoInMag[itemId] = spec.magSize;
      this.reserveAmmo[itemId] = spec.ammoPack * 2;
      this.switchWeapon(itemId);
      this.audio.shopBuy();
      this.pushNotify(`${spec.label} खरीदा गया!`, 'gold');
    } else if (itemId.startsWith('ammo_')) {
      const wid = itemId.replace('ammo_', '') as WeaponId;
      if (!this.ownedWeapons.has(wid)) return fail('पहले यह हथियार खरीदें!');
      const spec = WEAPONS[wid];
      if (this.lei < spec.ammoCost) return fail(`पर्याप्त Lei नहीं! (${spec.ammoCost} Lei चाहिए)`);
      this.lei -= spec.ammoCost;
      this.reserveAmmo[wid] += spec.ammoPack;
      this.audio.shopBuy();
      this.pushNotify(`${spec.label} +${spec.ammoPack} गोलियाँ मिलीं!`, 'gold');
    } else if (itemId === 'herb') {
      if (this.lei < 180) return fail('पर्याप्त Lei नहीं! (180 Lei चाहिए)');
      this.lei -= 180;
      this.herbs += 1;
      this.audio.pickup(true);
      this.pushNotify('Healing Herb (+1) खरीदा गया!', 'heal');
    } else if (itemId === 'upgrade_damage') {
      const cost = 350 * this.damageLevel;
      if (this.damageLevel >= 10) return fail('Weapon Damage मैक्स (Lv 10) है!');
      if (this.lei < cost) return fail(`पर्याप्त Lei नहीं! (${cost} Lei चाहिए)`);
      this.lei -= cost;
      this.damageLevel += 1;
      this.audio.shopBuy();
      this.pushNotify(`हथियार पावर Lv ${this.damageLevel}! (+40% Damage)`, 'gold');
    } else if (itemId === 'upgrade_armor') {
      const cost = 320 * this.armorLevel;
      if (this.armorLevel >= 6) return fail('Armor मैक्स (Lv 6) है!');
      if (this.lei < cost) return fail(`पर्याप्त Lei नहीं! (${cost} Lei चाहिए)`);
      this.lei -= cost;
      this.armorLevel += 1;
      this.maxHp += 35;
      this.hp = Math.min(this.maxHp, this.hp + 50);
      this.audio.shopBuy();
      this.pushNotify(`Armor Lv ${this.armorLevel}! Max HP ${this.maxHp}`, 'heal');
    }
    this.emitHud(true);
  }

  public returnToMenu(): void {
    this.phase = 'TITLE_MENU';
    this.activeCar = null;
    this.keys.clear();
    this.fireHeld = false;
    this.adsActive = false;
    this.audio.setCarEngine(false, 0, false);
    if (document.pointerLockElement) document.exitPointerLock();
    this.emitHud(true);
  }

  public setVirtualMove(x: number, y: number): void {
    this.virtualMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.virtualMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setDriveControls(throttle: number, steer: number, boost: boolean): void {
    this.driveThrottle = THREE.MathUtils.clamp(throttle, -1, 1);
    this.driveSteer = THREE.MathUtils.clamp(steer, -1, 1);
    this.driveBoost = boost;
  }

  public addLookDelta(dx: number, dy: number): void {
    if (this.phase !== 'PLAYING') return;
    const sens = this.adsActive ? 0.0022 : 0.0042;
    this.yaw -= dx * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, -1.2, 1.2);
  }

  public triggerLookDelta(dx: number, dy: number): void {
    this.addLookDelta(dx, dy);
  }

  public knifeSlash(): void {
    this.triggerKnife();
  }

  public startReload(): void {
    this.triggerReload();
  }

  public setFireHeld(held: boolean): void {
    this.fireHeld = held;
    if (held && this.phase === 'PLAYING' && !this.activeCar) {
      this.tryShoot();
    }
  }

  public triggerShoot(): void {
    if (this.phase !== 'PLAYING' || this.activeCar) return;
    this.audio.unlock();
    this.tryShoot();
  }

  public triggerReload(): void {
    if (this.phase !== 'PLAYING' || this.reloading || this.activeCar) return;
    const spec = WEAPONS[this.weapon];
    if (this.ammoInMag[this.weapon] >= spec.magSize) return;
    if (this.reserveAmmo[this.weapon] <= 0) {
      this.audio.emptyClick();
      this.pushNotify('गोलियाँ खत्म! घरों के अंदर लूटें या शॉप से खरीदें!', 'danger');
      return;
    }
    this.reloading = true;
    this.reloadTimer = spec.reloadTime;
    this.audio.reload();
  }

  public switchWeapon(w: WeaponId): void {
    if (this.weapon === w || !this.ownedWeapons.has(w)) return;
    this.weapon = w;
    this.reloading = false;
    this.reloadTimer = 0;
    this.drawAnim = 1.0; // crisp pull-up draw animation!
    this.syncWeaponVisibility();
    this.audio.reload();
    this.emitHud(true);
  }

  public triggerKnife(): void {
    if (this.phase !== 'PLAYING' || this.knifeTimer > 0 || this.activeCar || this.hiding) return;
    this.knifeTimer = 0.42;
    this.audio.knifeSlash();
    this.syncWeaponVisibility();

    const origin = this.camera.position;
    this.camera.getWorldDirection(_forward);
    for (const z of this.zombies) {
      if (z.dead) continue;
      const dx = z.group.position.x - origin.x;
      const dz = z.group.position.z - origin.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 3.6) continue;
      _v1.set(dx, 0, dz).normalize();
      if (_v1.dot(_forward) < 0.3) continue;
      const dmg = 115 * (1 + (this.damageLevel - 1) * 0.4);
      this.damageZombie(z, dmg, false, false);
      this.spawnBurst(z.group.position.x, 1.35, z.group.position.z, 0x9b1818, 6);
    }
  }

  public toggleCrouch(): void {
    if (this.phase !== 'PLAYING' || this.activeCar || this.hiding) return;
    this.crouching = !this.crouching;
    this.emitHud(true);
  }

  public toggleAds(): void {
    if (this.phase !== 'PLAYING' || this.activeCar || this.hiding) return;
    this.adsActive = !this.adsActive;
    this.emitHud(true);
  }

  public toggleFlashlight(): void {
    this.flashlightOn = !this.flashlightOn;
    this.audio.flashlightClick();
    this.flashlight.intensity = this.flashlightOn ? 5.2 : 0;
    this.flashlightCone.visible = this.flashlightOn;
    this.emitHud(true);
  }

  public useHerb(): void {
    if (this.phase !== 'PLAYING') return;
    if (this.herbs <= 0) {
      this.pushNotify('कोई Herb नहीं बचा! घरों में लूटें या शॉप से खरीदें!', 'danger');
      return;
    }
    if (this.hp >= this.maxHp) return;
    this.herbs -= 1;
    this.hp = Math.min(this.maxHp, this.hp + 70);
    this.audio.pickup(true);
    this.pushNotify('Herb से +70 HP बढ़ी!', 'heal');
    this.emitHud(true);
  }

  public toggleHide(): boolean {
    if (this.phase !== 'PLAYING' || this.activeCar) return false;
    if (this.hiding) {
      this.hiding = false;
      this.playerPos.copy(this.hideReturnPos);
      this.hideHouse = null;
      this.weaponModel.root.visible = true;
      this.audio.doorToggle(true);
      this.pushNotify('अलमारी से बाहर निकले!', 'neutral');
      this.emitHud(true);
      return true;
    }
    for (const h of this.houses) {
      const d = Math.hypot(this.playerPos.x - h.closetWorldX, this.playerPos.z - h.closetWorldZ);
      if (d < 3.4) {
        this.hiding = true;
        this.hideHouse = h;
        this.hideReturnPos.copy(this.playerPos);
        this.playerPos.set(h.closetWorldX, PLAYER_STAND_HEIGHT - 0.15, h.closetWorldZ);
        this.yaw = h.closetFacingYaw;
        this.pitch = 0;
        this.weaponModel.root.visible = false;
        this.audio.doorToggle(false);
        this.pushNotify('छुप गए! ज़ॉम्बी अब आपको बिल्कुल नहीं देख सकते! (E से बाहर)', 'heal');
        this.emitHud(true);
        return true;
      }
    }
    return false;
  }

  public triggerDecoyAttract(): boolean {
    if (this.phase !== 'PLAYING') return false;
    const decoy = this.squad.find((m) => m.role === 'decoy');
    if (!decoy) return false;
    if (decoy.decoyActive) {
      this.pushNotify(`${decoy.name} पहले ही ज़ॉम्बीज़ को दूर अट्रैक्ट कर रहा है!`, 'gold');
      return false;
    }
    if (this.decoyCooldown > 0) {
      this.pushNotify(`Decoy तैयार होने में ${Math.ceil(this.decoyCooldown)}s बाकी हैं!`, 'neutral');
      return false;
    }
    // Send Rohan ~24m out in front/side of the player with a bright red flare pulling EVERY zombie!
    const angle = this.yaw + (Math.random() > 0.5 ? 0.55 : -0.55);
    decoy.decoyTargetX = this.playerPos.x - Math.sin(angle) * 24;
    decoy.decoyTargetZ = this.playerPos.z - Math.cos(angle) * 24;
    decoy.decoyActive = true;
    decoy.decoyTimer = 12.0;
    decoy.flareOrb.visible = true;
    this.decoyCooldown = 18.0;
    this.audio.bossRoar();
    this.pushNotify(`${decoy.name} बाहर भागा — सारे ज़ॉम्बी उसकी तरफ जा रहे हैं! अब भागो या कार में बैठो!`, 'gold');
    this.emitHud(true);
    return true;
  }

  public toggleNearbyDoor(): boolean {
    if (this.phase !== 'PLAYING' || this.activeCar || this.hiding) return false;
    let best: HouseEntry | null = null;
    let bestDist = 4.6;
    for (const h of this.houses) {
      const d = Math.hypot(this.playerPos.x - h.doorWorldX, this.playerPos.z - h.doorWorldZ);
      if (d < bestDist) {
        bestDist = d;
        best = h;
      }
    }
    if (!best) return false;
    best.doorOpen = !best.doorOpen;
    best.doorCollider.active = !best.doorOpen;
    this.audio.doorToggle(best.doorOpen);
    this.pushNotify(
      best.doorOpen
        ? 'दरवाज़ा खुला — अंदर लूट व अलमारी (छुपने की जगह) है!'
        : 'दरवाज़ा बंद — अब आप घर के अंदर सेफ हैं!',
      best.doorOpen ? 'neutral' : 'heal',
    );
    this.emitHud(true);
    return true;
  }

  public toggleCar(): boolean {
    if (this.phase !== 'PLAYING') return false;
    if (this.activeCar) {
      // Exit car safely to the left side
      const c = this.activeCar;
      const sideX = Math.cos(c.yaw) * -2.9;
      const sideZ = -Math.sin(c.yaw) * -2.9;
      this.playerPos.set(c.x + sideX, PLAYER_STAND_HEIGHT, c.z + sideZ);
      this.yaw = c.yaw;
      this.pitch = 0;
      c.speed = 0;
      c.boostFlameLeft.visible = false;
      c.boostFlameRight.visible = false;
      if (c.headlightLeft) c.headlightLeft.intensity = 0;
      this.activeCar = null;
      this.weaponModel.root.visible = true;
      this.audio.carDoor();
      this.audio.setCarEngine(false, 0, false);
      this.pushNotify('कार से बाहर निकले!', 'neutral');
      this.emitHud(true);
      return true;
    }

    // Enter nearest car within generous 10.5m radius (auto-exits hiding too!)
    if (this.hiding) this.toggleHide();
    let nearest: CarActor | null = null;
    let bestD = 10.5;
    for (const c of this.cars) {
      const d = Math.hypot(this.playerPos.x - c.x, this.playerPos.z - c.z);
      if (d < bestD) {
        bestD = d;
        nearest = c;
      }
    }
    if (!nearest) return false;
    this.activeCar = nearest;
    this.adsActive = false;
    this.crouching = false;
    this.devilActive = false;
    if (this.devilRig) this.devilRig.root.visible = false;
    this.syncWeaponVisibility();
    if (nearest.headlightLeft) nearest.headlightLeft.intensity = 3.2;
    this.audio.carDoor();
    this.pushNotify(`${nearest.name} में बैठ गए! W/A/S/D चलाओ · Shift नाइट्रो · F उतरें`, 'gold');
    this.emitHud(true);
    return true;
  }

  /**
   * Guaranteed car access: enters nearest car within 12m, OR summons a fresh
   * bulletproof Lamborghini Aventador SVJ (or Off-Road 4x4) right at player & drives it!
   */
  public summonAndDriveCar(kind: VehicleKind = 'lamborghini'): void {
    if (this.phase !== 'PLAYING') return;
    if (this.activeCar) {
      this.toggleCar();
      return;
    }
    if (this.hiding) this.toggleHide();
    const nearby = this.cars.find((c) => Math.hypot(this.playerPos.x - c.x, this.playerPos.z - c.z) < 12);
    if (nearby && kind === 'lamborghini') {
      this.toggleCar();
      return;
    }
    const col = kind === 'lamborghini' ? 0x84cc16 : kind === 'offroad' ? 0xdc2626 : 0x0284c7;
    const car = this.createCar(kind, col, this.playerPos.x, this.playerPos.z, this.yaw, 'static', false);
    this.activeCar = car;
    this.adsActive = false;
    this.crouching = false;
    this.devilActive = false;
    if (this.devilRig) this.devilRig.root.visible = false;
    this.syncWeaponVisibility();
    this.audio.carDoor();
    this.pushNotify(`${car.name} आ गई — आप अंदर बैठ गए! W/A/S/D चलाओ · Shift नाइट्रो!`, 'gold');
    this.emitHud(true);
  }

  private resetWorldState(): void {
    // Cleanly remove all dynamic zombies & FX
    for (const z of this.zombies) this.scene.remove(z.group);
    this.zombies = [];
    for (const p of this.particles) this.scene.remove(p.mesh);
    this.particles = [];
    for (const pr of this.projectiles) this.scene.remove(pr.mesh);
    this.projectiles = [];
    for (const t of this.tracers) {
      this.scene.remove(t.line);
      t.line.geometry.dispose();
    }
    this.tracers = [];

    // Clear cars and respawn starter cars
    for (const c of this.cars) {
      this.scene.remove(c.group);
      disposeGroupResources(c.group);
    }
    this.cars = [];
    this.activeCar = null;

    // Clear chunks so world regenerates fresh
    const sharedMats = new Set<THREE.Material>([this.roadMat, this.roadInterMat, this.curbMat]);
    for (const [, chunk] of this.chunks) {
      this.scene.remove(chunk.group);
      disposeGroupResources(chunk.group, sharedMats);
    }
    this.chunks.clear();
    this.colliders = [];
    this.houses = [];
    this.pickups = [];
    this.barrels = [];
    this.safeZones = [];
    this.defeatedCastleKeys.clear();
    this.collectedPickupKeys.clear();

    this.playerPos.set(0, PLAYER_STAND_HEIGHT, 10);
    this.currentEyeY = PLAYER_STAND_HEIGHT;
    this.yaw = 0;
    this.pitch = 0;
    this.hp = 120;
    this.maxHp = 120;
    this.stamina = 100;
    this.herbs = 3;
    this.lei = 500;
    this.damageLevel = 1;
    this.armorLevel = 1;
    this.weapon = 'pistol';
    this.ownedWeapons = new Set(['pistol']);
    this.ammoInMag = { pistol: 12, shotgun: 0, smg: 0, rifle: 0 };
    this.reserveAmmo = { pistol: 48, shotgun: 0, smg: 0, rifle: 0 };
    this.reloading = false;
    this.reloadTimer = 0;
    this.adsActive = false;
    this.crouching = false;
    this.kills = 0;
    this.partnerKills = 0;
    this.headshots = 0;
    this.bossesDefeated = 0;
    this.score = 0;
    this.playTime = 0;
    this.weaponModel.root.visible = true;
    this.syncWeaponVisibility();
    this.partner.group.position.set(-2.6, 0, 9.5);
    this.hiding = false;
    this.hideHouse = null;
    this.decoyCooldown = 0;
    this.jumpVelY = 0;
    this.jumpOffsetY = 0;
    this.drawAnim = 0;
    for (let i = 0; i < this.squad.length; i++) {
      const m = this.squad[i];
      m.decoyActive = false;
      m.decoyTimer = 0;
      m.flareOrb.visible = false;
      m.group.position.set(-2.5 + i * 2.2, 0, 12 - i * 1.4);
    }
    this.clearAnimeEffects();

    this.spawnStarterCars();
    this.updateChunkStreaming(true);
    this.zombieSpawnTimer = 0.5;
  }

  private clearAnimeEffects(): void {
    for (const a of this.animeAllies) this.scene.remove(a.group);
    this.animeAllies = [];
    for (const b of this.activeBeams) this.scene.remove(b.group);
    this.activeBeams = [];
    for (const o of this.activePurpleOrbs) this.scene.remove(o.group);
    this.activePurpleOrbs = [];
    for (const s of this.activeSlashes) this.scene.remove(s.mesh);
    this.activeSlashes = [];
    for (const sh of this.activeShrines) this.scene.remove(sh.group);
    this.activeShrines = [];
    for (const g of this.activeGear5Slams) this.scene.remove(g.group);
    this.activeGear5Slams = [];
    for (const r of this.activeShockRings) this.scene.remove(r.mesh);
    this.activeShockRings = [];
    for (const l of this.lightningBolts) this.scene.remove(l.mesh);
    this.lightningBolts = [];
    for (const s of this.siphonLines) {
      this.scene.remove(s.line);
      s.line.geometry.dispose();
    }
    this.siphonLines = [];
    this.cleanupTransformVfx();
    this.devilActive = false;
    this.devilTimer = 0;
    this.devilHeightY = PLAYER_STAND_HEIGHT;
    this.flyVerticalInput = 0;
    this.heroMode = this.selectedHeroKit;
    this.heroTimer = 9999;
    this.mjolnirCooldown = 0;
    this.mjolnirSwingTimer = 0;
    this.siphonCooldown = 0;
    this.powersAbsorbed = 0;
    this.doomPowerPct = 100;
    this.hulkCapsules = 99;
    if (this.devilRig) this.devilRig.root.visible = false;
    this.syncWeaponVisibility();
    this.animeFlashColor = null;
    this.animeFlashAlpha = 0;
    this.animeCooldowns = {
      clones: 0,
      arise: 0,
      devil: 0,
      kamehameha: 0,
      shrine: 0,
      purple: 0,
      gear5: 0,
    };
  }

  public useMjolnirStorm(): boolean {
    if (this.phase !== 'PLAYING' || this.mjolnirCooldown > 0.05) return false;
    if (this.hiding) this.toggleHide();
    this.audio.mjolnirThunder();
    this.mjolnirCooldown = 1.25; // Multi-use rapid thunder slams!
    this.mjolnirSwingTimer = 0.52;
    this.animeFlashColor = '#7dd3fc';
    this.animeFlashAlpha = 0.42;
    this.shakeTime = 0.48;
    this.shakeMag = 0.24;
    this.syncWeaponVisibility();

    const cx = this.activeCar ? this.activeCar.x : this.playerPos.x;
    const cz = this.activeCar ? this.activeCar.z : this.playerPos.z;
    const ring = buildShockRing(cx, 0.25, cz, 0x38bdf8, 48);
    this.scene.add(ring.mesh);
    this.activeShockRings.push(ring);

    // 14 sky lightning bolts everywhere around the player!
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
      const dist = 5 + Math.random() * 42;
      const bx = cx + Math.cos(a) * dist;
      const bz = cz + Math.sin(a) * dist;
      const bolt = buildLightningBolt(bx, bz, i % 3 === 0 ? 0xfef08a : 0x7dd3fc, 48);
      this.scene.add(bolt.mesh);
      this.lightningBolts.push(bolt);
      this.spawnBurst(bx, 1.0, bz, 0x7dd3fc, 6);
    }

    // Also unleash an extra surge wave carrying combined anime energy!
    const killed = this.obliterateZombiesInRadius(cx, cz, 52);
    this.pushNotify(`⚡ THOR'S MJOLNIR! बिजली तूफ़ान — ${killed} ज़ॉम्बी ख़त्म! फिर से मारो [M]!`, 'gold');
    this.emitHud(true);
    return true;
  }

  public selectHeroKit(kit: HeroKitId, triggerAnim = true): boolean {
    if (this.phase !== 'PLAYING') return false;
    if (this.hiding) this.toggleHide();
    if (this.activeCar) this.toggleCar();
    const changed = this.selectedHeroKit !== kit || this.heroMode !== kit;
    this.selectedHeroKit = kit;
    this.heroMode = kit;
    this.heroTimer = 9999;
    this.devilActive = false;
    if (this.devilRig) this.devilRig.root.visible = false;
    if (this.selectedAttackIndex < 0 || this.selectedAttackIndex >= 15) {
      this.selectedAttackIndex = 0;
    }

    if (kit === 'ironman') {
      this.devilHeightY = Math.max(PLAYER_STAND_HEIGHT + 1.8, this.devilHeightY);
      this.audio.ironManSuitUp();
    } else if (kit === 'hulk') {
      this.devilHeightY = PLAYER_STAND_HEIGHT;
      this.audio.hulkTransform();
    } else if (kit === 'doom') {
      this.devilHeightY = Math.max(PLAYER_STAND_HEIGHT + 1.2, this.devilHeightY);
      this.audio.doomTransform();
    } else if (kit === 'thor') {
      this.devilHeightY = PLAYER_STAND_HEIGHT;
      this.audio.mjolnirThunder();
    }

    if (triggerAnim || changed) {
      this.startHeroTransformation(kit);
    }
    const meta = HERO_KITS[kit];
    this.pushNotify(`⚡ ${meta.hindi} (${meta.name}) TRANSFORMED! 15 नए अटैक तैयार हैं!`, 'gold');
    this.syncWeaponVisibility();
    this.emitHud(true);
    return true;
  }

  public selectAttack(index: number, heroOverride?: HeroKitId): void {
    const clamped = Math.max(0, Math.min(14, index));
    if (heroOverride && heroOverride !== this.selectedHeroKit) {
      this.selectedAttackIndex = clamped;
      this.selectHeroKit(heroOverride, true);
      return;
    }
    this.selectedAttackIndex = clamped;
    if (this.heroMode === 'normal') {
      this.heroMode = this.selectedHeroKit;
      this.heroTimer = 9999;
      this.syncWeaponVisibility();
    }
    const atk = HERO_ATTACKS[this.selectedHeroKit][clamped];
    if (atk) {
      this.pushNotify(`Move #${atk.index}: ${atk.name} तैयार! Fire दबाओ!`, 'neutral');
    }
    this.emitHud(true);
  }

  public cycleAttack(delta: number): void {
    this.selectAttack((this.selectedAttackIndex + delta + 15) % 15);
  }

  public triggerFireSelectedAttack(): void {
    if (this.phase !== 'PLAYING') return;
    if (this.activeCar) return;
    if (this.heroMode === 'normal') {
      this.heroMode = this.selectedHeroKit;
      this.heroTimer = 9999;
      this.syncWeaponVisibility();
    }
    this.tryShoot();
  }

  private cleanupTransformVfx(): void {
    if (this.transformGroup) {
      this.scene.remove(this.transformGroup);
      this.transformGroup = null;
    }
    this.transformPieces = [];
    this.transformRings = [];
    this.transformPillar = null;
    this.transformHero = null;
    this.transformTimer = 0;
  }

  private startHeroTransformation(kit: HeroKitId): void {
    this.cleanupTransformVfx();
    this.transformHero = kit;
    this.transformDuration = 2.0;
    this.transformTimer = this.transformDuration;

    const grp = new THREE.Group();
    const px = this.playerPos.x;
    const pz = this.playerPos.z;
    const py = Math.max(0, this.devilHeightY - PLAYER_STAND_HEIGHT);
    grp.position.set(px, py, pz);

    const meta = HERO_KITS[kit];
    this.animeFlashColor = meta.color;
    this.animeFlashAlpha = 0.45;
    this.shakeTime = 0.65;
    this.shakeMag = 0.22;

    if (kit === 'ironman') {
      // 16 crimson-gold armor plates flying in & snapping onto the player avatar!
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = 6.5 + (i % 3) * 2.2;
        const start = new THREE.Vector3(Math.cos(a) * r, 0.6 + (i % 5) * 1.1, Math.sin(a) * r);
        const end = new THREE.Vector3(Math.cos(a) * 0.28, 0.4 + (i % 6) * 0.28, Math.sin(a) * 0.22);
        const isGold = i % 2 === 0;
        const plate = new THREE.Mesh(
          new THREE.BoxGeometry(isGold ? 0.34 : 0.42, 0.24, 0.14),
          new THREE.MeshStandardMaterial({
            color: isGold ? 0xfacc15 : 0xb91c1c,
            metalness: 0.92,
            roughness: 0.18,
            emissive: isGold ? 0xf59e0b : 0x7f1d1d,
            emissiveIntensity: 0.5,
          }),
        );
        plate.position.copy(start);
        grp.add(plate);
        this.transformPieces.push({ mesh: plate, start, end, rotSpeed: (i % 2 === 0 ? 1 : -1) * 9 });
      }
      // Blazing Arc Reactor ring flare
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.9 + i * 0.6, 0.06, 8, 32),
          new THREE.MeshBasicMaterial({ color: i === 1 ? 0xfef08a : 0x38bdf8, transparent: true, opacity: 0.9 }),
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.2 + i * 0.7;
        grp.add(ring);
        this.transformRings.push(ring);
      }
      this.spawnBurst(px, py + 1.4, pz, 0x38bdf8, 18);
    } else if (kit === 'hulk') {
      // Expanding gamma green pulse waves + rising gamma shards
      for (let i = 0; i < 4; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.8 + i * 0.85, 0.09, 8, 32),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x22c55e : 0x86efac, transparent: true, opacity: 0.92 }),
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.15 + i * 0.45;
        grp.add(ring);
        this.transformRings.push(ring);
      }
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const r = 1.6 + Math.random() * 2.4;
        const shard = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.24 + Math.random() * 0.2),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x4ade80 : 0xd9f99d }),
        );
        const start = new THREE.Vector3(Math.cos(a) * r, -0.4, Math.sin(a) * r);
        const end = new THREE.Vector3(Math.cos(a) * (r * 0.85), 3.6 + Math.random() * 2.4, Math.sin(a) * (r * 0.85));
        shard.position.copy(start);
        grp.add(shard);
        this.transformPieces.push({ mesh: shard, start, end, rotSpeed: 6 });
      }
      const shock = buildShockRing(px, 0.22, pz, 0x22c55e, 34);
      this.scene.add(shock.mesh);
      this.activeShockRings.push(shock);
      this.obliterateZombiesInRadius(px, pz, 28);
    } else if (kit === 'doom') {
      // Towering emerald rune vortex column + 3 counter-spinning halos + floating titanium mask shards
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(1.4, 2.2, 16, 18, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }),
      );
      pillar.position.y = 8;
      grp.add(pillar);
      this.transformPillar = pillar;
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.3 + i * 0.55, 0.065, 8, 36),
          new THREE.MeshBasicMaterial({ color: i === 1 ? 0xfde047 : 0x34d399, transparent: true, opacity: 0.92 }),
        );
        ring.rotation.x = Math.PI / 2 + (i - 1) * 0.3;
        ring.position.y = 0.8 + i * 1.1;
        grp.add(ring);
        this.transformRings.push(ring);
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const start = new THREE.Vector3(Math.cos(a) * 5.2, 0.4 + (i % 4) * 0.9, Math.sin(a) * 5.2);
        const end = new THREE.Vector3(Math.cos(a) * 0.5, 1.5, Math.sin(a) * 0.5);
        const rune = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.4, 0.08),
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.16, emissive: 0x10b981, emissiveIntensity: 0.75 }),
        );
        rune.position.copy(start);
        grp.add(rune);
        this.transformPieces.push({ mesh: rune, start, end, rotSpeed: 8 });
      }
      const shock = buildShockRing(px, 0.28, pz, 0x10b981, 40);
      this.scene.add(shock.mesh);
      this.activeShockRings.push(shock);
      this.obliterateZombiesInRadius(px, pz, 34);
    } else if (kit === 'thor') {
      // Blazing Bifrost sky light pillar + 14 circling sky lightning bolts!
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(1.75, 2.45, 58, 20, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
      );
      pillar.position.y = 29;
      grp.add(pillar);
      this.transformPillar = pillar;
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.4 + i * 0.75, 0.08, 8, 36),
          new THREE.MeshBasicMaterial({ color: i === 1 ? 0xfef08a : 0x38bdf8, transparent: true, opacity: 0.95 }),
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.25 + i * 1.4;
        grp.add(ring);
        this.transformRings.push(ring);
      }
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const bx = px + Math.cos(a) * (4.5 + (i % 3) * 4.5);
        const bz = pz + Math.sin(a) * (4.5 + (i % 3) * 4.5);
        const bolt = buildLightningBolt(bx, bz, i % 2 === 0 ? 0x38bdf8 : 0xfef08a, 52);
        this.scene.add(bolt.mesh);
        this.lightningBolts.push(bolt);
      }
      const shock = buildShockRing(px, 0.25, pz, 0x38bdf8, 48);
      this.scene.add(shock.mesh);
      this.activeShockRings.push(shock);
      this.obliterateZombiesInRadius(px, pz, 40);
    }

    this.transformGroup = grp;
    this.scene.add(grp);
  }

  private updateTransformationAnim(dt: number): void {
    if (this.transformTimer <= 0 || !this.transformGroup || !this.transformHero) return;
    this.transformTimer -= dt;
    const progress = THREE.MathUtils.clamp(1 - this.transformTimer / this.transformDuration, 0, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const py = Math.max(0, this.devilHeightY - PLAYER_STAND_HEIGHT);
    this.transformGroup.position.set(this.playerPos.x, py, this.playerPos.z);

    // Move flying armor plates / gamma shards / titanium runes
    for (const p of this.transformPieces) {
      p.mesh.position.lerpVectors(p.start, p.end, eased);
      p.mesh.rotation.x += dt * p.rotSpeed;
      p.mesh.rotation.y += dt * p.rotSpeed * 0.7;
    }
    // Pulse & spin halo rings
    for (let i = 0; i < this.transformRings.length; i++) {
      const r = this.transformRings[i];
      r.rotation.z += dt * (i % 2 === 0 ? 3.5 : -4.2);
      const s = this.transformHero === 'hulk' ? 1 + eased * 2.4 : 0.8 + Math.sin(progress * Math.PI) * 1.15;
      r.scale.setScalar(s);
      (r.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - progress) * 1.25);
    }
    if (this.transformPillar) {
      this.transformPillar.scale.set(1 + progress * 0.45, 1, 1 + progress * 0.45);
      (this.transformPillar.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - progress) * 0.72);
    }
    // Dramatic Hulk size growth animation!
    if (this.playerAvatar && this.transformHero === 'hulk') {
      this.playerAvatar.group.scale.setScalar(1.0 + eased * 0.68);
    }
    if (this.transformTimer <= 0) {
      this.cleanupTransformVfx();
      if (this.playerAvatar) {
        applyAvatarAppearance(this.playerAvatar, this.heroMode, this.devilActive);
      }
    }
  }

  public toggleHeroMode(target: HeroMode): boolean {
    if (this.phase !== 'PLAYING') return false;
    if (target === 'ironman' || target === 'hulk' || target === 'doom' || target === 'thor') {
      return this.selectHeroKit(target, true);
    }
    this.heroMode = 'normal';
    this.heroTimer = 0;
    this.syncWeaponVisibility();
    this.emitHud(true);
    return true;
  }

  public triggerDoomSiphon(): boolean {
    if (this.phase !== 'PLAYING' || this.siphonCooldown > 0.05) return false;
    this.siphonCooldown = 2.6;
    this.audio.doomSiphon();
    this.animeFlashColor = '#10b981';
    this.animeFlashAlpha = 0.4;
    this.shakeTime = 0.42;
    this.shakeMag = 0.18;

    const origin = this.camera.position.clone();
    const radius = 38 + Math.min(40, this.powersAbsorbed * 2);
    let absorbed = 0;
    for (const z of this.zombies) {
      if (z.dead) continue;
      const d = Math.hypot(z.group.position.x - origin.x, z.group.position.z - origin.z);
      if (d <= radius) {
        const from = z.group.position.clone();
        from.y += z.kind === 'boss' ? 2.5 : 1.2;
        const tether = buildSiphonLine(from, origin, 0x34d399);
        this.scene.add(tether.line);
        this.siphonLines.push(tether);
        this.obliterateZombie(z);
        absorbed++;
      }
    }
    this.powersAbsorbed += Math.max(1, absorbed);
    this.doomPowerPct = 100 + this.powersAbsorbed * 15;
    this.hp = this.maxHp;
    const ring = buildShockRing(origin.x, 0.25, origin.z, 0x34d399, Math.min(44, 18 + absorbed * 2));
    this.scene.add(ring.mesh);
    this.activeShockRings.push(ring);
    this.pushNotify(
      `☠ POWER SIPHON! ${absorbed} ज़ॉम्बी खाकर पावर छीनी — Doom Power ${this.doomPowerPct}%!`,
      'gold',
    );
    this.emitHud(true);
    return true;
  }

  public setFlyVertical(v: number): void {
    this.flyVerticalInput = THREE.MathUtils.clamp(v, -1, 1);
  }

  public useAnimePower(power: AnimePowerId): boolean {
    if (this.phase !== 'PLAYING') return false;
    const meta = ANIME_POWERS.find((p) => p.id === power);
    if (!meta) return false;
    if (power !== 'devil' && this.animeCooldowns[power] > 0.05) {
      this.pushNotify(`${meta.label} अभी रिचार्ज हो रहा है (${Math.ceil(this.animeCooldowns[power])}s)`, 'neutral');
      return false;
    }
    if (power === 'devil' && this.devilActive) {
      // Allow toggling off early to land safely!
      this.devilActive = false;
      this.devilTimer = 0;
      this.devilRig.root.visible = false;
      this.pushNotify('Devil Union बंद · नीचे लैंड कर रहे हैं', 'neutral');
      this.emitHud(true);
      return true;
    }
    if (power === 'devil' && this.animeCooldowns.devil > 0.05) {
      this.pushNotify(`Devil Wings अभी रिचार्ज हो रहा है (${Math.ceil(this.animeCooldowns.devil)}s)`, 'neutral');
      return false;
    }

    this.audio.unlock();
    if (this.hiding) this.toggleHide();
    if (this.activeCar && power !== 'devil') {
      // Powers still launch directly from car roof/hood coords!
    } else if (this.activeCar && power === 'devil') {
      this.toggleCar();
    }

    const origin = this.activeCar
      ? new THREE.Vector3(this.activeCar.x, 1.9, this.activeCar.z)
      : this.camera.position.clone();
    const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const flatFwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();

    this.animeCooldowns[power] = meta.cooldown;

    if (power === 'clones') {
      // Naruto Multi Shadow Clone Jutsu: 6 clones + instant puff ring!
      this.audio.shadowClonePoof();
      this.animeFlashColor = '#38bdf8';
      this.animeFlashAlpha = 0.32;
      this.shakeTime = 0.25;
      this.shakeMag = 0.12;
      const ring = buildShockRing(origin.x, 0.2, origin.z, 0x38bdf8, 18);
      this.scene.add(ring.mesh);
      this.activeShockRings.push(ring);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const clone = buildShadowClone();
        const cx = origin.x + Math.cos(a) * 3.4;
        const cz = origin.z + Math.sin(a) * 3.4;
        clone.group.position.set(cx, 0, cz);
        clone.targetOffsetAngle = a;
        this.scene.add(clone.group);
        this.animeAllies.push(clone);
        this.spawnBurst(cx, 1.2, cz, 0xe0f2fe, 8);
      }
      // Instant poof blast damages super-close zombies!
      this.obliterateZombiesInRadius(origin.x, origin.z, 12);
      this.pushNotify('बहु छाया क्लोन जुत्सु! 6 नारुतो क्लोन सभी ज़ॉम्बी को एक बार में मार देंगे!', 'gold');
    } else if (power === 'arise') {
      // Solo Leveling / Senjutsu ARISE: 7 towering violet Shadow Knights!
      this.audio.ariseSummon();
      this.animeFlashColor = '#9333ea';
      this.animeFlashAlpha = 0.4;
      this.shakeTime = 0.45;
      this.shakeMag = 0.2;
      const ring = buildShockRing(origin.x, 0.22, origin.z, 0xa855f7, 28);
      this.scene.add(ring.mesh);
      this.activeShockRings.push(ring);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const soldier = buildShadowSoldier();
        const sx = origin.x + Math.cos(a) * 4.8;
        const sz = origin.z + Math.sin(a) * 4.8;
        soldier.group.position.set(sx, -1.6, sz); // rises menacingly from ground!
        soldier.targetOffsetAngle = a;
        this.scene.add(soldier.group);
        this.animeAllies.push(soldier);
        this.spawnBurst(sx, 0.6, sz, 0xc084fc, 10);
      }
      this.obliterateZombiesInRadius(origin.x, origin.z, 16);
      this.pushNotify('ARISE!! 7 शैडो नाइट्स ज़मीन से उठे — एक वार में ज़ॉम्बी ख़त्म!', 'gold');
    } else if (power === 'devil') {
      // Black Clover Asta Devil Union Wings & Free 3D Flight!
      this.audio.devilTransform();
      this.devilActive = true;
      this.devilTimer = 18;
      this.devilHeightY = Math.max(PLAYER_STAND_HEIGHT + 2.8, this.playerPos.y + 2.8);
      this.devilRig.root.visible = true;
      this.animeFlashColor = '#dc2626';
      this.animeFlashAlpha = 0.45;
      this.shakeTime = 0.42;
      this.shakeMag = 0.22;
      const ring = buildShockRing(origin.x, 0.25, origin.z, 0xef4444, 24);
      this.scene.add(ring.mesh);
      this.activeShockRings.push(ring);
      this.spawnBurst(origin.x, 1.5, origin.z, 0xef4444, 18);
      this.obliterateZombiesInRadius(origin.x, origin.z, 18);
      this.pushNotify('DEVIL UNION! पंखों से उड़ें (Space ऊपर / C नीचे) · क्लिक से Anti-Magic Slash!', 'danger');
    } else if (power === 'kamehameha') {
      // Goku Ultra Kamehameha 110m Cyan-White Beam!
      this.audio.kamehamehaBlast();
      this.animeFlashColor = '#22d3ee';
      this.animeFlashAlpha = 0.42;
      this.shakeTime = 0.65;
      this.shakeMag = 0.24;
      const beamOrigin = origin.clone().addScaledVector(lookDir, 1.4);
      beamOrigin.y -= 0.15;
      const beam = buildKamehamehaBeam(beamOrigin, lookDir);
      this.scene.add(beam.group);
      this.activeBeams.push(beam);
      this.pushNotify('KAMEHAMEHAAA!! सामने के सारे ज़ॉम्बी और बॉस भाप बन गए!', 'gold');
    } else if (power === 'shrine') {
      // Sukuna Malevolent Shrine Domain Expansion!
      this.audio.malevolentShrine();
      this.animeFlashColor = '#991b1b';
      this.animeFlashAlpha = 0.46;
      this.shakeTime = 0.7;
      this.shakeMag = 0.26;
      const center = new THREE.Vector3(origin.x, 0, origin.z);
      const shrine = buildMalevolentShrine(center, this.yaw);
      this.scene.add(shrine.group);
      this.activeShrines.push(shrine);
      this.obliterateZombiesInRadius(origin.x, origin.z, 46);
      this.pushNotify('MALEVOLENT SHRINE! 46m के अंदर सारे ज़ॉम्बी और बॉस कट गए!', 'danger');
    } else if (power === 'purple') {
      // Gojo Hollow Purple Erasure Sphere!
      this.audio.hollowPurple();
      this.animeFlashColor = '#a855f7';
      this.animeFlashAlpha = 0.38;
      this.shakeTime = 0.45;
      this.shakeMag = 0.2;
      const orbOrigin = origin.clone().addScaledVector(lookDir, 3.5);
      const orb = buildHollowPurpleSphere(orbOrigin, lookDir);
      this.scene.add(orb.group);
      this.activePurpleOrbs.push(orb);
      this.pushNotify('HOLLOW PURPLE! रास्ते में आने वाले हर ज़ॉम्बी व बॉस मिट गए!', 'gold');
    } else if (power === 'gear5') {
      // Luffy Gear 5 Bajrang Thunder Fist Slam!
      this.audio.gear5Thunder();
      this.animeFlashColor = '#fde047';
      this.animeFlashAlpha = 0.4;
      const targetPos = new THREE.Vector3(origin.x + flatFwd.x * 16, 0, origin.z + flatFwd.z * 16);
      const slam = buildGear5ThunderSlam(targetPos);
      this.scene.add(slam.group);
      this.activeGear5Slams.push(slam);
      this.pushNotify('GEAR 5 · BAJRANG THUNDER! आसमान से महाकाय मुक्का और बिजली!', 'gold');
    }

    this.emitHud(true);
    return true;
  }

  private obliterateZombie(z: ZombieActor): void {
    if (z.dead) return;
    this.spawnBurst(z.group.position.x, z.kind === 'boss' ? 3.2 : 1.3, z.group.position.z, 0xfef08a, z.kind === 'boss' ? 24 : 8);
    this.damageZombie(z, 999999, true, false);
  }

  private obliterateZombiesInRadius(cx: number, cz: number, radius: number): number {
    let killed = 0;
    for (const z of this.zombies) {
      if (z.dead) continue;
      const d = Math.hypot(z.group.position.x - cx, z.group.position.z - cz);
      if (d <= radius) {
        this.obliterateZombie(z);
        killed++;
      }
    }
    return killed;
  }

  private requestLockIfDesktop(): void {
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    const ua = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation;
    if (ua && !ua.isActive) return;
    if (!isTouch && this.renderer.domElement.requestPointerLock) {
      try {
        const res = this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            // ignore iframe / user-gesture restrictions
          });
        }
      } catch {
        // ignore iframe restrictions
      }
    }
  }

  // ---- Input handlers ----
  private onKeyDown(e: KeyboardEvent): void {
    if (this.phase === 'SHOP') {
      if (e.code === 'Escape' || e.code === 'KeyB') this.closeShop();
      return;
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'PLAYING') this.pauseGame();
      else if (this.phase === 'PAUSED') this.resumeGame();
      return;
    }
    if (this.phase !== 'PLAYING') return;

    this.keys.add(e.code);
    if (e.code === 'KeyF') this.toggleCar();
    else if (e.code === 'KeyG') this.triggerDecoyAttract();
    else if (e.code === 'KeyE') {
      if (!this.toggleHide() && !this.toggleNearbyDoor() && this.isNearAnyShop()) this.openShop();
    } else if (e.code === 'KeyB') this.openShop();
    else if (e.code === 'KeyR') this.triggerReload();
    else if (e.code === 'KeyH') this.useHerb();
    else if (e.code === 'KeyV') this.triggerKnife();
    else if (e.code === 'KeyC' && !this.devilActive && this.heroMode !== 'ironman' && this.heroMode !== 'doom') this.toggleCrouch();
    else if (e.code === 'KeyL') this.toggleFlashlight();
    else if (e.code === 'Digit1') this.switchWeapon('pistol');
    else if (e.code === 'Digit2') this.switchWeapon('shotgun');
    else if (e.code === 'Digit3') this.switchWeapon('smg');
    else if (e.code === 'Digit4') this.switchWeapon('rifle');
    else if (e.code === 'Digit5' || e.code === 'F5') {
      e.preventDefault();
      this.toggleCameraMode();
    }
    else if (e.code === 'KeyZ') this.useAnimePower('clones');
    else if (e.code === 'KeyX') this.useAnimePower('arise');
    else if (e.code === 'KeyT') this.useAnimePower('devil');
    else if (e.code === 'KeyK') this.useAnimePower('kamehameha');
    else if (e.code === 'KeyJ') this.useAnimePower('shrine');
    else if (e.code === 'KeyO') this.useAnimePower('purple');
    else if (e.code === 'KeyI') this.useAnimePower('gear5');
    else if (e.code === 'KeyM') this.selectHeroKit('thor', true);
    else if (e.code === 'KeyU') this.selectHeroKit('ironman', true);
    else if (e.code === 'KeyN') this.selectHeroKit('hulk', true);
    else if (e.code === 'KeyY') this.selectHeroKit('doom', true);
    else if (e.code === 'KeyQ') this.triggerDoomSiphon();
    else if (e.code === 'BracketLeft') this.cycleAttack(-1);
    else if (e.code === 'BracketRight') this.cycleAttack(1);
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private onWheel(e: WheelEvent): void {
    if (this.phase !== 'PLAYING' || this.activeCar) return;
    if (this.heroMode !== 'normal') {
      this.cycleAttack(e.deltaY > 0 ? 1 : -1);
      return;
    }
    const list = (['pistol', 'shotgun', 'smg', 'rifle'] as WeaponId[]).filter((w) =>
      this.ownedWeapons.has(w),
    );
    if (list.length <= 1) return;
    const idx = list.indexOf(this.weapon);
    const next = list[(idx + (e.deltaY > 0 ? 1 : -1) + list.length) % list.length];
    this.switchWeapon(next);
  }

  private onPointerLockChange(): void {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud(true);
  }

  private onMouseMove(e: MouseEvent): void {
    if (this.phase !== 'PLAYING' || this.activeCar) return;
    if (this.pointerLocked) {
      this.addLookDelta(e.movementX, e.movementY);
    } else if (this.draggingLook) {
      this.addLookDelta(e.clientX - this.lastDragX, e.clientY - this.lastDragY);
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
  }

  private onMouseDown(e: MouseEvent): void {
    if (this.phase !== 'PLAYING') return;
    this.audio.unlock();
    if (e.button === 2) {
      this.adsActive = true;
      return;
    }
    if (this.activeCar) return;
    if (!this.pointerLocked) {
      this.draggingLook = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.requestLockIfDesktop();
    }
    this.fireHeld = true;
    this.tryShoot();
  }

  private onMouseUp(): void {
    this.draggingLook = false;
    this.fireHeld = false;
    this.adsActive = false;
  }

  private handleResize(): void {
    const w = Math.max(320, this.container.clientWidth);
    const h = Math.max(240, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.postFX) {
      this.postFX.setSize(w, h, this.renderer.getPixelRatio());
    }
  }

  // ---- Combat & Physics ----

  private executeHeroAttack(atk: HeroAttackDef): void {
    const origin = this.camera.position.clone();
    const px = this.playerPos.x;
    const pz = this.playerPos.z;
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const flatFwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();

    this.heroAttackCooldown = atk.vfx === 'orbital' || atk.vfx === 'meteor' ? 0.36 : 0.22;
    this.heroPunchTimer = 0.3;
    this.heroPunchSide *= -1;
    if (atk.hero === 'thor') this.mjolnirSwingTimer = 0.42;
    this.animeFlashColor = atk.color;
    this.animeFlashAlpha = 0.24;
    this.shakeTime = 0.24;
    this.shakeMag = atk.vfx === 'orbital' || atk.vfx === 'smash' ? 0.24 : 0.14;

    if (atk.vfx === 'beam') {
      this.audio.kamehamehaBlast();
      const beam = buildKamehamehaBeam(origin.clone().addScaledVector(dir, 1.0), dir);
      beam.core.material = new THREE.MeshBasicMaterial({ color: atk.secondaryHex, transparent: true, opacity: 0.96, side: THREE.DoubleSide, depthWrite: false });
      beam.outer.material = new THREE.MeshBasicMaterial({ color: atk.colorHex, transparent: true, opacity: 0.68, side: THREE.DoubleSide, depthWrite: false });
      beam.core.scale.set(0.45, 1, 0.45);
      beam.outer.scale.set(0.62, 1, 0.62);
      beam.life = 0.36;
      beam.maxLife = 0.36;
      this.scene.add(beam.group);
      this.activeBeams.push(beam);
      this.obliterateZombiesInRadius(px + flatFwd.x * atk.radius, pz + flatFwd.z * atk.radius, atk.radius);
    } else if (atk.vfx === 'missile') {
      this.audio.repulsorLaser();
      const shots = Math.max(1, atk.count);
      for (let i = 0; i < shots; i++) {
        const spread = (i - (shots - 1) / 2) * 0.12;
        const shotDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spread).normalize();
        const tx = px + shotDir.x * (14 + (i % 3) * 8);
        const tz = pz + shotDir.z * (14 + (i % 3) * 8);
        const wave = buildAntiMagicSlash(origin.clone().addScaledVector(shotDir, 1.8), shotDir);
        wave.mesh.scale.setScalar(0.55);
        const colHex = i % 2 === 0 ? atk.colorHex : atk.secondaryHex;
        wave.mesh.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const m = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
            if (m && m.color) m.color.setHex(colHex);
          }
        });
        this.scene.add(wave.mesh);
        this.activeSlashes.push(wave);
        this.spawnBurst(tx, 1.4, tz, atk.colorHex, 8);
        this.obliterateZombiesInRadius(tx, tz, 14);
      }
    } else if (atk.vfx === 'lightning') {
      this.audio.mjolnirThunder();
      const count = Math.max(4, atk.count);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const dist = 4 + Math.random() * atk.radius;
        const bx = px + Math.cos(a) * dist;
        const bz = pz + Math.sin(a) * dist;
        const bolt = buildLightningBolt(bx, bz, i % 3 === 0 ? atk.secondaryHex : atk.colorHex, 48);
        this.scene.add(bolt.mesh);
        this.lightningBolts.push(bolt);
        this.spawnBurst(bx, 1.0, bz, atk.colorHex, 6);
      }
      this.obliterateZombiesInRadius(px, pz, atk.radius + 6);
    } else if (atk.vfx === 'nova') {
      this.audio.hulkSmash();
      const ring = buildShockRing(px, 0.25, pz, atk.colorHex, atk.radius);
      this.scene.add(ring.mesh);
      this.activeShockRings.push(ring);
      const ring2 = buildShockRing(px, 1.4, pz, atk.secondaryHex, atk.radius * 0.72);
      this.scene.add(ring2.mesh);
      this.activeShockRings.push(ring2);
      this.obliterateZombiesInRadius(px, pz, atk.radius);
    } else if (atk.vfx === 'slash') {
      this.audio.antiMagicSlash();
      const waves = Math.max(1, atk.count);
      for (let i = 0; i < waves; i++) {
        const ang = (i - (waves - 1) / 2) * 0.24;
        const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang).normalize();
        const slash = buildAntiMagicSlash(origin.clone().addScaledVector(d, 2.1), d);
        const colHex = i % 2 === 0 ? atk.colorHex : atk.secondaryHex;
        slash.mesh.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const m = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
            if (m && m.color) m.color.setHex(colHex);
          }
        });
        this.scene.add(slash.mesh);
        this.activeSlashes.push(slash);
      }
      this.obliterateZombiesInRadius(px + flatFwd.x * 12, pz + flatFwd.z * 12, atk.radius);
    } else if (atk.vfx === 'meteor') {
      this.audio.gear5Thunder();
      const count = Math.max(1, atk.count);
      for (let i = 0; i < count; i++) {
        const tx = px + flatFwd.x * (10 + i * 7) + (Math.random() - 0.5) * 10;
        const tz = pz + flatFwd.z * (10 + i * 7) + (Math.random() - 0.5) * 10;
        const slam = buildGear5ThunderSlam(new THREE.Vector3(tx, 0, tz));
        this.scene.add(slam.group);
        this.activeGear5Slams.push(slam);
      }
    } else if (atk.vfx === 'vortex') {
      this.audio.hollowPurple();
      const orb = buildHollowPurpleSphere(origin.clone().addScaledVector(dir, 3.2), dir);
      orb.group.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
          if (m && m.color) m.color.setHex(atk.colorHex);
        }
      });
      this.scene.add(orb.group);
      this.activePurpleOrbs.push(orb);
      this.obliterateZombiesInRadius(px, pz, atk.radius * 0.75);
    } else if (atk.vfx === 'smash') {
      this.audio.hulkSmash();
      const hits = Math.max(1, atk.count);
      for (let i = 0; i < hits; i++) {
        const sx = px + flatFwd.x * (5 + i * 6);
        const sz = pz + flatFwd.z * (5 + i * 6);
        const ring = buildShockRing(sx, 0.25, sz, atk.colorHex, atk.radius);
        this.scene.add(ring.mesh);
        this.activeShockRings.push(ring);
        this.spawnBurst(sx, 1.0, sz, atk.secondaryHex, 14);
        this.obliterateZombiesInRadius(sx, sz, atk.radius);
      }
    } else if (atk.vfx === 'siphon') {
      this.audio.doomSiphon();
      let count = 0;
      for (const z of this.zombies) {
        if (z.dead) continue;
        const d = Math.hypot(z.group.position.x - px, z.group.position.z - pz);
        if (d <= atk.radius) {
          const from = z.group.position.clone();
          from.y += z.kind === 'boss' ? 2.5 : 1.2;
          const tether = buildSiphonLine(from, origin, atk.colorHex);
          this.scene.add(tether.line);
          this.siphonLines.push(tether);
          this.obliterateZombie(z);
          count++;
        }
      }
      this.powersAbsorbed += Math.max(1, count);
      this.doomPowerPct = 100 + this.powersAbsorbed * 15;
      this.hp = this.maxHp;
      const ring = buildShockRing(px, 0.25, pz, atk.colorHex, Math.min(44, atk.radius));
      this.scene.add(ring.mesh);
      this.activeShockRings.push(ring);
    } else if (atk.vfx === 'orbital') {
      this.audio.mjolnirThunder();
      this.audio.kamehamehaBlast();
      const count = Math.max(3, atk.count);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const dist = i === 0 ? 12 : 8 + (i % 4) * 9;
        const ox = px + Math.cos(a) * dist;
        const oz = pz + Math.sin(a) * dist;
        const bolt = buildLightningBolt(ox, oz, i % 2 === 0 ? atk.colorHex : atk.secondaryHex, 58);
        bolt.mesh.scale.set(2.4, 1.0, 2.4);
        this.scene.add(bolt.mesh);
        this.lightningBolts.push(bolt);
        this.spawnBurst(ox, 1.6, oz, atk.secondaryHex, 10);
      }
      const ring = buildShockRing(px, 0.3, pz, atk.colorHex, atk.radius);
      this.scene.add(ring.mesh);
      this.activeShockRings.push(ring);
      this.obliterateZombiesInRadius(px, pz, atk.radius);
    } else if (atk.vfx === 'frost') {
      this.audio.shadowClonePoof();
      for (let i = 0; i < Math.max(4, atk.count); i++) {
        const a = (i / Math.max(4, atk.count)) * Math.PI * 2;
        const fx = px + Math.cos(a) * (8 + (i % 3) * 8);
        const fz = pz + Math.sin(a) * (8 + (i % 3) * 8);
        const bolt = buildLightningBolt(fx, fz, 0x67e8f9, 32);
        this.scene.add(bolt.mesh);
        this.lightningBolts.push(bolt);
        this.spawnBurst(fx, 1.4, fz, 0xe0f2fe, 10);
      }
      const ring = buildShockRing(px, 0.25, pz, 0x67e8f9, atk.radius);
      this.scene.add(ring.mesh);
      this.activeShockRings.push(ring);
      this.obliterateZombiesInRadius(px, pz, atk.radius);
    } else if (atk.vfx === 'fire') {
      this.audio.repulsorLaser();
      const count = Math.max(4, atk.count);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const fx = px + Math.cos(a) * (6 + (i % 3) * 6);
        const fz = pz + Math.sin(a) * (6 + (i % 3) * 6);
        this.spawnBurst(fx, 1.5, fz, i % 2 === 0 ? atk.colorHex : atk.secondaryHex, 14);
      }
      const ring = buildShockRing(px, 0.25, pz, atk.colorHex, atk.radius);
      this.scene.add(ring.mesh);
      this.activeShockRings.push(ring);
      this.obliterateZombiesInRadius(px, pz, atk.radius);
    } else if (atk.vfx === 'shield') {
      this.audio.doomTransform();
      this.hp = this.maxHp;
      this.stamina = this.maxStamina;
      const ring = buildShockRing(px, 0.25, pz, atk.colorHex, atk.radius);
      this.scene.add(ring.mesh);
      this.activeShockRings.push(ring);
      const ring2 = buildShockRing(px, 2.2, pz, atk.secondaryHex, atk.radius * 0.8);
      this.scene.add(ring2.mesh);
      this.activeShockRings.push(ring2);
      this.obliterateZombiesInRadius(px, pz, atk.radius);
    }
  }

  private tryShoot(): void {
    if (this.phase !== 'PLAYING' || this.activeCar) return;

    // 60 Selectable Hero Attacks (15 each for Iron Man, Hulk, Dr. Doom, Thor)!
    if (this.heroMode !== 'normal' && !this.devilActive) {
      if (this.heroAttackCooldown > 0) return;
      const atk = HERO_ATTACKS[this.selectedHeroKit]?.[this.selectedAttackIndex];
      if (atk) {
        this.executeHeroAttack(atk);
        return;
      }
    }

    // In Devil Union mode, clicking launches giant Anti-Magic crescent slashes (infinite, zero ammo!)
    if (this.devilActive) {
      if (this.slashCooldown > 0) return;
      this.slashCooldown = 0.24;
      this.audio.antiMagicSlash();
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
      const start = this.camera.position.clone().addScaledVector(dir, 2.2);
      const wave = buildAntiMagicSlash(start, dir);
      this.scene.add(wave.mesh);
      this.activeSlashes.push(wave);
      this.shakeTime = 0.12;
      this.shakeMag = 0.08;
      return;
    }
    if (this.reloading || this.fireCooldown > 0) return;
    const spec = WEAPONS[this.weapon];
    if (this.ammoInMag[this.weapon] <= 0) {
      if (this.reserveAmmo[this.weapon] > 0) {
        this.triggerReload();
      } else {
        this.fireCooldown = 0.35;
        this.audio.emptyClick();
        this.pushNotify('एमो खत्म! घरों के अंदर लूटें या शॉप से खरीदें!', 'danger');
      }
      return;
    }

    this.ammoInMag[this.weapon] -= 1;
    this.fireCooldown = spec.fireDelay;
    this.recoil = Math.min(0.14, this.recoil + (this.weapon === 'shotgun' ? 0.095 : this.weapon === 'rifle' ? 0.11 : 0.036));
    this.muzzleTimer = 0.06;
    this.muzzleLight.intensity = 4.6;
    this.weaponModel.muzzleFlash.visible = true;

    if (this.weapon === 'pistol') this.audio.pistolShot();
    else if (this.weapon === 'shotgun') this.audio.shotgunBlast();
    else if (this.weapon === 'smg') this.audio.smgShot();
    else this.audio.rifleShot();

    const dmgMult = 1 + (this.damageLevel - 1) * 0.4;
    const targets: THREE.Object3D[] = [];
    for (const z of this.zombies) {
      if (!z.dead) targets.push(z.group);
    }
    for (const b of this.barrels) {
      if (!b.exploded) targets.push(b.mesh);
    }

    for (let p = 0; p < spec.pellets; p++) {
      const sp = this.adsActive ? spec.spread * 0.45 : spec.spread;
      _rayOrigin.copy(this.camera.position);
      this.camera.getWorldDirection(_rayDir);
      _rayDir.x += (Math.random() - 0.5) * sp;
      _rayDir.y += (Math.random() - 0.5) * sp;
      _rayDir.z += (Math.random() - 0.5) * sp;
      _rayDir.normalize();

      this.raycaster.set(_rayOrigin, _rayDir);
      this.raycaster.far = spec.range;
      const hits = this.raycaster.intersectObjects(targets, true);
      if (hits.length === 0) continue;

      const hit = hits[0];
      const zId = hit.object.userData.zombieId as number | undefined;
      if (zId !== undefined) {
        const z = this.zombies.find((a) => a.id === zId && !a.dead);
        if (z) {
          const isHead = Boolean(hit.object.userData.isHead);
          const raw = spec.damage * dmgMult * (isHead ? 2.25 : 1);
          this.damageZombie(z, raw, isHead, false);
          this.spawnBurst(hit.point.x, hit.point.y, hit.point.z, 0xa81616, isHead ? 7 : 3);
        }
        continue;
      }

      // Check barrel hit
      for (const b of this.barrels) {
        if (!b.exploded && hit.object.parent === b.mesh) {
          b.hp -= spec.damage;
          this.spawnBurst(hit.point.x, hit.point.y, hit.point.z, 0xffaa33, 5);
          if (b.hp <= 0) this.explodeBarrel(b);
          break;
        }
      }
    }

    if (this.ammoInMag[this.weapon] <= 0 && this.reserveAmmo[this.weapon] > 0) {
      this.triggerReload();
    }
  }

  private damageZombie(z: ZombieActor, amount: number, isHeadshot: boolean, byPartner: boolean): void {
    if (z.dead) return;
    z.hp = Math.max(0, z.hp - amount);
    z.hitFlash = 0.14;
    if (!byPartner) {
      this.hitMarker = 0.18;
      this.hitMarkerHeadshot = isHeadshot;
      this.audio.hitmarker(isHeadshot);
      this.targetEnemy = { name: z.displayName, kind: z.kind, hp: Math.ceil(z.hp), maxHp: z.maxHp };
      this.targetEnemyTimer = 3.2;
    }

    if (z.hp <= 0) {
      z.dead = true;
      z.deathTimer = 2.2;
      this.audio.zombieDeath();
      this.kills += 1;
      if (byPartner) this.partnerKills += 1;
      if (isHeadshot) this.headshots += 1;
      this.lei += z.leiReward;
      this.score += isSuperBoss(z) ? z.scoreReward : z.leiReward * 2;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        writeBestScore(this.bestScore);
      }

      if (this.heroMode === 'doom' && !byPartner) {
        this.powersAbsorbed += 1;
        this.doomPowerPct = 100 + this.powersAbsorbed * 15;
      }

      if (isSuperBoss(z)) {
        this.bossesDefeated += 1;
        this.hulkCapsules += 1;
        // Record this castle defeated so revisiting won't respawn same boss right away
        for (const [, chunk] of this.chunks) {
          if (chunk.castle && Math.hypot(chunk.castle.x - z.homeX, chunk.castle.z - z.homeZ) < 10) {
            chunk.castle.bossDefeated = true;
            this.defeatedCastleKeys.add(chunk.key);
          }
        }
        this.shakeTime = 0.55;
        this.shakeMag = 0.25;
        this.pushNotify(
          `${z.displayName} पराजित! +${z.leiReward} Lei इनाम! आगे और भी खतरनाक बॉस हैं!`,
          'gold',
        );
      }
    }
  }

  private explodeBarrel(b: BarrelItem): void {
    if (b.exploded) return;
    b.exploded = true;
    b.mesh.visible = false;
    this.audio.explosion();
    this.shakeTime = 0.42;
    this.shakeMag = 0.24;
    this.spawnBurst(b.x, 0.9, b.z, 0xff7722, 18);
    this.spawnBurst(b.x, 1.2, b.z, 0x333333, 12);

    for (const z of this.zombies) {
      if (z.dead) continue;
      const d = Math.hypot(z.group.position.x - b.x, z.group.position.z - b.z);
      if (d < 9.5) {
        // Massive explosion bonus against tough zombies & bosses!
        this.damageZombie(z, z.kind === 'boss' ? 1600 : 1200, false, false);
      }
    }
    const pd = Math.hypot(this.playerPos.x - b.x, this.playerPos.z - b.z);
    if (pd < 6 && !this.activeCar) this.applyPlayerDamage(Math.round(22 * (1 - pd / 7)));
  }

  private applyPlayerDamage(amount: number): void {
    if (this.phase !== 'PLAYING' || this.isPlayerProtected()) return;
    const armorMult = 1 / (1 + (this.armorLevel - 1) * 0.2);
    const dmg = Math.max(2, Math.round(amount * armorMult));
    this.hp = Math.max(0, this.hp - dmg);
    this.damageFlash = 0.45;
    this.shakeTime = 0.16;
    this.shakeMag = 0.08;
    this.audio.playerHurt();
    if (this.hp <= 0) {
      this.phase = 'GAME_OVER';
      this.audio.setCarEngine(false, 0, false);
      if (document.pointerLockElement) document.exitPointerLock();
      this.emitHud(true);
    }
  }

  private isInsideSafeZone(x: number, z: number): boolean {
    for (const s of this.safeZones) {
      if (Math.hypot(x - s.x, z - s.z) < s.radius) return true;
    }
    return false;
  }

  private isInsideClosedHouse(x: number, z: number, pad = 0.1): boolean {
    for (const h of this.houses) {
      if (!h.doorOpen && x > h.minX - pad && x < h.maxX + pad && z > h.minZ - pad && z < h.maxZ + pad) {
        return true;
      }
    }
    return false;
  }

  private isPlayerProtected(): boolean {
    // Cars, Hiding Wardrobes, Devil Union, Iron Man, Hulk, and unbeatable Doctor Doom!
    if (this.activeCar || this.hiding || this.devilActive || this.heroMode !== 'normal') return true;
    return (
      this.isInsideSafeZone(this.playerPos.x, this.playerPos.z) ||
      this.isInsideClosedHouse(this.playerPos.x, this.playerPos.z)
    );
  }

  private isNearAnyShop(): boolean {
    for (const s of this.safeZones) {
      if (Math.hypot(this.playerPos.x - s.shopX, this.playerPos.z - s.shopZ) < 5.5) return true;
    }
    return false;
  }

  private resolveCollisions(pos: THREE.Vector3, radius: number, footY = this.castleFootY): void {
    for (const col of this.colliders) {
      if (!col.active) continue;
      const closestX = Math.max(col.minX, Math.min(pos.x, col.maxX));
      const closestZ = Math.max(col.minZ, Math.min(pos.z, col.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          pos.z += radius;
        }
      }
    }
    if (this.horrorCastle) {
      this.horrorCastle.resolveCollision(pos, radius, footY);
    }
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count: number): void {
    if (this.particles.length > 90) return;
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(x, y, z);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 6,
        vy: 1.5 + Math.random() * 4,
        vz: (Math.random() - 0.5) * 6,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
      });
    }
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3, colorHex: number): void {
    const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.92 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.12 });
  }

  private spawnAcidVolley(boss: SuperBossActor): void {
    const start = new THREE.Vector3(boss.group.position.x, 2.2 * (boss.maxHp > 25000 ? 1.3 : 1), boss.group.position.z);
    const baseDir = new THREE.Vector3(
      this.playerPos.x - start.x,
      this.playerPos.y - 0.3 - start.y,
      this.playerPos.z - start.z,
    ).normalize();
    const count = boss.acidCount;
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * 0.16;
      const dir = baseDir.clone().applyAxisAngle(_up, spread);
      const mesh = new THREE.Mesh(this.acidGeo, this.acidMat);
      mesh.position.copy(start);
      this.scene.add(mesh);
      this.projectiles.push({
        mesh,
        vx: dir.x * 18,
        vy: dir.y * 18,
        vz: dir.z * 18,
        life: 3.4,
        damage: 18 + boss.bossTier * 3,
      });
    }
    this.audio.acidSpit();
  }

  private spawnInfiniteZombies(dt: number): void {
    // Clean up far-away regular zombies (keep bosses attached to their loaded castle)
    const refX = this.activeCar ? this.activeCar.x : this.playerPos.x;
    const refZ = this.activeCar ? this.activeCar.z : this.playerPos.z;
    this.zombies = this.zombies.filter((z) => {
      if (z.kind !== 'boss' && Math.hypot(z.group.position.x - refX, z.group.position.z - refZ) > 95) {
        this.scene.remove(z.group);
        return false;
      }
      return true;
    });

    const regularCount = this.zombies.filter((z) => z.kind !== 'boss' && !z.dead).length;
    if (regularCount >= MAX_ACTIVE_ZOMBIES) return;

    this.zombieSpawnTimer -= dt;
    if (this.zombieSpawnTimer > 0) return;
    this.zombieSpawnTimer = 0.55;

    for (let tries = 0; tries < 6; tries++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 22 + Math.random() * 34;
      const sx = refX + Math.cos(angle) * dist;
      const sz = refZ + Math.sin(angle) * dist;
      if (this.isInsideSafeZone(sx, sz) || this.isInsideClosedHouse(sx, sz, 1.5)) continue;

      // 50 Completely Distinct Zombie Archetypes with unique colors, proportions & 3D silhouettes!
      const arch = ZOMBIE_ARCHETYPES[Math.floor(Math.random() * ZOMBIE_ARCHETYPES.length)];
      const kind: ZombieKind =
        arch.feature === 'giant_club' || arch.feature === 'shield'
          ? 'brute'
          : arch.feature === 'toxic_aura' || arch.feature === 'orb_ring'
            ? 'spitter'
            : arch.speed > 4.6
              ? 'runner'
              : 'shambler';
      const z = buildZombieActor(this.nextZombieId++, kind, sx, sz);
      z.maxHp = arch.hp;
      z.hp = arch.hp;
      z.speed = arch.speed;
      z.damage = arch.damage;
      z.displayName = `Lv.${arch.level} ${arch.name}`;
      z.bodyMat.color.setHex(arch.outfitColor);
      z.bodyMat.emissive.setHex(arch.accentColor);
      z.bodyMat.emissiveIntensity = 0.22;
      z.group.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (m && m !== z.bodyMat && m.isMeshStandardMaterial && m.color && child.position.y > 1.35) {
            m.color.setHex(arch.skinColor);
          }
        }
      });
      z.group.scale.set(arch.widthScale, arch.heightScale, arch.widthScale);
      this.attachZombieFeature(z.group, arch.feature, arch.accentColor);
      z.leiReward = Math.round(z.leiReward * (1.5 + arch.id * 0.08));
      this.scene.add(z.group);
      this.zombies.push(z);
      break;
    }
  }

  private attachZombieFeature(group: THREE.Group, feature: ZombieFeature, color: number): void {
    const basic = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.88 });
    const std = new THREE.MeshStandardMaterial({
      color,
      metalness: 0.72,
      roughness: 0.26,
      emissive: color,
      emissiveIntensity: 0.45,
    });
    if (feature === 'horns') {
      for (const sx of [-1, 1]) {
        const h = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.44, 6), std);
        h.position.set(sx * 0.18, 1.98, 0.04);
        h.rotation.z = sx * -0.45;
        group.add(h);
      }
    } else if (feature === 'crown') {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.22, 6), std);
      c.position.set(0, 2.04, 0);
      group.add(c);
    } else if (feature === 'halo') {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 20), basic);
      halo.rotation.x = Math.PI / 2;
      halo.position.set(0, 2.16, 0);
      group.add(halo);
    } else if (feature === 'wings') {
      for (const sx of [-1, 1]) {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.52, 0.06), std);
        w.position.set(sx * 0.62, 1.48, -0.25);
        w.rotation.z = sx * 0.4;
        group.add(w);
      }
    } else if (feature === 'spikes') {
      for (let i = -1; i <= 1; i++) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.52, 5), std);
        sp.position.set(i * 0.24, 1.56, -0.24);
        sp.rotation.x = -0.6;
        group.add(sp);
      }
    } else if (feature === 'shield') {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.92, 0.1), std);
      sh.position.set(-0.56, 1.12, 0.28);
      group.add(sh);
    } else if (feature === 'giant_club') {
      const club = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.09, 1.35, 7), std);
      club.position.set(0.55, 1.18, 0.36);
      club.rotation.x = 0.65;
      group.add(club);
    } else if (feature === 'orb_ring') {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), basic);
        orb.position.set(Math.cos(a) * 0.72, 1.45, Math.sin(a) * 0.72);
        group.add(orb);
      }
    } else if (feature === 'flame_aura' || feature === 'ice_aura' || feature === 'toxic_aura' || feature === 'void_aura') {
      const auraColor =
        feature === 'flame_aura' ? 0xf97316 : feature === 'ice_aura' ? 0x67e8f9 : feature === 'toxic_aura' ? 0x84cc16 : 0xa855f7;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.88, 0.06, 6, 20),
        new THREE.MeshBasicMaterial({ color: auraColor, transparent: true, opacity: 0.75 }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.25;
      group.add(ring);
    }
  }

  private pushNotify(text: string, tone: HudNotification['tone']): void {
    this.notification = { id: this.notifySeq++, text, tone };
    this.notifyTimer = 3.2;
  }

  // ---- Main Update Loop ----

  private update(dt: number): void {
    this.elapsed += dt;

    // Update Multi-Layer Particle System + Volumetric Fog/God-Rays + Planar Reflections!
    const cx = this.activeCar ? this.activeCar.x : this.playerPos.x;
    const cz = this.activeCar ? this.activeCar.z : this.playerPos.z;
    this.particleFX.update(dt, this.elapsed, cx, cz);
    this.volumetricFog.update(this.elapsed, cx, cz);
    this.planarReflect.snapNearPlayer(cx, cz, CHUNK_SIZE * ROAD_EVERY);

    // Dynamic Indoor / Outdoor Horror Atmosphere + Nearest-6 Castle Torch Lights!
    const inCastleNow = this.horrorCastle ? this.horrorCastle.isInside(cx, cz) : false;
    const inHouseNow = this.isInsideClosedHouse(cx, cz);
    this.applyAtmosphereLighting(inCastleNow, inHouseNow);
    if (this.horrorCastle) {
      const torchScale = inCastleNow ? 1.55 : this.timeMode === 'horror_night' ? 1.0 : 0.45;
      this.horrorCastle.updateLights(cx, this.castleFootY + 1.8, cz, this.elapsed, torchScale);
    }
    // Flashlight volumetric beam intensity + eerie boss flicker!
    const flActive = this.flashlightOn && !this.hiding && !this.activeCar;
    const flBase = inCastleNow ? 9.5 : inHouseNow ? 6.2 : this.timeMode === 'horror_night' ? 5.6 : 1.4;
    const bossNear = this.zombies.some((z) => isSuperBoss(z) && !z.dead && Math.hypot(z.group.position.x - cx, z.group.position.z - cz) < 20);
    const flFlicker = bossNear && Math.sin(this.elapsed * 37) > 0.92 ? 0.35 : 1.0;
    this.flashlight.intensity = flActive ? flBase * flFlicker : 0;
    this.flashlightCone.visible = flActive && (inCastleNow || inHouseNow || this.timeMode === 'horror_night');

    // Keep infinite sky, sun, shadow frustum & repeating ground locked to player world coords!
    this.skyDome.position.set(cx, 0, cz);
    this.sunDisc.position.set(cx + 95, 110, cz - 155);
    this.sunDisc.lookAt(cx, 0, cz);
    this.sunHalo.position.set(cx + 95, 110, cz - 155);
    this.sunLight.position.set(cx + 55, 88, cz + 48);
    this.sunLight.target.position.set(cx, 0, cz);
    this.sunLight.target.updateMatrixWorld();

    // Infinite ground plane follows player seamlessly (UV offset keeps grass crisp & stationary!)
    this.groundMesh.position.set(cx, 0, cz);
    const uvScale = 48 / 520;
    this.textures.snowGround.offset.set(cx * uvScale, -cz * uvScale);
    this.textures.snowBump.offset.set(cx * uvScale, -cz * uvScale);
    this.textures.snowNormal.offset.set(cx * uvScale, -cz * uvScale);
    this.textures.snowRoughness.offset.set(cx * uvScale, -cz * uvScale);

    // Update per-pixel motion blur velocity (zero when camera & vehicle are still!)
    const dYaw = this.yaw - this.prevCamYaw;
    const dPitch = this.pitch - this.prevCamPitch;
    this.prevCamYaw = this.yaw;
    this.prevCamPitch = this.pitch;
    this.motionVelX = THREE.MathUtils.damp(this.motionVelX, THREE.MathUtils.clamp(-dYaw * 0.55, -0.05, 0.05), 14, dt);
    this.motionVelY = THREE.MathUtils.damp(this.motionVelY, THREE.MathUtils.clamp(dPitch * 0.55, -0.05, 0.05), 14, dt);
    const carBlur = this.activeCar ? Math.min(0.032, Math.abs(this.activeCar.speed) * 0.0007) : 0;
    const sprintBlur = !this.activeCar && this.sprinting ? 0.008 : 0;
    this.motionRadial = THREE.MathUtils.damp(this.motionRadial, carBlur + sprintBlur, 10, dt);
    if (this.postFX) {
      this.postFX.setMotionAndAO(
        this.motionVelX,
        this.motionVelY,
        this.motionRadial,
        this.elapsed,
        this.realism.motionBlur,
        this.realism.ambientOcclusion,
        this.realism.colorGrade,
      );
    }

    // Smoothly animate house doors opening / closing
    for (const h of this.houses) {
      const target = h.doorOpen ? -Math.PI * 0.58 : 0;
      if (Math.abs(h.doorAngle - target) > 0.005) {
        h.doorAngle = THREE.MathUtils.damp(h.doorAngle, target, 8.5, dt);
        h.doorPivot.rotation.y = h.doorAngle;
      }
    }

    if (this.phase === 'TITLE_MENU') {
      const a = this.elapsed * 0.14;
      this.camera.position.set(Math.sin(a) * 28, 13, 18 + Math.cos(a) * 22);
      this.camera.lookAt(0, 3, -6);
      this.weaponModel.root.visible = false;
      if (this.playerAvatar) this.playerAvatar.group.visible = false;
      return;
    }

    if (this.phase !== 'PLAYING') {
      this.audio.setCarEngine(false, 0, false);
      return;
    }

    this.playTime += dt;
    if (this.notifyTimer > 0) {
      this.notifyTimer -= dt;
      if (this.notifyTimer <= 0) this.notification = null;
    }
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 1.4);
    if (this.hitMarker > 0) this.hitMarker = Math.max(0, this.hitMarker - dt * 1.2);
    if (this.targetEnemyTimer > 0) {
      this.targetEnemyTimer -= dt;
      if (this.targetEnemyTimer <= 0) this.targetEnemy = null;
    }
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.knifeTimer > 0) this.knifeTimer -= dt;
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) {
        this.muzzleLight.intensity = 0;
        this.weaponModel.muzzleFlash.visible = false;
      }
    }
    this.recoil = THREE.MathUtils.damp(this.recoil, 0, 12, dt);

    // Stream infinite chunks around player / vehicle!
    this.updateChunkStreaming();

    // Update Player Movement OR Vehicle Driving Physics
    if (this.activeCar) {
      this.updateVehicleDriving(this.activeCar, dt);
    } else {
      this.syncWeaponVisibility();
      this.updateFootMovement(dt);
    }

    // Regenerate HP inside Safe Zones & Closed Houses!
    const inSafe = this.isInsideSafeZone(this.playerPos.x, this.playerPos.z);
    const inHouse = this.isInsideClosedHouse(this.playerPos.x, this.playerPos.z);
    if (!this.activeCar && (inSafe || inHouse) && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + (inSafe ? 12 : 6) * dt);
    }

    // Check pickups (works on foot AND while driving over them!)
    for (const p of this.pickups) {
      if (p.collected) continue;
      p.mesh.rotation.y += dt * 1.6;
      const d = Math.hypot(this.playerPos.x - p.x, this.playerPos.z - p.z);
      if (d < (this.activeCar ? 3.8 : 2.3)) {
        p.collected = true;
        p.mesh.visible = false;
        const pid = p.mesh.userData.pickupId as string | undefined;
        if (pid) this.collectedPickupKeys.add(pid);
        this.collectPickup(p);
      }
    }

    // Update Infinite Zombies + Super Bosses + Squad + Anime Superpowers
    this.spawnInfiniteZombies(dt);
    this.updatePartner(dt);
    this.updateZombies(dt);
    this.updateAnimePowers(dt);
    this.updateParticlesAndProjectiles(dt);

    if (this.elapsed - this.lastHudEmit > 0.085) {
      this.emitHud(false);
    }
  }

  private updateAnimePowers(dt: number): void {
    if (this.slashCooldown > 0) this.slashCooldown -= dt;
    if (this.mjolnirCooldown > 0) this.mjolnirCooldown = Math.max(0, this.mjolnirCooldown - dt);
    if (this.siphonCooldown > 0) this.siphonCooldown = Math.max(0, this.siphonCooldown - dt);
    if (this.heroAttackCooldown > 0) this.heroAttackCooldown = Math.max(0, this.heroAttackCooldown - dt);
    if (this.heroPunchTimer > 0) this.heroPunchTimer = Math.max(0, this.heroPunchTimer - dt);
    this.updateTransformationAnim(dt);
    if (this.mjolnirSwingTimer > 0) {
      this.mjolnirSwingTimer = Math.max(0, this.mjolnirSwingTimer - dt);
      const sw = 1 - this.mjolnirSwingTimer / 0.42;
      this.mjolnirRig.root.rotation.x = -Math.sin(sw * Math.PI) * 1.45;
      if (this.mjolnirSwingTimer <= 0) this.syncWeaponVisibility();
    }
    if (this.heroMode !== 'normal') {
      if (this.fireHeld) this.tryShoot();
      if (this.heroMode === 'ironman') {
        const kick = this.heroPunchTimer * 0.9;
        this.ironManRig.leftGauntlet.position.z = -0.44 + kick;
        this.ironManRig.rightGauntlet.position.z = -0.44 + kick;
      } else if (this.heroMode === 'hulk') {
        const p = this.heroPunchTimer > 0 ? Math.sin((1 - this.heroPunchTimer / 0.34) * Math.PI) * 0.6 : 0;
        this.hulkRig.leftFist.position.z = -0.52 - (this.heroPunchSide < 0 ? p : 0);
        this.hulkRig.rightFist.position.z = -0.52 - (this.heroPunchSide > 0 ? p : 0);
      } else if (this.heroMode === 'doom') {
        this.doomRig.runeRing.rotation.z += dt * 1.8;
        const bobD = Math.sin(this.elapsed * 5) * 0.04;
        this.doomRig.leftHand.position.y = -0.26 + bobD;
        this.doomRig.rightHand.position.y = -0.26 - bobD;
        if (this.heroPunchTimer > 0) {
          this.doomRig.leftHand.position.z = -0.58;
          this.doomRig.rightHand.position.z = -0.58;
        } else {
          this.doomRig.leftHand.position.z = -0.48;
          this.doomRig.rightHand.position.z = -0.48;
        }
      }
    }
    // Fade sky lightning bolts
    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      const b = this.lightningBolts[i];
      b.life -= dt;
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, b.life / b.maxLife);
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        this.lightningBolts.splice(i, 1);
      }
    }
    // Fade Doctor Doom power-siphon tether lines
    for (let i = this.siphonLines.length - 1; i >= 0; i--) {
      const s = this.siphonLines[i];
      s.life -= dt;
      (s.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, s.life * 2);
      if (s.life <= 0) {
        this.scene.remove(s.line);
        s.line.geometry.dispose();
        this.siphonLines.splice(i, 1);
      }
    }
    if (this.animeFlashAlpha > 0) {
      this.animeFlashAlpha = Math.max(0, this.animeFlashAlpha - dt * 1.4);
      if (this.animeFlashAlpha <= 0.01) this.animeFlashColor = null;
    }
    const keys = Object.keys(this.animeCooldowns) as AnimePowerId[];
    for (const k of keys) {
      if (this.animeCooldowns[k] > 0) {
        this.animeCooldowns[k] = Math.max(0, this.animeCooldowns[k] - dt);
      }
    }

    // Devil Union wings flapping & duration
    if (this.devilActive) {
      this.devilTimer -= dt;
      const flap = Math.sin(this.elapsed * 9.5) * 0.42;
      this.devilRig.leftWing.rotation.y = 0.25 + flap;
      this.devilRig.rightWing.rotation.y = -0.25 - flap;
      this.devilRig.auraGlow.intensity = 2.8 + Math.sin(this.elapsed * 14) * 0.8;
      if (this.fireHeld) this.tryShoot(); // Auto Anti-Magic crescent slashes while flying!
      if (this.devilTimer <= 0) {
        this.devilActive = false;
        this.devilRig.root.visible = false;
        this.pushNotify('Devil Union समाप्त · सुरक्षित नीचे उतर रहे हैं', 'neutral');
      }
    } else if (this.devilHeightY > PLAYER_STAND_HEIGHT + 0.05) {
      // Smooth glide down after Devil mode ends
      this.devilHeightY = THREE.MathUtils.damp(this.devilHeightY, PLAYER_STAND_HEIGHT, 3.2, dt);
    }

    // Shadow Clones & ARISE Shadow Soldiers hunting & ONE-SHOTTING zombies!
    for (let i = this.animeAllies.length - 1; i >= 0; i--) {
      const a = this.animeAllies[i];
      a.life -= dt;
      a.phase += dt * 12;
      if (a.attackCooldown > 0) a.attackCooldown -= dt;
      a.auraRing.rotation.z += dt * (a.kind === 'shadow' ? 2.4 : 3.2);

      // Rise from ground animation for ARISE shadows
      if (a.group.position.y < 0) {
        a.group.position.y = Math.min(0, a.group.position.y + dt * 3.8);
      }

      if (a.life <= 0) {
        this.spawnBurst(a.group.position.x, 1.2, a.group.position.z, a.kind === 'shadow' ? 0x9333ea : 0xe0f2fe, 7);
        this.scene.remove(a.group);
        this.animeAllies.splice(i, 1);
        continue;
      }

      // Find nearest living zombie or boss within 65m
      let target: ZombieActor | null = null;
      let bestDist = 65;
      for (const z of this.zombies) {
        if (z.dead) continue;
        const d = Math.hypot(z.group.position.x - a.group.position.x, z.group.position.z - a.group.position.z);
        if (d < bestDist) {
          bestDist = d;
          target = z;
        }
      }

      let moving = false;
      if (target) {
        const dx = target.group.position.x - a.group.position.x;
        const dz = target.group.position.z - a.group.position.z;
        const dist = Math.hypot(dx, dz);
        a.group.rotation.y = Math.atan2(dx, dz);
        if (dist > 2.3) {
          a.group.position.x += (dx / dist) * a.speed * dt;
          a.group.position.z += (dz / dist) * a.speed * dt;
          moving = true;
        } else if (a.attackCooldown <= 0) {
          a.attackCooldown = 0.35;
          this.obliterateZombie(target);
          a.weaponArm.rotation.x = -1.1;
        }
      } else {
        // Orbit around player waiting for enemies
        const angle = a.targetOffsetAngle + this.elapsed * 0.7;
        const gx = this.playerPos.x + Math.cos(angle) * 5.2;
        const gz = this.playerPos.z + Math.sin(angle) * 5.2;
        const dx = gx - a.group.position.x;
        const dz = gz - a.group.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.6) {
          a.group.rotation.y = Math.atan2(dx, dz);
          a.group.position.x += (dx / dist) * Math.min(dist, a.speed * 0.7 * dt);
          a.group.position.z += (dz / dist) * Math.min(dist, a.speed * 0.7 * dt);
          moving = true;
        }
      }

      const swing = moving ? Math.sin(a.phase) * 0.65 : 0;
      a.leftLeg.rotation.x = swing;
      a.rightLeg.rotation.x = -swing;
      a.weaponArm.rotation.x = THREE.MathUtils.damp(a.weaponArm.rotation.x, 0, 8, dt);
    }

    // Kamehameha Beams
    for (let i = this.activeBeams.length - 1; i >= 0; i--) {
      const b = this.activeBeams[i];
      b.life -= dt;
      const t = 1 - b.life / b.maxLife;
      const pulse = 1 + Math.sin(this.elapsed * 40) * 0.14;
      const fade = b.life < 0.4 ? b.life / 0.4 : 1;
      b.core.scale.set(pulse * fade, 1, pulse * fade);
      b.outer.scale.set((pulse + 0.1) * fade, 1, (pulse + 0.1) * fade);
      for (const r of b.rings) {
        r.position.z += dt * 42;
        if (r.position.z > 105) r.position.z = 4;
        r.rotation.z += dt * 6;
      }

      // Sweep & obliterate every zombie/boss inside 9.5m x 110m cylinder corridor!
      for (const z of this.zombies) {
        if (z.dead) continue;
        _v1.set(z.group.position.x - b.origin.x, (z.kind === 'boss' ? 2.5 : 1.1) - b.origin.y, z.group.position.z - b.origin.z);
        const along = _v1.dot(b.dir);
        if (along > -2 && along < 112) {
          _v2.copy(b.dir).multiplyScalar(along);
          const perp = _v1.distanceTo(_v2);
          if (perp < (z.kind === 'boss' ? 11 : 8.5)) {
            this.obliterateZombie(z);
          }
        }
      }
      if (!b.didDamage && t > 0.08) {
        b.didDamage = true;
        this.spawnBurst(b.origin.x + b.dir.x * 26, 2, b.origin.z + b.dir.z * 26, 0x38bdf8, 18);
      }
      if (b.life <= 0) {
        this.scene.remove(b.group);
        this.activeBeams.splice(i, 1);
      }
    }

    // Hollow Purple Spheres (pulls nearby enemies + erases on touch)
    for (let i = this.activePurpleOrbs.length - 1; i >= 0; i--) {
      const o = this.activePurpleOrbs[i];
      o.life -= dt;
      o.pos.addScaledVector(o.dir, o.speed * dt);
      o.group.position.copy(o.pos);
      o.ringA.rotation.x += dt * 9;
      o.ringA.rotation.z += dt * 5;
      o.ringB.rotation.y += dt * 10;
      o.ringB.rotation.x -= dt * 6;
      for (const z of this.zombies) {
        if (z.dead) continue;
        const dx = o.pos.x - z.group.position.x;
        const dz = o.pos.z - z.group.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 16 && z.kind !== 'boss') {
          z.group.position.x += (dx / Math.max(1, d)) * 18 * dt;
          z.group.position.z += (dz / Math.max(1, d)) * 18 * dt;
        }
        if (d < (z.kind === 'boss' ? 11 : 8.5) && !o.hitIds.has(z.id)) {
          o.hitIds.add(z.id);
          this.obliterateZombie(z);
        }
      }
      if (o.life <= 0) {
        this.spawnBurst(o.pos.x, o.pos.y, o.pos.z, 0xc084fc, 16);
        this.scene.remove(o.group);
        this.activePurpleOrbs.splice(i, 1);
      }
    }

    // Devil Anti-Magic Slash Waves
    for (let i = this.activeSlashes.length - 1; i >= 0; i--) {
      const s = this.activeSlashes[i];
      s.life -= dt;
      s.pos.addScaledVector(s.dir, s.speed * dt);
      s.mesh.position.copy(s.pos);
      for (const z of this.zombies) {
        if (z.dead || s.hitIds.has(z.id)) continue;
        const d = Math.hypot(z.group.position.x - s.pos.x, z.group.position.z - s.pos.z);
        if (d < (z.kind === 'boss' ? 7.5 : 5.2)) {
          s.hitIds.add(z.id);
          this.obliterateZombie(z);
        }
      }
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.activeSlashes.splice(i, 1);
      }
    }

    // Sukuna Malevolent Shrine Domains
    for (let i = this.activeShrines.length - 1; i >= 0; i--) {
      const sh = this.activeShrines[i];
      sh.life -= dt;
      const elapsedSh = sh.maxLife - sh.life;
      sh.ring.rotation.z += dt * 0.6;
      for (const sm of sh.slashMeshes) {
        sm.angle += sm.speed * dt;
        sm.mesh.position.set(Math.cos(sm.angle) * sm.radius, sm.y + Math.sin(elapsedSh * 12 + sm.angle) * 0.7, Math.sin(sm.angle) * sm.radius);
        sm.mesh.rotation.y += dt * 14;
      }
      // Periodic cleave waves obliterating anything newly spawned or marching inside 46m!
      const wave = Math.floor(elapsedSh / 0.45);
      if (wave > sh.waveIndex) {
        sh.waveIndex = wave;
        this.obliterateZombiesInRadius(sh.center.x, sh.center.z, 46);
      }
      if (sh.life <= 0) {
        this.scene.remove(sh.group);
        this.activeShrines.splice(i, 1);
      }
    }

    // Luffy Gear 5 Bajrang Thunder Fist Slams
    for (let i = this.activeGear5Slams.length - 1; i >= 0; i--) {
      const g = this.activeGear5Slams[i];
      g.life -= dt;
      if (!g.slammed) {
        g.fist.position.y -= dt * 88;
        if (g.fist.position.y <= 3.1) {
          g.fist.position.y = 3.1;
          g.slammed = true;
          g.shockRing.visible = true;
          for (const bolt of g.bolts) bolt.visible = true;
          this.shakeTime = 0.65;
          this.shakeMag = 0.32;
          this.animeFlashColor = '#fef08a';
          this.animeFlashAlpha = 0.45;
          this.obliterateZombiesInRadius(g.center.x, g.center.z, 42);
          this.spawnBurst(g.center.x, 1.5, g.center.z, 0xfde047, 24);
          this.spawnBurst(g.center.x, 2.0, g.center.z, 0xffffff, 18);
          const ring = buildShockRing(g.center.x, 0.25, g.center.z, 0xfacc15, 42);
          this.scene.add(ring.mesh);
          this.activeShockRings.push(ring);
        }
      } else {
        const after = 1 - g.life / g.maxLife;
        g.shockRing.scale.setScalar(1 + after * 10);
        (g.shockRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, g.life * 0.9);
        for (const bolt of g.bolts) {
          bolt.visible = Math.random() > 0.25 && g.life > 0.3;
        }
      }
      if (g.life <= 0) {
        this.scene.remove(g.group);
        this.activeGear5Slams.splice(i, 1);
      }
    }

    // Expanding Ground Shock Rings
    for (let i = this.activeShockRings.length - 1; i >= 0; i--) {
      const r = this.activeShockRings[i];
      r.life -= dt;
      const pct = 1 - r.life / r.maxLife;
      const sc = 1 + pct * r.maxScale;
      r.mesh.scale.setScalar(sc);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - pct) * 0.9);
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        this.activeShockRings.splice(i, 1);
      }
    }
  }

  private collectPickup(p: PickupItem): void {
    const mult = p.big ? 2 : 1;
    if (p.kind === 'herb') {
      this.herbs += mult;
      this.audio.pickup(true);
      this.pushNotify(`Healing Herb +${mult} मिला!`, 'heal');
    } else if (p.kind === 'chest') {
      const bonus = (180 + Math.floor(Math.random() * 140)) * mult;
      this.lei += bonus;
      this.score += bonus;
      this.audio.shopBuy();
      this.pushNotify(`लूट संदूक! +${bonus} Lei मिले!`, 'gold');
    } else {
      // STRICTLY LIMITED real finite ammo refill for every owned gun!
      this.reserveAmmo.pistol += 24 * mult;
      if (this.ownedWeapons.has('shotgun')) this.reserveAmmo.shotgun += 8 * mult;
      if (this.ownedWeapons.has('smg')) this.reserveAmmo.smg += 45 * mult;
      if (this.ownedWeapons.has('rifle')) this.reserveAmmo.rifle += 8 * mult;
      this.audio.pickup(false);
      this.pushNotify(`Ammo Loot! सभी बंदूकों की गोलियाँ मिलीं!`, 'gold');
    }
    this.emitHud(true);
  }

  private updateFootMovement(dt: number): void {
    // If hiding inside a house wardrobe, peek safely out between slatted wood doors!
    if (this.hiding && this.hideHouse) {
      this.camera.position.set(this.hideHouse.closetWorldX, PLAYER_STAND_HEIGHT - 0.15, this.hideHouse.closetWorldZ);
      _euler.set(this.pitch, this.yaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(_euler);
      this.weaponModel.root.visible = false;
      if (this.playerAvatar) this.playerAvatar.group.visible = false;
      return;
    }

    if (this.drawAnim > 0) this.drawAnim = Math.max(0, this.drawAnim - dt * 4.5);

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const spec = WEAPONS[this.weapon];
        const needed = spec.magSize - this.ammoInMag[this.weapon];
        const take = Math.min(needed, this.reserveAmmo[this.weapon]);
        this.ammoInMag[this.weapon] += take;
        this.reserveAmmo[this.weapon] -= take;
        this.reloading = false;
      }
    }

    if (this.fireHeld && WEAPONS[this.weapon].auto) {
      this.tryShoot();
    }

    let moveF = 0;
    let moveR = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveF += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveF -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveR += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveR -= 1;
    moveF += this.virtualMoveY;
    moveR += this.virtualMoveX;

    const canFly = this.devilActive || this.heroMode === 'ironman' || this.heroMode === 'doom';
    // Crisp Jump Hop with Spacebar on foot — OR FULL 3D FLIGHT when Devil Union / Iron Man / Doctor Doom is active!
    if (canFly) {
      const flyUp = (this.keys.has('Space') ? 1 : 0) - (this.keys.has('KeyC') ? 1 : 0) + this.flyVerticalInput;
      this.devilHeightY = THREE.MathUtils.clamp(this.devilHeightY + flyUp * 16.5 * dt, PLAYER_STAND_HEIGHT + 0.6, 40);
      this.jumpOffsetY = 0;
      this.jumpVelY = 0;
    } else {
      const jumpPower = this.heroMode === 'hulk' ? 13.8 : 6.2;
      if (this.keys.has('Space') && this.jumpOffsetY <= 0.01 && !this.crouching) {
        this.jumpVelY = jumpPower;
      }
      this.jumpOffsetY += this.jumpVelY * dt;
      this.jumpVelY -= 17.5 * dt;
      if (this.jumpOffsetY < 0) {
        this.jumpOffsetY = 0;
        this.jumpVelY = 0;
      }
    }

    const moving = Math.hypot(moveF, moveR) > 0.1;
    const wantsSprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && !this.crouching && !this.adsActive && moving;
    this.sprinting = wantsSprint && (this.stamina > 8 || canFly || this.heroMode === 'hulk');
    if (this.sprinting && !canFly && this.heroMode !== 'hulk') this.stamina = Math.max(0, this.stamina - 22 * dt);
    else this.stamina = Math.min(this.maxStamina, this.stamina + 18 * dt);

    const speed =
      this.heroMode === 'doom'
        ? this.sprinting ? 44.0 : 30.0
        : this.heroMode === 'ironman'
          ? this.sprinting ? 40.0 : 28.0
          : this.devilActive
            ? this.sprinting ? 34.0 : 24.0
            : this.heroMode === 'hulk'
              ? this.sprinting ? 19.0 : 13.5
              : this.crouching ? 3.8 : this.adsActive ? 4.6 : this.sprinting ? 10.6 : 7.0;
    if (moving) {
      const len = Math.max(1, Math.hypot(moveF, moveR));
      moveF /= len;
      moveR /= len;
      _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      this.playerPos.addScaledVector(_forward, moveF * speed * dt);
      this.playerPos.addScaledVector(_right, moveR * speed * dt);
      this.bobTime += dt * (this.sprinting ? 14 : 9.2);
      if (!canFly) {
        this.stepTimer -= dt;
        if (this.stepTimer <= 0 && this.jumpOffsetY <= 0.05) {
          const room = this.horrorCastle?.getRoomInfo(this.playerPos.x, this.castleFootY, this.playerPos.z);
          const inHouse = this.isInsideClosedHouse(this.playerPos.x, this.playerPos.z);
          const surface: 'grass' | 'wood' | 'stone' | 'metal' = room
            ? room.isMetalFloor ? 'metal' : 'stone'
            : inHouse ? 'wood' : 'grass';
          this.audio.footstep(this.sprinting, surface, Boolean(room));
          this.stepTimer = this.sprinting ? 0.27 : this.crouching ? 0.56 : 0.42;
        }
      }
    }

    if (!canFly || this.devilHeightY < 4.5) {
      this.resolveCollisions(this.playerPos, PLAYER_RADIUS, this.castleFootY);
    }

    // Smooth multi-floor height tracking inside the 120-room castle & staircases!
    const targetFloorY = this.horrorCastle
      ? this.horrorCastle.getFloorHeight(this.playerPos.x, this.playerPos.z, this.castleFootY) ?? 0
      : 0;
    this.castleFootY = THREE.MathUtils.damp(this.castleFootY, targetFloorY, 14, dt);

    const baseStand = this.heroMode === 'hulk' ? 3.35 : PLAYER_STAND_HEIGHT;
    const targetEye = this.crouching ? PLAYER_CROUCH_HEIGHT : baseStand;
    this.currentEyeY = THREE.MathUtils.damp(this.currentEyeY, targetEye, 12, dt);
    const activeEyeY =
      (canFly || this.devilHeightY > baseStand + 0.05 ? this.devilHeightY : this.currentEyeY) +
      this.castleFootY;
    const bob = !canFly && moving && this.jumpOffsetY <= 0.05 ? Math.sin(this.bobTime) * (this.sprinting ? 0.068 : 0.036) : 0;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      shakeX = (Math.random() - 0.5) * this.shakeMag;
      shakeY = (Math.random() - 0.5) * this.shakeMag;
    }

    // Sync Third-Person Player Avatar position, articulated human gait & appearance!
    const isTpp = this.cameraMode === 'tpp' && !this.activeCar && !this.hiding;
    if (this.playerAvatar) {
      this.playerAvatar.group.visible = isTpp;
      if (isTpp) {
        applyAvatarAppearance(this.playerAvatar, this.heroMode, this.devilActive, this.flashlightOn);
        const footY = Math.max(this.castleFootY, activeEyeY - baseStand) + this.jumpOffsetY;
        this.playerAvatar.group.position.set(this.playerPos.x, footY, this.playerPos.z);
        this.playerAvatar.group.rotation.y = this.yaw + Math.PI;
        updateAvatarGait(
          this.playerAvatar,
          this.bobTime,
          moving,
          this.sprinting,
          this.crouching,
          canFly,
          this.flashlightOn,
          this.heroPunchTimer > 0 || this.mjolnirSwingTimer > 0,
          this.elapsed,
        );
        if (this.devilActive) {
          const flap = Math.sin(this.elapsed * 9.5) * 0.46;
          this.playerAvatar.leftWing.rotation.y = 0.25 + flap;
          this.playerAvatar.rightWing.rotation.y = -0.25 - flap;
        }
        if (this.heroMode === 'doom') {
          this.playerAvatar.doomHalo.rotation.z += dt * 1.9;
        }
      }
    }

    const inTightRoom =
      (this.horrorCastle ? this.horrorCastle.isInside(this.playerPos.x, this.playerPos.z) : false) ||
      this.isInsideClosedHouse(this.playerPos.x, this.playerPos.z);

    if (isTpp && this.transformTimer > 0 && this.transformHero) {
      // Ultra-cinematic 360-degree camera orbit during hero transformation!
      const p = 1 - this.transformTimer / this.transformDuration;
      const orbitA = this.yaw + Math.PI * 0.9 + p * Math.PI * 2.15;
      const orbitDist = inTightRoom ? 3.2 : this.transformHero === 'hulk' ? 7.6 : 6.2;
      const footY = Math.max(this.castleFootY, activeEyeY - baseStand) + this.jumpOffsetY;
      this.camera.position.set(
        this.playerPos.x + Math.sin(orbitA) * orbitDist + shakeX,
        footY + (inTightRoom ? 1.9 : 2.3) + Math.sin(p * Math.PI) * 0.6 + shakeY,
        this.playerPos.z + Math.cos(orbitA) * orbitDist,
      );
      this.camera.lookAt(this.playerPos.x, footY + 1.4, this.playerPos.z);
    } else if (isTpp) {
      // Smooth Over-the-Shoulder TPP Camera with automatic pull-in indoors so walls/ceilings never block view!
      const isBig = this.heroMode === 'hulk' || this.heroMode === 'doom' || this.heroMode === 'ironman' || this.heroMode === 'thor' || this.devilActive;
      const distBack = inTightRoom ? 2.65 : isBig ? 6.6 : 4.85;
      const shoulderR = inTightRoom ? 0.58 : 0.95;
      const fwdX = -Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      const rgtX = Math.cos(this.yaw);
      const rgtZ = -Math.sin(this.yaw);
      const pitchVert = Math.sin(this.pitch) * distBack * 0.52;
      const camX = this.playerPos.x - fwdX * distBack + rgtX * shoulderR + shakeX;
      const camZ = this.playerPos.z - fwdZ * distBack + rgtZ * shoulderR;
      const maxCeilY = inTightRoom ? this.castleFootY + 3.2 : 120;
      const rawCamY = activeEyeY + (inTightRoom ? 0.48 : this.heroMode === 'hulk' ? 1.5 : 0.92) - pitchVert + bob * 0.5 + shakeY + this.jumpOffsetY;
      const camY = Math.min(maxCeilY, Math.max(this.castleFootY + 0.65, rawCamY));
      this.camera.position.set(camX, camY, camZ);
      _euler.set(this.pitch + this.recoil * 0.35, this.yaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(_euler);
    } else {
      this.camera.position.set(this.playerPos.x + shakeX, activeEyeY + bob + shakeY + this.jumpOffsetY, this.playerPos.z);
      _euler.set(this.pitch + this.recoil * 0.52, this.yaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(_euler);
    }

    // Smooth ADS FOV
    this.adsLerp = THREE.MathUtils.damp(this.adsLerp, this.adsActive ? 1 : 0, 16, dt);
    const targetFov = THREE.MathUtils.lerp(72, WEAPONS[this.weapon].adsFov, this.adsLerp);
    if (Math.abs(this.camera.fov - targetFov) > 0.08) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    // Juicy AAA Weapon Animations: figure-8 sway, draw pull-up, recoil flip, tactical tilted reload, sweeping knife!
    const swayX = moving ? Math.cos(this.bobTime * 0.5) * (this.sprinting ? 0.028 : 0.016) * (1 - this.adsLerp * 0.7) : 0;
    const swayY = moving ? Math.abs(Math.sin(this.bobTime)) * (this.sprinting ? 0.022 : 0.012) * (1 - this.adsLerp * 0.7) : 0;
    const reloadPct = this.reloading ? Math.sin((1 - this.reloadTimer / WEAPONS[this.weapon].reloadTime) * Math.PI) : 0;
    const reloadDipY = reloadPct * -0.18;
    const reloadTiltZ = reloadPct * 0.52;
    const reloadPitchX = reloadPct * -0.45;
    const drawDipY = this.drawAnim * -0.26;
    const sprintTiltZ = this.sprinting ? 0.16 : 0;

    this.weaponModel.root.position.set(
      THREE.MathUtils.lerp(0.24, 0, this.adsLerp) + swayX,
      THREE.MathUtils.lerp(-0.22, -0.14, this.adsLerp) + swayY + reloadDipY + drawDipY,
      -0.38 + this.recoil * 0.72,
    );
    this.weaponModel.root.rotation.set(
      this.recoil * 1.55 + reloadPitchX,
      0,
      reloadTiltZ + sprintTiltZ,
    );
    this.syncWeaponVisibility();
    if (this.knifeTimer > 0) {
      const kProgress = 1 - this.knifeTimer / 0.42;
      this.weaponModel.knife.position.set(-0.2 + Math.sin(kProgress * Math.PI) * 0.42, 0.05, -0.25 - Math.sin(kProgress * Math.PI) * 0.25);
      this.weaponModel.knife.rotation.y = (0.5 - kProgress) * 2.2;
    }
  }

  private updateVehicleDriving(car: CarActor, dt: number): void {
    const spec = VEHICLE_SPECS[car.kind];
    let throttle = this.driveThrottle + this.virtualMoveY;
    let steer = this.driveSteer + -this.virtualMoveX;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer -= 1;
    throttle = THREE.MathUtils.clamp(throttle, -1, 1);
    steer = THREE.MathUtils.clamp(steer, -1, 1);
    const handbrake = this.keys.has('Space');
    const wantsBoost =
      (this.driveBoost || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) &&
      throttle > 0.1 &&
      car.boost > 5;

    if (wantsBoost) {
      car.boost = Math.max(0, car.boost - 28 * dt);
    } else {
      car.boost = Math.min(100, car.boost + 14 * dt);
    }
    car.boostFlameLeft.visible = wantsBoost;
    car.boostFlameRight.visible = wantsBoost;

    const maxSpd = wantsBoost ? spec.boostSpeed : spec.maxSpeed;
    if (handbrake) {
      car.speed = THREE.MathUtils.damp(car.speed, 0, 5.5, dt);
    } else if (throttle > 0.05) {
      car.speed += spec.accel * throttle * (wantsBoost ? 1.65 : 1) * dt;
    } else if (throttle < -0.05) {
      car.speed += spec.brake * throttle * dt;
    } else {
      car.speed = THREE.MathUtils.damp(car.speed, 0, 2.2, dt);
    }
    car.speed = THREE.MathUtils.clamp(car.speed, -14, maxSpd);

    // Steering scales naturally with speed (and reverses when backing up)
    const speedFactor = Math.min(1, Math.abs(car.speed) / 6);
    const dirSign = car.speed >= 0 ? 1 : -1;
    car.yaw += steer * spec.turnRate * speedFactor * dirSign * dt;
    car.steerAngle = THREE.MathUtils.damp(car.steerAngle, steer * 0.45, 10, dt);

    const prevX = car.x;
    const prevZ = car.z;
    car.x -= Math.sin(car.yaw) * car.speed * dt;
    car.z -= Math.cos(car.yaw) * car.speed * dt;

    // Collide car cleanly against walls, trees, castle stone
    const pos = _v1.set(car.x, 0, car.z);
    this.resolveCollisions(pos, spec.width * 0.62);
    if (Math.hypot(pos.x - car.x, pos.z - car.z) > 0.25 && Math.abs(car.speed) > 10) {
      car.speed *= -0.22; // crisp wall bounce!
      this.audio.carImpact();
      this.shakeTime = 0.16;
      this.shakeMag = 0.12;
    }
    car.x = pos.x;
    car.z = pos.z;

    // Sync car mesh & wheels
    car.group.position.set(car.x, 0, car.z);
    car.group.rotation.y = car.yaw;
    const moved = Math.hypot(car.x - prevX, car.z - prevZ) * (car.speed >= 0 ? -1 : 1);
    for (const w of car.wheelMeshes) w.rotation.x += moved * 2.2;
    for (const p of car.frontSteerPivots) p.rotation.y = car.steerAngle;

    // Sync player position to car
    this.playerPos.set(car.x, 1.5, car.z);
    this.yaw = car.yaw;

    // Emit dynamic rear tire dust & nitro sparks!
    if (Math.abs(car.speed) > 9 && this.quality !== 'lite') {
      const rx = car.x + Math.sin(car.yaw) * 2.1;
      const rz = car.z + Math.cos(car.yaw) * 2.1;
      this.particleFX.emitDust(rx, 0.25, rz, wantsBoost ? 3 : 1);
    }

    // Dynamic engine SFX
    this.audio.setCarEngine(true, car.speed / spec.maxSpeed, wantsBoost);

    // RAMMING Zombies & Bosses at speed!
    if (car.ramCooldown > 0) car.ramCooldown -= dt;
    if (Math.abs(car.speed) > 7.5) {
      for (const z of this.zombies) {
        if (z.dead) continue;
        const d = Math.hypot(z.group.position.x - car.x, z.group.position.z - car.z);
        if (d < z.radius + spec.width * 0.72) {
          if (z.kind === 'boss') {
            if (car.ramCooldown <= 0) {
              car.ramCooldown = 0.9;
              const bossHit = Math.round(Math.abs(car.speed) * 28 * spec.ramDamageMult);
              this.damageZombie(z, bossHit, false, false);
              this.audio.carImpact();
              this.spawnBurst(z.group.position.x, 1.6, z.group.position.z, 0xffaa33, 12);
              this.shakeTime = 0.28;
              this.shakeMag = 0.2;
              car.speed *= 0.48;
            }
          } else {
            const dmg = Math.round(Math.abs(car.speed) * 24 * spec.ramDamageMult);
            this.damageZombie(z, dmg, false, false);
            this.audio.carImpact();
            this.spawnBurst(z.group.position.x, 1.2, z.group.position.z, 0x991b1b, 8);
            // Knock zombie flying sideways!
            z.group.position.x -= Math.sin(car.yaw) * 4.2;
            z.group.position.z -= Math.cos(car.yaw) * 4.2;
            this.shakeTime = 0.1;
            this.shakeMag = 0.08;
          }
        }
      }
    }

    // Smooth third-person chase camera behind car + speed FOV kick!
    const desiredCamX = car.x + Math.sin(car.yaw) * spec.camDist;
    const desiredCamZ = car.z + Math.cos(car.yaw) * spec.camDist;
    _v2.set(desiredCamX, spec.camHeight, desiredCamZ);
    this.camPosSmooth.lerp(_v2, 1 - Math.exp(-8 * dt));
    _v1.set(car.x - Math.sin(car.yaw) * 4.5, 1.45, car.z - Math.cos(car.yaw) * 4.5);
    this.camLookSmooth.lerp(_v1, 1 - Math.exp(-10 * dt));

    let sx = 0;
    let sy = 0;
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      sx = (Math.random() - 0.5) * this.shakeMag;
      sy = (Math.random() - 0.5) * this.shakeMag;
    }
    this.camera.position.set(this.camPosSmooth.x + sx, this.camPosSmooth.y + sy, this.camPosSmooth.z);
    this.camera.lookAt(this.camLookSmooth);

    const targetFov = 72 + Math.min(18, Math.abs(car.speed) * 0.34 + (wantsBoost ? 6 : 0));
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private updatePartner(dt: number): void {
    if (this.decoyCooldown > 0) this.decoyCooldown = Math.max(0, this.decoyCooldown - dt);

    for (const m of this.squad) {
      let tx = this.playerPos.x + m.homeOffsetX;
      let tz = this.playerPos.z + m.homeOffsetZ;

      if (m.decoyActive) {
        m.decoyTimer -= dt;
        tx = m.decoyTargetX;
        tz = m.decoyTargetZ;
        m.flareOrb.scale.setScalar(0.88 + Math.sin(this.elapsed * 14) * 0.25);
        if (m.decoyTimer <= 0) {
          m.decoyActive = false;
          m.flareOrb.visible = false;
          this.pushNotify(`${m.name} वापस स्क्वॉड में लौट रहा है!`, 'neutral');
        }
      } else if (m.role === 'escort') {
        tx = this.playerPos.x + Math.cos(this.yaw) * -2.8;
        tz = this.playerPos.z - Math.sin(this.yaw) * -2.8;
      } else if (m.role === 'flanker' || m.role === 'roamer') {
        // Spread out independently roaming around hunting zombies away from player!
        m.roamTimer -= dt;
        if (m.roamTimer <= 0) {
          m.roamTimer = 3.2 + Math.random() * 2.5;
          m.roamAngle = Math.random() * Math.PI * 2;
        }
        const radius = m.role === 'flanker' ? 18 : 24;
        tx = this.playerPos.x + Math.cos(m.roamAngle) * radius;
        tz = this.playerPos.z + Math.sin(m.roamAngle) * radius;
      } else if (m.role === 'sniper') {
        tx = this.playerPos.x + Math.cos(this.yaw + 2.4) * 14;
        tz = this.playerPos.z + Math.sin(this.yaw + 2.4) * 14;
      }

      const dx = tx - m.group.position.x;
      const dz = tz - m.group.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 54) {
        m.group.position.set(tx, 0, tz);
      } else if (dist > 2.2) {
        const spd = this.activeCar ? 48 : m.decoyActive ? 13.5 : m.role === 'escort' ? 9.5 : 7.6;
        m.group.position.x += (dx / dist) * spd * dt;
        m.group.position.z += (dz / dist) * spd * dt;
        m.group.rotation.y = Math.atan2(dx, dz);
        m.phase += dt * 11;
        m.leftLeg.rotation.x = Math.sin(m.phase) * 0.55;
        m.rightLeg.rotation.x = -Math.sin(m.phase) * 0.55;
      } else {
        m.leftLeg.rotation.x = THREE.MathUtils.damp(m.leftLeg.rotation.x, 0, 10, dt);
        m.rightLeg.rotation.x = THREE.MathUtils.damp(m.rightLeg.rotation.x, 0, 10, dt);
      }

      if (m.muzzleTimer > 0) {
        m.muzzleTimer -= dt;
        if (m.muzzleTimer <= 0) m.muzzleFlash.visible = false;
      }

      // Each squadmate fires independently at nearest zombie (balanced: still takes 10-20 bullets!)
      m.fireCooldown -= dt;
      if (m.fireCooldown <= 0 && !this.activeCar) {
        let target: ZombieActor | null = null;
        let bestD = m.range;
        for (const z of this.zombies) {
          if (z.dead) continue;
          const d = Math.hypot(z.group.position.x - m.group.position.x, z.group.position.z - m.group.position.z);
          if (d < bestD) {
            bestD = d;
            target = z;
          }
        }
        if (target) {
          m.fireCooldown = m.role === 'sniper' ? 2.1 : m.decoyActive ? 0.65 : 1.05 + Math.random() * 0.35;
          const ztx = target.group.position.x;
          const ztz = target.group.position.z;
          m.group.rotation.y = Math.atan2(ztx - m.group.position.x, ztz - m.group.position.z);
          m.muzzleTimer = 0.08;
          m.muzzleFlash.visible = true;
          this.audio.partnerMagnumShot();
          this.spawnTracer(
            new THREE.Vector3(m.group.position.x, 1.48, m.group.position.z),
            new THREE.Vector3(ztx, 1.4, ztz),
            m.role === 'decoy' ? 0xff5a5a : 0xffd56a,
          );
          this.damageZombie(target, m.damage, false, true);
          this.spawnBurst(ztx, 1.35, ztz, 0x9b1818, 2);
        }
      }
    }
    // Keep legacy partner anchor in sync for radar fallback
    if (this.squad[0]) this.partner.group.position.copy(this.squad[0].group.position);
  }

  private updateZombies(dt: number): void {
    const protectedPlayer = this.isPlayerProtected();
    const decoyMember = this.squad.find((m) => m.decoyActive);

    for (const z of this.zombies) {
      if (z.dead) {
        z.deathTimer -= dt;
        z.group.rotation.x = THREE.MathUtils.damp(z.group.rotation.x, -Math.PI / 2, 6, dt);
        continue;
      }

      if (z.hitFlash > 0) {
        z.hitFlash -= dt;
        z.bodyMat.emissive.setHex(0x661111);
      } else {
        z.bodyMat.emissive.setHex(0x000000);
      }

      // If Rohan is waving his decoy flare, ALL nearby zombies chase HIM instead of you!
      const targetX = decoyMember ? decoyMember.group.position.x : this.playerPos.x;
      const targetZ = decoyMember ? decoyMember.group.position.z : this.playerPos.z;
      const dx = targetX - z.group.position.x;
      const dz = targetZ - z.group.position.z;
      const dist = Math.hypot(dx, dz);
      const distPlayer = Math.hypot(this.playerPos.x - z.group.position.x, this.playerPos.z - z.group.position.z);

      // Zombies hold back outside safe zones, closed houses & lose player when hiding!
      const shouldChase = decoyMember
        ? dist < 68 && dist > 2.2
        : !protectedPlayer && dist > z.radius + 1.05 && dist < (z.kind === 'boss' ? 68 : 58);

      // Spatial terrifying zombie vocalizations scaled by distance!
      if (distPlayer < 32 && Math.abs(z.group.position.y - this.castleFootY) < 5.5) {
        this.zombieGrowlTimer -= dt;
        if (this.zombieGrowlTimer <= 0) {
          const volScale = THREE.MathUtils.clamp(1.15 - distPlayer / 32, 0.14, 1.0);
          const v = distPlayer < 9 ? 'scream' : distPlayer < 17 ? 'snarl' : Math.random() < 0.5 ? 'groan' : 'hiss';
          this.audio.zombieGrowl(volScale, v);
          this.zombieGrowlTimer = 1.6 + Math.random() * 2.8;
        }
      }

      if (shouldChase) {
        const nx = dx / dist;
        const nz = dz / dist;
        const nextX = z.group.position.x + nx * z.speed * dt;
        const nextZ = z.group.position.z + nz * z.speed * dt;
        if (!this.isInsideSafeZone(nextX, nextZ) && !this.isInsideClosedHouse(nextX, nextZ, 0.35)) {
          z.group.position.x = nextX;
          z.group.position.z = nextZ;
          if (this.horrorCastle) {
            this.horrorCastle.resolveCollision(z.group.position, z.radius, z.group.position.y);
          }
        }
        z.group.rotation.y = Math.atan2(dx, dz);
        z.phase += dt * z.speed * 2.3;
        z.leftLeg.rotation.x = Math.sin(z.phase) * 0.58;
        z.rightLeg.rotation.x = -Math.sin(z.phase) * 0.58;
        z.leftArm.rotation.x = -0.68 + Math.sin(z.phase) * 0.25;
        z.rightArm.rotation.x = -0.95 - Math.sin(z.phase) * 0.35;
        z.head.rotation.z = Math.sin(z.phase * 0.5) * 0.09;
      }

      // Boss special shockwave slam + acid volleys!
      if (isSuperBoss(z) && !protectedPlayer && !decoyMember && distPlayer < 38) {
        z.slamCooldown -= dt;
        if (z.slamCooldown <= 0 && distPlayer < z.slamRadius + 2) {
          z.slamCooldown = z.slamCooldownBase;
          this.audio.bossSlam();
          this.shakeTime = 0.42;
          this.shakeMag = 0.26;
          this.spawnBurst(z.group.position.x, 0.4, z.group.position.z, 0x8a7554, 18);
          if (distPlayer < z.slamRadius) {
            this.applyPlayerDamage(Math.round(z.slamDamage * (1 - distPlayer / (z.slamRadius + 3))));
          }
        }
        if (z.acidCount > 0) {
          z.rangedCooldown -= dt;
          if (z.rangedCooldown <= 0 && distPlayer > 6 && distPlayer < 36) {
            z.rangedCooldown = z.acidCooldownBase;
            this.spawnAcidVolley(z);
          }
        }
      } else if (z.kind === 'spitter' && !protectedPlayer && dist > 6 && dist < 24) {
        z.rangedCooldown -= dt;
        if (z.rangedCooldown <= 0) {
          z.rangedCooldown = 3.2;
          const start = new THREE.Vector3(z.group.position.x, 1.5, z.group.position.z);
          const dir = new THREE.Vector3(dx, this.playerPos.y - 0.2 - start.y, dz).normalize();
          const mesh = new THREE.Mesh(this.acidGeo, this.acidMat);
          mesh.position.copy(start);
          this.scene.add(mesh);
          this.projectiles.push({ mesh, vx: dir.x * 16, vy: dir.y * 16, vz: dir.z * 16, life: 2.5, damage: 14 });
          this.audio.acidSpit();
        }
      }

      // Melee Attack!
      if (z.attackTimer > 0) z.attackTimer -= dt;
      if (!protectedPlayer && dist <= z.radius + 1.5 && z.attackTimer <= 0 && !this.activeCar) {
        z.attackTimer = z.attackCooldown;
        z.rightArm.rotation.x = -2.1;
        this.applyPlayerDamage(z.damage);
      }
    }

    // Remove finished corpses
    this.zombies = this.zombies.filter((z) => {
      if (z.dead && z.deathTimer <= 0) {
        this.scene.remove(z.group);
        return false;
      }
      return true;
    });
  }

  private updateParticlesAndProjectiles(dt: number): void {
    this.particles = this.particles.filter((p) => {
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        return false;
      }
      p.vy -= 12 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.08, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
      return true;
    });

    this.tracers = this.tracers.filter((t) => {
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        return false;
      }
      return true;
    });

    this.projectiles = this.projectiles.filter((pr) => {
      pr.life -= dt;
      pr.mesh.position.x += pr.vx * dt;
      pr.mesh.position.y += pr.vy * dt;
      pr.mesh.position.z += pr.vz * dt;
      if (
        this.isInsideClosedHouse(pr.mesh.position.x, pr.mesh.position.z) ||
        this.isInsideSafeZone(pr.mesh.position.x, pr.mesh.position.z)
      ) {
        this.scene.remove(pr.mesh);
        return false;
      }
      const d = Math.hypot(pr.mesh.position.x - this.playerPos.x, pr.mesh.position.z - this.playerPos.z);
      if (d < 1.35) {
        this.scene.remove(pr.mesh);
        this.applyPlayerDamage(pr.damage);
        return false;
      }
      if (pr.life <= 0) {
        this.scene.remove(pr.mesh);
        return false;
      }
      return true;
    });
  }

  private getDoorPrompt(): string | null {
    if (this.activeCar) return null;
    for (const h of this.houses) {
      const d = Math.hypot(this.playerPos.x - h.doorWorldX, this.playerPos.z - h.doorWorldZ);
      if (d < 4.5) return h.doorOpen ? '[E] दरवाज़ा बंद करें (सेफ हों)' : '[E] दरवाज़ा खोलें (अंदर लूट!)';
    }
    return null;
  }

  private getCarPrompt(): string | null {
    if (this.activeCar) return '[F] कार से उतरें · Exit Car';
    for (const c of this.cars) {
      const d = Math.hypot(this.playerPos.x - c.x, this.playerPos.z - c.z);
      if (d < 10.5) return `[F] ${c.name} चलाएँ · Drive`;
    }
    return null;
  }

  private getZoneName(): string {
    const room = this.horrorCastle?.getRoomInfo(this.playerPos.x, this.castleFootY, this.playerPos.z);
    if (room) {
      return `F${room.floor} · Room ${String(room.roomNumber).padStart(3, '0')} · ${room.label}`;
    }
    if (this.isInsideClosedHouse(this.playerPos.x, this.playerPos.z)) {
      return 'Furnished Safe House · घर के अंदर सुरक्षित';
    }
    if (this.isInsideSafeZone(this.playerPos.x, this.playerPos.z)) {
      return 'Safe Sanctuary · सुरक्षित कैंप';
    }
    for (const [, chunk] of this.chunks) {
      if (chunk.castle && Math.hypot(this.playerPos.x - chunk.castle.x, this.playerPos.z - chunk.castle.z) < 22) {
        return `Castle · ${BOSS_TIERS[chunk.castle.tier].name}`;
      }
    }
    if (this.activeCar) return 'Open Highway · ओपन वर्ल्ड';
    return this.timeMode === 'horror_night' ? 'Horror Dusk Forest · 120-Room Castle Ahead' : 'Infinite Forest · इंफिनिटी जंगल';
  }

  private computeNearestCastleObjective(): {
    text: string;
    distance: number;
    angleDeg: number;
    kind: ObjectiveKind;
    activeBoss: SuperBossActor | null;
  } {
    let bestBoss: SuperBossActor | null = null;
    let bestBossD = Infinity;
    for (const z of this.zombies) {
      if (isSuperBoss(z) && !z.dead) {
        const d = Math.hypot(z.group.position.x - this.playerPos.x, z.group.position.z - this.playerPos.z);
        if (d < bestBossD) {
          bestBossD = d;
          bestBoss = z;
        }
      }
    }
    const tx = bestBoss ? bestBoss.group.position.x : 72;
    const tz = bestBoss ? bestBoss.group.position.z : -72;
    const dx = tx - this.playerPos.x;
    const dz = tz - this.playerPos.z;
    const distance = Math.round(Math.hypot(dx, dz));
    const targetAngle = Math.atan2(-dx, -dz);
    let diff = targetAngle - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return {
      text: bestBoss
        ? `${bestBoss.displayName} (${Math.ceil(bestBoss.hp).toLocaleString()} HP)`
        : 'नए Castle और Boss की ओर बढ़ें!',
      distance,
      angleDeg: THREE.MathUtils.radToDeg(-diff),
      kind: 'boss',
      activeBoss: bestBoss && bestBossD < 78 ? bestBoss : null,
    };
  }

  private computeRadarPoints(): RadarPoint[] {
    const pts: RadarPoint[] = [];
    const range = 62;
    const cosY = Math.cos(this.yaw);
    const sinY = Math.sin(this.yaw);
    const toRadar = (wx: number, wz: number, kind: RadarPoint['kind']) => {
      const dx = wx - this.playerPos.x;
      const dz = wz - this.playerPos.z;
      const d = Math.hypot(dx, dz);
      if (d > range) return null;
      const rx = (dx * cosY - dz * sinY) / range;
      const ry = (dx * sinY + dz * cosY) / range;
      return { x: rx, y: ry, kind };
    };
    for (const s of this.safeZones) {
      const pt = toRadar(s.x, s.z, 'safe');
      if (pt) pts.push(pt);
    }
    for (const c of this.cars) {
      if (c === this.activeCar) continue;
      const pt = toRadar(c.x, c.z, 'car');
      if (pt) pts.push(pt);
    }
    for (const [, chunk] of this.chunks) {
      if (chunk.castle) {
        const pt = toRadar(chunk.castle.x, chunk.castle.z, 'castle');
        if (pt) pts.push(pt);
      }
    }
    for (const m of this.squad) {
      const pt = toRadar(m.group.position.x, m.group.position.z, m.decoyActive ? 'decoy' : 'partner');
      if (pt) pts.push(pt);
    }
    for (const a of this.animeAllies) {
      const pt = toRadar(a.group.position.x, a.group.position.z, a.kind);
      if (pt) pts.push(pt);
    }
    for (const z of this.zombies) {
      if (z.dead) continue;
      const pt = toRadar(z.group.position.x, z.group.position.z, z.kind === 'boss' ? 'boss' : 'zombie');
      if (pt) pts.push(pt);
    }
    return pts;
  }

  private getHidePrompt(): string | null {
    if (this.activeCar) return null;
    if (this.hiding) return '[E] अलमारी से बाहर निकलें · Exit Hide';
    for (const h of this.houses) {
      if (Math.hypot(this.playerPos.x - h.closetWorldX, this.playerPos.z - h.closetWorldZ) < 3.4) {
        return '[E] अलमारी में छुपें (100% सेफ!) · Hide';
      }
    }
    return null;
  }

  private emitHud(force: boolean): void {
    if (force) this.lastHudEmit = performance.now();
    else this.lastHudEmit = performance.now();

    const obj = this.computeNearestCastleObjective();
    const activeBoss = obj.activeBoss;
    const spec = WEAPONS[this.weapon];
    const decoyMember = this.squad.find((m) => m.decoyActive);

    this.onSnapshot({
      phase: this.phase,
      cameraMode: this.cameraMode,
      quality: this.quality,
      colorGrade: this.colorGrade,
      realism: { ...this.realism },
      zoneName: this.hiding ? 'Hidden · अलमारी में छुपे हैं' : this.getZoneName(),
      worldCoords: { x: Math.round(this.playerPos.x), z: Math.round(this.playerPos.z) },
      inSafeZone: this.isInsideSafeZone(this.playerPos.x, this.playerPos.z),
      inSafeHouse: this.isInsideClosedHouse(this.playerPos.x, this.playerPos.z),
      inHorrorCastle: Boolean(this.horrorCastle?.isInside(this.playerPos.x, this.playerPos.z)),
      castleFloor: this.horrorCastle?.getRoomInfo(this.playerPos.x, this.castleFootY, this.playerPos.z)?.floor ?? 0,
      castleRoomLabel: (() => {
        const rm = this.horrorCastle?.getRoomInfo(this.playerPos.x, this.castleFootY, this.playerPos.z);
        return rm ? `F${rm.floor} · Room ${String(rm.roomNumber).padStart(3, '0')} · ${rm.label}` : null;
      })(),
      timeMode: this.timeMode,
      hiding: this.hiding,
      doorPrompt: this.getDoorPrompt(),
      hidePrompt: this.getHidePrompt(),
      carPrompt: this.getCarPrompt(),
      inCar: Boolean(this.activeCar),
      carName: this.activeCar ? this.activeCar.name : null,
      carKind: this.activeCar ? this.activeCar.kind : null,
      carSpeedKmh: this.activeCar ? Math.round(Math.abs(this.activeCar.speed) * 3.8) : 0,
      carBoostPct: this.activeCar ? Math.round(this.activeCar.boost) : 0,
      squadCount: this.squad.length,
      decoyActive: Boolean(decoyMember),
      decoyCooldownSec: Math.ceil(this.decoyCooldown),
      animeCooldowns: {
        clones: Math.ceil(this.animeCooldowns.clones),
        arise: Math.ceil(this.animeCooldowns.arise),
        devil: Math.ceil(this.animeCooldowns.devil),
        kamehameha: Math.ceil(this.animeCooldowns.kamehameha),
        shrine: Math.ceil(this.animeCooldowns.shrine),
        purple: Math.ceil(this.animeCooldowns.purple),
        gear5: Math.ceil(this.animeCooldowns.gear5),
      },
      devilActive: this.devilActive,
      devilTimeLeft: Math.ceil(this.devilTimer),
      heroMode: this.heroMode,
      heroTimeLeft: Math.ceil(this.heroTimer),
      selectedHeroKit: this.selectedHeroKit,
      selectedAttackIndex: this.selectedAttackIndex,
      transformActive: this.transformTimer > 0 && Boolean(this.transformHero),
      transformHeroName: this.transformHero ? HERO_KITS[this.transformHero].name : '',
      transformProgress:
        this.transformTimer > 0 ? THREE.MathUtils.clamp(1 - this.transformTimer / this.transformDuration, 0, 1) : 0,
      mjolnirCooldown: Math.ceil(this.mjolnirCooldown),
      siphonCooldown: Math.ceil(this.siphonCooldown),
      powersAbsorbed: this.powersAbsorbed,
      doomPowerPct: this.doomPowerPct,
      hulkCapsules: this.hulkCapsules,
      activeClones: this.animeAllies.filter((a) => a.kind === 'clone').length,
      activeShadows: this.animeAllies.filter((a) => a.kind === 'shadow').length,
      activeDomainName: this.activeShrines.length > 0 ? 'Malevolent Shrine' : null,
      animeFlashColor: this.animeFlashColor,
      animeFlashAlpha: this.animeFlashAlpha,
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      herbs: this.herbs,
      lei: this.lei,
      weapon: this.weapon,
      ownedWeapons: Array.from(this.ownedWeapons),
      ammoInMag: this.ammoInMag[this.weapon],
      magSize: spec.magSize,
      reserveAmmo: this.reserveAmmo[this.weapon],
      allAmmo: {
        pistol: { inMag: this.ammoInMag.pistol, reserve: this.reserveAmmo.pistol },
        shotgun: { inMag: this.ammoInMag.shotgun, reserve: this.reserveAmmo.shotgun },
        smg: { inMag: this.ammoInMag.smg, reserve: this.reserveAmmo.smg },
        rifle: { inMag: this.ammoInMag.rifle, reserve: this.reserveAmmo.rifle },
      },
      damageLevel: this.damageLevel,
      armorLevel: this.armorLevel,
      reloading: this.reloading,
      adsActive: this.adsActive,
      crouching: this.crouching,
      sprinting: this.sprinting,
      flashlightOn: this.flashlightOn,
      nearShop: this.isNearAnyShop(),
      relicsCollected: this.bossesDefeated,
      relicsTotal: 5,
      kills: this.kills,
      partnerKills: this.partnerKills,
      headshots: this.headshots,
      bossesDefeated: this.bossesDefeated,
      score: this.score,
      bestScore: this.bestScore,
      elapsedSec: Math.floor(this.playTime),
      bossActive: Boolean(activeBoss),
      bossName: activeBoss ? activeBoss.displayName : '',
      bossTier: activeBoss ? activeBoss.bossTier : 1,
      bossHp: activeBoss ? Math.ceil(activeBoss.hp) : 0,
      bossMaxHp: activeBoss ? activeBoss.maxHp : 10000,
      objectiveText: obj.text,
      objectiveDistance: obj.distance,
      objectiveAngleDeg: obj.angleDeg,
      objectiveKind: obj.kind,
      targetEnemy: this.targetEnemy,
      radarPoints: this.computeRadarPoints(),
      damageFlash: this.damageFlash,
      hitMarker: this.hitMarker,
      hitMarkerHeadshot: this.hitMarkerHeadshot,
      pointerLocked: this.pointerLocked,
      muted: this.audio.isMuted(),
      notification: this.notification,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    this.lastTime = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.update(dt);
      if (this.postFX && this.quality !== 'lite' && !this.isSoftwareGl) {
        this.postFX.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
      if (this.isSoftwareGl) this.afterDraw(tick);
      else this.frameId = requestAnimationFrame(tick);
    };
    this.frameId = requestAnimationFrame(tick);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('wheel', this.boundWheel);
    document.removeEventListener('pointerlockchange', this.boundPointerLockChange);
    window.removeEventListener('mousemove', this.boundMouseMove);
    this.renderer.domElement.removeEventListener('mousedown', this.boundMouseDown);
    window.removeEventListener('mouseup', this.boundMouseUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);
    this.resizeObs.disconnect();
    this.postFX?.dispose();
    this.planarReflect.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
