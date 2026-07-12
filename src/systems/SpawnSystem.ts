import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { Bot } from '../entities/Bot';
import { Item } from '../entities/Item';
import { WORLD_WIDTH, WORLD_HEIGHT, BOTS_CONFIG } from '../game/constants';
export class SpawnSystem {
  // Get equidistant circular positions around center
  public static getCircularPositions(count: number, radius: number = 300): { x: number; y: number }[] {
    const cx = WORLD_WIDTH / 2;
    const cy = WORLD_HEIGHT / 2;
    const positions: { x: number; y: number }[] = [];
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      positions.push({
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius
      });
    }
    return positions;
  }

  // Spawn player at specific safe position
  public static spawnPlayer(scene: Phaser.Scene, x: number, y: number): Player {
    return new Player(scene, x, y);
  }


  // Spawn bots in specific safe positions
  public static spawnBots(scene: Phaser.Scene, positions: { x: number; y: number }[]): Bot[] {
    const botsList: Bot[] = [];
    const difficulty = localStorage.getItem('game_difficulty') || 'normal';

    BOTS_CONFIG.forEach((botConf, index) => {
      const pos = positions[index] || { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 };

      let isJuggernaut = false;
      if (difficulty === 'hard') {
        isJuggernaut = Math.random() < 0.10;
      } else if (difficulty === 'normal') {
        isJuggernaut = Math.random() < 0.01;
      } else {
        isJuggernaut = false;
      }

      let chosenPersonality: any = 'normal';
      if (isJuggernaut) {
        chosenPersonality = 'juggernaut';
      } else {
        const personalities: any[] = ['intrepido', 'timido', 'normal', 'amiguero'];
        chosenPersonality = personalities[Math.floor(Math.random() * personalities.length)];
      }

      const bot = new Bot(scene, pos.x, pos.y, {
        ...botConf,
        personality: chosenPersonality
      });
      botsList.push(bot);
    });
    return botsList;
  }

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

  public static spawnScatteredItem(scene: Phaser.Scene, group: Phaser.Physics.Arcade.Group, tileGrid: number[][]): Item | null {
    const types: any[] = ['medkit', 'crate', 'bat', 'axe', 'slingshot', 'pistol'];
    const itemType = types[Math.floor(Math.random() * types.length)];

    const cols = tileGrid[0].length;
    const rows = tileGrid.length;

    let attempts = 0;

    while (attempts < 30) {
      attempts++;
      const c = Phaser.Math.Between(2, cols - 3);
      const r = Phaser.Math.Between(2, rows - 3);

      if (tileGrid[r][c] !== 2) { // Not water
        const x = c * 32 + 16;
        const y = r * 32 + 16;
        const item = new Item(scene, x, y, itemType);
        group.add(item);
        return item;
      }
    }
    return null;
  }
}
export default SpawnSystem;
