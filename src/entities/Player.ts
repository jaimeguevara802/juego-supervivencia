import Phaser from 'phaser';
import type { WeaponStats, SkillType, HotbarSlot } from '../game/types';
import { Weapon } from './Weapon';
import { Item } from './Item';
import { PLAYER_STATS, GAME_EVENTS, SKILL_CONFIG, ALLIANCE_CONFIG, HELPER_CONFIG } from '../game/constants';
import { gameEvents } from '../game/events';
import { Cooldown } from '../utils/cooldown';

export class Player extends Phaser.Physics.Arcade.Sprite {
  private hp: number;
  private maxHp: number;
  private speed: number;
  private baseDamage: number;
  private attackRange: number;

  private activeWeapon: Weapon | null = null;
  private isDead: boolean = false;

  // Hotbar system
  private hotbar: (HotbarSlot | null)[] = [null, null, null];
  private activeSlot: number = 0;
  private lastPickupTime: number = 0;
  private chosenSkill: SkillType = 'sprint';

  // States
  private invincibleUntil: number = 0;
  private sprintUntil: number = 0;
  
  private shieldCharges: number = 2;
  private maxShieldCharges: number = 2;
  private lastHitTime: number = 0;
  private lastRegenTime: number = 0;

  // Cooldown objects for HUD
  public skillCooldown = new Cooldown(SKILL_CONFIG.cooldown);
  public helperCooldown = new Cooldown(HELPER_CONFIG.cooldown);
  public allianceCooldown = new Cooldown(ALLIANCE_CONFIG.cooldown);
  public strikeCooldown = new Cooldown(500); // base weapon CD is modified by equipped weapon

  // UI elements
  private shadowGraphics: Phaser.GameObjects.Graphics;
  private shieldIndicator: Phaser.GameObjects.Arc | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'player');

    // Stats
    this.hp = PLAYER_STATS.hp;
    this.maxHp = PLAYER_STATS.maxHp;
    this.speed = PLAYER_STATS.speed;
    this.baseDamage = PLAYER_STATS.baseDamage;
    this.attackRange = PLAYER_STATS.attackRange;

    // Add to scene and physics
    scene.add.existing(this);
    scene.physics.add.existing(this);

    // Setup body
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (body) {
      body.setSize(18, 22);
      body.setOffset(7, 5);
      body.setCollideWorldBounds(true);
    }
    this.setDepth(y);

    // Small floor shadow
    this.shadowGraphics = scene.add.graphics();
    this.shadowGraphics.fillStyle(0x000000, 0.2);
    this.shadowGraphics.fillEllipse(0, 0, 16, 6);
    this.shadowGraphics.setDepth(this.depth - 1);

    // Add walking bob animation
    scene.tweens.add({
      targets: this,
      scaleY: 1.1,
      yoyo: true,
      repeat: -1,
      duration: 200,
      ease: 'Sine.easeInOut'
    });
  }

  public preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    
    // Depth sorting
    this.setDepth(this.y);
    this.shadowGraphics.setPosition(this.x, this.y + 12);
    this.shadowGraphics.setDepth(this.depth - 1);

    // Flip texture based on speed/velocity
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (body) {
      if (body.velocity.x > 5) {
        this.setFlipX(false);
      } else if (body.velocity.x < -5) {
        this.setFlipX(true);
      }
    }

    // Keep active weapon position matched
    if (this.activeWeapon) {
      const angle = this.scene.input.activePointer 
        ? Phaser.Math.Angle.Between(this.x, this.y, this.scene.input.activePointer.worldX, this.scene.input.activePointer.worldY)
        : 0;
      this.activeWeapon.updatePosition(this.x, this.y, angle, false);
    }

    // Update active shield graphical visual overlay
    if (time < this.invincibleUntil) {
      if (!this.shieldIndicator) {
        this.shieldIndicator = this.scene.add.circle(this.x, this.y, 22, 0x81d4fa, 0.35);
        this.shieldIndicator.setStrokeStyle(2, 0x0288d1);
      }
      this.shieldIndicator.setPosition(this.x, this.y);
      this.shieldIndicator.setDepth(this.depth + 2);
    } else {
      if (this.shieldIndicator) {
        this.shieldIndicator.destroy();
        this.shieldIndicator = null;
      }
    }

    // Shield Regeneration Check
    if (this.shieldCharges < this.maxShieldCharges && time - this.lastHitTime >= 7000) {
      if (time - this.lastRegenTime >= 7000) {
        this.shieldCharges++;
        this.lastRegenTime = time;
        this.drawSparks(0x81d4fa);
        
        gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
          text: '¡Escudo regenerado!',
          type: 'system',
          timestamp: time
        });

        // Trigger HUD redraw
        gameEvents.emit(GAME_EVENTS.PLAYER_HEALED, {
          hp: this.hp,
          maxHp: this.maxHp,
          shieldCharges: this.shieldCharges,
          healed: 0
        });
      }
    }
  }

  // Combat functions
  public takeDamage(amount: number, attackerName: string): void {
    if (this.isDead) return;

    const time = this.scene.time.now;
    this.lastHitTime = time; // Reset regeneration cooldown
    this.lastRegenTime = time;

    // Check if invincible
    if (time < this.invincibleUntil) {
      this.drawSparks(0x81d4fa);
      return;
    }

    // Shield block check
    if (this.shieldCharges > 0) {
      this.shieldCharges--;
      this.drawSparks(0x00d2d3);
      this.spawnBlockedText();

      gameEvents.emit(GAME_EVENTS.PLAYER_DAMAGED, {
        hp: this.hp,
        maxHp: this.maxHp,
        shieldCharges: this.shieldCharges,
        damage: 0,
        attacker: attackerName
      });

      gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
        text: `¡Bloqueado! Tu escudo absorbió el golpe de ${attackerName}.`,
        type: 'combat',
        timestamp: time
      });
      return;
    }

    this.hp = Math.max(0, this.hp - amount);
    
    // Damage red flash
    this.setTint(0xff8a80);
    this.scene.time.delayedCall(150, () => {
      this.clearTint();
    });

    this.spawnDamageText(amount);

    gameEvents.emit(GAME_EVENTS.PLAYER_DAMAGED, {
      hp: this.hp,
      maxHp: this.maxHp,
      shieldCharges: this.shieldCharges,
      damage: amount,
      attacker: attackerName
    });

    gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
      text: `${attackerName} te atacó y te hizo ${amount} de daño!`,
      type: 'combat',
      timestamp: this.scene.time.now
    });

    if (this.hp <= 0) {
      this.die(attackerName);
    }
  }

  private spawnDamageText(amount: number): void {
    const dText = this.scene.add.text(this.x, this.y - 28, `-${amount}`, {
      fontFamily: 'monospace, Arial Black',
      fontSize: '13px',
      color: '#e53935',
      stroke: '#000000',
      strokeThickness: 3
    }).setOrigin(0.5);
    dText.setDepth(10005);

    this.scene.tweens.add({
      targets: dText,
      y: this.y - 60,
      alpha: 0,
      duration: 800,
      ease: 'Cubic.easeOut',
      onComplete: () => dText.destroy()
    });
  }

  private drawSparks(color: number): void {
    const sparks = this.scene.add.graphics();
    sparks.fillStyle(color, 0.8);
    for (let i = 0; i < 10; i++) {
      const rx = this.x + Phaser.Math.Between(-14, 14);
      const ry = this.y + Phaser.Math.Between(-14, 14);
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

    this.drawSparks(0xffffff);

    // Destroy graphics and visual cues
    this.shadowGraphics.destroy();
    if (this.shieldIndicator) this.shieldIndicator.destroy();

    gameEvents.emit(GAME_EVENTS.GAME_LOST, {
      reason: `Te eliminó ${attackerName}.`
    });

    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scaleY: 0.1,
      scaleX: 0.1,
      duration: 500,
      onComplete: () => {
        this.destroy();
      }
    });
  }

  // Pick item
  public equipWeapon(weaponStats: WeaponStats): void {
    // Drop current weapon/item in activeSlot to ground
    const currentSlot = this.hotbar[this.activeSlot];
    if (currentSlot) {
      this.dropSlotItem(currentSlot);
    }

    // Set new weapon in hotbar
    this.hotbar[this.activeSlot] = { type: 'weapon', itemType: weaponStats.type, weaponStats };

    // Equip the weapon sprite and update player ranges/cooldowns
    this.setActiveWeaponSprite(weaponStats);

    gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
      text: `Recogiste arma: ${weaponStats.name}`,
      type: 'item',
      timestamp: this.scene.time.now
    });
  }

  public equipConsumable(itemType: 'medkit' | 'crate'): void {
    // Drop current weapon/item in activeSlot to ground
    const currentSlot = this.hotbar[this.activeSlot];
    if (currentSlot) {
      this.dropSlotItem(currentSlot);
    }

    // Set consumable in hotbar
    this.hotbar[this.activeSlot] = { type: 'consumable', itemType };

    // Hide active weapon sprite
    if (this.activeWeapon) {
      this.activeWeapon.destroy();
      this.activeWeapon = null;
    }

    this.attackRange = PLAYER_STATS.attackRange; // unarmed range
    this.strikeCooldown.setDuration(500); // default cooldown

    gameEvents.emit('hotbar_changed', {
      slots: this.hotbar,
      activeSlot: this.activeSlot
    });

    gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
      text: `Guardaste curación en Hotbar: ${itemType === 'medkit' ? 'Botiquín' : 'Caja Escudos'}`,
      type: 'item',
      timestamp: this.scene.time.now
    });
  }

  public useConsumable(time: number): void {
    const slot = this.hotbar[this.activeSlot];
    if (!slot || slot.type !== 'consumable') return;

    if (slot.itemType === 'medkit') {
      // Heal action
      this.hp = Math.min(this.maxHp, this.hp + 30);
      this.drawSparks(0x4caf50);
      gameEvents.emit(GAME_EVENTS.PLAYER_HEALED, {
        hp: this.hp,
        maxHp: this.maxHp,
        shieldCharges: this.shieldCharges,
        healed: 30
      });
      gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
        text: `Usaste curación. Recuperaste +30 HP.`,
        type: 'item',
        timestamp: time
      });
    } else if (slot.itemType === 'crate') {
      // Shield restore action
      this.shieldCharges = this.maxShieldCharges;
      this.invincibleUntil = time + 3000;
      this.drawSparks(0x81d4fa);
      gameEvents.emit(GAME_EVENTS.PLAYER_HEALED, {
        hp: this.hp,
        maxHp: this.maxHp,
        shieldCharges: this.shieldCharges,
        healed: 0
      });
      gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
        text: `Usaste caja. Escudo restaurado al máximo por 3s.`,
        type: 'item',
        timestamp: time
      });
    }

    // Remove item from hotbar
    this.hotbar[this.activeSlot] = null;

    // Emit event so the Hotbar UI updates!
    gameEvents.emit('hotbar_changed', {
      slots: this.hotbar,
      activeSlot: this.activeSlot
    });
  }

  private dropSlotItem(slot: HotbarSlot): void {
    const sceneItems = (this.scene as any).groundItems;
    if (sceneItems) {
      const item = new Item(this.scene, this.x + Phaser.Math.Between(-15, 15), this.y + Phaser.Math.Between(-15, 15), slot.itemType);
      sceneItems.add(item);
    }
  }

  private setActiveWeaponSprite(weaponStats: WeaponStats): void {
    if (this.activeWeapon) {
      this.activeWeapon.destroy();
    }

    this.activeWeapon = new Weapon(this.scene, this.x, this.y, weaponStats);
    this.activeWeapon.setVisible(true);
    this.activeWeapon.setDepth(this.depth + 1);

    this.attackRange = weaponStats.range;
    this.strikeCooldown.setDuration(weaponStats.cooldown);

    gameEvents.emit(GAME_EVENTS.WEAPON_EQUIPPED, {
      weapon: weaponStats
    });
    
    gameEvents.emit('hotbar_changed', {
      slots: this.hotbar,
      activeSlot: this.activeSlot
    });
  }

  public switchSlot(slotIndex: number, time: number): void {
    if (slotIndex < 0 || slotIndex > 2) return;
    if (this.activeSlot === slotIndex) return;

    this.activeSlot = slotIndex;
    
    // Destroy previous weapon sprite
    if (this.activeWeapon) {
      this.activeWeapon.destroy();
      this.activeWeapon = null;
    }

    const slot = this.hotbar[this.activeSlot];
    if (slot && slot.type === 'weapon' && slot.weaponStats) {
      this.setActiveWeaponSprite(slot.weaponStats);
      
      gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
        text: `Equipaste: ${slot.weaponStats.name}`,
        type: 'item',
        timestamp: time
      });
    } else if (slot && slot.type === 'consumable') {
      this.attackRange = PLAYER_STATS.attackRange;
      this.strikeCooldown.setDuration(500);
      
      gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
        text: `Equipaste curación: ${slot.itemType === 'medkit' ? 'Botiquín' : 'Caja Escudos'}. Usa GOLPE/Espacio para consumir.`,
        type: 'system',
        timestamp: time
      });
    } else {
      // Unarmed
      this.attackRange = PLAYER_STATS.attackRange;
      this.strikeCooldown.setDuration(500); // default cooldown
      
      gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
        text: `Manos libres (desarmado)`,
        type: 'system',
        timestamp: time
      });
    }

    // Emit event so the Hotbar UI updates!
    gameEvents.emit('hotbar_changed', {
      slots: this.hotbar,
      activeSlot: this.activeSlot
    });
  }

  public heal(amount: number): void {
    if (this.isDead) return;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    this.drawSparks(0x4caf50);

    gameEvents.emit(GAME_EVENTS.PLAYER_HEALED, {
      hp: this.hp,
      maxHp: this.maxHp,
      shieldCharges: this.shieldCharges,
      healed: amount
    });

    gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
      text: `Recogiste botiquín. Curado +${amount} HP.`,
      type: 'item',
      timestamp: this.scene.time.now
    });
  }

  public grantShield(durationMs: number): void {
    this.shieldCharges = this.maxShieldCharges; // Restore shield to max!
    this.invincibleUntil = this.scene.time.now + durationMs;
    this.drawSparks(0x81d4fa);

    gameEvents.emit(GAME_EVENTS.PLAYER_HEALED, {
      hp: this.hp,
      maxHp: this.maxHp,
      shieldCharges: this.shieldCharges,
      healed: 0
    });

    gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
      text: `¡Escudo restaurado al máximo por caja!`,
      type: 'item',
      timestamp: this.scene.time.now
    });
  }

  private spawnBlockedText(): void {
    const dText = this.scene.add.text(this.x, this.y - 28, `¡BLOQUEADO!`, {
      fontFamily: 'monospace, Arial Black',
      fontSize: '12px',
      color: '#00d2d3',
      stroke: '#000000',
      strokeThickness: 3
    }).setOrigin(0.5);
    dText.setDepth(10005);

    this.scene.tweens.add({
      targets: dText,
      y: this.y - 60,
      alpha: 0,
      duration: 800,
      ease: 'Cubic.easeOut',
      onComplete: () => dText.destroy()
    });
  }

  // Skills
  public useSkill(time: number, skillName: SkillType): void {
    this.skillCooldown.trigger(time);

    gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
      text: `Habilidad usada: ${skillName.toUpperCase()}`,
      type: 'system',
      timestamp: time
    });

    if (skillName === 'sprint') {
      this.sprintUntil = time + SKILL_CONFIG.durationSprint;
      this.drawSparks(0x81c784);
    } 
    else if (skillName === 'shield') {
      this.invincibleUntil = time + SKILL_CONFIG.durationShield;
      this.drawSparks(0x81d4fa);
    } 
    else if (skillName === 'push') {
      this.drawSparks(0xffb74d);
      
      // Perform push action: find bots within 130px radius, push them back
      const bots = (this.scene as any).bots as any[];
      if (bots) {
        bots.forEach((bot) => {
          if (bot.active && bot.isAlive()) {
            const dist = Phaser.Math.Distance.Between(this.x, this.y, bot.x, bot.y);
            if (dist <= SKILL_CONFIG.pushRadius) {
              // Apply damage
              bot.takeDamage(SKILL_CONFIG.pushDamage, 'Empujón de TÚ');
              
              // Apply knockback physics push
              const angle = Phaser.Math.Angle.Between(this.x, this.y, bot.x, bot.y);
              const pushForce = 350;
              bot.setVelocity(Math.cos(angle) * pushForce, Math.sin(angle) * pushForce);
              
              // Return bot velocity back to normal friction after 250ms
              this.scene.time.delayedCall(250, () => {
                if (bot.active && bot.isAlive()) {
                  bot.setVelocity(0);
                }
              });
            }
          }
        });
      }
    }
  }

  // Get current speed considering speed boosts
  public getCurrentSpeed(time: number): number {
    if (time < this.sprintUntil) {
      return this.speed + 100; // sprint speed
    }
    return this.speed;
  }

  // Attack trigger
  public triggerAttack(time: number): void {
    this.strikeCooldown.trigger(time);
    if (this.activeWeapon) {
      if (this.activeWeapon.stats.type === 'slingshot' || this.activeWeapon.stats.type === 'pistol') {
        this.activeWeapon.shoot(this.activeWeapon.stats.cooldown, () => {});
      } else {
        this.activeWeapon.swing(this.activeWeapon.stats.cooldown, () => {});
      }
    }
  }

  // Helpers
  public isInvincible(time: number): boolean { return time < this.invincibleUntil; }
  public getHp(): number { return this.hp; }
  public getMaxHp(): number { return this.maxHp; }
  public isAlive(): boolean { return !this.isDead; }
  public getWeapon(): Weapon | null { return this.activeWeapon; }
  public getAttackRange(): number { return this.attackRange; }
  public getBaseDamage(): number { return this.activeWeapon ? this.activeWeapon.stats.damage : this.baseDamage; }
  public getShieldCharges(): number { return this.shieldCharges; }
  public getMaxShieldCharges(): number { return this.maxShieldCharges; }
  
  public getHotbar(): (HotbarSlot | null)[] { return this.hotbar; }
  public getActiveSlot(): number { return this.activeSlot; }
  public getLastPickupTime(): number { return this.lastPickupTime; }
  public setLastPickupTime(time: number): void { this.lastPickupTime = time; }
  
  public getChosenSkill(): SkillType { return this.chosenSkill; }
  public setChosenSkill(skill: SkillType): void { this.chosenSkill = skill; }
}
export default Player;
