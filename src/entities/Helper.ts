import Phaser from 'phaser';
import { Bot } from './Bot';
import { HELPER_CONFIG, GAME_EVENTS } from '../game/constants';
import { gameEvents } from '../game/events';
import { getDistance } from '../utils/math';

export class Helper extends Phaser.Physics.Arcade.Sprite {
  private speed: number;
  private damage: number;
  private attackCooldown: number;
  private lastAttackTime: number = 0;
  private lifespanTimer!: Phaser.Time.TimerEvent;
  
  private target: Bot | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'firulais');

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

    // Dynamic depth sorting
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.preUpdateDepth, this);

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

    // Little spawn particles
    this.createSpawnParticles();

    gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
      text: '¡Firulais apareció para ayudarte!',
      type: 'system',
      timestamp: scene.time.now
    });
  }

  private preUpdateDepth(): void {
    if (this.active) {
      this.setDepth(this.y);
    }
  }

  private createSpawnParticles(): void {
    // Generate puff of smoke on spawn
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

  // Update dog AI tracking and attack behaviors
  public updateHelper(time: number, bots: Bot[]): void {
    if (!this.active) return;

    const aliveBots = bots.filter(b => b.isAlive() && !b.isAlliedWithPlayer());
    
    if (aliveBots.length === 0) {
      // No targets, wander or stay idle
      this.setVelocity(0);
      return;
    }

    // 1. Target selection: Find closest alive bot
    let closestBot: Bot | null = null;
    let minDist = Infinity;

    aliveBots.forEach((bot) => {
      const dist = getDistance(this.x, this.y, bot.x, bot.y);
      if (dist < minDist) {
        minDist = dist;
        closestBot = bot;
      }
    });

    this.target = closestBot;

    if (this.target) {
      // 2. Move towards target
      this.scene.physics.moveToObject(this, this.target, this.speed);
      
      // Face target direction
      const body = this.body as Phaser.Physics.Arcade.Body;
      if (body) {
        if (body.velocity.x > 5) {
          this.setFlipX(false);
        } else if (body.velocity.x < -5) {
          this.setFlipX(true);
        }
      }

      // 3. Attack if close enough
      const attackRange = 36;
      if (minDist <= attackRange && time - this.lastAttackTime >= this.attackCooldown) {
        this.lastAttackTime = time;
        this.attackTarget(this.target);
      }
    }
  }

  private attackTarget(bot: Bot): void {
    // Attack animation jump
    const originalY = this.y;
    this.scene.tweens.add({
      targets: this,
      y: originalY - 8,
      duration: 100,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (bot.active && bot.isAlive()) {
          bot.takeDamage(this.damage, `Firulais`);
          
          // Small bite indicator
          const biteFlash = this.scene.add.circle(bot.x, bot.y, 10, 0xff5722, 0.7);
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
    
    // Smoke particles on exit
    this.createSpawnParticles();

    gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
      text: 'Firulais se fue a buscar snacks.',
      type: 'system',
      timestamp: this.scene.time.now
    });

    this.lifespanTimer.destroy();
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.preUpdateDepth, this);
    this.destroy();
  }
}
export default Helper;
