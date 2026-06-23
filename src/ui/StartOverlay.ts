import Phaser from 'phaser';
import { GAME_EVENTS } from '../game/constants';
import { gameEvents } from '../game/events';

export class StartOverlay {
  private scene: Phaser.Scene;
  private gameObjects: Phaser.GameObjects.GameObject[] = [];
  private textObject!: Phaser.GameObjects.Text;
  private bgOverlay!: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.createOverlay();
  }

  private createOverlay(): void {
    const width = this.scene.cameras.main.width;
    const height = this.scene.cameras.main.height;

    // Dark blocking overlay
    this.bgOverlay = this.scene.add.graphics();
    this.bgOverlay.fillStyle(0x000000, 0.4);
    this.bgOverlay.fillRect(0, 0, width, height);
    this.bgOverlay.setScrollFactor(0);
    this.bgOverlay.setDepth(20000);

    // Large center text
    this.textObject = this.scene.add.text(width / 2, height / 2, '3', {
      fontFamily: 'monospace, Arial Black',
      fontSize: '72px',
      color: '#ffeb3b',
      stroke: '#000000',
      strokeThickness: 10,
      align: 'center'
    }).setOrigin(0.5).setScrollFactor(0).setDepth(20001);

    this.gameObjects.push(this.bgOverlay, this.textObject);
  }

  // Start the countdown sequence. Fires callback when finished.
  public startCountdown(onComplete: () => void): void {
    const steps = ['3', '2', '1', '¡GO!'];
    let stepIndex = 0;

    // Scale punch effect on text change
    const triggerPunch = () => {
      this.textObject.setScale(0.2);
      this.scene.tweens.add({
        targets: this.textObject,
        scaleX: 1.1,
        scaleY: 1.1,
        duration: 150,
        yoyo: true,
        ease: 'Back.easeOut'
      });
    };

    triggerPunch();

    const timer = this.scene.time.addEvent({
      delay: 1000,
      callback: () => {
        stepIndex++;
        if (stepIndex < steps.length) {
          const val = steps[stepIndex];
          this.textObject.setText(val);
          if (val === '¡GO!') {
            this.textObject.setColor('#4caf50'); // Green GO!
          }
          triggerPunch();
          
          gameEvents.emit(GAME_EVENTS.COUNTDOWN_UPDATE, { count: val });
        } else {
          // Finished
          timer.destroy();
          this.scene.tweens.add({
            targets: [this.textObject, this.bgOverlay],
            alpha: 0,
            duration: 400,
            onComplete: () => {
              onComplete();
              gameEvents.emit(GAME_EVENTS.COUNTDOWN_FINISHED);
              this.destroy();
            }
          });
        }
      },
      repeat: 3
    });
  }

  public handleResize(width: number, height: number): void {
    if (this.bgOverlay && this.textObject) {
      this.bgOverlay.clear();
      this.bgOverlay.fillStyle(0x000000, 0.4);
      this.bgOverlay.fillRect(0, 0, width, height);

      this.textObject.setPosition(width / 2, height / 2);
    }
  }

  public getGameObjects(): Phaser.GameObjects.GameObject[] {
    return this.gameObjects;
  }

  public destroy(): void {
    this.gameObjects.forEach(obj => obj.destroy());
    this.gameObjects = [];
  }
}
export default StartOverlay;
