import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { Bot } from '../entities/Bot';
import { Item } from '../entities/Item';
import { WORLD_WIDTH, WORLD_HEIGHT, BOTS_CONFIG } from '../game/constants';

export class SpawnSystem {
  // Spawn player near center
  public static spawnPlayer(scene: Phaser.Scene): Player {
    const cx = WORLD_WIDTH / 2;
    const cy = WORLD_HEIGHT / 2;
    // Offset player slightly from absolute center
    const px = cx + Phaser.Math.Between(-100, 100);
    const py = cy + Phaser.Math.Between(-100, 100);
    
    return new Player(scene, px, py);
  }

  // Spawn bots in circular distribution around center
  public static spawnBots(scene: Phaser.Scene): Bot[] {
    const cx = WORLD_WIDTH / 2;
    const cy = WORLD_HEIGHT / 2;
    const spawnRadius = 250; // Bots start outside item spawn zone
    const botsList: Bot[] = [];

    BOTS_CONFIG.forEach((botConf, index) => {
      // Angular spacing
      const angle = (index / BOTS_CONFIG.length) * Math.PI * 2;
      const bx = cx + Math.cos(angle) * spawnRadius + Phaser.Math.Between(-20, 20);
      const by = cy + Math.sin(angle) * spawnRadius + Phaser.Math.Between(-20, 20);

      const bot = new Bot(scene, bx, by, botConf);
      botsList.push(bot);
    });

    return botsList;
  }

  // Spawn initial weapons and items in center
  public static spawnInitialItems(scene: Phaser.Scene, group: Phaser.Physics.Arcade.Group): void {
    const cx = WORLD_WIDTH / 2;
    const cy = WORLD_HEIGHT / 2;

    // Fixed spawn coordinates for specific weapons to guarantee availability
    const itemsToSpawn: { type: any; ox: number; oy: number }[] = [
      { type: 'bat', ox: -60, oy: -60 },
      { type: 'axe', ox: 60, oy: -60 },
      { type: 'slingshot', ox: -60, oy: 60 },
      { type: 'pistol', ox: 60, oy: 60 },
      
      // Heals/Shields
      { type: 'medkit', ox: -100, oy: 0 },
      { type: 'medkit', ox: 100, oy: 0 },
      { type: 'crate', ox: 0, oy: -100 },
      { type: 'crate', ox: 0, oy: 100 },
    ];

    itemsToSpawn.forEach((spawn) => {
      const item = new Item(scene, cx + spawn.ox, cy + spawn.oy, spawn.type);
      group.add(item);
    });

    // Add 4 additional items scattered randomly in the central zone
    const types: any[] = ['medkit', 'crate', 'bat', 'axe', 'slingshot', 'pistol'];
    for (let i = 0; i < 6; i++) {
      const rx = cx + Phaser.Math.Between(-200, 200);
      const ry = cy + Phaser.Math.Between(-200, 200);
      const randomType = types[Math.floor(Math.random() * types.length)];
      
      const item = new Item(scene, rx, ry, randomType);
      group.add(item);
    }
  }

  // Spawns items randomly across the map (excluding water) during the game loop
  public static spawnScatteredItem(scene: Phaser.Scene, group: Phaser.Physics.Arcade.Group, tileGrid: number[][]): void {
    const types: any[] = ['medkit', 'crate', 'bat', 'axe', 'slingshot', 'pistol'];
    const itemType = types[Math.floor(Math.random() * types.length)];

    const cols = tileGrid[0].length;
    const rows = tileGrid.length;

    let spawned = false;
    let attempts = 0;

    while (!spawned && attempts < 30) {
      attempts++;
      const c = Phaser.Math.Between(2, cols - 3);
      const r = Phaser.Math.Between(2, rows - 3);

      if (tileGrid[r][c] !== 2) { // Not water
        const x = c * 32 + 16;
        const y = r * 32 + 16;
        const item = new Item(scene, x, y, itemType);
        group.add(item);
        spawned = true;
      }
    }
  }
}
export default SpawnSystem;
