import Phaser from 'phaser';
import { HUDSystem } from '../systems/HUDSystem';
import { Player } from '../entities/Player';
import { GameScene } from './GameScene';

export class HUDScene extends Phaser.Scene {
  private player!: Player;
  public hudSystem!: HUDSystem;

  constructor() {
    super('HUDScene');
  }

  init(data: { player: Player }): void {
    this.player = data.player;
  }

  create(): void {
    this.hudSystem = new HUDSystem(this, this.player);
    
    this.scale.on('resize', this.handleResize, this);
    this.events.once('shutdown', this.shutdown, this);
  }

  update(time: number, _delta: number): void {
    const gameScene = this.scene.get('GameScene') as GameScene;
    if (gameScene && gameScene.player) {
      const aliveBots = gameScene.bots.filter(b => b.isAlive()).length;
      const isPlayerAlive = gameScene.player.isAlive();
      const totalAlive = aliveBots + (isPlayerAlive ? 1 : 0);
      this.hudSystem.update(time, totalAlive);
    }
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    const width = gameSize.width;
    const height = gameSize.height;
    this.hudSystem.handleResize(width, height);
  }

  shutdown(): void {
    this.scale.off('resize', this.handleResize, this);
    this.hudSystem.destroy();
  }
}
export default HUDScene;
