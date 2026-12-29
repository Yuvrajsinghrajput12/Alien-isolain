export type HeroKitId = 'ironman' | 'hulk' | 'doom' | 'thor';

export type AttackVfxKind =
  | 'beam'
  | 'missile'
  | 'lightning'
  | 'nova'
  | 'slash'
  | 'meteor'
  | 'vortex'
  | 'smash'
  | 'siphon'
  | 'orbital'
  | 'frost'
  | 'fire'
  | 'shield';

export interface HeroAttackDef {
  id: string;
  hero: HeroKitId;
  index: number; // 1..15
  name: string;
  short: string;
  vfx: AttackVfxKind;
  color: string;
  colorHex: number;
  secondaryHex: number;
  radius: number;
  count: number;
}

export const HERO_KITS: Record<
  HeroKitId,
  { name: string; hindi: string; color: string; hex: number }
> = {
  ironman: { name: 'Iron Man', hindi: 'आयरन मैन', color: '#facc15', hex: 0xfacc15 },
  hulk: { name: 'Hulk', hindi: 'हल्क', color: '#4ade80', hex: 0x22c55e },
  doom: { name: 'Dr. Doom', hindi: 'डॉक्टर डूम', color: '#34d399', hex: 0x10b981 },
  thor: { name: 'Thor', hindi: 'थॉर', color: '#38bdf8', hex: 0x38bdf8 },
};

function makeAtk(
  hero: HeroKitId,
  index: number,
  name: string,
  short: string,
  vfx: AttackVfxKind,
  color: string,
  colorHex: number,
  secondaryHex: number,
  radius = 18,
  count = 1,
): HeroAttackDef {
  return {
    id: `${hero}_${index}`,
    hero,
    index,
    name,
    short,
    vfx,
    color,
    colorHex,
    secondaryHex,
    radius,
    count,
  };
}

export const HERO_ATTACKS: Record<HeroKitId, HeroAttackDef[]> = {
  ironman: [
    makeAtk('ironman', 1, 'Repulsor Blast', 'Repulsor', 'beam', '#38bdf8', 0x38bdf8, 0xfef08a, 14, 1),
    makeAtk('ironman', 2, 'Chest Unibeam', 'Unibeam', 'beam', '#fef08a', 0xfef08a, 0x38bdf8, 22, 1),
    makeAtk('ironman', 3, 'Micro Missiles', 'Missiles', 'missile', '#f97316', 0xf97316, 0xfef08a, 16, 6),
    makeAtk('ironman', 4, 'Tank Missile Rain', 'TankRain', 'meteor', '#ef4444', 0xef4444, 0xf97316, 28, 5),
    makeAtk('ironman', 5, 'Dual Wrist Laser', 'WristLzr', 'slash', '#06b6d4', 0x06b6d4, 0xffffff, 18, 2),
    makeAtk('ironman', 6, 'Orbital Satellite', 'Orbital', 'orbital', '#60a5fa', 0x60a5fa, 0xffffff, 34, 3),
    makeAtk('ironman', 7, 'Arc Pulse Nova', 'ArcNova', 'nova', '#38bdf8', 0x38bdf8, 0x0ea5e9, 32, 1),
    makeAtk('ironman', 8, 'Smart Homing Swarm', 'Homing', 'missile', '#fbbf24', 0xfbbf24, 0xef4444, 18, 10),
    makeAtk('ironman', 9, 'Nano Energy Blade', 'NanoBlade', 'slash', '#ef4444', 0xef4444, 0xfacc15, 22, 2),
    makeAtk('ironman', 10, 'Jet Thruster Slam', 'JetSlam', 'smash', '#f59e0b', 0xf59e0b, 0xef4444, 28, 1),
    makeAtk('ironman', 11, 'EMP Thunder Shock', 'EMP', 'lightning', '#7dd3fc', 0x7dd3fc, 0x3b82f6, 36, 8),
    makeAtk('ironman', 12, 'Plasma Gatling', 'Plasma', 'fire', '#fb923c', 0xfb923c, 0xfef08a, 18, 7),
    makeAtk('ironman', 13, 'Hulkbuster Meteor', 'HBuster', 'meteor', '#dc2626', 0xdc2626, 0xfacc15, 34, 2),
    makeAtk('ironman', 14, 'Thermal Flare Ring', 'FlareRing', 'fire', '#f97316', 0xf97316, 0xfef08a, 34, 1),
    makeAtk('ironman', 15, 'Infinity Snap Surge', 'Snap', 'orbital', '#fde047', 0xfde047, 0x38bdf8, 52, 6),
  ],
  hulk: [
    makeAtk('hulk', 1, 'Hulk Smash', 'Smash', 'smash', '#22c55e', 0x22c55e, 0x4ade80, 22, 1),
    makeAtk('hulk', 2, 'Thunderclap Wave', 'Clap', 'nova', '#86efac', 0x86efac, 0x22c55e, 38, 1),
    makeAtk('hulk', 3, 'Gamma Groundquake', 'Quake', 'orbital', '#16a34a', 0x16a34a, 0x86efac, 40, 4),
    makeAtk('hulk', 4, 'Meteor Leap Slam', 'LeapSlam', 'meteor', '#4ade80', 0x4ade80, 0x15803d, 32, 1),
    makeAtk('hulk', 5, 'Double Fist Crush', '2xCrush', 'smash', '#15803d', 0x15803d, 0x4ade80, 26, 2),
    makeAtk('hulk', 6, 'Boulder Toss', 'Boulder', 'missile', '#84cc16', 0x84cc16, 0x4d7c0f, 22, 3),
    makeAtk('hulk', 7, 'Sonic Rage Roar', 'Roar', 'vortex', '#4ade80', 0x4ade80, 0xfacc15, 38, 1),
    makeAtk('hulk', 8, 'Gamma Nova Burst', 'G-Nova', 'nova', '#10b981', 0x10b981, 0xd9f99d, 44, 1),
    makeAtk('hulk', 9, 'Seismic Trench', 'Trench', 'slash', '#22c55e', 0x22c55e, 0x14532d, 26, 3),
    makeAtk('hulk', 10, 'Rampage Tornado', 'Tornado', 'vortex', '#84cc16', 0x84cc16, 0x22c55e, 34, 1),
    makeAtk('hulk', 11, 'Titan Uppercut', 'Uppercut', 'smash', '#4ade80', 0x4ade80, 0xfef08a, 24, 1),
    makeAtk('hulk', 12, 'Shock Stomp', 'Stomp', 'nova', '#16a34a', 0x16a34a, 0x4ade80, 36, 1),
    makeAtk('hulk', 13, 'Worldbreaker Beam', 'Breaker', 'beam', '#4ade80', 0x4ade80, 0xfef08a, 24, 1),
    makeAtk('hulk', 14, 'Gamma Lightning', 'G-Volt', 'lightning', '#86efac', 0x86efac, 0x16a34a, 40, 9),
    makeAtk('hulk', 15, 'Cataclysmic Rift', 'Cataclysm', 'orbital', '#22c55e', 0x22c55e, 0xfde047, 56, 7),
  ],
  doom: [
    makeAtk('doom', 1, 'Mystic Lightning', 'M-Bolt', 'lightning', '#34d399', 0x34d399, 0x10b981, 32, 8),
    makeAtk('doom', 2, 'Latverian Beam', 'LatvBeam', 'beam', '#10b981', 0x10b981, 0xd1fae5, 26, 1),
    makeAtk('doom', 3, 'Cosmic Void Crush', 'VoidCrush', 'nova', '#059669', 0x059669, 0x34d399, 44, 1),
    makeAtk('doom', 4, 'Power Siphon Feast', 'Siphon', 'siphon', '#34d399', 0x34d399, 0xfef08a, 50, 1),
    makeAtk('doom', 5, 'Emerald Hellfire', 'Hellfire', 'fire', '#10b981', 0x10b981, 0xfacc15, 36, 8),
    makeAtk('doom', 6, 'Arcane Rune Swarm', 'Runes', 'missile', '#6ee7b7', 0x6ee7b7, 0x047857, 22, 10),
    makeAtk('doom', 7, 'Astral Soul Rip', 'SoulRip', 'siphon', '#a855f7', 0xa855f7, 0x34d399, 48, 1),
    makeAtk('doom', 8, 'Titanium Meteor', 'T-Meteor', 'meteor', '#94a3b8', 0x94a3b8, 0x10b981, 38, 4),
    makeAtk('doom', 9, 'Eldritch Slash', 'E-Slash', 'slash', '#34d399', 0x34d399, 0x064e3b, 28, 3),
    makeAtk('doom', 10, 'Dark Matter Orb', 'DarkOrb', 'vortex', '#047857', 0x047857, 0x6ee7b7, 36, 1),
    makeAtk('doom', 11, 'Frost of Doom', 'D-Frost', 'frost', '#67e8f9', 0x67e8f9, 0x10b981, 40, 8),
    makeAtk('doom', 12, 'Sovereign Shield', 'D-Shield', 'shield', '#10b981', 0x10b981, 0xfde047, 42, 1),
    makeAtk('doom', 13, 'Reality Fracture', 'Fracture', 'slash', '#c084fc', 0xc084fc, 0x34d399, 38, 4),
    makeAtk('doom', 14, 'Doomsday Storm', 'DoomStrm', 'lightning', '#10b981', 0x10b981, 0xfde047, 50, 14),
    makeAtk('doom', 15, 'God Emperor Verdict', 'Verdict', 'orbital', '#34d399', 0x34d399, 0xfde047, 64, 10),
  ],
  thor: [
    makeAtk('thor', 1, 'Mjolnir Strike', 'Mjolnir', 'smash', '#38bdf8', 0x38bdf8, 0xfef08a, 24, 1),
    makeAtk('thor', 2, 'Bifrost Sky Pillar', 'Bifrost', 'orbital', '#7dd3fc', 0x7dd3fc, 0xc084fc, 44, 3),
    makeAtk('thor', 3, 'Call of Thunder', 'Thunder', 'lightning', '#38bdf8', 0x38bdf8, 0xfef08a, 46, 12),
    makeAtk('thor', 4, 'Stormbreaker Cleave', 'Cleave', 'slash', '#0ea5e9', 0x0ea5e9, 0xffffff, 28, 3),
    makeAtk('thor', 5, 'Spinning Hammer', 'SpinThrow', 'missile', '#93c5fd', 0x93c5fd, 0x38bdf8, 22, 6),
    makeAtk('thor', 6, 'Chain Lightning', 'Chain', 'lightning', '#60a5fa', 0x60a5fa, 0x38bdf8, 42, 10),
    makeAtk('thor', 7, 'Asgardian Hurricane', 'Hurricane', 'vortex', '#bae6fd', 0xbae6fd, 0x0284c7, 38, 1),
    makeAtk('thor', 8, 'Ragnarok Meteor', 'Ragnarok', 'meteor', '#f97316', 0xf97316, 0x38bdf8, 42, 5),
    makeAtk('thor', 9, 'Electro-Pulse Nova', 'E-Nova', 'nova', '#38bdf8', 0x38bdf8, 0xe0f2fe, 44, 1),
    makeAtk('thor', 10, 'Cloudburst Barrage', 'Storm', 'lightning', '#7dd3fc', 0x7dd3fc, 0x0369a1, 48, 16),
    makeAtk('thor', 11, 'Valhallan Wave', 'Valhalla', 'beam', '#7dd3fc', 0x7dd3fc, 0xfef08a, 28, 1),
    makeAtk('thor', 12, 'Jotunheim Frost', 'Frost', 'frost', '#67e8f9', 0x67e8f9, 0xe0f2fe, 38, 7),
    makeAtk('thor', 13, 'Skyward Hammer', 'SkySlam', 'smash', '#0284c7', 0x0284c7, 0xfef08a, 34, 1),
    makeAtk('thor', 14, 'Thunder God Beam', 'GodBeam', 'beam', '#fef08a', 0xfef08a, 0x38bdf8, 30, 1),
    makeAtk('thor', 15, 'Odinforce Wrath', 'Odinforce', 'orbital', '#fde047', 0xfde047, 0x38bdf8, 60, 12),
  ],
};

export type ZombieFeature =
  | 'none'
  | 'horns'
  | 'crown'
  | 'halo'
  | 'wings'
  | 'spikes'
  | 'shield'
  | 'giant_club'
  | 'orb_ring'
  | 'flame_aura'
  | 'ice_aura'
  | 'toxic_aura'
  | 'void_aura';

export interface ZombieArchetype {
  id: number; // 1..50
  name: string;
  level: number;
  skinColor: number;
  outfitColor: number;
  accentColor: number;
  heightScale: number;
  widthScale: number;
  hp: number;
  speed: number;
  damage: number;
  feature: ZombieFeature;
}

const ARCH_NAMES = [
  'Ash Stalker', 'Crimson Butcher', 'Frost Revenant', 'Emerald Lich', 'Bone Colossus',
  'Shadow Wraith', 'Plague Herald', 'Magma Brute', 'Void Devourer', 'Iron Juggernaut',
  'Venom Crawler', 'Cyber Ghoul', 'Blood Warlock', 'Storm Walker', 'Doom Acolyte',
  'Phantom Knight', 'Spectral Harpy', 'Obsidian Golem', 'Acid Leviathan', 'Radiant Husk',
  'Thunder Freak', 'Cursed Nomad', 'Blaze Warden', 'Glacier Fiend', 'Vortex Shade',
  'Rust Ravager', 'Necro Shaman', 'Titan Thrall', 'Solar Corpse', 'Lunar Stalker',
  'Blight Berserker', 'Amber Mummy', 'Viper Assassin', 'Cobalt Goliath', 'Scarlet Imp',
  'Gloom Executioner', 'Dread Sentinel', 'Plasma Zombie', 'Arcane Weaver', 'Ruin King',
  'Withered Baron', 'Feral Howler', 'Spore Mutant', 'Sable Reaper', 'Chaos Hound',
  'Gilded Skeleton', 'Eclipse Horror', 'Molten Cyclops', 'Aether Wisp', 'Abyssal Overlord',
];

const ARCH_FEATURES: ZombieFeature[] = [
  'none', 'horns', 'ice_aura', 'orb_ring', 'giant_club',
  'void_aura', 'toxic_aura', 'flame_aura', 'void_aura', 'shield',
  'spikes', 'halo', 'orb_ring', 'halo', 'crown',
  'shield', 'wings', 'spikes', 'toxic_aura', 'halo',
  'spikes', 'horns', 'flame_aura', 'ice_aura', 'void_aura',
  'giant_club', 'orb_ring', 'giant_club', 'flame_aura', 'void_aura',
  'horns', 'none', 'spikes', 'shield', 'wings',
  'giant_club', 'shield', 'halo', 'orb_ring', 'crown',
  'crown', 'spikes', 'toxic_aura', 'wings', 'horns',
  'crown', 'void_aura', 'flame_aura', 'orb_ring', 'wings',
];

const SKIN_PALETTE = [
  0x6b7c6e, 0x8a5b5b, 0x6f98ad, 0x4f7d5d, 0x9aa396,
  0x413c4f, 0x5c7542, 0x7d3b2d, 0x352445, 0x525a66,
];

const OUTFIT_PALETTE = [
  0x2c343f, 0x631c1c, 0x1e3a5f, 0x14532d, 0x44403c,
  0x1f1433, 0x3f4d21, 0x7c2d12, 0x2e1065, 0x334155,
];

const ACCENT_PALETTE = [
  0x94a3b8, 0xef4444, 0x38bdf8, 0x10b981, 0xfacc15,
  0xa855f7, 0x84cc16, 0xf97316, 0xec4899, 0x22d3ee,
];

export const ZOMBIE_ARCHETYPES: ZombieArchetype[] = ARCH_NAMES.map((name, i) => {
  const tier = Math.floor(i / 5); // 0..9
  const feature = ARCH_FEATURES[i];
  const isGiant = feature === 'giant_club' || feature === 'shield' || i >= 45;
  return {
    id: i + 1,
    name,
    level: 10 + i * 4,
    skinColor: SKIN_PALETTE[(i * 3) % SKIN_PALETTE.length],
    outfitColor: OUTFIT_PALETTE[(i * 7 + 2) % OUTFIT_PALETTE.length],
    accentColor: ACCENT_PALETTE[i % ACCENT_PALETTE.length],
    heightScale: isGiant ? 1.55 + (i % 4) * 0.16 : 0.88 + (i % 6) * 0.12,
    widthScale: isGiant ? 1.28 + (i % 3) * 0.1 : 0.88 + (i % 4) * 0.1,
    hp: Math.round((850 + i * 195) * (isGiant ? 1.4 : 1.0)),
    speed: 3.1 + (i % 7) * 0.42,
    damage: 16 + tier * 4 + (isGiant ? 10 : 0),
    feature,
  };
});
