import Phaser from 'phaser';
import { Bot } from '../entities/Bot';
import { Player } from '../entities/Player';
import { Item } from '../entities/Item';
import { Helper } from '../entities/Helper';
import { CombatSystem } from './CombatSystem';
import { getDistance } from '../utils/math';
import { WORLD_WIDTH, WORLD_HEIGHT } from '../game/constants';
import { gameEvents } from '../game/events';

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
      // 0. Rare chance of forming temporary alliances between neutral bots
      if (!bot.isAlliedWithPlayer() && !bot.getAlliedBotId() && Phaser.Math.Between(1, 400) === 1) {
        // Find nearest neutral bot in range
        let closestBot: Bot | null = null;
        let minDist = 150;

        for (const other of activeBots) {
          if (other !== bot && !other.isAlliedWithPlayer() && !other.getAlliedBotId()) {
            const dist = getDistance(bot.x, bot.y, other.x, other.y);
            if (dist < minDist) {
              minDist = dist;
              closestBot = other;
            }
          }
        }

        if (closestBot) {
          bot.makeBotAlliance(closestBot.getBotId(), 18000);
          closestBot.makeBotAlliance(bot.getBotId(), 18000);

          gameEvents.emit('log_added', {
            text: `¡${bot.getBotName()} y ${closestBot.getBotName()} formaron una alianza temporal!`,
            type: 'alliance',
            timestamp: time
          });
        }
      }

      // Limit decision updates to save performance
      if (time < bot.getDecisionTime()) {
        this.maintainMovement(bot, player, time);
        return;
      }

      bot.setDecisionTime(time + Phaser.Math.Between(250, 450));
      this.evaluateState(scene, bot, activeBots, player, items, time);
      this.executeStateVelocity(scene, bot, player, time);
    });
  }

  private static evaluateState(
    scene: Phaser.Scene,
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

    // 1.5. TIMID FLEE LOGIC
    if (bot.personality === 'timido') {
      let closestThreat: any = null;
      let minThreatDist = 180;

      if (player.isAlive()) {
        const dist = getDistance(bot.x, bot.y, player.x, player.y);
        if (dist < minThreatDist) {
          minThreatDist = dist;
          closestThreat = player;
        }
      }

      allBots.forEach((other) => {
        if (other !== bot && other.isAlive()) {
          const dist = getDistance(bot.x, bot.y, other.x, other.y);
          if (dist < minThreatDist) {
            minThreatDist = dist;
            closestThreat = other;
          }
        }
      });

      if (closestThreat) {
        bot.setBotState('flee');
        bot.setTarget(closestThreat);
        return;
      }
    }

    // 2. DEFEND AGAINST HOSTILE HELPER (DOG)
    const helpers = (scene as any).helpers;
    if (helpers && !bot.isAlliedWithPlayer()) {
      let closestHelper: any = null;
      let minHelperDist = 120; // Dog aggro trigger distance

      helpers.getChildren().forEach((hObj: any) => {
        if (hObj.active && hObj.hp > 0) {
          const dist = getDistance(bot.x, bot.y, hObj.x, hObj.y);
          if (dist < minHelperDist) {
            minHelperDist = dist;
            closestHelper = hObj;
          }
        }
      });

      if (closestHelper) {
        bot.setBotState('chase_helper' as any); // Custom state for attacking dogs
        bot.setTarget(closestHelper);
        return;
      }
    }

    // 3. LOW HEALTH RETREAT / HEAL SEARCH
    if (myHpRatio < 0.35 && bot.personality !== 'timido') {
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

    // 4. WEAPON SEARCH (If bot is weaponless, search nearby weapon drops)
    if (!bot.getWeapon() && bot.personality !== 'timido') {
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

    // 5. CHASE PLAYER
    if (player.isAlive() && bot.personality !== 'timido') {
      const distToPlayer = getDistance(bot.x, bot.y, player.x, player.y);
      if (distToPlayer < 170) {
        bot.setBotState('chase_player');
        bot.setTarget(player);
        return;
      }
    }

    // 6. CHASE OTHER BOTS (Non-allied)
    let closestBotTarget: Bot | null = null;
    let minBotDist = 140;

    allBots.forEach((otherBot) => {
      if (otherBot !== bot && otherBot.isAlive()) {
        // Skip player allies if this bot is also allied
        if (bot.isAlliedWithPlayer() && otherBot.isAlliedWithPlayer()) return;
        // Skip if they are allied with each other
        if (bot.isAlliedWithBot(otherBot)) return;

        const dist = getDistance(bot.x, bot.y, otherBot.x, otherBot.y);
        if (dist < minBotDist) {
          minBotDist = dist;
          closestBotTarget = otherBot;
        }
      }
    });

    if (closestBotTarget && bot.personality !== 'timido') {
      bot.setBotState('chase_bot');
      bot.setTarget(closestBotTarget);
      return;
    }

    // 7. DEFAULT WANDER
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

    if (state === 'wander') {
      if (bot.personality === 'intrepido' || bot.personality === 'juggernaut') {
        const distToWander = getDistance(bot.x, bot.y, bot.wanderX, bot.wanderY);
        if (distToWander < 40 || (bot.wanderX === 0 && bot.wanderY === 0)) {
          bot.wanderX = WORLD_WIDTH / 2 + Phaser.Math.Between(-100, 100);
          bot.wanderY = WORLD_HEIGHT / 2 + Phaser.Math.Between(-100, 100);
        }
      } else {
        const distToWander = getDistance(bot.x, bot.y, bot.wanderX, bot.wanderY);
        if (distToWander < 20 || (bot.wanderX === 0 && bot.wanderY === 0)) {
          bot.wanderX = bot.x + Phaser.Math.Between(-150, 150);
          bot.wanderY = bot.y + Phaser.Math.Between(-150, 150);

          bot.wanderX = Phaser.Math.Clamp(bot.wanderX, 50, WORLD_WIDTH - 50);
          bot.wanderY = Phaser.Math.Clamp(bot.wanderY, 50, WORLD_HEIGHT - 50);
        }
      }
      scene.physics.moveTo(bot, bot.wanderX, bot.wanderY, speed * 0.75);
    } 
    
    else if (state === 'seek_item' && target && target.active && !target.isPicked) {
      scene.physics.moveToObject(bot, target, speed);
    } 
    
    else if (state === 'flee' && target && target.active) {
      const angle = Phaser.Math.Angle.Between(target.x, target.y, bot.x, bot.y);
      const tx = Phaser.Math.Clamp(bot.x + Math.cos(angle) * 150, 50, WORLD_WIDTH - 50);
      const ty = Phaser.Math.Clamp(bot.y + Math.sin(angle) * 150, 50, WORLD_HEIGHT - 50);
      scene.physics.moveTo(bot, tx, ty, speed);
    }

    else if (state === 'chase_player' && target && target.isAlive()) {
      if (bot.personality === 'intrepido') {
        const botAny = bot as any;
        if (!botAny.nextHelperTime || time > botAny.nextHelperTime) {
          botAny.nextHelperTime = time + 20000;
          const rx = bot.x + Phaser.Math.Between(-20, 20);
          const ry = bot.y + Phaser.Math.Between(-20, 20);
          const dog = new Helper(scene, rx, ry, bot);
          (scene as any).helpers.add(dog);
        }
      }

      const dist = getDistance(bot.x, bot.y, target.x, target.y);
      if (dist <= attackRange) {
        bot.setVelocity(0);
        CombatSystem.performBotAttack(scene, bot, player, (scene as any).bots, time);
      } else {
        scene.physics.moveToObject(bot, target, speed);
      }
    } 
    
    else if (state === 'chase_bot' && target && target.active && target.isAlive()) {
      if (bot.personality === 'intrepido') {
        const botAny = bot as any;
        if (!botAny.nextHelperTime || time > botAny.nextHelperTime) {
          botAny.nextHelperTime = time + 20000;
          const rx = bot.x + Phaser.Math.Between(-20, 20);
          const ry = bot.y + Phaser.Math.Between(-20, 20);
          const dog = new Helper(scene, rx, ry, bot);
          (scene as any).helpers.add(dog);
        }
      }

      const dist = getDistance(bot.x, bot.y, target.x, target.y);
      if (dist <= attackRange) {
        bot.setVelocity(0);
        CombatSystem.performBotAttack(scene, bot, player, (scene as any).bots, time);
      } else {
        scene.physics.moveToObject(bot, target, speed);
      }
    } 
    
    else if (state === ('chase_helper' as any) && target && target.active && target.hp > 0) {
      const dist = getDistance(bot.x, bot.y, target.x, target.y);
      if (dist <= attackRange) {
        bot.setVelocity(0);
        if (time >= bot.getAttackCooldownUntil()) {
          bot.triggerAttack(time);
          target.takeDamage(bot.getBaseDamage(), bot.getBotName());
          CombatSystem.drawSlashEffect(scene, bot.x, bot.y, target.x, target.y);
        }
      } else {
        scene.physics.moveToObject(bot, target, speed);
      }
    }

    else if (state === 'follow_ally' && target && target.isAlive()) {
      const dist = getDistance(bot.x, bot.y, target.x, target.y);
      if (dist > 90) {
        scene.physics.moveToObject(bot, target, speed * 1.1);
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
      bot.setVelocity(0);
    }
    const body = bot.body as Phaser.Physics.Arcade.Body;
    if (body) {
      if (body.blocked.left || body.blocked.right || body.blocked.up || body.blocked.down) {
        const tx = (state === 'wander') ? bot.wanderX : (target ? target.x : bot.wanderX);
        const ty = (state === 'wander') ? bot.wanderY : (target ? target.y : bot.wanderY);

        if (tx !== 0 || ty !== 0) {
          const dx = tx - bot.x;
          const dy = ty - bot.y;

          if (body.blocked.left || body.blocked.right) {
            body.velocity.y = dy > 0 ? speed : -speed;
          }
          if (body.blocked.up || body.blocked.down) {
            body.velocity.x = dx > 0 ? speed : -speed;
          }
        }
      }
    }
  }

  private static maintainMovement(bot: Bot, player: Player, time: number): void {
    const state = bot.getBotState();
    const target = bot.getTarget();
    const attackRange = bot.getAttackRange();

    // If chasing/attacking and target is in strike range, stop and strike!
    if (target && (state === 'chase_player' || state === 'chase_bot' || state === 'attack_enemy' || state === ('chase_helper' as any))) {
      if (target.active && (target.isAlive ? target.isAlive() : target.hp > 0)) {
        const dist = getDistance(bot.x, bot.y, target.x, target.y);
        if (dist <= attackRange) {
          bot.setVelocity(0);
          if (state === ('chase_helper' as any)) {
            if (time >= bot.getAttackCooldownUntil()) {
              bot.triggerAttack(time);
              target.takeDamage(bot.getBaseDamage(), bot.name);
              CombatSystem.drawSlashEffect(bot.scene, bot.x, bot.y, target.x, target.y);
            }
          } else {
            CombatSystem.performBotAttack(bot.scene, bot, player, (bot.scene as any).bots, time);
          }
        }
      }
    }
  }
}
export default BotAISystem;
