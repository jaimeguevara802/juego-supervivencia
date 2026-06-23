import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create(): void {
    // Set up standard configurations if necessary
    // Phaser 3 configuration for pixel-art rendering:
    this.game.canvas.style.imageRendering = 'pixelated';
    
    // Scale manager settings can also be modified here if needed
    this.scene.start('PreloadScene');
  }
}
