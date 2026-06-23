import Phaser from 'phaser';
import type { Player } from '../entities/Player';
import type { Bot } from '../entities/Bot';
import { getDistance, getAngle } from '../utils/math';
import { GAME_EVENTS } from '../game/constants';
import { gameEvents } from '../game/events';

export class CombatSystem {
  public static performPlayerAttack(
    scene: Phaser.Scene,
    player: Player,
    bots: Bot[],
    time: number
  ): void {
    if (!player.isAlive()) return;
    if (!player.strikeCooldown.isReady(time)) return;

    // Trigger attack swing and sound placeholders
    player.triggerAttack(time);

    const range = player.getAttackRange();
    
    // Find closest alive bot
    let closestBot: Bot | null = null;
    let minDist = Infinity;

    bots.forEach((bot) => {
      if (bot.active && bot.isAlive()) {
        const dist = getDistance(player.x, player.y, bot.x, bot.y);
        if (dist <= range && dist < minDist) {
          minDist = dist;
          closestBot = bot;
        }
      }
    });

    if (closestBot) {
      const target: Bot = closestBot;
      
      // Calculate damage and deal it
      const damage = player.getBaseDamage();
      target.takeDamage(damage, 'TÚ');

      // Visual Slash line
      this.drawSlashEffect(scene, player.x, player.y, target.x, target.y);

      // Knockback target slightly
      const angle = getAngle(player.x, player.y, target.x, target.y);
      const knockbackForce = 120;
      target.setVelocity(Math.cos(angle) * knockbackForce, Math.sin(angle) * knockbackForce);
      scene.time.delayedCall(120, () => {
        if (target.active && target.isAlive()) {
          target.setVelocity(0);
        }
      });

      // Log event
      gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
        text: `Golpeaste a ${target.getBotName()} por ${damage} de daño!`,
        type: 'combat',
        timestamp: time
      });
    } else {
      // Swing in air: draw small arc in front of player
      const angle = scene.input.activePointer
        ? getAngle(player.x, player.y, scene.input.activePointer.worldX, scene.input.activePointer.worldY)
        : (player.flipX ? Math.PI : 0);
      
      const targetX = player.x + Math.cos(angle) * range * 0.7;
      const targetY = player.y + Math.sin(angle) * range * 0.7;
      this.drawSlashEffect(scene, player.x, player.y, targetX, targetY);
    }
  }

  public static performBotAttack(
    scene: Phaser.Scene,
    bot: Bot,
    player: Player,
    otherBots: Bot[],
    time: number
  ): void {
    if (!bot.isAlive()) return;
    if (time < bot.getAttackCooldownUntil()) return;

    const range = bot.getAttackRange();

    // 1. Determine targets based on alliance status
    let potentialTargets: (Player | Bot)[] = [];

    if (bot.isAlliedWithPlayer()) {
      // Allied bots only attack other alive bots
      potentialTargets = otherBots.filter(b => b.active && b.isAlive() && b !== bot);
    } else {
      // Enemy/Neutral bots attack player and other bots
      if (player.isAlive()) {
        potentialTargets.push(player);
      }
      otherBots.forEach((b) => {
        if (b.active && b.isAlive() && b !== bot) {
          potentialTargets.push(b);
        }
      });
    }

    // 2. Find closest target in range
    let closestTarget: Player | Bot | null = null;
    let minDist = Infinity;

    for (const target of potentialTargets) {
      const dist = getDistance(bot.x, bot.y, target.x, target.y);
      if (dist <= range && dist < minDist) {
        minDist = dist;
        closestTarget = target;
      }
    }

    // 3. Apply strike
    if (closestTarget) {
      bot.triggerAttack(time);
      
      const target = closestTarget;
      const damage = bot.getBaseDamage();
      
      target.takeDamage(damage, bot.getBotName());

      // Visual Slash line
      this.drawSlashEffect(scene, bot.x, bot.y, target.x, target.y);

      // Knockback target slightly
      const angle = getAngle(bot.x, bot.y, target.x, target.y);
      const knockbackForce = 100;
      target.setVelocity(Math.cos(angle) * knockbackForce, Math.sin(angle) * knockbackForce);
      scene.time.delayedCall(120, () => {
        if (target.active && target.isAlive()) {
          target.setVelocity(0);
        }
      });
    }
  }

  // Helper sweep drawing
  private static drawSlashEffect(scene: Phaser.Scene, x1: number, y1: number, x2: number, y2: number): void {
    const slash = scene.add.graphics();
    slash.lineStyle(3, 0xffffff, 0.95);
    
    // Draw diagonal slash line
    slash.lineBetween(x1, y1, x2, y2);
    slash.setDepth(10001);

    // Fade out fast
    scene.tweens.add({
      targets: slash,
      alpha: 0,
      duration: 120,
      onComplete: () => slash.destroy()
    });
  }
}
export default CombatSystem;
