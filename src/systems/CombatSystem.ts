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
  ): boolean {
    if (!player.isAlive()) return false;
    if (!player.strikeCooldown.isReady(time)) return false;

    // Trigger attack swing
    player.triggerAttack(time);

    const range = player.getAttackRange();
    
    // Find closest target (bot or other network player)
    let closestTarget: any = null;
    let minDist = Infinity;
    let targetType: 'bot' | 'player' = 'bot';

    // Check bots
    bots.forEach((bot) => {
      if (bot.active && bot.isAlive() && !bot.isAlliedWithPlayer()) {
        const dist = getDistance(player.x, player.y, bot.x, bot.y);
        if (dist <= range && dist < minDist) {
          if (this.hasLineOfSight(scene, player.x, player.y, bot.x, bot.y)) {
            minDist = dist;
            closestTarget = bot;
            targetType = 'bot';
          }
        }
      }
    });

    // Check other players if in multiplayer
    if ((scene as any).isMultiplayer) {
      const remotePlayers = (scene as any).remotePlayers as Map<string, any>;
      remotePlayers.forEach((rp, rpId) => {
        if (rp.isAlive && !rp.allied) {
          const dist = getDistance(player.x, player.y, rp.x, rp.y);
          if (dist <= range && dist < minDist) {
            if (this.hasLineOfSight(scene, player.x, player.y, rp.x, rp.y)) {
              minDist = dist;
              closestTarget = { id: rpId, sprite: rp, name: rp.nameLabel.text };
              targetType = 'player';
            }
          }
        }
      });
    }

    const damage = player.getBaseDamage();

    if (closestTarget) {
      if (targetType === 'bot') {
        const target: Bot = closestTarget;
        target.takeDamage(damage, 'TÚ');

        // Knockback bot
        const angle = getAngle(player.x, player.y, target.x, target.y);
        const knockbackForce = 120;
        target.setVelocity(Math.cos(angle) * knockbackForce, Math.sin(angle) * knockbackForce);
        scene.time.delayedCall(120, () => {
          if (target.active && target.isAlive()) {
            target.setVelocity(0);
          }
        });

        gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
          text: `Golpeaste a ${target.getBotName()} por ${damage} de daño!`,
          type: 'combat',
          timestamp: time
        });
      } else {
        const target = closestTarget;
        // Emit damage event to server
        (scene as any).socket.emit('damage_player', {
          targetId: target.id,
          amount: damage,
          attackerName: 'Un rival'
        });

        // Local text feedback on target
        const dmgText = scene.add.text(target.sprite.x, target.sprite.y - 32, `-${damage}`, {
          fontFamily: 'monospace',
          fontSize: '12px',
          color: '#e53935',
          stroke: '#000',
          strokeThickness: 3
        }).setOrigin(0.5).setDepth(20005);
        scene.tweens.add({
          targets: dmgText,
          y: target.sprite.y - 60,
          alpha: 0,
          duration: 800,
          onComplete: () => dmgText.destroy()
        });

        gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
          text: `Golpeaste a ${target.name} por ${damage} de daño!`,
          type: 'combat',
          timestamp: time
        });
      }

      // Visual Slash line
      const tx = targetType === 'bot' ? closestTarget.x : closestTarget.sprite.x;
      const ty = targetType === 'bot' ? closestTarget.y : closestTarget.sprite.y;
      this.drawSlashEffect(scene, player.x, player.y, tx, ty);
    } else {
      // Swing in air: draw small arc in front of player
      const angle = scene.input.activePointer
        ? getAngle(player.x, player.y, scene.input.activePointer.worldX, scene.input.activePointer.worldY)
        : (player.flipX ? Math.PI : 0);
      
      const targetX = player.x + Math.cos(angle) * range * 0.7;
      const targetY = player.y + Math.sin(angle) * range * 0.7;
      this.drawSlashEffect(scene, player.x, player.y, targetX, targetY);
    }

    return true;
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

    // 2. Find closest target in range with line of sight
    let closestTarget: Player | Bot | null = null;
    let minDist = Infinity;

    for (const target of potentialTargets) {
      const dist = getDistance(bot.x, bot.y, target.x, target.y);
      if (dist <= range && dist < minDist) {
        if (this.hasLineOfSight(scene, bot.x, bot.y, target.x, target.y)) {
          minDist = dist;
          closestTarget = target;
        }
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

  // Line of sight check using Phaser collision boundaries
  public static hasLineOfSight(
    scene: Phaser.Scene,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): boolean {
    const line = new Phaser.Geom.Line(x1, y1, x2, y2);
    
    // Get all obstacles static group from scene
    const obstacles = (scene as any).obstacles as Phaser.Physics.Arcade.StaticGroup;
    if (!obstacles) return true;

    const children = obstacles.getChildren();
    for (const child of children) {
      const sprite = child as Phaser.Physics.Arcade.Sprite;
      if (!sprite.active) continue;

      const body = sprite.body as Phaser.Physics.Arcade.StaticBody;
      if (body) {
        const rect = new Phaser.Geom.Rectangle(body.x, body.y, body.width, body.height);
        if (Phaser.Geom.Intersects.LineToRectangle(line, rect)) {
          return false; // Obstacle blocks line of sight!
        }
      }
    }
    return true;
  }
  // Helper sweep drawing
  public static drawSlashEffect(scene: Phaser.Scene, x1: number, y1: number, x2: number, y2: number): void {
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
