import Phaser from 'phaser';
import { Player } from '../entities/Player';
import type { LogMessage } from '../game/types';
import { GAME_EVENTS } from '../game/constants';
import { gameEvents } from '../game/events';

export class HUD {
  private scene: Phaser.Scene;
  private player: Player;
  private gameObjects: Phaser.GameObjects.GameObject[] = [];

  // Elements
  private titleLabel!: Phaser.GameObjects.Text;
  private aliveLabel!: Phaser.GameObjects.Text;
  private statusLabel!: Phaser.GameObjects.Text;
  
  // Objectives
  private objectivesBox!: Phaser.GameObjects.Graphics;
  private objectivesTitle!: Phaser.GameObjects.Text;
  private objSurvivalText!: Phaser.GameObjects.Text;
  private objGatherText!: Phaser.GameObjects.Text;
  private objAllianceText!: Phaser.GameObjects.Text;
  private objBotsText!: Phaser.GameObjects.Text;

  private objectiveStates = {
    survival: true, // checked by default until death
    gather: false,
    alliance: false,
    defeatBots: false
  };

  // Player Panel
  private portraitBg!: Phaser.GameObjects.Graphics;
  private portraitLabel!: Phaser.GameObjects.Text;
  private hpText!: Phaser.GameObjects.Text;
  private hpBarBg!: Phaser.GameObjects.Graphics;
  private hpBarFill!: Phaser.GameObjects.Graphics;
  private hearts: Phaser.GameObjects.Text[] = [];
  private shields: Phaser.GameObjects.Text[] = [];

  // Log List & Display
  private logTexts: Phaser.GameObjects.Text[] = [];
  private logHistory: LogMessage[] = [];
  private maxLogs = 5;

  // Hotbar visuals
  private hotbarSlots: Phaser.GameObjects.Graphics[] = [];
  private hotbarTexts: Phaser.GameObjects.Text[] = [];
  private hotbarKeyLabels: Phaser.GameObjects.Text[] = [];

  constructor(scene: Phaser.Scene, player: Player) {
    this.scene = scene;
    this.player = player;

    this.createHeader();
    this.createObjectives();
    this.createPlayerPanel();
    this.createLogConsole();
    this.createHotbar();
    this.setupEvents();
    
    // Set initial display states
    this.updateShields(player.getShieldCharges());
  }

  private createHeader(): void {
    // Top Left Game Info
    this.titleLabel = this.scene.add.text(20, 20, 'SUPERVIVENCIA Y ALIANZA', {
      fontFamily: 'monospace, Impact',
      fontSize: '20px',
      color: '#ffeb3b',
      stroke: '#000000',
      strokeThickness: 4,
    }).setScrollFactor(0).setDepth(10000);

    this.aliveLabel = this.scene.add.text(20, 48, '👥 VIVOS: 10/10', {
      fontFamily: 'monospace',
      fontSize: '13px',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 3,
    }).setScrollFactor(0).setDepth(10000);

    // Top Center Status Notice
    this.statusLabel = this.scene.add.text(this.scene.cameras.main.width / 2, 35, '', {
      fontFamily: 'monospace, Arial Black',
      fontSize: '18px',
      color: '#ff9800',
      stroke: '#000000',
      strokeThickness: 4,
      align: 'center',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(10000);

    this.gameObjects.push(this.titleLabel, this.aliveLabel, this.statusLabel);
  }

  private createObjectives(): void {
    const rx = this.scene.cameras.main.width - 160;
    const ry = 190;

    this.objectivesBox = this.scene.add.graphics().setScrollFactor(0).setDepth(9999);
    this.drawObjectivesBox(rx, ry);

    this.objectivesTitle = this.scene.add.text(rx + 10, ry + 8, 'OBJETIVOS', {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: '#ffeb3b',
      fontStyle: 'bold'
    }).setScrollFactor(0).setDepth(10000);

    const textStyle = {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: '#ffffff',
    };

    this.objSurvivalText = this.scene.add.text(rx + 10, ry + 26, '◆ Sobrevive', textStyle).setScrollFactor(0).setDepth(10000);
    this.objGatherText = this.scene.add.text(rx + 10, ry + 42, '◇ Recoge armas', textStyle).setScrollFactor(0).setDepth(10000);
    this.objAllianceText = this.scene.add.text(rx + 10, ry + 58, '◇ Forma alianza', textStyle).setScrollFactor(0).setDepth(10000);
    this.objBotsText = this.scene.add.text(rx + 10, ry + 74, '◇ Derrota bots', textStyle).setScrollFactor(0).setDepth(10000);

    this.gameObjects.push(
      this.objectivesBox,
      this.objectivesTitle,
      this.objSurvivalText,
      this.objGatherText,
      this.objAllianceText,
      this.objBotsText
    );
  }

  private drawObjectivesBox(x: number, y: number): void {
    this.objectivesBox.clear();
    this.objectivesBox.fillStyle(0x000000, 0.6);
    this.objectivesBox.fillRoundedRect(x, y, 140, 95, 8);
    this.objectivesBox.lineStyle(2, 0x5d4037, 1);
    this.objectivesBox.strokeRoundedRect(x, y, 140, 95, 8);
  }

  private createPlayerPanel(): void {
    const py = this.scene.cameras.main.height - 85;

    // Portrait bg box
    this.portraitBg = this.scene.add.graphics().setScrollFactor(0).setDepth(9999);
    this.portraitBg.fillStyle(0x1b5e20, 0.9);
    this.portraitBg.fillRoundedRect(20, py, 60, 60, 8);
    this.portraitBg.lineStyle(3, 0x4caf50, 1);
    this.portraitBg.strokeRoundedRect(20, py, 60, 60, 8);

    // Portrait Text
    this.portraitLabel = this.scene.add.text(50, py + 30, 'TÚ', {
      fontFamily: 'monospace, Arial Black',
      fontSize: '22px',
      color: '#ffffff',
      stroke: '#1b5e20',
      strokeThickness: 3
    }).setOrigin(0.5).setScrollFactor(0).setDepth(10000);

    // HP Text Numeric
    this.hpText = this.scene.add.text(95, py + 2, '100/100', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 2
    }).setScrollFactor(0).setDepth(10000);

    // Hearts UI
    for (let i = 0; i < 5; i++) {
      const heart = this.scene.add.text(95 + i * 16, py + 18, '❤️', {
        fontSize: '13px'
      }).setScrollFactor(0).setDepth(10000);
      this.hearts.push(heart);
      this.gameObjects.push(heart);
    }

    // Shields UI next to hearts
    for (let i = 0; i < 2; i++) {
      const shield = this.scene.add.text(180 + i * 16, py + 18, '🛡️', {
        fontSize: '13px'
      }).setScrollFactor(0).setDepth(10000);
      this.shields.push(shield);
      this.gameObjects.push(shield);
    }

    // Health Bar Slider
    this.hpBarBg = this.scene.add.graphics().setScrollFactor(0).setDepth(9999);
    this.hpBarBg.fillStyle(0x333333, 0.9);
    this.hpBarBg.fillRect(95, py + 40, 120, 10);

    this.hpBarFill = this.scene.add.graphics().setScrollFactor(0).setDepth(10000);
    this.drawHPBarFill(100, 100);

    this.gameObjects.push(
      this.portraitBg,
      this.portraitLabel,
      this.hpText,
      this.hpBarBg,
      this.hpBarFill
    );
  }

  private drawHPBarFill(hp: number, maxHp: number): void {
    this.hpBarFill.clear();
    const ratio = Math.max(0, hp / maxHp);
    this.hpBarFill.fillStyle(0x4caf50, 1);
    this.hpBarFill.fillRect(95, this.scene.cameras.main.height - 45, 120 * ratio, 10);
  }

  private createLogConsole(): void {
    const bottomY = this.scene.cameras.main.height - 110;
    
    // Spawns 5 stacked text areas for logs
    for (let i = 0; i < this.maxLogs; i++) {
      const logText = this.scene.add.text(20, bottomY - i * 18, '', {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 2
      }).setScrollFactor(0).setDepth(10000);
      
      this.logTexts.push(logText);
      this.gameObjects.push(logText);
    }
  }

  private setupEvents(): void {
    // 1. Health Changes
    gameEvents.on(GAME_EVENTS.PLAYER_DAMAGED, (data: { hp: number; maxHp: number; shieldCharges?: number }) => {
      this.hpText.setText(`${data.hp}/${data.maxHp}`);
      this.drawHPBarFill(data.hp, data.maxHp);
      this.updateHearts(data.hp);
      if (data.shieldCharges !== undefined) {
        this.updateShields(data.shieldCharges);
      }
    });

    gameEvents.on(GAME_EVENTS.PLAYER_HEALED, (data: { hp: number; maxHp: number; shieldCharges?: number }) => {
      this.hpText.setText(`${data.hp}/${data.maxHp}`);
      this.drawHPBarFill(data.hp, data.maxHp);
      this.updateHearts(data.hp);
      if (data.shieldCharges !== undefined) {
        this.updateShields(data.shieldCharges);
      }
    });

    gameEvents.on(GAME_EVENTS.GAME_LOST, () => {
      this.objectiveStates.survival = false;
      this.objSurvivalText.setText('◇ Sobrevive (Fallido)').setColor('#e53935');
    });

    // 2. Weapons gathered
    gameEvents.on(GAME_EVENTS.ITEM_PICKED, (data: { type: string; by: string }) => {
      if (data.by === 'player') {
        this.objectiveStates.gather = true;
        this.objGatherText.setText('◆ Recoge armas ✔').setColor('#81c784');
      }
    });

    // 3. Alliance created
    gameEvents.on(GAME_EVENTS.ALLIANCE_CREATED, () => {
      this.objectiveStates.alliance = true;
      this.objAllianceText.setText('◆ Forma alianza ✔').setColor('#81c784');
    });

    // 4. Logs listener
    gameEvents.on(GAME_EVENTS.LOG_ADDED, (log: LogMessage) => {
      this.pushLog(log);
    });
  }

  private updateHearts(hp: number): void {
    // 1 heart = 20 HP
    const activeHearts = Math.ceil(hp / 20);
    for (let i = 0; i < 5; i++) {
      if (i < activeHearts) {
        this.hearts[i].setText('❤️');
      } else {
        this.hearts[i].setText('🖤');
      }
    }
  }

  private updateShields(charges: number): void {
    for (let i = 0; i < 2; i++) {
      if (i < charges) {
        this.shields[i].setText('🛡️');
      } else {
        this.shields[i].setText('⚪');
      }
    }
  }

  private pushLog(log: LogMessage): void {
    this.logHistory.unshift(log);
    if (this.logHistory.length > this.maxLogs) {
      this.logHistory.pop();
    }
    this.refreshLogDisplay();
  }

  private refreshLogDisplay(): void {
    // Redraw log texts
    for (let i = 0; i < this.maxLogs; i++) {
      const log = this.logHistory[i];
      const textObj = this.logTexts[i];

      if (log) {
        textObj.setText(log.text);
        // Style depending on type
        if (log.type === 'combat') textObj.setColor('#e53935'); // Red
        else if (log.type === 'alliance') textObj.setColor('#a2cf6e'); // Light Green
        else if (log.type === 'item') textObj.setColor('#ffeb3b'); // Yellow
        else if (log.type === 'system') textObj.setColor('#81d4fa'); // Blue
        else textObj.setColor('#ffffff');
      } else {
        textObj.setText('');
      }
    }
  }

  public updateHUD(_time: number, aliveCount: number): void {
    // Update live counter
    this.aliveLabel.setText(`👥 VIVOS: ${aliveCount}/10`);

    if (aliveCount === 1 && this.player.isAlive()) {
      this.objectiveStates.defeatBots = true;
      this.objBotsText.setText('◆ Derrota bots ✔').setColor('#81c784');
    }
  }

  public handleResize(width: number, height: number): void {
    this.statusLabel.setPosition(width / 2, 35);
    
    const rx = width - 160;
    const ry = 190;
    this.drawObjectivesBox(rx, ry);
    this.objectivesTitle.setPosition(rx + 10, ry + 8);
    this.objSurvivalText.setPosition(rx + 10, ry + 26);
    this.objGatherText.setPosition(rx + 10, ry + 42);
    this.objAllianceText.setPosition(rx + 10, ry + 58);
    this.objBotsText.setPosition(rx + 10, ry + 74);

    const py = height - 85;
    this.portraitBg.clear();
    this.portraitBg.fillStyle(0x1b5e20, 0.9);
    this.portraitBg.fillRoundedRect(20, py, 60, 60, 8);
    this.portraitBg.lineStyle(3, 0x4caf50, 1);
    this.portraitBg.strokeRoundedRect(20, py, 60, 60, 8);

    this.portraitLabel.setPosition(50, py + 30);
    this.hpText.setPosition(95, py + 2);

    for (let i = 0; i < 5; i++) {
      this.hearts[i].setPosition(95 + i * 16, py + 18);
    }
    for (let i = 0; i < 2; i++) {
      this.shields[i].setPosition(180 + i * 16, py + 18);
    }

    this.hpBarBg.clear();
    this.hpBarBg.fillStyle(0x333333, 0.9);
    this.hpBarBg.fillRect(95, py + 40, 120, 10);
    this.drawHPBarFill(this.player.getHp(), this.player.getMaxHp());

    const bottomY = height - 110;
    for (let i = 0; i < this.maxLogs; i++) {
      this.logTexts[i].setPosition(20, bottomY - i * 18);
    }

    this.drawHotbar(width, height);
  }

  public showStatusMessage(message: string): void {
    this.statusLabel.setText(message);
  }

  public getGameObjects(): Phaser.GameObjects.GameObject[] {
    return this.gameObjects;
  }

  private createHotbar(): void {
    const width = this.scene.cameras.main.width;
    const height = this.scene.cameras.main.height;
    this.drawHotbar(width, height);
    
    // Register listener for hotbar changes
    gameEvents.on('hotbar_changed', (data: { slots: any[]; activeSlot: number }) => {
      this.updateHotbarDisplay(data.slots, data.activeSlot);
    });
  }

  private drawHotbar(width: number, height: number): void {
    // Clear previous objects if any
    this.hotbarSlots.forEach(s => s.destroy());
    this.hotbarTexts.forEach(t => t.destroy());
    this.hotbarKeyLabels.forEach(k => k.destroy());
    this.hotbarSlots = [];
    this.hotbarTexts = [];
    this.hotbarKeyLabels = [];

    const slotSize = 46;
    const spacing = 8;
    const startX = width / 2 - (3 * slotSize + 2 * spacing) / 2;
    const y = height - 65;

    const slots = this.player.getHotbar ? this.player.getHotbar() : [null, null, null];
    const activeSlot = this.player.getActiveSlot ? this.player.getActiveSlot() : 0;

    for (let i = 0; i < 3; i++) {
      const sx = startX + i * (slotSize + spacing);
      
      // Graphics for the slot container
      const slotBg = this.scene.add.graphics().setScrollFactor(0).setDepth(9999);
      this.hotbarSlots.push(slotBg);
      this.gameObjects.push(slotBg);

      // Weapon text label inside the slot
      const wepText = this.scene.add.text(sx + slotSize / 2, y + slotSize / 2, '', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#ffffff',
        fontStyle: 'bold',
        align: 'center'
      }).setOrigin(0.5).setScrollFactor(0).setDepth(10000);
      this.hotbarTexts.push(wepText);
      this.gameObjects.push(wepText);

      // Hotkey label [1], [2], [3]
      const keyLabel = this.scene.add.text(sx + 5, y + 4, `[${i + 1}]`, {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#aaaaaa'
      }).setScrollFactor(0).setDepth(10000);
      this.hotbarKeyLabels.push(keyLabel);
      this.gameObjects.push(keyLabel);
      
      // Make slots interactive so the player can click them to switch!
      const zone = this.scene.add.zone(sx, y, slotSize, slotSize).setOrigin(0);
      zone.setInteractive(new Phaser.Geom.Rectangle(0, 0, slotSize, slotSize), Phaser.Geom.Rectangle.Contains);
      if (zone.input) zone.input.cursor = 'pointer';
      zone.setScrollFactor(0).setDepth(10001);
      
      zone.on('pointerdown', () => {
        if (this.player.isAlive()) {
          this.player.switchSlot(i, this.scene.time.now);
        }
      });
      this.gameObjects.push(zone);
    }

    this.updateHotbarDisplay(slots, activeSlot);
  }

  private updateHotbarDisplay(slots: any[], activeSlot: number): void {
    const slotSize = 46;
    const spacing = 8;
    const startX = this.scene.cameras.main.width / 2 - (3 * slotSize + 2 * spacing) / 2;
    const y = this.scene.cameras.main.height - 65;

    for (let i = 0; i < 3; i++) {
      const sx = startX + i * (slotSize + spacing);
      const slotBg = this.hotbarSlots[i];
      const wepText = this.hotbarTexts[i];
      const isActive = i === activeSlot;

      if (!slotBg) continue;

      slotBg.clear();
      // Background slot color
      slotBg.fillStyle(isActive ? 0x3e2723 : 0x000000, 0.6);
      slotBg.fillRoundedRect(sx, y, slotSize, slotSize, 6);
      
      // Border outline
      slotBg.lineStyle(2, isActive ? 0xffeb3b : 0x5d4037, 1); // Gold if active, brown if not
      slotBg.strokeRoundedRect(sx, y, slotSize, slotSize, 6);

      const slot = slots[i];
      if (slot) {
        if (slot.type === 'weapon' && slot.weaponStats) {
          wepText.setText(slot.weaponStats.name.toUpperCase());
          wepText.setColor('#ffeb3b');
        } else if (slot.type === 'consumable') {
          const label = slot.itemType === 'medkit' ? 'BOTIQUÍN' : 'ESCUDO';
          wepText.setText(label);
          wepText.setColor('#81c784');
        }
      } else {
        wepText.setText('VACÍO');
        wepText.setColor('#555555');
      }
    }
  }

  public destroy(): void {
    // Remove listeners to avoid leaks
    gameEvents.off(GAME_EVENTS.PLAYER_DAMAGED);
    gameEvents.off(GAME_EVENTS.PLAYER_HEALED);
    gameEvents.off(GAME_EVENTS.GAME_LOST);
    gameEvents.off(GAME_EVENTS.ITEM_PICKED);
    gameEvents.off(GAME_EVENTS.ALLIANCE_CREATED);
    gameEvents.off(GAME_EVENTS.LOG_ADDED);
    gameEvents.off('hotbar_changed');

    this.gameObjects.forEach(obj => obj.destroy());
    this.logTexts.forEach(obj => obj.destroy());
  }
}
export default HUD;
