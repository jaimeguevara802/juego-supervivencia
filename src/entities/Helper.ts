import Phaser from 'phaser';
import { Bot } from './Bot';
import { Player } from './Player';
import { HELPER_CONFIG, GAME_EVENTS } from '../game/constants';
import { gameEvents } from '../game/events';
import { getDistance } from '../utils/math';

export class Helper extends Phaser.Physics.Arcade.Sprite {
  private speed: number;
  private damage: number;
  private attackCooldown: number;
  private lastAttackTime: number = 0;
  private lifespanTimer!: Phaser.Time.TimerEvent;
  
  private target: Player | Bot | null = null;
  private owner: Player | Bot;

  // Health system for Helper
  public hp: number = 40;
  private healthBarBg!: Phaser.GameObjects.Graphics;
  private healthBarFill!: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, x: number, y: number, owner?: Player | Bot) {
    super(scene, x, y, 'firulais');

    // Default owner is the local player if not specified
    const gameScene = scene as any;
    this.owner = owner || gameScene.player;

    this.speed = HELPER_CONFIG.speed;
    this.damage = HELPER_CONFIG.damage;
    this.attackCooldown = HELPER_CONFIG.attackCooldown;

    // Add to scene and physics
    scene.add.existing(this);
    scene.physics.add.existing(this);

    // Setup body
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (body) {
      body.setSize(20, 20);
      body.setOffset(6, 6);
      body.setCollideWorldBounds(true);
    }
    this.setDepth(y);

    // Setup graphics for health bar
    this.healthBarBg = this.scene.add.graphics().setDepth(20000);
    this.healthBarFill = this.scene.add.graphics().setDepth(20001);
    this.drawHealthBar();

    // Lifespan timer (12 seconds)
    this.lifespanTimer = scene.time.addEvent({
      delay: HELPER_CONFIG.duration,
      callback: this.dismiss,
      callbackScope: this
    });

    // Make walking bobbing animation
    scene.tweens.add({
      targets: this,
      scaleY: 1.15,
      yoyo: true,
      repeat: -1,
      duration: 180,
      ease: 'Sine.easeInOut'
    });

    // Spawn smoke puff
    this.createSpawnParticles();

    // Custom log depending on owner
    const isPlayerOwned = this.owner === gameScene.player;
    gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
      text: isPlayerOwned ? '¡Firulais apareció para ayudarte!' : `¡${(this.owner as Bot).getBotName()} invocó un perro ayudante!`,
      type: 'system',
      timestamp: scene.time.now
    });
  }

  public preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    this.setDepth(this.y);
    this.drawHealthBar();
  }

  private createSpawnParticles(): void {
    const graphics = this.scene.add.graphics();
    graphics.fillStyle(0xffffff, 0.6);
    graphics.fillCircle(4, 4, 4);
    graphics.generateTexture('smoke_puff', 8, 8);
    graphics.destroy();

    const particles = this.scene.add.particles(this.x, this.y, 'smoke_puff', {
      speed: { min: 20, max: 60 },
      angle: { min: 0, max: 360 },
      scale: { start: 1, end: 0 },
      lifespan: 400,
      quantity: 15,
      stopAfter: 15
    });
    particles.setDepth(this.depth + 1);
  }

  private drawHealthBar(): void {
    if (!this.active || this.hp <= 0) return;
    this.healthBarBg.clear();
    this.healthBarFill.clear();

    const bw = 24;
    const bh = 3;
    const bx = this.x - bw / 2;
    const by = this.y - 20;

    this.healthBarBg.fillStyle(0x000000, 0.6);
    this.healthBarBg.fillRect(bx, by, bw, bh);

    const ratio = this.hp / 40;
    this.healthBarFill.fillStyle(0xe53935, 1);
    this.healthBarFill.fillRect(bx, by, bw * ratio, bh);
  }

  public takeDamage(amount: number, attackerName: string): void {
    if (!this.active || this.hp <= 0) return;
    this.hp = Math.max(0, this.hp - amount);
    this.drawHealthBar();

    const dText = this.scene.add.text(this.x, this.y - 20, `-${amount}`, {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: '#ff5722',
      stroke: '#000000',
      strokeThickness: 2
    }).setOrigin(0.5).setDepth(20005);
    
    this.scene.tweens.add({
      targets: dText,
      y: this.y - 45,
      alpha: 0,
      duration: 600,
      onComplete: () => dText.destroy()
    });

    gameEvents.emit('helper_damaged_local', {
      id: this.lifespanTimer.delay.toString(),
      hp: this.hp,
      damage: amount,
      attacker: attackerName
    });

    if (this.hp <= 0) {
      gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
        text: `El perro ayudante de ${this.owner instanceof Player ? 'Pedro' : (this.owner as Bot).getBotName()} fue derrotado por ${attackerName}.`,
        type: 'combat',
        timestamp: this.scene.time.now
      });
      this.dismiss();
    }
  }

  public updateHelper(time: number, bots: Bot[]): void {
    if (!this.active) return;

    const gameScene = this.scene as any;
    const player = gameScene.player;

    // Filter potential targets based on ownership
    let potentialTargets: (Player | Bot)[] = [];

    if (this.owner === player) {
      // Owned by player: attacks enemy bots
      potentialTargets = bots.filter(b => b.active && b.isAlive() && !b.isAlliedWithPlayer());
    } else {
      // Owned by bot: attacks player and rival bots
      if (player.isAlive()) {
        potentialTargets.push(player);
      }
      bots.forEach((b) => {
        if (b.active && b.isAlive() && b !== this.owner) {
          const ownerBot = this.owner as Bot;
          if (ownerBot.isAlliedWithBot(b)) return;
          potentialTargets.push(b);
        }
      });
    }

    if (potentialTargets.length === 0) {
      this.setVelocity(0);
      return;
    }

    // Target closest target
    let closestTarget: Player | Bot | null = null;
    let minDist = Infinity;

    potentialTargets.forEach((t) => {
      const dist = getDistance(this.x, this.y, t.x, t.y);
      if (dist < minDist) {
        minDist = dist;
        closestTarget = t;
      }
    });

    this.target = closestTarget;

    if (this.target) {
      this.scene.physics.moveToObject(this, this.target, this.speed);
      
      const body = this.body as Phaser.Physics.Arcade.Body;
      if (body) {
        if (body.velocity.x > 5) {
          this.setFlipX(false);
        } else if (body.velocity.x < -5) {
          this.setFlipX(true);
        }
      }

      const attackRange = 36;
      if (minDist <= attackRange && time - this.lastAttackTime >= this.attackCooldown) {
        this.lastAttackTime = time;
        this.attackTarget(this.target);
      }
    }
  }

  private attackTarget(target: Player | Bot): void {
    const originalY = this.y;
    this.scene.tweens.add({
      targets: this,
      y: originalY - 8,
      duration: 100,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (target.active && target.isAlive()) {
          const ownerName = this.owner instanceof Player ? 'Firulais' : `${(this.owner as Bot).getBotName()}'s Dog`;
          target.takeDamage(this.damage, ownerName);
          
          const biteFlash = this.scene.add.circle(target.x, target.y, 10, 0xff5722, 0.7);
          this.scene.tweens.add({
            targets: biteFlash,
            scale: 1.8,
            alpha: 0,
            duration: 150,
            onComplete: () => biteFlash.destroy()
          });
        }
      }
    });
  }

  public dismiss(): void {
    if (!this.active) return;
    this.createSpawnParticles();

    this.lifespanTimer.destroy();
    if (this.healthBarBg) this.healthBarBg.destroy();
    if (this.healthBarFill) this.healthBarFill.destroy();
    this.destroy();
  }
}
export default Helper;
