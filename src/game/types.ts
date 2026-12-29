import type { RealismToggles } from './graphicsFX';
import type { HeroKitId } from './heroCatalog';

export type GamePhase =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'SHOP'
  | 'PAUSED'
  | 'VICTORY'
  | 'GAME_OVER';

export type WeaponId = 'pistol' | 'shotgun' | 'smg' | 'rifle';

export type ZombieKind = 'shambler' | 'runner' | 'spitter' | 'brute' | 'boss';

export type GraphicsQuality = 'high' | 'balanced' | 'lite';

export type ColorGradePreset = 'cinematic' | 'vivid' | 'horror';

export type ObjectiveKind = 'relic' | 'gate' | 'boss' | 'village2';

export type VehicleKind = 'suv' | 'muscle' | 'raider' | 'hyper' | 'lamborghini' | 'offroad';

export type BossTier = 1 | 2 | 3 | 4 | 5;

export type HeroMode = 'normal' | 'ironman' | 'hulk' | 'doom' | 'thor';

export type AnimePowerId =
  | 'clones'
  | 'arise'
  | 'devil'
  | 'kamehameha'
  | 'shrine'
  | 'purple'
  | 'gear5';

export interface HudNotification {
  id: number;
  text: string;
  tone: 'neutral' | 'gold' | 'danger' | 'heal';
}

export interface RadarPoint {
  x: number; // relative normalized -1..1 rotated to player facing UP
  y: number;
  kind:
    | 'zombie'
    | 'relic'
    | 'shop'
    | 'gate'
    | 'boss'
    | 'partner'
    | 'car'
    | 'castle'
    | 'safe'
    | 'decoy'
    | 'clone'
    | 'shadow';
}

export interface TargetEnemyInfo {
  name: string;
  kind: ZombieKind;
  hp: number;
  maxHp: number;
}

export interface GameHudSnapshot {
  phase: GamePhase;
  cameraMode: 'tpp' | 'fpp';
  quality: GraphicsQuality;
  colorGrade: ColorGradePreset;
  realism: RealismToggles;
  zoneName: string;
  worldCoords: { x: number; z: number };
  inSafeZone: boolean;
  inSafeHouse: boolean;
  inHorrorCastle: boolean;
  castleFloor: number;
  castleRoomLabel: string | null;
  timeMode: 'horror_night' | 'day';
  hiding: boolean;
  doorPrompt: string | null;
  hidePrompt: string | null;
  carPrompt: string | null;
  inCar: boolean;
  carName: string | null;
  carKind: VehicleKind | null;
  carSpeedKmh: number;
  carBoostPct: number;
  squadCount: number;
  decoyActive: boolean;
  decoyCooldownSec: number;
  animeCooldowns: Record<AnimePowerId, number>;
  devilActive: boolean;
  devilTimeLeft: number;
  heroMode: HeroMode;
  heroTimeLeft: number;
  selectedHeroKit: HeroKitId;
  selectedAttackIndex: number;
  transformActive: boolean;
  transformHeroName: string;
  transformProgress: number;
  mjolnirCooldown: number;
  siphonCooldown: number;
  powersAbsorbed: number;
  doomPowerPct: number;
  hulkCapsules: number;
  activeClones: number;
  activeShadows: number;
  activeDomainName: string | null;
  animeFlashColor: string | null;
  animeFlashAlpha: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  herbs: number;
  lei: number;
  weapon: WeaponId;
  ownedWeapons: WeaponId[];
  ammoInMag: number;
  magSize: number;
  reserveAmmo: number;
  allAmmo: Record<WeaponId, { inMag: number; reserve: number }>;
  damageLevel: number;
  armorLevel: number;
  reloading: boolean;
  adsActive: boolean;
  crouching: boolean;
  sprinting: boolean;
  flashlightOn: boolean;
  nearShop: boolean;
  relicsCollected: number;
  relicsTotal: number;
  kills: number;
  partnerKills: number;
  headshots: number;
  bossesDefeated: number;
  score: number;
  bestScore: number;
  elapsedSec: number;
  bossActive: boolean;
  bossName: string;
  bossTier: BossTier;
  bossHp: number;
  bossMaxHp: number;
  objectiveText: string;
  objectiveDistance: number;
  objectiveAngleDeg: number;
  objectiveKind: ObjectiveKind;
  targetEnemy: TargetEnemyInfo | null;
  radarPoints: RadarPoint[];
  damageFlash: number;
  hitMarker: number;
  hitMarkerHeadshot: boolean;
  pointerLocked: boolean;
  muted: boolean;
  notification: HudNotification | null;
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

