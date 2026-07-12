import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { CombatSystem } from '../systems/CombatSystem';
import { AllianceSystem } from '../systems/AllianceSystem';

export class ActionButtons {
  private scene: Phaser.Scene;
  private player: Player;
  private gameObjects: Phaser.GameObjects.GameObject[] = [];

  // Buttons Containers / Graphics
  private buttons: {
    key: string;
    label: string;
    hotkey: string;
    color: number;
    cooldownObject: any;
    graphics: Phaser.GameObjects.Graphics;
    text: Phaser.GameObjects.Text;
    x: number;
    y: number;
    w: number;
    h: number;
    action: () => void;
  }[] = [];

  constructor(scene: Phaser.Scene, player: Player) {
    this.scene = scene;
    this.player = player;

    this.setupButtonsList(scene.cameras.main.width, scene.cameras.main.height);
    this.createButtons();
  }

  private setupButtonsList(width: number, height: number): void {
    // Action dimensions
    const bw = 90;
    const bh = 45;

    // We align them in a 2x2 grid in the bottom-right corner
    this.buttons = [
      {
        key: 'strike',
        label: 'GOLPE',
        hotkey: 'Espacio',
        color: 0xe53935, // red
        cooldownObject: this.player.strikeCooldown,
        graphics: this.scene.add.graphics(),
        text: null as any,
        x: width - 210,
        y: height - 110,
        w: bw,
        h: bh,
        action: () => {
          const hotbar = this.player.getHotbar ? this.player.getHotbar() : [];
          const activeSlot = this.player.getActiveSlot ? this.player.getActiveSlot() : 0;
          const currentSlot = hotbar[activeSlot];
          if (currentSlot && currentSlot.type === 'consumable') {
            this.player.useConsumable(this.scene.time.now);
          } else {
            CombatSystem.performPlayerAttack(this.scene, this.player, (this.scene as any).bots, this.scene.time.now);
          }
        }
      },
      {
        key: 'skill',
        label: 'HABILIDAD',
        hotkey: 'E',
        color: 0x1976d2, // blue
        cooldownObject: this.player.skillCooldown,
        graphics: this.scene.add.graphics(),
        text: null as any,
        x: width - 110,
        y: height - 110,
        w: bw,
        h: bh,
        action: () => {
          if (this.player.skillCooldown.isReady(this.scene.time.now)) {
            const chosen = this.player.getChosenSkill ? this.player.getChosenSkill() : 'sprint';
            this.player.useSkill(this.scene.time.now, chosen);
          }
        }
      },
      {
        key: 'helper',
        label: 'AYUDANTE',
        hotkey: 'Q',
        color: 0x8d6e63, // brown
        cooldownObject: this.player.helperCooldown,
        graphics: this.scene.add.graphics(),
        text: null as any,
        x: width - 210,
        y: height - 55,
        w: bw,
        h: bh,
        action: () => {
          if (this.player.helperCooldown.isReady(this.scene.time.now)) {
            this.player.helperCooldown.trigger(this.scene.time.now);
            // Spawn helper
            (this.scene as any).spawnHelper();
          }
        }
      },
      {
        key: 'alliance',
        label: 'ALIANZA',
        hotkey: 'F',
        color: 0x4caf50, // green
        cooldownObject: this.player.allianceCooldown,
        graphics: this.scene.add.graphics(),
        text: null as any,
        x: width - 110,
        y: height - 55,
        w: bw,
        h: bh,
        action: () => {
          AllianceSystem.proposeAlliance(this.scene, this.player, (this.scene as any).bots, this.scene.time.now);
        }
      }
    ];
  }

  private createButtons(): void {
    this.buttons.forEach((btn) => {
      // 1. Draw static background shapes
      btn.graphics.setScrollFactor(0).setDepth(10000);
      this.drawButtonState(btn, false);

      // 2. Add text description
      btn.text = this.scene.add.text(btn.x + btn.w / 2, btn.y + btn.h / 2, `${btn.label}\n[${btn.hotkey}]`, {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#ffffff',
        align: 'center',
        fontStyle: 'bold'
      }).setOrigin(0.5).setScrollFactor(0).setDepth(10001);

      // 3. Make text/graphics interactive
      const zone = this.scene.add.zone(btn.x, btn.y, btn.w, btn.h).setOrigin(0);
      zone.setInteractive(new Phaser.Geom.Rectangle(0, 0, btn.w, btn.h), Phaser.Geom.Rectangle.Contains);
      if (zone.input) zone.input.cursor = 'pointer';
      zone.setScrollFactor(0).setDepth(10002);

      zone.on('pointerdown', () => {
        if (!this.player.isAlive()) return;
        this.drawButtonState(btn, true);
      });

      zone.on('pointerup', () => {
        if (!this.player.isAlive()) return;
        this.drawButtonState(btn, false);
        btn.action();
      });

      zone.on('pointerout', () => {
        this.drawButtonState(btn, false);
      });

      this.gameObjects.push(btn.graphics, btn.text, zone);
    });
  }

  private drawButtonState(btn: any, isPressed: boolean): void {
    btn.graphics.clear();
    
    // Draw outer frame
    btn.graphics.fillStyle(isPressed ? 0x222222 : btn.color, 1);
    btn.graphics.fillRoundedRect(btn.x, btn.y, btn.w, btn.h, 6);
    btn.graphics.lineStyle(2, 0xffffff, 1);
    btn.graphics.strokeRoundedRect(btn.x, btn.y, btn.w, btn.h, 6);
  }

  public updateButtons(time: number): void {
    const hotbar = this.player.getHotbar ? this.player.getHotbar() : [];
    const activeSlot = this.player.getActiveSlot ? this.player.getActiveSlot() : 0;
    const currentSlot = hotbar[activeSlot];
    const isConsumable = currentSlot && currentSlot.type === 'consumable';

    this.buttons.forEach((btn) => {
      if (btn.key === 'strike') {
        const targetLabel = isConsumable ? 'USAR' : 'GOLPE';
        const targetColor = isConsumable ? 0x4caf50 : 0xe53935;
        
        if (btn.label !== targetLabel || btn.color !== targetColor) {
          btn.label = targetLabel;
          btn.color = targetColor;
          btn.text.setText(`${btn.label}\n[${btn.hotkey}]`);
          this.drawButtonState(btn, false);
        }
      }

      if (btn.key === 'skill') {
        const skill = this.player.getChosenSkill ? this.player.getChosenSkill() : 'sprint';
        const targetLabel = skill === 'sprint' ? 'SPRINT' : (skill === 'shield' ? 'ESCUDO' : 'EMPUJÓN');
        if (btn.label !== targetLabel) {
          btn.label = targetLabel;
          btn.text.setText(`${btn.label}\n[${btn.hotkey}]`);
        }
      }

      const cdRatio = btn.cooldownObject.getRatio(time);
      if (cdRatio > 0) {
        // Redraw with a grey cooldown shadow sweep representing remaining time
        btn.graphics.clear();
        btn.graphics.fillStyle(0x333333, 0.95);
        btn.graphics.fillRoundedRect(btn.x, btn.y, btn.w, btn.h, 6);
        btn.graphics.lineStyle(2, 0x555555, 1);
        btn.graphics.strokeRoundedRect(btn.x, btn.y, btn.w, btn.h, 6);

        // Sweeping radial or rectangle timer block
        btn.graphics.fillStyle(btn.color, 0.35);
        const fillHeight = btn.h * (1 - cdRatio);
        btn.graphics.fillRoundedRect(btn.x, btn.y + (btn.h - fillHeight), btn.w, fillHeight, 6);
        btn.graphics.strokeRoundedRect(btn.x, btn.y, btn.w, btn.h, 6);

        btn.text.setColor('#888888');
      } else {
        // Normal state
        btn.text.setColor('#ffffff');
      }
    });
  }

  public handleResize(width: number, height: number): void {
    this.gameObjects.forEach(obj => obj.destroy());
    this.gameObjects = [];
    
    this.setupButtonsList(width, height);
    this.createButtons();
  }

  public getGameObjects(): Phaser.GameObjects.GameObject[] {
    return this.gameObjects;
  }

  public destroy(): void {
    this.gameObjects.forEach(obj => obj.destroy());
    this.buttons.forEach(btn => btn.graphics.destroy());
  }
}
export default ActionButtons;
