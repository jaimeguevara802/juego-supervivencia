
export type BotState =
  | 'wander'
  | 'seek_item'
  | 'chase_player'
  | 'chase_bot'
  | 'attack'
  | 'follow_ally'
  | 'attack_enemy'
  | 'flee'
  | 'chase_helper';

export type BotPersonality = 'intrepido' | 'timido' | 'normal' | 'amiguero' | 'juggernaut';

export type ItemType =
  | 'medkit'
  | 'crate'
  | 'bat'
  | 'axe'
  | 'slingshot'
  | 'pistol';

export type SkillType = 'sprint' | 'shield' | 'push';

export interface WeaponStats {
  name: string;
  damage: number;
  range: number;
  cooldown: number;
  type: ItemType;
}

export interface HotbarSlot {
  type: 'weapon' | 'consumable';
  itemType: ItemType;
  weaponStats?: WeaponStats;
}

export interface CharacterStats {
  hp: number;
  maxHp: number;
  speed: number;
  baseDamage: number;
  attackRange: number;
  weapon: WeaponStats | null;
  isAlive: boolean;
  invincibleUntil: number; // For shield skill or crate pickup
  sprintUntil: number; // For speed boost
  attackCooldownUntil: number;
}

export interface BotData extends CharacterStats {
  id: string;
  name: string;
  state: BotState;
  target: any; // Can be Player, Bot, or Item
  isAlliedWithPlayer: boolean;
  allianceExpiresAt: number;
  colorName: string;
  colorHex: number;
  wanderTargetX: number;
  wanderTargetY: number;
  wanderTimer: number;
}

export interface HelperData {
  damage: number;
  speed: number;
  duration: number;
  attackCooldown: number;
}

export interface LogMessage {
  text: string;
  type: 'info' | 'alliance' | 'combat' | 'item' | 'system';
  timestamp: number;
}
