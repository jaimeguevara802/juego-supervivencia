import Phaser from 'phaser';
import type { WeaponStats } from '../game/types';

export class Weapon extends Phaser.GameObjects.Sprite {
  public stats: WeaponStats;

  constructor(scene: Phaser.Scene, x: number, y: number, stats: WeaponStats) {
    // Texture name corresponds to: item_bat, item_axe, item_slingshot, item_pistol
    super(scene, x, y, `item_${stats.type}`);
    this.stats = stats;
    
    // Set origin to the handle of the weapon for swinging animation
    this.setOrigin(0.2, 0.8);
    this.setScale(1.2);
    
    scene.add.existing(this);
    this.setVisible(false);
  }

  // Position weapon relative to holder and update rotation based on aiming angle
  public updatePosition(holderX: number, holderY: number, angleRad: number, isAttacking: boolean): void {
    const radius = 10;
    
    // Base holding position
    const targetX = holderX + Math.cos(angleRad) * radius;
    const targetY = holderY + Math.sin(angleRad) * radius + 4; // slight vertical offset
    
    this.setPosition(targetX, targetY);
    
    if (!isAttacking) {
      // Normal holding angle
      this.setRotation(angleRad + Math.PI / 4); // 45 deg tilt
    }
  }

  // Play a simple swing animation by modifying rotation
  public swing(duration: number, onComplete: () => void): void {
    const startRotation = this.rotation;
    
    this.scene.tweens.add({
      targets: this,
      rotation: startRotation + Math.PI * 0.75, // sweep swing angle
      duration: duration * 0.5,
      yoyo: true,
      onComplete: () => {
        this.setRotation(startRotation);
        onComplete();
      }
    });
  }

  // Play a shoot shake animation
  public shoot(duration: number, onComplete: () => void): void {
    const originalScale = this.scaleX;
    
    this.scene.tweens.add({
      targets: this,
      scaleX: originalScale * 0.8,
      scaleY: originalScale * 0.8,
      duration: duration * 0.3,
      yoyo: true,
      onComplete: () => {
        this.setScale(originalScale);
        onComplete();
      }
    });
  }
}
export default Weapon;
