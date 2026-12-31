export type GamePhase =
  | 'TITLE'
  | 'INTRO'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'ESCAPED'
  | 'DEAD';

export type CameraMode = 'fpp' | 'tpp';

export type AlienState =
  | 'VENT_PATROL'
  | 'STALKING'
  | 'INVESTIGATING'
  | 'HUNTING'
  | 'RETREATING';

export type SectorId =
  | 'docking'
  | 'engineering'
  | 'medical'
  | 'quarters'
  | 'flight';

export interface SectorSpec {
  id: SectorId;
  name: string;
  subtitle: string;
  startKm: number;
  endKm: number;
  accentHex: number;
  lightHex: number;
  fogHex: number;
}

export const SHIP_LENGTH_KM = 15.0;

export const SECTORS: SectorSpec[] = [
  {
    id: 'docking',
    name: 'Cryo & Docking Bay',
    subtitle: 'Airlock Sector · Hull Breach Watch',
    startKm: 0.0,
    endKm: 2.5,
    accentHex: 0xf59e0b,
    lightHex: 0xffe4b5,
    fogHex: 0x05090e,
  },
  {
    id: 'engineering',
    name: 'Reactor & Engineering',
    subtitle: 'Core Deck · Steam & Power Conduits',
    startKm: 2.5,
    endKm: 5.5,
    accentHex: 0xea580c,
    lightHex: 0xffd09b,
    fogHex: 0x0a0605,
  },
  {
    id: 'medical',
    name: 'Medical & Xeno Lab',
    subtitle: 'Bio-Containment · Quarantine Active',
    startKm: 5.5,
    endKm: 8.5,
    accentHex: 0x06b6d4,
    lightHex: 0xb8eef8,
    fogHex: 0x040a0d,
  },
  {
    id: 'quarters',
    name: 'Crew Deck & Bridge',
    subtitle: 'Observation Spine · Star Map Access',
    startKm: 8.5,
    endKm: 12.0,
    accentHex: 0x10b981,
    lightHex: 0xd0fae5,
    fogHex: 0x040a08,
  },
  {
    id: 'flight',
    name: 'Escape Shuttle Bay',
    subtitle: 'Launch Deck · Emergency Evac Pod',
    startKm: 12.0,
    endKm: 15.0,
    accentHex: 0xef4444,
    lightHex: 0xffc7c7,
    fogHex: 0x0b0506,
  },
];

export interface TrackerBlip {
  /** Normalized -1..1 relative to player facing UP (Y=-1 is ahead) */
  x: number;
  y: number;
  distanceM: number;
  intensity: number;
  inVent: boolean;
  speciesColor?: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  cameraMode: CameraMode;
  sectorName: string;
  sectorSubtitle: string;
  shipKm: number; // 0.00 -> 15.00 km!
  shipLengthKm: number;
  hullDeckLabel: string;
  hp: number;
  maxHp: number;
  oxygen: number; // 0..100
  battery: number; // 0..100 (flashlight)
  fuel: number; // 0..100 (flamethrower)
  flares: number;
  medkits: number;
  codesCollected: number;
  codesTotal: number;
  crouching: boolean;
  sprinting: boolean;
  hiding: boolean;
  flashlightOn: boolean;
  trackerOpen: boolean;
  alienState: AlienState;
  alienDistM: number;
  trackerBlip: TrackerBlip | null;
  interactPrompt: string | null;
  transitOpen: boolean;
  transitStations: Array<{ label: string; km: number; unlocked: boolean }>;
  noiseLevel: number; // 0..100
  heartRateBpm: number;
  damageFlash: number;
  muted: boolean;
  noticeText: string | null;
  noticeTone: 'info' | 'warn' | 'danger' | 'good';
  elapsedSec: number;
  objectiveText: string;
  objectiveDistM: number;
  alertActive: boolean;
  currentRoom: string;
  roomCount: number;
  minimapRooms: MiniMapRoom[];
  playerMapX: number;
  playerMapZ: number;
  playerYaw: number;
  sectorLengthM: number;
  inSafeRoom: boolean;
  volume: number;
  stage: number;
  totalStages: number;
  unlockedStage: number;
  alienCount: number;
  alienSpeciesName: string;
  alienSpeciesTag: string;
  alienTier: number;
  alienAccentHex: string;
  stagesOpen: boolean;
  trackerBlips: TrackerBlip[];
  graphicsQuality: GraphicsQuality;
  touchSensitivity: number;
  weapon: WeaponType;
  rpgAmmo: number;
  pistolAmmo: number;
  hasTorch: boolean;
  hasPistol: boolean;
  monstersActive: boolean;
  hasSave: boolean;
  savedStage: number;
  savedRoom: string;
  savedHp: number;
  savedAt: number | null;
}

export type WeaponType = 'none' | 'pistol' | 'flamer' | 'rpg';
export type GraphicsQuality = 'smooth' | 'balanced' | 'hdr';

export interface MiniMapRoom {
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  accent: string;
}

