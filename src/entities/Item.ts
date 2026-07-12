import Phaser from 'phaser';
import type { ItemType, WeaponStats } from '../game/types';
import { WEAPON_CONFIGS } from '../game/constants';
export class Item extends Phaser.Physics.Arcade.Sprite {
  public itemId: string;
  public itemType: ItemType;
  public weaponStats: WeaponStats | null = null;
  public isPicked: boolean = false;

  constructor(scene: Phaser.Scene, x: number, y: number, itemType: ItemType) {
    super(scene, x, y, `item_${itemType}`);
    this.itemId = Phaser.Utils.String.UUID();
    this.itemType = itemType;
    this.weaponStats = WEAPON_CONFIGS[itemType];

    scene.add.existing(this);
    scene.physics.add.existing(this);
    
    // Customize physics body
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (body) {
      body.setSize(18, 18);
    }
    this.setDepth(y);

    // Apply a pixelated retro floating effect
    scene.tweens.add({
      targets: this,
      y: y - 4,
      duration: 1000 + Math.random() * 500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
  }

  public destroyItem(): void {
    this.isPicked = true;
    this.destroy();
  }
}
export default Item;
