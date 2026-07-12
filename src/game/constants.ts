import type { WeaponStats, ItemType } from './types';

export const WORLD_WIDTH = 2000;
export const WORLD_HEIGHT = 1400;
export const TILE_SIZE = 32;

export const PLAYER_STATS = {
  hp: 100,
  maxHp: 100,
  speed: 160,
  baseDamage: 15,
  attackRange: 42,
};

export const BOT_STATS = {
  hp: 80,
  maxHp: 80,
  minSpeed: 90,
  maxSpeed: 130,
  baseDamage: 10,
  attackRange: 36,
};

export const BOTS_CONFIG = [
  { name: 'Camilo', colorName: 'verde', colorHex: 0x4caf50 },
  { name: 'Jenny', colorName: 'rosado', colorHex: 0xe91e63 },
  { name: 'Kevin', colorName: 'amarillo', colorHex: 0xffeb3b },
  { name: 'Sandra', colorName: 'morado', colorHex: 0x9c27b0 },
  { name: 'Pedro', colorName: 'rojo/naranja', colorHex: 0xff5722 },
  { name: 'Felipe', colorName: 'azul', colorHex: 0x2196f3 },
  { name: 'Carlos', colorName: 'verde oscuro', colorHex: 0x1b5e20 },
  { name: 'La Vecina', colorName: 'gris/morado', colorHex: 0x7e57c2 },
  { name: 'El Profe', colorName: 'camisa azul y gafas', colorHex: 0x00bcd4 },
];

export const WEAPON_CONFIGS: Record<ItemType, WeaponStats | null> = {
  medkit: null,
  crate: null,
  bat: {
    name: 'Bate',
    damage: 25,
    range: 55,
    cooldown: 450,
    type: 'bat'
  },
  axe: {
    name: 'Hacha',
    damage: 35,
    range: 52,
    cooldown: 750,
    type: 'axe'
  },
  slingshot: {
    name: 'Resortera',
    damage: 18,
    range: 130,
    cooldown: 650,
    type: 'slingshot'
  },
  pistol: {
    name: 'Pistola',
    damage: 30,
    range: 180,
    cooldown: 800,
    type: 'pistol'
  }
};

export const SKILL_CONFIG = {
  cooldown: 8000, // ms
  durationSprint: 4000,
  durationShield: 4000,
  pushDamage: 10,
  pushRadius: 130,
};
export const HELPER_CONFIG = {
  name: 'Firulais',
  damage: 10,
  speed: 150,
  duration: 12000, // ms
  attackCooldown: 1200, // ms
  cooldown: 25000, // ms
};

export const ALLIANCE_CONFIG = {
  range: 110,
  duration: 18000, // ms
  cooldown: 16000, // ms
};

export const GAME_EVENTS = {
  PLAYER_DAMAGED: 'player_damaged',
  PLAYER_HEALED: 'player_healed',
  BOT_DAMAGED: 'bot_damaged',
  BOT_ELIMINATED: 'bot_eliminated',
  ITEM_PICKED: 'item_picked',
  WEAPON_EQUIPPED: 'weapon_equipped',
  HELPER_SPAWNED: 'helper_spawned',
  ALLIANCE_CREATED: 'alliance_created',
  ALLIANCE_ENDED: 'alliance_ended',
  LOG_ADDED: 'log_added',
  GAME_WON: 'game_won',
  GAME_LOST: 'game_lost',
  COUNTDOWN_UPDATE: 'countdown_update',
  COUNTDOWN_FINISHED: 'countdown_finished',
};
