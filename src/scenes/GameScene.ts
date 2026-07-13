import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { Bot } from '../entities/Bot';
import { Helper } from '../entities/Helper';
import { Item } from '../entities/Item';
import { MapBuilder } from '../world/MapBuilder';
import { TilePainter } from '../world/TilePainter';
import { CollisionBuilder } from '../world/CollisionBuilder';
import { InputSystem } from '../systems/InputSystem';
import { CombatSystem } from '../systems/CombatSystem';
import { BotAISystem } from '../systems/BotAISystem';
import { SpawnSystem } from '../systems/SpawnSystem';
import { MinimapSystem } from '../systems/MinimapSystem';
import { InventorySystem } from '../systems/InventorySystem';
import { AllianceSystem } from '../systems/AllianceSystem';
import { GAME_EVENTS, WORLD_WIDTH, WORLD_HEIGHT, BOTS_CONFIG } from '../game/constants';
import { gameEvents } from '../game/events';
import { getDistance } from '../utils/math';

export class GameScene extends Phaser.Scene {
  private mapBuilder!: MapBuilder;
  private tilePainter!: TilePainter;
  
  // Game Entities
  public player!: Player;
  public bots: Bot[] = [];
  public helpers!: Phaser.Physics.Arcade.Group;
  public groundItems!: Phaser.Physics.Arcade.Group;
  
  // Static obstacles
  private obstacles!: Phaser.Physics.Arcade.StaticGroup;
  private water!: Phaser.Physics.Arcade.StaticGroup;

  // Systems
  private inputSystem!: InputSystem;
  private minimapSystem!: MinimapSystem;
  
  // States
  private controlsLocked: boolean = true;
  private isGameOver: boolean = false;
  private itemSpawnerEvent!: Phaser.Time.TimerEvent;

  // Multiplayer fields
  public isMultiplayer: boolean = false;
  public socket: any = null;
  public roomId: string = '';
  public hostId: string = '';
  public withBots: boolean = true;
  private startPlayersData: any[] = [];
  private startBotPositions: any[] = [];
  private lastUpdateSent: number = 0;

  // Replicated remote players map: socketId -> sprite object with name labels and health bar
  private remotePlayers: Map<
    string,
    Phaser.Physics.Arcade.Sprite & {
      nameLabel: Phaser.GameObjects.Text;
      healthBarBg: Phaser.GameObjects.Graphics;
      healthBarFill: Phaser.GameObjects.Graphics;
      activeWeaponSprite?: Phaser.GameObjects.Image;
      isAlive?: boolean;
      allied?: boolean;
      allianceIndicator?: Phaser.GameObjects.Text;
    }
  > = new Map();

  constructor() {
    super('GameScene');
  }


  init(data: any): void {
    this.bots = [];
    this.controlsLocked = true;
    this.isGameOver = false;

    if (data && data.isMultiplayer) {
      this.isMultiplayer = true;
      this.socket = data.socket;
      this.roomId = data.roomId;
      this.hostId = data.hostId || '';
      this.withBots = !!data.withBots;
      this.startPlayersData = data.players || [];
      this.startBotPositions = data.botPositions || [];
      localStorage.setItem('game_difficulty', data.difficulty || 'normal');
    } else {
      this.isMultiplayer = false;
      this.socket = null;
      this.roomId = '';
      this.hostId = '';
      this.withBots = true;
      this.startPlayersData = [];
      this.startBotPositions = [];
    }
  }

  create(): void {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    // 1. Build map grid data
    this.mapBuilder = new MapBuilder();
    this.tilePainter = new TilePainter(this, this.mapBuilder);

    // 2. Render terrain
    this.tilePainter.paintTerrain();

    // 3. Create physics static groups for obstacles
    this.obstacles = this.physics.add.staticGroup();
    this.water = this.physics.add.staticGroup();
    this.tilePainter.paintObstacles(this.obstacles, this.water);

    // 4. Create items group
    this.groundItems = this.physics.add.group();

    // Spawn items: If multiplayer, only the host spawns items and broadcasts them
    if (!this.isMultiplayer) {
      SpawnSystem.spawnInitialItems(this, this.groundItems);
    } else if (this.socket.id === this.hostId) {
      // Host spawns initial items and broadcasts them
      SpawnSystem.spawnInitialItems(this, this.groundItems);
      this.groundItems.getChildren().forEach((itemObj: any) => {
        this.socket.emit('item_spawned', {
          itemId: itemObj.itemId,
          itemType: itemObj.itemType,
          x: itemObj.x,
          y: itemObj.y
        });
      });
    }

    // Catch up on items already tracked on the server for late-loading clients
    if (this.isMultiplayer && this.socket.id !== this.hostId) {
      this.socket.emit('get_items', (items: any[]) => {
        items.forEach((itemData: any) => {
          let exists = false;
          this.groundItems.getChildren().forEach((itemObj: any) => {
            if (itemObj.itemId === itemData.itemId) exists = true;
          });
          if (!exists) {
            const item = new Item(this, itemData.x, itemData.y, itemData.itemType);
            item.itemId = itemData.itemId;
            this.groundItems.add(item);
          }
        });
      });
    }

    // 5. Spawn characters
    if (!this.isMultiplayer) {
      const totalCount = 1 + BOTS_CONFIG.length;
      const spawnPositions = SpawnSystem.getCircularPositions(totalCount, 300);
      
      this.player = SpawnSystem.spawnPlayer(this, spawnPositions[0].x, spawnPositions[0].y);
      const botsList = SpawnSystem.spawnBots(this, spawnPositions.slice(1));
      
      const botsGroup = this.physics.add.group();
      botsList.forEach((bot) => {
        this.bots.push(bot);
        botsGroup.add(bot);
      });

      this.helpers = this.physics.add.group();
      this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      CollisionBuilder.setup(this, this.player, botsGroup, this.helpers, this.obstacles, this.water);
      InventorySystem.setupCollisions(this, this.player, botsGroup, this.groundItems);

    } else {
      // MULTIPLAYER SPAWNING
      const myData = this.startPlayersData.find(p => p.id === this.socket.id);
      const startX = myData ? myData.x : WORLD_WIDTH / 2;
      const startY = myData ? myData.y : WORLD_HEIGHT / 2;
      
      this.player = SpawnSystem.spawnPlayer(this, startX, startY);

      // Spawn other remote players
      const botsGroup = this.physics.add.group();
      this.startPlayersData.forEach((pData) => {
        if (pData.id !== this.socket.id) {
          this.spawnRemotePlayer(pData);
        }
      });

      // Spawn bots if enabled (using shared coordinates)
      if (this.withBots) {
        const botsList = SpawnSystem.spawnBots(this, this.startBotPositions);
        botsList.forEach((bot) => {
          this.bots.push(bot);
          botsGroup.add(bot);
        });
      }

      this.helpers = this.physics.add.group();
      this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      CollisionBuilder.setup(this, this.player, botsGroup, this.helpers, this.obstacles, this.water);
      InventorySystem.setupCollisions(this, this.player, botsGroup, this.groundItems);

      // Setup Multiplayer listeners
      this.setupNetworkListeners();
    }

    // 6. Camera follow
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    
    // Zoom factor
    const baseWidth = 800;
    const baseHeight = 600;
    const zoomX = width / baseWidth;
    const zoomY = height / baseHeight;
    const zoom = Phaser.Math.Clamp(Math.min(zoomX, zoomY), 0.6, 2.0);
    this.cameras.main.setZoom(zoom);

    // 7. Input & Minimap
    this.inputSystem = new InputSystem(this);
    this.minimapSystem = new MinimapSystem(this);
    
    // 8. Launch HUD Scene
    this.scene.launch('HUDScene', { player: this.player });
    const hudScene = this.scene.get('HUDScene');
    this.minimapSystem.setup(this.player, hudScene);

    // 9. Countdown and game start
    this.time.delayedCall(100, () => {
      const activeHudScene = this.scene.get('HUDScene') as any;
      if (activeHudScene && activeHudScene.hudSystem) {
        activeHudScene.hudSystem.startOverlay.startCountdown(() => {
          this.controlsLocked = false;
          
          // Start item spawner (only Host spawns in multiplayer)
          if (!this.isMultiplayer || this.socket.id === this.hostId) {
            this.itemSpawnerEvent = this.time.addEvent({
              delay: 12000,
              callback: () => {
                const item = SpawnSystem.spawnScatteredItem(this, this.groundItems, this.mapBuilder.tileGrid);
                if (this.isMultiplayer && item) {
                  this.socket.emit('item_spawned', {
                    itemId: item.itemId,
                    itemType: item.itemType,
                    x: item.x,
                    y: item.y
                  });
                }
              },
              loop: true
            });
          }
        });
      }
    });

    // 10. Listen for resize and shutdown
    this.scale.on('resize', this.handleResize, this);
    this.events.once('shutdown', this.shutdown, this);

    // Local death check
    gameEvents.once(GAME_EVENTS.GAME_LOST, (data: { reason: string }) => {
      this.triggerGameOver(false, data.reason);
    });

    gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
      text: '¡Comienza la partida! Corre por las armas.',
      type: 'system',
      timestamp: this.time.now
    });
  }

  update(time: number, _delta: number): void {
    if (this.isGameOver) return;

    if (this.controlsLocked) {
      if (this.player.active) this.player.setVelocity(0);
      this.bots.forEach((b) => {
        if (b.active) b.setVelocity(0);
      });
      return;
    }

    if (this.player.isAlive()) {
      const vector = this.inputSystem.getMovementVector();
      const speed = this.player.getCurrentSpeed(time);
      this.player.setVelocity(vector.x * speed, vector.y * speed);

      // Flip player visual sprite direction
      if (vector.x > 0) this.player.setFlipX(false);
      else if (vector.x < 0) this.player.setFlipX(true);

      // Strike attack (Space / click)
      if (this.inputSystem.isStrikeJustPressed()) {
        const hotbar = this.player.getHotbar();
        const activeSlot = this.player.getActiveSlot();
        const currentSlot = hotbar[activeSlot];
        
        if (currentSlot && currentSlot.type === 'consumable') {
          this.player.useConsumable(time);
        } else {
          // Perform regular weapon attack
          const struck = CombatSystem.performPlayerAttack(this, this.player, this.bots, time);
          if (this.isMultiplayer && struck) {
            const activeWep = currentSlot && currentSlot.type === 'weapon' && currentSlot.weaponStats ? currentSlot.weaponStats.type : 'unarmed';
            this.socket.emit('player_attack', {
              x: this.player.x,
              y: this.player.y,
              targetX: this.input.activePointer.worldX,
              targetY: this.input.activePointer.worldY,
              weaponType: activeWep
            });
          }
        }
      }

      // Skill select (E)
      if (this.inputSystem.isSkillJustPressed()) {
        if (this.player.skillCooldown.isReady(time)) {
          const chosen = this.player.getChosenSkill();
          this.player.useSkill(time, chosen);
        }
      }

      // Helper summon (Q)
      if (this.inputSystem.isHelperJustPressed()) {
        if (this.player.helperCooldown.isReady(time)) {
          this.player.helperCooldown.trigger(time);
          this.spawnHelper();
        }
      }

      // Alliance request (F)
      if (this.inputSystem.isAllianceJustPressed()) {
        // In multiplayer, check if proposing to another player first
        let proposedToPlayer = false;
        if (this.isMultiplayer) {
          let closestPlayer: any = null;
          let minDist = 110; // Alliance proposal range

          this.remotePlayers.forEach((p, pId) => {
            if (p.isAlive) {
              const dist = getDistance(this.player.x, this.player.y, p.x, p.y);
              if (dist < minDist) {
                minDist = dist;
                closestPlayer = { id: pId, name: p.nameLabel.text };
              }
            }
          });

          if (closestPlayer) {
            proposedToPlayer = true;
            this.socket.emit('propose_alliance_network', { targetPlayerId: closestPlayer.id });
            gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
              text: `Propuesta de alianza enviada a ${closestPlayer.name}...`,
              type: 'alliance',
              timestamp: time
            });
          }
        }

        if (!proposedToPlayer) {
          AllianceSystem.proposeAlliance(this, this.player, this.bots, time);
        }
      }

      // Hotbar selection slots (keys 1, 2, 3)
      if (Phaser.Input.Keyboard.JustDown(this.inputSystem.keys.slot1!)) {
        this.player.switchSlot(0, time);
      } else if (Phaser.Input.Keyboard.JustDown(this.inputSystem.keys.slot2!)) {
        this.player.switchSlot(1, time);
      } else if (Phaser.Input.Keyboard.JustDown(this.inputSystem.keys.slot3!)) {
        this.player.switchSlot(2, time);
      }
    }

    // 2. Update Bots AI (Only host evaluates Bot AI in multiplayer)
    if (!this.isMultiplayer || this.socket.id === this.hostId) {
      BotAISystem.update(this, this.bots, this.player, this.groundItems.getChildren() as Item[], time);
      
      if (this.isMultiplayer) {
        // Host broadcasts bot statuses
        const botsList = this.bots.map(b => ({
          id: b.getBotId(),
          x: b.x,
          y: b.y,
          hp: b.getHp(),
          shield: b.getShieldCharges(),
          state: b.getBotState(),
          flipX: b.flipX,
          activeWeaponType: b.getWeapon() ? b.getWeapon()!.stats.type : null
        }));
        this.socket.emit('update_bots', botsList);
      }
    }

    // 3. Update active helpers (Firulais tracking)
    this.helpers.getChildren().forEach((helperObj) => {
      const helper = helperObj as Helper;
      helper.updateHelper(time, this.bots);
    });

    // Replicate local player changes to network
    if (this.isMultiplayer && time - this.lastUpdateSent > 30) {
      this.lastUpdateSent = time;
      
      const hotbar = this.player.getHotbar();
      const activeSlot = this.player.getActiveSlot();
      const currentSlot = hotbar[activeSlot];
      const weaponType = currentSlot && currentSlot.type === 'weapon' && currentSlot.weaponStats ? currentSlot.weaponStats.type : null;

      this.socket.emit('update_player', {
        x: this.player.x,
        y: this.player.y,
        hp: this.player.getHp(),
        shieldCharges: this.player.getShieldCharges(),
        flipX: this.player.flipX,
        activeSlot: activeSlot,
        equippedWeapon: weaponType,
        isAlive: this.player.isAlive(),
        chosenSkill: this.player.getChosenSkill()
      });
    }

    // 4. Check Win/Victory Condition
    const aliveBots = this.bots.filter(b => b.isAlive()).length;
    let alivePlayers = 1;
    if (this.isMultiplayer) {
      this.remotePlayers.forEach(p => { if (p.isAlive) alivePlayers++; });
    }

    const isPlayerAlive = this.player.isAlive();
    
    // Win if we are the last team standing (all other bots are dead, and no enemy players)
    if (aliveBots === 0 && isPlayerAlive && !this.controlsLocked) {
      if (!this.isMultiplayer) {
        this.triggerGameOver(true, 'Sobreviviste a todos los bots.');
      } else if (alivePlayers === 1) {
        this.triggerGameOver(true, '¡Eres el último jugador de pie en la sala!');
      }
    }
  }

  // Helper Summon
  public spawnHelper(): void {
    const rx = this.player.x + Phaser.Math.Between(-20, 20);
    const ry = this.player.y + Phaser.Math.Between(-20, 20);
    const dog = new Helper(this, rx, ry);
    this.helpers.add(dog);

    if (this.isMultiplayer) {
      this.socket.emit('spawn_helper', {
        id: dog.x.toString() + dog.y.toString(), // temporary network ID
        x: dog.x,
        y: dog.y
      });
    }
  }

  // Network replication setups
  private setupNetworkListeners(): void {
    const socket = this.socket;

    // 1. Player joined
    socket.on('player_joined', (pData: any) => {
      this.spawnRemotePlayer(pData);
      gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
        text: `¡${pData.name} se unió a la partida!`,
        type: 'system',
        timestamp: this.time.now
      });
    });

    // 2. Player disconnected / left
    socket.on('player_left', (playerId: string) => {
      const rp = this.remotePlayers.get(playerId);
      if (rp) {
        rp.nameLabel.destroy();
        rp.healthBarBg.destroy();
        rp.healthBarFill.destroy();
        if (rp.activeWeaponSprite) rp.activeWeaponSprite.destroy();
        if (rp.allianceIndicator) rp.allianceIndicator.destroy();
        rp.destroy();
        this.remotePlayers.delete(playerId);
      }
    });

    // 3. Player coordinates and statuses updated
    socket.on('player_updated', (pData: any) => {
      const rp = this.remotePlayers.get(pData.id);
      if (rp && rp.active) {
        rp.setPosition(pData.x, pData.y);
        rp.setFlipX(pData.flipX);
        rp.isAlive = pData.isAlive;
        
        // Update health bar
        rp.healthBarBg.clear();
        rp.healthBarFill.clear();
        
        if (pData.isAlive) {
          const bw = 24;
          const bh = 3;
          const bx = pData.x - bw / 2;
          const by = pData.y - 24;
          
          rp.healthBarBg.fillStyle(0x000000, 0.6);
          rp.healthBarBg.fillRect(bx, by, bw, bh);

          const hpRatio = pData.hp / 100;
          rp.healthBarFill.fillStyle(rp.allied ? 0x81c784 : 0xe53935, 1);
          rp.healthBarFill.fillRect(bx, by, bw * hpRatio, bh);

          rp.nameLabel.setPosition(pData.x, pData.y - 30);
          if (rp.allianceIndicator) {
            rp.allianceIndicator.setPosition(pData.x, pData.y - 42);
          }

          // Weapon indicator
          if (pData.equippedWeapon) {
            if (!rp.activeWeaponSprite) {
              rp.activeWeaponSprite = this.add.image(pData.x, pData.y, pData.equippedWeapon).setScale(0.85);
            } else {
              rp.activeWeaponSprite.setTexture(pData.equippedWeapon);
              rp.activeWeaponSprite.setPosition(pData.x, pData.y);
            }
            rp.activeWeaponSprite.setDepth(rp.depth + 1);
            rp.activeWeaponSprite.setFlipX(pData.flipX);
          } else if (rp.activeWeaponSprite) {
            rp.activeWeaponSprite.destroy();
            rp.activeWeaponSprite = undefined;
          }
        } else {
          // Play fade out
          rp.nameLabel.setVisible(false);
          rp.healthBarBg.setVisible(false);
          rp.healthBarFill.setVisible(false);
          if (rp.activeWeaponSprite) rp.activeWeaponSprite.destroy();
          if (rp.allianceIndicator) rp.allianceIndicator.destroy();
          
          this.tweens.add({
            targets: rp,
            alpha: 0,
            duration: 300,
            onComplete: () => rp.destroy()
          });
        }
      }
    });

    // 4. Player attacked
    socket.on('player_attacked', (data: any) => {
      CombatSystem.drawSlashEffect(this, data.x, data.y, data.targetX, data.targetY);
    });

    // 5. Host sent bot updates (For non-host clients)
    if (socket.id !== this.hostId) {
      socket.on('bots_updated', (botsList: any[]) => {
        botsList.forEach((bData) => {
          const bot = this.bots.find(b => b.getBotId() === bData.id);
          if (bot && bot.active && bot.isAlive()) {
            bot.setPosition(bData.x, bData.y);
            bot.setFlipX(bData.flipX);
            
            // Replicate hp & shields
            if (bData.hp <= 0) {
              bot.die('Rival');
            } else {
              bot.takeDamage(0, ''); // triggers health rendering updates internally
            }
          }
        });
      });
    }

    // 6. Item drops spawned
    socket.on('item_spawned', (itemData: any) => {
      const item = new Item(this, itemData.x, itemData.y, itemData.itemType);
      item.itemId = itemData.itemId;
      this.groundItems.add(item);
    });

    // 7. Item cleaned
    socket.on('item_removed', (itemId: string) => {
      this.groundItems.getChildren().forEach((itemObj: any) => {
        if (itemObj.itemId === itemId) {
          itemObj.destroyItem();
        }
      });
    });

    // 8. Player damaged by server broadcast
    socket.on('player_damaged_network', (data: any) => {
      if (data.targetId === socket.id) {
        this.player.takeDamage(data.amount, data.attackerName);
      } else {
        // Visual text on remote player
        const rp = this.remotePlayers.get(data.targetId);
        if (rp && rp.active) {
          const dmgText = this.add.text(rp.x, rp.y - 32, `-${data.amount}`, {
            fontFamily: 'monospace',
            fontSize: '12px',
            color: '#e53935',
            stroke: '#000',
            strokeThickness: 3
          }).setOrigin(0.5).setDepth(20005);
          
          this.tweens.add({
            targets: dmgText,
            y: rp.y - 60,
            alpha: 0,
            duration: 800,
            onComplete: () => dmgText.destroy()
          });
        }
      }
    });

    // 9. Helper spawned on map
    socket.on('helper_spawned', (data: any) => {
      if (data.ownerId !== socket.id) {
        const dog = new Helper(this, data.x, data.y);
        this.helpers.add(dog);
      }
    });

    // 10. Host changed
    socket.on('host_changed', (newHostId: string) => {
      this.hostId = newHostId;
      if (socket.id === this.hostId) {
        gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
          text: '¡Eres el nuevo Host de la partida! Ahora coordinas la IA.',
          type: 'system',
          timestamp: this.time.now
        });

        // Setup spawner loops
        this.itemSpawnerEvent = this.time.addEvent({
          delay: 12000,
          callback: () => {
            const item = SpawnSystem.spawnScatteredItem(this, this.groundItems, this.mapBuilder.tileGrid);
            if (item) {
              socket.emit('item_spawned', {
                itemId: item.itemId,
                itemType: item.itemType,
                x: item.x,
                y: item.y
              });
            }
          },
          loop: true
        });
      }
    });

    // 11. Alliance proposals from another player
    socket.on('alliance_proposed_network', (data: { proposerId: string; proposerName: string }) => {
      this.showAllianceProposal(data.proposerName, data.proposerId);
    });

    // 12. Alliance response formed
    socket.on('alliance_formed_network', (data: { playerA: string; playerB: string }) => {
      // Mark as allied
      const peerId = data.playerA === socket.id ? data.playerB : data.playerA;
      const rp = this.remotePlayers.get(peerId);
      if (rp) {
        rp.allied = true;
        
        // Show green heart particles/visuals
        const heartText = this.add.text(rp.x, rp.y - 45, '💚 Alianza', {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#81c784',
          stroke: '#000',
          strokeThickness: 2,
          fontStyle: 'bold'
        }).setOrigin(0.5);
        this.tweens.add({
          targets: heartText,
          y: rp.y - 70,
          alpha: 0,
          duration: 1500,
          onComplete: () => heartText.destroy()
        });

        rp.allianceIndicator = this.add.text(rp.x, rp.y - 42, '💚 Aliado', {
          fontFamily: 'monospace',
          fontSize: '9px',
          color: '#81c784',
          stroke: '#000',
          strokeThickness: 2
        }).setOrigin(0.5);
      }

      gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
        text: `¡Alianza establecida entre Pedro y Juan!`,
        type: 'alliance',
        timestamp: this.time.now
      });
    });

    socket.on('alliance_rejected_network', (data: { targetName: string }) => {
      gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
        text: `${data.targetName} rechazó la propuesta de alianza.`,
        type: 'alliance',
        timestamp: this.time.now
      });
    });
  }

  private spawnRemotePlayer(pData: any): void {
    const sprite = this.physics.add.sprite(pData.x, pData.y, 'bot_Pedro') as any; // default bot skin
    sprite.setOrigin(0.5).setDepth(pData.y).setCollideWorldBounds(true);
    
    // Add custom properties
    sprite.nameLabel = this.add.text(pData.x, pData.y - 30, pData.name, {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: '#ffeb3b',
      stroke: '#000000',
      strokeThickness: 3
    }).setOrigin(0.5).setDepth(10000);

    sprite.healthBarBg = this.add.graphics().setDepth(20000);
    sprite.healthBarFill = this.add.graphics().setDepth(20001);
    sprite.isAlive = true;
    sprite.allied = false;

    // Draw initial health
    const bw = 24;
    const bh = 3;
    const bx = pData.x - bw / 2;
    const by = pData.y - 24;
    
    sprite.healthBarBg.fillStyle(0x000000, 0.6);
    sprite.healthBarBg.fillRect(bx, by, bw, bh);
    sprite.healthBarFill.fillStyle(0xe53935, 1);
    sprite.healthBarFill.fillRect(bx, by, bw, bh);

    this.remotePlayers.set(pData.id, sprite);
  }

  private showAllianceProposal(proposerName: string, proposerId: string): void {
    // Lock controls during proposal
    this.controlsLocked = true;
    this.player.setVelocity(0);

    const dialog = document.createElement('div');
    dialog.id = 'alliance-popup';
    dialog.style.cssText = `
      position: absolute;
      top: 50%; left: 50%;
      transform: translate(-50%, -50%);
      background: rgba(26, 26, 26, 0.95);
      border: 3px solid #ffeb3b;
      border-radius: 12px;
      padding: 20px;
      width: 320px;
      text-align: center;
      z-index: 100005;
      font-family: monospace, sans-serif;
      color: #fff;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6);
    `;
    dialog.innerHTML = `
      <h3 style="margin-top:0; color:#ffeb3b; font-size:16px;">PROPUESTA DE ALIANZA</h3>
      <p style="font-size:12px; line-height:1.6;"><b>${proposerName}</b> te propone una alianza temporal de 18 segundos.</p>
      <div style="display:flex; justify-content:space-around; margin-top:20px;">
        <button id="btn-alliance-accept" style="padding:8px 16px; background:#4caf50; border:none; border-radius:6px; color:#fff; font-family:inherit; font-weight:bold; cursor:pointer;">ACEPTAR</button>
        <button id="btn-alliance-reject" style="padding:8px 16px; background:#e53935; border:none; border-radius:6px; color:#fff; font-family:inherit; font-weight:bold; cursor:pointer;">RECHAZAR</button>
      </div>
    `;
    document.body.appendChild(dialog);

    document.getElementById('btn-alliance-accept')!.addEventListener('click', () => {
      this.socket.emit('respond_alliance_network', { proposerId, accepted: true });
      dialog.remove();
      this.controlsLocked = false;
    });

    document.getElementById('btn-alliance-reject')!.addEventListener('click', () => {
      this.socket.emit('respond_alliance_network', { proposerId, accepted: false });
      dialog.remove();
      this.controlsLocked = false;
    });
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    const width = gameSize.width;
    const height = gameSize.height;

    const baseWidth = 800;
    const baseHeight = 600;
    const zoomX = width / baseWidth;
    const zoomY = height / baseHeight;
    const zoom = Phaser.Math.Clamp(Math.min(zoomX, zoomY), 0.6, 2.0);
    this.cameras.main.setZoom(zoom);

    this.inputSystem.handleResize(height);
    this.minimapSystem.handleResize(width);
  }

  public triggerGameOver(isWin: boolean, reason: string): void {
    if (this.isGameOver) return;
    this.isGameOver = true;
    
    if (this.itemSpawnerEvent) this.itemSpawnerEvent.destroy();

    this.controlsLocked = true;
    if (this.player.active) this.player.setVelocity(0);
    this.bots.forEach(b => {
      if (b.active) b.setVelocity(0);
    });

    gameEvents.off(GAME_EVENTS.GAME_LOST);
    this.scene.stop('HUDScene');

    // Fade out and transition scene
    this.cameras.main.fadeOut(1500, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('GameOverScene', {
        result: isWin ? 'win' : 'lose',
        reason: reason,
        isMultiplayer: this.isMultiplayer,
        socket: this.socket
      });
    });
  }

  shutdown(): void {
    this.scene.stop('HUDScene');
    this.scale.off('resize', this.handleResize, this);
    this.inputSystem.destroy();
    this.minimapSystem.destroy();

    // Clear network listeners
    if (this.socket) {
      this.socket.off('player_joined');
      this.socket.off('player_left');
      this.socket.off('player_updated');
      this.socket.off('player_attacked');
      this.socket.off('bots_updated');
      this.socket.off('item_spawned');
      this.socket.off('item_removed');
      this.socket.off('player_damaged_network');
      this.socket.off('helper_spawned');
      this.socket.off('host_changed');
      this.socket.off('alliance_proposed_network');
      this.socket.off('alliance_formed_network');
      this.socket.off('alliance_rejected_network');
    }
  }
}
export default GameScene;
