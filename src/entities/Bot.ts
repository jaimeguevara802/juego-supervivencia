import Phaser from 'phaser';
import type { BotState, WeaponStats, BotPersonality } from '../game/types';
import { Weapon } from './Weapon';
import { Item } from './Item';
import { BOT_STATS, GAME_EVENTS } from '../game/constants';
import { gameEvents } from '../game/events';

export class Bot extends Phaser.Physics.Arcade.Sprite {
  public personality: BotPersonality = 'normal';
  public regenerationsLeft: number = 0;

    private botId: string;
  private botName: string;
  private colorHex: number;
  private colorName: string;
  private invincibleUntil: number = 0;
  private shieldCharges: number = 1;

  private maxShieldCharges: number = 1;
  private lastHitTime: number = 0;
  private lastRegenTime: number = 0;
  private shieldGlow: Phaser.GameObjects.Arc | null = null;
  private hp: number;
  private maxHp: number;
  private speed: number;
  private baseDamage: number;
  private attackRange: number;

  private activeWeapon: Weapon | null = null;
  private botState: BotState = 'wander';
  
  private target: any = null; // Can be Player, Bot, or Item
  private alliedWithPlayer: boolean = false;
  private allianceExpiresAt: number = 0;
  
  // Bot-to-bot alliance system
  private alliedBotId: string | null = null;
  private botAllianceExpiresAt: number = 0;

  // Visuals
  private nameLabel: Phaser.GameObjects.Text;
  private healthBarBg: Phaser.GameObjects.Graphics;
  private healthBarFill: Phaser.GameObjects.Graphics;
  private allianceIndicator: Phaser.GameObjects.Text;
  private shadowGraphics: Phaser.GameObjects.Graphics;

  private isDead: boolean = false;
  private lastAttackTime: number = 0;
  private nextDecisionTime: number = 0;

  // AI wander target
  public wanderX: number = 0;
  public wanderY: number = 0;


  constructor(scene: Phaser.Scene, x: number, y: number, config: { name: string; colorHex: number; colorName: string; personality?: BotPersonality }) {
    // Determine texture key based on config
    const textureKey = `bot_${config.name.replace(/\s+/g, '_')}`;
    super(scene, x, y, textureKey);

    this.botId = Phaser.Utils.String.UUID();
    this.botName = config.name;
    this.colorHex = config.colorHex;
    this.colorName = config.colorName;
    this.personality = config.personality || 'normal';

    const difficulty = localStorage.getItem('game_difficulty') || 'normal';

    // Base statistics
    let baseHp = BOT_STATS.hp;
    if (difficulty === 'easy') {
      baseHp = 80;
    }

    this.hp = baseHp;
    this.maxHp = baseHp;
    
    let baseSpeed = Phaser.Math.Between(BOT_STATS.minSpeed, BOT_STATS.maxSpeed);
    if (difficulty === 'hard') {
      baseSpeed = Math.floor(baseSpeed * 1.10);
    }
    this.speed = baseSpeed;

    this.baseDamage = BOT_STATS.baseDamage;
    this.attackRange = BOT_STATS.attackRange;

    // Juggernaut overrides
    if (this.personality === 'juggernaut') {
      this.regenerationsLeft = 2;
      this.hp = 100;
      this.maxHp = 100;
      this.baseDamage = BOT_STATS.baseDamage * 3;
      this.speed = Math.floor(baseSpeed * 0.95);
      
      // Auto-equip Axe
      const axeStats = {
        name: 'Hacha de Mano',
        damage: 18,
        range: 75,
        cooldown: 800,
        type: 'axe' as any
      };
      this.equipWeapon(axeStats);
      this.setTint(0xff5555);
    }

    // Add to scene and physics
    scene.add.existing(this);
    scene.physics.add.existing(this);

    // Setup body bounds & physics properties
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (body) {
      body.setSize(18, 22);
      body.setOffset(7, 5);
      body.setCollideWorldBounds(true);
    }
    this.setDepth(y);

    // Create Name Label
    const labelText = this.personality === 'juggernaut' ? `${this.botName} [JUGGERNAUT]` : this.botName;
    this.nameLabel = scene.add.text(x, y - 26, labelText, {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: this.personality === 'juggernaut' ? '#ff3d00' : '#ffffff',
      stroke: '#000000',
      strokeThickness: 3
    }).setOrigin(0.5);
    this.nameLabel.setDepth(10000); // always on top
    this.allianceIndicator = scene.add.text(x, y - 38, '💚 Amigo', {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: '#81c784',
      stroke: '#000000',
      strokeThickness: 2,
      fontStyle: 'bold'
    }).setOrigin(0.5).setVisible(false);
    this.allianceIndicator.setDepth(10000);

    // Create Health Bar Graphics
    this.healthBarBg = scene.add.graphics();
    this.healthBarFill = scene.add.graphics();
    this.healthBarBg.setDepth(9999);
    this.healthBarFill.setDepth(10000);
    this.drawHealthBar();
    this.setHealthBarVisible(false); // only visible when damaged

    // Shadows are drawn inside texture, but we can draw a small floor shadow ring too
    this.shadowGraphics = scene.add.graphics();
    this.shadowGraphics.fillStyle(0x000000, 0.2);
    this.shadowGraphics.fillEllipse(0, 0, 16, 6);
    this.shadowGraphics.setDepth(this.depth - 1);

    // Animation walking bob
    scene.tweens.add({
      targets: this,
      scaleY: 1.1,
      yoyo: true,
      repeat: -1,
      duration: 200 + Math.random() * 50,
      ease: 'Sine.easeInOut'
    });
  }

  // Draw or redraw HP bar
  private drawHealthBar(): void {
    this.healthBarBg.clear();
    this.healthBarFill.clear();

    if (this.isDead) return;

    const width = 28;
    const height = 4;
    const bx = this.x - width / 2;
    const by = this.y - 20;

    // Background
    this.healthBarBg.fillStyle(0x333333, 0.85);
    this.healthBarBg.fillRect(bx, by, width, height);

    // Fill ratio
    const ratio = Math.max(0, this.hp / this.maxHp);
    this.healthBarFill.fillStyle(this.alliedWithPlayer ? 0x81c784 : 0xe53935, 1);
    this.healthBarFill.fillRect(bx, by, width * ratio, height);
  }

  private setHealthBarVisible(visible: boolean): void {
    this.healthBarBg.setVisible(visible);
    this.healthBarFill.setVisible(visible);
  }

  // Face movement vectors
  public preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    
    // Depth sorting
    this.setDepth(this.y);
    this.shadowGraphics.setPosition(this.x, this.y + 12);
    this.shadowGraphics.setDepth(this.depth - 1);

    // Update labels positions
    this.nameLabel.setPosition(this.x, this.y - 26);
    this.allianceIndicator.setPosition(this.x, this.y - 38);
    this.drawHealthBar();

    // Flip texture based on velocity
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (body) {
      if (body.velocity.x > 5) {
        this.setFlipX(false);
      } else if (body.velocity.x < -5) {
        this.setFlipX(true);
      }

      // Swing active weapon
      if (this.activeWeapon) {
        const angle = Math.atan2(body.velocity.y, body.velocity.x);
        this.activeWeapon.updatePosition(this.x, this.y, angle, false);
      }
    }

    // Check Alliance Expiry
    if (this.alliedWithPlayer && time >= this.allianceExpiresAt) {
      this.breakAlliance(time);
    }

    // Render active shield glow overlay
    if (this.shieldCharges > 0) {
      if (!this.shieldGlow) {
        this.shieldGlow = this.scene.add.circle(this.x, this.y, 16, 0x00d2d3, 0.25);
        this.shieldGlow.setStrokeStyle(1.5, 0x01a3a4);
      }
      this.shieldGlow.setPosition(this.x, this.y);
      this.shieldGlow.setDepth(this.depth + 1);
    } else {
      if (this.shieldGlow) {
        this.shieldGlow.destroy();
        this.shieldGlow = null;
      }
    }

    // Shield Regeneration Check for bots
    if (this.shieldCharges < this.maxShieldCharges && time - this.lastHitTime >= 10000) {
      if (time - this.lastRegenTime >= 10000) {
        this.shieldCharges++;
        this.lastRegenTime = time;
        this.drawSparks(0x81d4fa);
      }
    }
  }

  // Combat functions
  public takeDamage(amount: number, attackerName: string): void {
    if (this.isDead) return;

    const time = this.scene.time.now;
    this.lastHitTime = time;
    this.lastRegenTime = time;

    // Shield check
    if (time < this.invincibleUntil) {
      // Draw shield sparks
      this.drawSparks(0x81d4fa);
      return;
    }

    // Shield block check
    if (this.shieldCharges > 0) {
      this.shieldCharges--;
      this.drawSparks(0x00d2d3);
      this.spawnBlockedText();

      gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
        text: `¡Bloqueado! El escudo de ${this.botName} absorbió el golpe de ${attackerName}.`,
        type: 'combat',
        timestamp: time
      });
      return;
    }

    this.hp = Math.max(0, this.hp - amount);
    this.setHealthBarVisible(true);
    this.drawHealthBar();

    // Damage flash red
    this.setTint(0xff8a80);
    this.scene.time.delayedCall(150, () => {
      this.clearTint();
      if (this.personality === 'juggernaut') {
        this.setTint(0xff5555);
      }
    });

    // Spawn floating damage text
    this.spawnDamageText(amount);

    gameEvents.emit(GAME_EVENTS.BOT_DAMAGED, {
      bot: this,
      damage: amount,
      attacker: attackerName
    });

    if (this.hp <= 0) {
      if (this.personality === 'juggernaut' && this.regenerationsLeft > 0) {
        this.regenerationsLeft--;
        this.hp = this.maxHp;
        this.drawHealthBar();
        this.drawSparks(0x4caf50); // green sparks
        
        const regenText = this.scene.add.text(this.x, this.y - 32, `¡REGENERADO!`, {
          fontFamily: 'monospace, Arial Black',
          fontSize: '12px',
          color: '#4caf50',
          stroke: '#000000',
          strokeThickness: 3
        }).setOrigin(0.5).setDepth(10005);
        this.scene.tweens.add({
          targets: regenText,
          y: this.y - 64,
          alpha: 0,
          duration: 1000,
          onComplete: () => regenText.destroy()
        });

        gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
          text: `¡${this.botName} (Juggernaut) se regeneró! (${this.regenerationsLeft} vidas restantes)`,
          type: 'combat',
          timestamp: time
        });
      } else {
        this.die(attackerName);
      }
    }
  }

  private spawnDamageText(amount: number): void {
    const damageText = this.scene.add.text(this.x, this.y - 32, `-${amount}`, {
      fontFamily: 'monospace, Arial Black',
      fontSize: '12px',
      color: '#e53935',
      stroke: '#000000',
      strokeThickness: 3
    }).setOrigin(0.5);
    damageText.setDepth(10005);

    this.scene.tweens.add({
      targets: damageText,
      y: this.y - 64,
      alpha: 0,
      duration: 800,
      ease: 'Cubic.easeOut',
      onComplete: () => damageText.destroy()
    });
  }

  private drawSparks(color: number): void {
    const sparks = this.scene.add.graphics();
    sparks.fillStyle(color, 0.8);
    for (let i = 0; i < 8; i++) {
      const rx = this.x + Phaser.Math.Between(-12, 12);
      const ry = this.y + Phaser.Math.Between(-12, 12);
      sparks.fillCircle(rx, ry, 2);
    }
    this.scene.tweens.add({
      targets: sparks,
      alpha: 0,
      duration: 250,
      onComplete: () => sparks.destroy()
    });
  }

  public die(attackerName: string): void {
    if (this.isDead) return;
    this.isDead = true;
    this.setVelocity(0);

    // Destroy shield visual overlay
    if (this.shieldGlow) {
      this.shieldGlow.destroy();
      this.shieldGlow = null;
    }

    // Trigger log event
    gameEvents.emit(GAME_EVENTS.BOT_ELIMINATED, {
      bot: this,
      attacker: attackerName
    });

    // Drop current weapon if any
    if (this.activeWeapon) {
      const dropType = this.activeWeapon.stats.type;
      this.activeWeapon.destroy();
      this.activeWeapon = null;

      // Create picked ground item near
      const sceneItems = (this.scene as any).groundItems;
      if (sceneItems) {
        const item = new Item(this.scene, this.x + Phaser.Math.Between(-10, 10), this.y + Phaser.Math.Between(-10, 10), dropType);
        sceneItems.add(item);
      }
    }

    // Death puff animation
    this.drawSparks(0xffffff);

    // Cleanup UI indicators
    this.nameLabel.destroy();
    this.allianceIndicator.destroy();
    this.healthBarBg.destroy();
    this.healthBarFill.destroy();
    this.shadowGraphics.destroy();

    // Fade and destroy sprite
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scaleY: 0.1,
      scaleX: 0.1,
      duration: 300,
      onComplete: () => {
        this.destroy();
      }
    });
  }

  // Weapon management
  public equipWeapon(weaponStats: WeaponStats): void {
    // Drop existing first
    if (this.activeWeapon) {
      const dropType = this.activeWeapon.stats.type;
      this.activeWeapon.destroy();
      this.activeWeapon = null;

      const sceneItems = (this.scene as any).groundItems;
      if (sceneItems) {
        const item = new Item(this.scene, this.x + Phaser.Math.Between(-15, 15), this.y + Phaser.Math.Between(-15, 15), dropType);
        sceneItems.add(item);
      }
    }

    // Create new Weapon instance
    this.activeWeapon = new Weapon(this.scene, this.x, this.y, weaponStats);
    this.activeWeapon.setVisible(true);
    this.activeWeapon.setDepth(this.depth + 1);

    // Apply adjustments
    this.attackRange = weaponStats.range;

    gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
      text: `${this.botName} recogió: ${weaponStats.name}`,
      type: 'item',
      timestamp: this.scene.time.now
    });
  }

  // Alliance methods
  public makeAlliance(expiresInMs: number): void {
    this.alliedWithPlayer = true;
    this.allianceExpiresAt = this.scene.time.now + expiresInMs;
    this.allianceIndicator.setVisible(true);
    this.drawHealthBar(); // redraw green fill
    
    // Draw heart splash
    this.drawSparks(0x81c784);
  }

  public breakAlliance(time: number): void {
    if (!this.alliedWithPlayer) return;
    this.alliedWithPlayer = false;
    this.allianceIndicator.setVisible(false);
    this.drawHealthBar(); // Redraw red fill

    gameEvents.emit(GAME_EVENTS.ALLIANCE_ENDED, {
      bot: this
    });

    gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
      text: `${this.botName} rompió la alianza. Qué sorpresa.`,
      type: 'alliance',
      timestamp: time
    });
  }

  public getBotId(): string {
    return this.botId;
  }

  public getAlliedBotId(): string | null {
    return this.alliedBotId;
  }

  public makeBotAlliance(otherBotId: string, durationMs: number): void {
    this.alliedBotId = otherBotId;
    this.botAllianceExpiresAt = this.scene.time.now + durationMs;
  }

  public breakBotAlliance(): void {
    this.alliedBotId = null;
  }

  public isAlliedWithBot(otherBot: Bot): boolean {
    if (this.alliedBotId && this.scene.time.now > this.botAllianceExpiresAt) {
      this.alliedBotId = null;
    }
    return this.alliedBotId === otherBot.getBotId();
  }

  // Heal bot
  public heal(amount: number): void {
    if (this.isDead) return;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    this.drawSparks(0x4caf50);
    this.drawHealthBar();

    const healText = this.scene.add.text(this.x, this.y - 32, `+${amount}`, {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#4caf50',
      stroke: '#000000',
      strokeThickness: 3
    }).setOrigin(0.5);
    healText.setDepth(10005);
    this.scene.tweens.add({
      targets: healText,
      y: this.y - 64,
      alpha: 0,
      duration: 800,
      onComplete: () => healText.destroy()
    });
  }

  // Grant shield
  public grantShield(durationMs: number): void {
    this.shieldCharges = this.maxShieldCharges; // Restore shield
    this.invincibleUntil = this.scene.time.now + durationMs;
    this.drawSparks(0x81d4fa);
  }

  private spawnBlockedText(): void {
    const dText = this.scene.add.text(this.x, this.y - 32, `¡BLOQUEADO!`, {
      fontFamily: 'monospace, Arial Black',
      fontSize: '11px',
      color: '#00d2d3',
      stroke: '#000000',
      strokeThickness: 3
    }).setOrigin(0.5);
    dText.setDepth(10005);

    this.scene.tweens.add({
      targets: dText,
      y: this.y - 64,
      alpha: 0,
      duration: 800,
      ease: 'Cubic.easeOut',
      onComplete: () => dText.destroy()
    });
  }

  // Getters/Setters
  public getBotName(): string { return this.botName; }

  public getHp(): number { return this.hp; }
  public getMaxHp(): number { return this.maxHp; }
  public isAlive(): boolean { return !this.isDead; }
  
  public isAlliedWithPlayer(): boolean { return this.alliedWithPlayer; }
  public getAllianceExpiresAt(): number { return this.allianceExpiresAt; }

  public getBotState(): BotState { return this.botState; }
  public setBotState(state: BotState): void { this.botState = state; }

  public getShieldCharges(): number { return this.shieldCharges; }
  public getMaxShieldCharges(): number { return this.maxShieldCharges; }

  public getTarget(): any { return this.target; }
  public setTarget(target: any): void { this.target = target; }

  public getWeapon(): Weapon | null { return this.activeWeapon; }
  public getAttackRange(): number { return this.attackRange; }
  public getBaseDamage(): number { return this.baseDamage; }
  public getSpeed(): number { return this.speed; }

  public getAttackCooldownUntil(): number { return this.lastAttackTime + (this.activeWeapon?.stats.cooldown || 500); }
  public triggerAttack(time: number): void {
    this.lastAttackTime = time;
    if (this.activeWeapon) {
      if (this.activeWeapon.stats.type === 'slingshot' || this.activeWeapon.stats.type === 'pistol') {
        this.activeWeapon.shoot(this.activeWeapon.stats.cooldown, () => {});
      } else {
        this.activeWeapon.swing(this.activeWeapon.stats.cooldown, () => {});
      }
    }
  }

  public getDecisionTime(): number { return this.nextDecisionTime; }
  public setDecisionTime(time: number): void { this.nextDecisionTime = time; }

  public getColorHex(): number { return this.colorHex; }
  public getColorName(): string { return this.colorName; }
}
export default Bot;
