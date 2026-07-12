import Phaser from 'phaser';
import { WORLD_WIDTH, WORLD_HEIGHT } from '../game/constants';

export class MinimapSystem {
  private scene: Phaser.Scene;
  private minimapCamera: Phaser.Cameras.Scene2D.Camera | null = null;
  private border: Phaser.GameObjects.Graphics | null = null;
  private label: Phaser.GameObjects.Text | null = null;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public setup(player: Phaser.GameObjects.GameObject, hudScene: Phaser.Scene | null): void {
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

    // 2. Create border and label drawn on the HUDScene UI layer
    if (hudScene) {
      this.border = hudScene.add.graphics();
      this.border.setDepth(10005);
      
      // Draw dark border box
      this.border.lineStyle(3, 0x5d4037, 1); // brown woody border
      this.border.strokeRect(x - 2, y - 2, size + 4, size + 4);
      
      // Add text label
      this.label = hudScene.add.text(x + size / 2, y - 12, 'MINIMAPA', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#ffeb3b',
        stroke: '#000000',
        strokeThickness: 2,
      }).setOrigin(0.5);
      this.label.setDepth(10005);
    }
  }

  public handleResize(width: number): void {
    const size = 120;
    const padding = 20;
    const x = width - size - padding;
    const y = padding + 40;

    if (this.minimapCamera) {
      this.minimapCamera.setPosition(x, y);
    }
    
    if (this.border) {
      this.border.clear();
      this.border.lineStyle(3, 0x5d4037, 1);
      this.border.strokeRect(x - 2, y - 2, size + 4, size + 4);
    }

    if (this.label) {
      this.label.setPosition(x + size / 2, y - 12);
    }
  }

  public destroy(): void {
    if (this.minimapCamera) {
      this.scene.cameras.remove(this.minimapCamera);
    }
    if (this.border) {
      this.border.destroy();
    }
    if (this.label) {
      this.label.destroy();
    }
  }
}
export default MinimapSystem;
