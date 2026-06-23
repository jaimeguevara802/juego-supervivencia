import Phaser from 'phaser';
import { WORLD_WIDTH, WORLD_HEIGHT } from '../game/constants';

export class MinimapSystem {
  private scene: Phaser.Scene;
  private minimapCamera: Phaser.Cameras.Scene2D.Camera | null = null;
  private border: Phaser.GameObjects.Graphics | null = null;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public setup(player: Phaser.GameObjects.GameObject, uiElements: Phaser.GameObjects.GameObject[]): void {
    const width = this.scene.cameras.main.width;
    
    // Position: Top Right, offset by 20px
    const size = 120;
    const padding = 20;
    const x = width - size - padding;
    const y = padding + 40; // leave room for top right header

    // 1. Create the minimap camera
    this.minimapCamera = this.scene.cameras.add(x, y, size, size);
    this.minimapCamera.setZoom(0.065); // Zoomed way out
    this.minimapCamera.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.minimapCamera.startFollow(player, true, 0.2, 0.2);
    
    // Draw background color for minimap
    this.minimapCamera.setBackgroundColor(0x1b5e20);

    // Ignore UI elements on this camera so they don't show up inside the radar
    uiElements.forEach((el) => {
      this.minimapCamera?.ignore(el);
    });

    // 2. Create border and label drawn on the main scene UI layer (scroll factor 0)
    this.border = this.scene.add.graphics();
    this.border.setScrollFactor(0);
    this.border.setDepth(10005);
    
    // Draw dark border box
    this.border.lineStyle(3, 0x5d4037, 1); // brown woody border
    this.border.strokeRect(x - 2, y - 2, size + 4, size + 4);
    
    // Add text label
    const label = this.scene.add.text(x + size / 2, y - 12, 'MINIMAPA', {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: '#ffeb3b',
      stroke: '#000000',
      strokeThickness: 2,
    }).setOrigin(0.5);
    label.setScrollFactor(0);
    label.setDepth(10005);
    
    // Make sure minimap camera ignores the border and label itself!
    this.minimapCamera.ignore(this.border);
    this.minimapCamera.ignore(label);
  }

  public handleResize(width: number): void {
    if (this.minimapCamera && this.border) {
      const size = 120;
      const padding = 20;
      const x = width - size - padding;
      const y = padding + 40;

      this.minimapCamera.setPosition(x, y);
      
      this.border.clear();
      this.border.lineStyle(3, 0x5d4037, 1);
      this.border.strokeRect(x - 2, y - 2, size + 4, size + 4);
    }
  }

  public destroy(): void {
    if (this.minimapCamera) {
      this.scene.cameras.remove(this.minimapCamera);
    }
    if (this.border) {
      this.border.destroy();
    }
  }
}
export default MinimapSystem;
