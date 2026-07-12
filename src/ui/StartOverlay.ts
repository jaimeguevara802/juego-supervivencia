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

    // Large center text (initially hidden)
    this.textObject = this.scene.add.text(width / 2, height / 2, '3', {
      fontFamily: 'monospace, Arial Black',
      fontSize: '72px',
      color: '#ffeb3b',
      stroke: '#000000',
      strokeThickness: 10,
      align: 'center'
    }).setOrigin(0.5).setScrollFactor(0).setDepth(20001).setVisible(false);

    this.gameObjects.push(this.bgOverlay, this.textObject);
  }

  // Start the countdown sequence. Fires callback when finished.
  public startCountdown(onComplete: () => void): void {
    const width = this.scene.cameras.main.width;
    const height = this.scene.cameras.main.height;

    // Show selection overlay
    const selectionPanel = this.scene.add.graphics().setDepth(20002);
    selectionPanel.fillStyle(0x1a1a1a, 0.95);
    selectionPanel.fillRoundedRect(width / 2 - 220, height / 2 - 180, 440, 360, 12);
    selectionPanel.lineStyle(3, 0xffeb3b, 1);
    selectionPanel.strokeRoundedRect(width / 2 - 220, height / 2 - 180, 440, 360, 12);

    const titleText = this.scene.add.text(width / 2, height / 2 - 140, 'ELIGE TU HABILIDAD [E]', {
      fontFamily: 'monospace, Arial Black',
      fontSize: '20px',
      color: '#ffeb3b',
      fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(20003);

    const skills = [
      { key: 'sprint', label: '1. SPRINT (VELOCIDAD)', desc: 'Velocidad +100 por 4s', color: 0x4caf50 },
      { key: 'shield', label: '2. PROTECCIÓN (ESCUDO)', desc: 'Inmune a daño por 4s', color: 0x1976d2 },
      { key: 'push', label: '3. EMPUJÓN (FUERZA)', desc: 'Daño 10 e impulsa enemigos', color: 0xff9800 }
    ];

    const tempObjects: Phaser.GameObjects.GameObject[] = [selectionPanel, titleText];

    skills.forEach((skill, idx) => {
      const by = height / 2 - 80 + idx * 75;
      
      const btnBg = this.scene.add.graphics().setDepth(20003);
      btnBg.fillStyle(skill.color, 0.85);
      btnBg.fillRoundedRect(width / 2 - 180, by, 360, 58, 8);
      btnBg.lineStyle(2, 0xffffff, 1);
      btnBg.strokeRoundedRect(width / 2 - 180, by, 360, 58, 8);

      const btnLabel = this.scene.add.text(width / 2, by + 16, skill.label, {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#ffffff',
        fontStyle: 'bold'
      }).setOrigin(0.5).setDepth(20004);

      const btnDesc = this.scene.add.text(width / 2, by + 36, skill.desc, {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#ffeb3b'
      }).setOrigin(0.5).setDepth(20004);


      const zone = this.scene.add.zone(width / 2 - 180, by, 360, 58).setOrigin(0);
      zone.setInteractive(new Phaser.Geom.Rectangle(0, 0, 360, 58), Phaser.Geom.Rectangle.Contains);
      if (zone.input) zone.input.cursor = 'pointer';
      zone.setDepth(20005);
      tempObjects.push(btnBg, btnLabel, btnDesc, zone);

      zone.on('pointerover', () => {
        btnBg.clear();
        btnBg.fillStyle(skill.color, 1);
        btnBg.fillRoundedRect(width / 2 - 180, by, 360, 58, 8);
        btnBg.lineStyle(3, 0xffeb3b, 1);
        btnBg.strokeRoundedRect(width / 2 - 180, by, 360, 58, 8);
      });

      zone.on('pointerout', () => {
        btnBg.clear();
        btnBg.fillStyle(skill.color, 0.85);
        btnBg.fillRoundedRect(width / 2 - 180, by, 360, 58, 8);
        btnBg.lineStyle(2, 0xffffff, 1);
        btnBg.strokeRoundedRect(width / 2 - 180, by, 360, 58, 8);
      });

      zone.on('pointerdown', () => {
        // Save chosen skill
        const gameScene = this.scene.scene.get('GameScene') as any;
        if (gameScene && gameScene.player) {
          gameScene.player.setChosenSkill(skill.key);
        }

        // Clean up choice UI
        tempObjects.forEach(obj => obj.destroy());

        // Launch standard countdown
        this.runActualCountdown(onComplete);
      });
    });
  }

  private runActualCountdown(onComplete: () => void): void {
    const steps = ['3', '2', '1', '¡GO!'];
    let stepIndex = 0;

    // Show textObject which was hidden
    this.textObject.setText('3').setVisible(true);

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
