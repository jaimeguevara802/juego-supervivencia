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
import { HUDSystem } from '../systems/HUDSystem';
import { MinimapSystem } from '../systems/MinimapSystem';
import { InventorySystem } from '../systems/InventorySystem';
import { AllianceSystem } from '../systems/AllianceSystem';
import { GAME_EVENTS, WORLD_WIDTH, WORLD_HEIGHT } from '../game/constants';
import { gameEvents } from '../game/events';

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
  private hudSystem!: HUDSystem;
  private minimapSystem!: MinimapSystem;
  
  // States
  private controlsLocked: boolean = true;
  private isGameOver: boolean = false;
  private itemSpawnerEvent!: Phaser.Time.TimerEvent;

  constructor() {
    super('GameScene');
  }

  init(): void {
    this.bots = [];
    this.controlsLocked = true;
    this.isGameOver = false;
  }
  create(): void {
    const width = this.cameras.main.width;

    // 1. Build map grid data
    this.mapBuilder = new MapBuilder();
    this.tilePainter = new TilePainter(this, this.mapBuilder);

    // 2. Render terrain onto single background RenderTexture
    this.tilePainter.paintTerrain();

    // 3. Create physics static groups for obstacles
    this.obstacles = this.physics.add.staticGroup();
    this.water = this.physics.add.staticGroup();
    this.tilePainter.paintObstacles(this.obstacles, this.water);

    // 4. Create items group & spawn initial items in center dirt clearing
    this.groundItems = this.physics.add.group();
    SpawnSystem.spawnInitialItems(this, this.groundItems);

    // 5. Spawn characters
    this.player = SpawnSystem.spawnPlayer(this);
    
    const botsList = SpawnSystem.spawnBots(this);
    const botsGroup = this.physics.add.group();
    botsList.forEach((bot) => {
      this.bots.push(bot);
      botsGroup.add(bot);
    });

    // 6. Spawn Helper group (Firulais)
    this.helpers = this.physics.add.group();

    // 7. Register physics and overlap rules
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    CollisionBuilder.setup(this, this.player, botsGroup, this.helpers, this.obstacles, this.water);
    
    // Inventory pickup callbacks
    InventorySystem.setupCollisions(this, this.player, botsGroup, this.groundItems);

    // 8. Camera follow bounds
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    // Dynamic Zoom matching device screen widths
    const zoom = width < 800 ? 1.0 : 1.25;
    this.cameras.main.setZoom(zoom);

    // 9. Input & UI overlays
    this.inputSystem = new InputSystem(this);
    this.hudSystem = new HUDSystem(this, this.player);
    this.minimapSystem = new MinimapSystem(this);
    
    // Build minimap radar ignoring UI layers
    this.minimapSystem.setup(this.player, this.hudSystem.getUIElements());

    // 10. Play intro countdown overlay
    this.hudSystem.startOverlay.startCountdown(() => {
      this.controlsLocked = false;
      
      // Start periodic item scatter drops (every 12 seconds)
      this.itemSpawnerEvent = this.time.addEvent({
        delay: 12000,
        callback: () => SpawnSystem.spawnScatteredItem(this, this.groundItems, this.mapBuilder.tileGrid),
        loop: true
      });
    });

    // 11. Listen for resizing
    this.scale.on('resize', this.handleResize, this);

    // 12. Register death/defeat hooks
    gameEvents.once(GAME_EVENTS.GAME_LOST, (data: { reason: string }) => {
      this.triggerGameOver(false, data.reason);
    });

    // Clean initial game logs console
    gameEvents.emit(GAME_EVENTS.LOG_ADDED, {
      text: '¡Comienza la partida! Corre por las armas.',
      type: 'system',
      timestamp: this.time.now
    });
  }

  update(time: number, _delta: number): void {
    if (this.isGameOver) return;

    // 1. Move Player if not locked
    if (this.controlsLocked) {
      if (this.player.active) this.player.setVelocity(0);
      this.bots.forEach((b) => {
        if (b.active) b.setVelocity(0);
      });
      
      const aliveBots = this.bots.filter(b => b.isAlive()).length;
      const isPlayerAlive = this.player.isAlive();
      const totalAlive = aliveBots + (isPlayerAlive ? 1 : 0);
      this.hudSystem.update(time, totalAlive);
      return;
    }

    if (this.player.isAlive()) {
      const vector = this.inputSystem.getMovementVector();
      const speed = this.player.getCurrentSpeed(time);
      this.player.setVelocity(vector.x * speed, vector.y * speed);

      // Attack Space check
      if (this.inputSystem.isStrikeJustPressed()) {
        CombatSystem.performPlayerAttack(this, this.player, this.bots, time);
      }

      // Skill E check
      if (this.inputSystem.isSkillJustPressed()) {
        if (this.player.skillCooldown.isReady(time)) {
          const skills: ('sprint' | 'shield' | 'push')[] = ['sprint', 'shield', 'push'];
          const chosen = skills[Math.floor(Math.random() * skills.length)];
          this.player.useSkill(time, chosen);
        }
      }

      // Helper Q check
      if (this.inputSystem.isHelperJustPressed()) {
        if (this.player.helperCooldown.isReady(time)) {
          this.player.helperCooldown.trigger(time);
          this.spawnHelper();
        }
      }

      // Alliance F check
      if (this.inputSystem.isAllianceJustPressed()) {
        AllianceSystem.proposeAlliance(this, this.player, this.bots, time);
      }
    }

    // 2. Update Bots AI
    BotAISystem.update(this, this.bots, this.player, this.groundItems.getChildren() as Item[], time);

    // 3. Update active helpers (Firulais tracking)
    this.helpers.getChildren().forEach((helperObj) => {
      const helper = helperObj as Helper;
      helper.updateHelper(time, this.bots);
    });

    // 4. Calculate alive players list
    const aliveBots = this.bots.filter(b => b.isAlive()).length;
    const isPlayerAlive = this.player.isAlive();
    const totalAlive = aliveBots + (isPlayerAlive ? 1 : 0);

    // 5. Update HUD variables
    this.hudSystem.update(time, totalAlive);

    // 6. Check Win/Victory Condition
    if (aliveBots === 0 && isPlayerAlive && !this.controlsLocked) {
      this.triggerGameOver(true, 'Sobreviviste a todos los bots.');
    }
  }

  // Summon helper method
  public spawnHelper(): void {
    const rx = this.player.x + Phaser.Math.Between(-20, 20);
    const ry = this.player.y + Phaser.Math.Between(-20, 20);
    const dog = new Helper(this, rx, ry);
    this.helpers.add(dog);
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    const width = gameSize.width;
    const height = gameSize.height;

    const zoom = width < 800 ? 1.0 : 1.25;
    this.cameras.main.setZoom(zoom);

    this.inputSystem.handleResize(height);
    this.hudSystem.handleResize(width, height);
    this.minimapSystem.handleResize(width);
  }

  // Handle game end paths
  private triggerGameOver(isWin: boolean, reason: string): void {
    if (this.isGameOver) return;
    this.isGameOver = true;
    
    // Stop timers and periodic events
    if (this.itemSpawnerEvent) this.itemSpawnerEvent.destroy();

    // Lock movement
    this.controlsLocked = true;
    if (this.player.active) this.player.setVelocity(0);
    this.bots.forEach(b => {
      if (b.active) b.setVelocity(0);
    });

    // Clean event emitters
    gameEvents.off(GAME_EVENTS.GAME_LOST);

    // Fade out and transition scene
    this.cameras.main.fadeOut(1500, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('GameOverScene', {
        result: isWin ? 'win' : 'lose',
        reason: reason
      });
    });
  }

  shutdown(): void {
    this.scale.off('resize', this.handleResize, this);
    this.inputSystem.destroy();
    this.hudSystem.destroy();
    this.minimapSystem.destroy();
  }
}
export default GameScene;
