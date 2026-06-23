import Phaser from 'phaser';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
  }

  create(): void {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    // 1. Draw a retro background with a scrolling landscape
    this.add.rectangle(width / 2, height / 2, width, height, 0x1b5e20); // green background
    
    // Add decorative trees and grass on menu
    for (let i = 0; i < 20; i++) {
      const tx = Phaser.Math.Between(50, width - 50);
      const ty = Phaser.Math.Between(50, height - 50);
      const scale = Phaser.Math.FloatBetween(0.6, 1.2);
      this.add.image(tx, ty, 'tree').setScale(scale).setAlpha(0.3);
    }

    // A dark overlay panel in the center
    const panel = this.add.graphics();
    panel.fillStyle(0x000000, 0.7);
    panel.fillRoundedRect(width / 2 - 250, height / 2 - 240, 500, 480, 16);
    panel.lineStyle(4, 0x4caf50, 1);
    panel.strokeRoundedRect(width / 2 - 250, height / 2 - 240, 500, 480, 16);

    // 2. Title Text (Shadowed retro style)
    const titleText = this.add.text(width / 2, height / 2 - 180, 'SUPERVIVENCIA Y ALIANZA', {
      fontFamily: 'monospace, Arial Black',
      fontSize: '28px',
      color: '#ffeb3b',
      align: 'center',
      stroke: '#3e2723',
      strokeThickness: 8,
    });
    titleText.setOrigin(0.5);

    // Subtitle description
    const descText = this.add.text(
      width / 2,
      height / 2 - 110,
      'Sobrevive, recoge recursos, forma alianzas\ny queda como el último sobreviviente.',
      {
        fontFamily: 'monospace, Arial',
        fontSize: '14px',
        color: '#ffffff',
        align: 'center',
        lineSpacing: 6,
      }
    );
    descText.setOrigin(0.5);

    // 3. Play Button (interactive with hover animations)
    const btnBg = this.add.graphics();
    btnBg.fillStyle(0x4caf50, 1);
    btnBg.fillRoundedRect(width / 2 - 120, height / 2 - 50, 240, 50, 12);
    
    const playButton = this.add.text(width / 2, height / 2 - 25, 'INICIAR PARTIDA', {
      fontFamily: 'monospace, Arial Black',
      fontSize: '18px',
      color: '#ffffff',
      stroke: '#1b5e20',
      strokeThickness: 4,
    });
    playButton.setOrigin(0.5);
    playButton.setInteractive({ useHandCursor: true });

    // Interactive effects
    playButton.on('pointerover', () => {
      playButton.setScale(1.1);
      playButton.setColor('#ffeb3b');
    });

    playButton.on('pointerout', () => {
      playButton.setScale(1.0);
      playButton.setColor('#ffffff');
    });

    playButton.on('pointerdown', () => {
      // Transition out
      this.cameras.main.fadeOut(500, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.scene.start('GameScene');
      });
    });

    // 4. Controls guide box
    const controlsY = height / 2 + 80;
    
    const controlTitle = this.add.text(width / 2, controlsY - 30, 'CONTROLES', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#ffeb3b',
      align: 'center',
    });
    controlTitle.setOrigin(0.5);

    const controlsData = [
      { key: 'WASD / Flechas', desc: 'Moverse por el mapa' },
      { key: 'Espacio (o clic GOLPE)', desc: 'Atacar al enemigo cercano' },
      { key: 'E (o clic HABILIDAD)', desc: 'Activar Sprint, Escudo o Empujón' },
      { key: 'Q (o clic AYUDANTE)', desc: 'Invocar a Firulais (12s)' },
      { key: 'F (o clic ALIANZA)', desc: 'Proponer alianza temporal (18s)' }
    ];

    controlsData.forEach((ctrl, idx) => {
      const py = controlsY + idx * 24;
      
      this.add.text(width / 2 - 220, py, ctrl.key, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#81c784',
        align: 'left',
        fixedWidth: 200,
      });
      
      this.add.text(width / 2, py, ctrl.desc, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ffffff',
        align: 'left',
      });
    });

    // Simple credits
    const credits = this.add.text(width / 2, height - 20, 'MVP 1.0 - Creado con Phaser 3', {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: '#a1887f',
    });
    credits.setOrigin(0.5);
  }
}
