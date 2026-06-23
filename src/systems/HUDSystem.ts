import Phaser from 'phaser';
import { HUD } from '../ui/HUD';
import { ActionButtons } from '../ui/ActionButtons';
import { StartOverlay } from '../ui/StartOverlay';
import { Player } from '../entities/Player';

export class HUDSystem {
  public hud: HUD;
  public actionButtons: ActionButtons;
  public startOverlay: StartOverlay;

  constructor(scene: Phaser.Scene, player: Player) {
    // Instantiate UI layers
    this.hud = new HUD(scene, player);
    this.actionButtons = new ActionButtons(scene, player);
    this.startOverlay = new StartOverlay(scene);
  }

  public update(time: number, aliveCount: number): void {
    this.hud.updateHUD(time, aliveCount);
    this.actionButtons.updateButtons(time);
  }

  public getUIElements(): Phaser.GameObjects.GameObject[] {
    // Collect all GameObjects created by UI elements to hide from Minimap
    return [
      ...this.hud.getGameObjects(),
      ...this.actionButtons.getGameObjects(),
      ...this.startOverlay.getGameObjects()
    ];
  }

  public handleResize(width: number, height: number): void {
    this.hud.handleResize(width, height);
    this.actionButtons.handleResize(width, height);
    this.startOverlay.handleResize(width, height);
  }

  public destroy(): void {
    this.hud.destroy();
    this.actionButtons.destroy();
    this.startOverlay.destroy();
  }
}
export default HUDSystem;
