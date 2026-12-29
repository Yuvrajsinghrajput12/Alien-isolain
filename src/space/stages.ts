export type AlienSpeciesId = 'stalker' | 'venom' | 'crimson' | 'abyss';

export interface AlienSpeciesSpec {
  id: AlienSpeciesId;
  tier: 1 | 2 | 3 | 4;
  minStage: number;
  maxStage: number;
  name: string;
  subtitle: string;
  accentHex: string;
  carapaceHex: number;
  boneHex: number;
  domeHex: number;
  razorHex: number;
  glowHex: number;
  glowOpacity: number;
  scale: number;
  crownStyle: 0 | 1 | 2 | 3; // 0=classic dome, 1=venom spikes, 2=crimson horns, 3=royal abyss crown
  speedMult: number;
  stunSec: number;
  fogDensity: number;
  exposure: number;
}

export const TOTAL_STAGES = 60;

export const ALIEN_SPECIES: AlienSpeciesSpec[] = [
  {
    id: 'stalker',
    tier: 1,
    minStage: 1,
    maxStage: 15,
    name: 'Stalker Xeno',
    subtitle: 'Obsidian Giger Drone',
    accentHex: '#ef4444',
    carapaceHex: 0x1e1815,
    boneHex: 0x453a30,
    domeHex: 0x181412,
    razorHex: 0xc2ccd6,
    glowHex: 0x4a2018,
    glowOpacity: 0.16,
    scale: 1.16,
    crownStyle: 0,
    speedMult: 1.0,
    stunSec: 0.45,
    fogDensity: 0.032,
    exposure: 0.98,
  },
  {
    id: 'venom',
    tier: 2,
    minStage: 16,
    maxStage: 30,
    name: 'Venom Spitter',
    subtitle: 'Acid-Bio Ambush Stalker',
    accentHex: '#22c55e',
    carapaceHex: 0x102116,
    boneHex: 0x2f5438,
    domeHex: 0x0b1a10,
    razorHex: 0x9ef5b2,
    glowHex: 0x22e564,
    glowOpacity: 0.58,
    scale: 1.21,
    crownStyle: 1,
    speedMult: 1.18,
    stunSec: 0.56,
    fogDensity: 0.035,
    exposure: 0.93,
  },
  {
    id: 'crimson',
    tier: 3,
    minStage: 31,
    maxStage: 45,
    name: 'Crimson Brute',
    subtitle: 'Armored Blood Predator',
    accentHex: '#f97316',
    carapaceHex: 0x280c0d,
    boneHex: 0x692622,
    domeHex: 0x1a0808,
    razorHex: 0xffb38a,
    glowHex: 0xff4518,
    glowOpacity: 0.72,
    scale: 1.32,
    crownStyle: 2,
    speedMult: 1.32,
    stunSec: 0.72,
    fogDensity: 0.038,
    exposure: 0.89,
  },
  {
    id: 'abyss',
    tier: 4,
    minStage: 46,
    maxStage: 60,
    name: 'Abyss Queen',
    subtitle: 'Void Nightmare Apex',
    accentHex: '#c084fc',
    carapaceHex: 0x140b24,
    boneHex: 0x45306b,
    domeHex: 0x0a0616,
    razorHex: 0xd8b4fe,
    glowHex: 0xa855f7,
    glowOpacity: 0.82,
    scale: 1.44,
    crownStyle: 3,
    speedMult: 1.46,
    stunSec: 0.88,
    fogDensity: 0.042,
    exposure: 0.85,
  },
];

export interface StageConfig {
  stage: number;
  species: AlienSpeciesSpec;
  sectorIndex: number;
  alienCount: number;
  damage: number;
  isNewTierIntro: boolean;
}

export function getSpeciesForStage(stage: number): AlienSpeciesSpec {
  const s = Math.max(1, Math.min(TOTAL_STAGES, Math.floor(stage)));
  const idx = Math.floor((s - 1) / 15);
  return ALIEN_SPECIES[Math.min(idx, ALIEN_SPECIES.length - 1)];
}

export function getStageConfig(stage: number): StageConfig {
  const s = Math.max(1, Math.min(TOTAL_STAGES, Math.floor(stage)));
  const species = getSpeciesForStage(s);
  const sectorIndex = (s - 1) % 5;
  // Escalating multi-Alien packs (2 -> 3 -> 4 simultaneous 3D hunters!)
  const alienCount = s <= 5 ? 2 : s <= 25 ? 3 : 4;
  const damage = Math.min(60, 32 + Math.floor(s / 3));
  const isNewTierIntro = s === 1 || s === 16 || s === 31 || s === 46;
  return { stage: s, species, sectorIndex, alienCount, damage, isNewTierIntro };
}
