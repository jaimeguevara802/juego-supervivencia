import Phaser from 'phaser';
import { Bot } from '../entities/Bot';
import { Player } from '../entities/Player';
import { Item } from '../entities/Item';
import { CombatSystem } from './CombatSystem';
import { getDistance } from '../utils/math';
import { WORLD_WIDTH, WORLD_HEIGHT } from '../game/constants';

export class BotAISystem {
  public static update(
    scene: Phaser.Scene,
    bots: Bot[],
    player: Player,
    items: Item[],
    time: number
  ): void {
    const activeBots = bots.filter(b => b.active && b.isAlive());

    activeBots.forEach((bot) => {
      // Limit decision updates to every 200ms to save performance
      if (time < bot.getDecisionTime()) {
        // Keep running in current direction
        this.maintainMovement(bot, player, time);
        return;
      }

      bot.setDecisionTime(time + Phaser.Math.Between(250, 450));
      this.evaluateState(scene, bot, activeBots, player, items, time);
      this.executeStateVelocity(scene, bot, player, time);
    });
  }

  private static evaluateState(
    _scene: Phaser.Scene,
    bot: Bot,
    allBots: Bot[],
    player: Player,
    items: Item[],
    _time: number
  ): void {
    const myHpRatio = bot.getHp() / bot.getMaxHp();
    const isAllied = bot.isAlliedWithPlayer();

    // 1. ALLIED BOT LOGIC
    if (isAllied) {
      // Find nearest enemy bot to player or self
      let closestEnemy: Bot | null = null;
      let minEnemyDist = 220; // Aggro search radius

      allBots.forEach((b) => {
        if (b !== bot && !b.isAlliedWithPlayer() && b.isAlive()) {
          const distToSelf = getDistance(bot.x, bot.y, b.x, b.y);
          const distToPlayer = player.isAlive() ? getDistance(player.x, player.y, b.x, b.y) : Infinity;
          const checkDist = Math.min(distToSelf, distToPlayer);

          if (checkDist < minEnemyDist) {
            minEnemyDist = checkDist;
            closestEnemy = b;
          }
        }
      });

      if (closestEnemy) {
        bot.setBotState('attack_enemy');
        bot.setTarget(closestEnemy);
      } else {
        bot.setBotState('follow_ally');
        bot.setTarget(player);
      }
      return;
    }

    // 2. LOW HEALTH RETREAT / HEAL SEARCH
    if (myHpRatio < 0.35) {
      // Find nearest medkit
      const medkits = items.filter(item => !item.isPicked && item.itemType === 'medkit');
      if (medkits.length > 0) {
        let closestMed: Item | null = null;
        let minMedDist = 400; // Search range for medical support

        medkits.forEach((med) => {
          const dist = getDistance(bot.x, bot.y, med.x, med.y);
          if (dist < minMedDist) {
            minMedDist = dist;
            closestMed = med;
          }
        });

        if (closestMed) {
          bot.setBotState('seek_item');
          bot.setTarget(closestMed);
          return;
        }
      }
    }

    // 3. WEAPON SEARCH (If bot is weaponless, search nearby weapon drops)
    if (!bot.getWeapon()) {
      const weapons = items.filter(item => !item.isPicked && item.itemType !== 'medkit' && item.itemType !== 'crate');
      if (weapons.length > 0) {
        let closestWep: Item | null = null;
        let minWepDist = 350;

        weapons.forEach((wep) => {
          const dist = getDistance(bot.x, bot.y, wep.x, wep.y);
          if (dist < minWepDist) {
            minWepDist = dist;
            closestWep = wep;
          }
        });

        if (closestWep) {
          bot.setBotState('seek_item');
          bot.setTarget(closestWep);
          return;
        }
      }
    }

    // 4. CHASE PLAYER
    if (player.isAlive()) {
      const distToPlayer = getDistance(bot.x, bot.y, player.x, player.y);
      if (distToPlayer < 170) {
        bot.setBotState('chase_player');
        bot.setTarget(player);
        return;
      }
    }

    // 5. CHASE OTHER BOTS
    let closestBotTarget: Bot | null = null;
    let minBotDist = 140;

    allBots.forEach((otherBot) => {
      if (otherBot !== bot && otherBot.isAlive() && !otherBot.isAlliedWithPlayer()) {
        const dist = getDistance(bot.x, bot.y, otherBot.x, otherBot.y);
        if (dist < minBotDist) {
          minBotDist = dist;
          closestBotTarget = otherBot;
        }
      }
    });

    if (closestBotTarget) {
      bot.setBotState('chase_bot');
      bot.setTarget(closestBotTarget);
      return;
    }

    // 6. DEFAULT WANDER
    bot.setBotState('wander');
    bot.setTarget(null);
  }

  private static executeStateVelocity(
    scene: Phaser.Scene,
    bot: Bot,
    player: Player,
    time: number
  ): void {
    const state = bot.getBotState();
    const target = bot.getTarget();
    const speed = bot.getSpeed();
    const attackRange = bot.getAttackRange();

    // Reset velocities if state is attack, otherwise calculate
    if (state === 'wander') {
      // Pick a random point if currently stationary or timer expires
      const distToWander = getDistance(bot.x, bot.y, bot.wanderX, bot.wanderY);
      if (distToWander < 20 || (bot.wanderX === 0 && bot.wanderY === 0)) {
        bot.wanderX = bot.x + Phaser.Math.Between(-150, 150);
        bot.wanderY = bot.y + Phaser.Math.Between(-150, 150);

        // Keep inside bounds
        bot.wanderX = Phaser.Math.Clamp(bot.wanderX, 50, WORLD_WIDTH - 50);
        bot.wanderY = Phaser.Math.Clamp(bot.wanderY, 50, WORLD_HEIGHT - 50);
      }

      // Move toward wander point
      scene.physics.moveTo(bot, bot.wanderX, bot.wanderY, speed * 0.75);
    } 
    
    else if (state === 'seek_item' && target && target.active && !target.isPicked) {
      scene.physics.moveToObject(bot, target, speed);
    } 
    
    else if (state === 'chase_player' && target && target.isAlive()) {
      const dist = getDistance(bot.x, bot.y, target.x, target.y);
      if (dist <= attackRange) {
        bot.setVelocity(0);
        CombatSystem.performBotAttack(scene, bot, player, (scene as any).bots, time);
      } else {
        scene.physics.moveToObject(bot, target, speed);
      }
    } 
    
    else if (state === 'chase_bot' && target && target.active && target.isAlive()) {
      const dist = getDistance(bot.x, bot.y, target.x, target.y);
      if (dist <= attackRange) {
        bot.setVelocity(0);
        CombatSystem.performBotAttack(scene, bot, player, (scene as any).bots, time);
      } else {
        scene.physics.moveToObject(bot, target, speed);
      }
    } 
    
    else if (state === 'follow_ally' && target && target.isAlive()) {
      const dist = getDistance(bot.x, bot.y, target.x, target.y);
      if (dist > 90) {
        // Run to keep up
        scene.physics.moveToObject(bot, target, speed * 1.1);
      } else if (dist < 60) {
        // Move back or stop
        bot.setVelocity(0);
      } else {
        bot.setVelocity(0);
      }
    } 
    
    else if (state === 'attack_enemy' && target && target.active && target.isAlive()) {
      const dist = getDistance(bot.x, bot.y, target.x, target.y);
      if (dist <= attackRange) {
        bot.setVelocity(0);
        CombatSystem.performBotAttack(scene, bot, player, (scene as any).bots, time);
      } else {
        scene.physics.moveToObject(bot, target, speed * 1.15);
      }
    } 
    
    else {
      // Safety default
      bot.setVelocity(0);
    }
  }

  // To prevent jitter, keep running in the current direction between decisions
  private static maintainMovement(bot: Bot, player: Player, time: number): void {
    const state = bot.getBotState();
    const target = bot.getTarget();
    const attackRange = bot.getAttackRange();

    // If chasing/attacking and target is in strike range, stop and strike!
    if (target && (state === 'chase_player' || state === 'chase_bot' || state === 'attack_enemy')) {
      if (target.active && target.isAlive()) {
        const dist = getDistance(bot.x, bot.y, target.x, target.y);
        if (dist <= attackRange) {
          bot.setVelocity(0);
          CombatSystem.performBotAttack(bot.scene, bot, player, (bot.scene as any).bots, time);
        }
      }
    }
  }
}
export default BotAISystem;
