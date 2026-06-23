import Phaser from 'phaser';
import { MapBuilder } from './MapBuilder';
import { TILE_SIZE, WORLD_WIDTH, WORLD_HEIGHT } from '../game/constants';

export class TilePainter {
  private scene: Phaser.Scene;
  private mapBuilder: MapBuilder;

  constructor(scene: Phaser.Scene, mapBuilder: MapBuilder) {
    this.scene = scene;
    this.mapBuilder = mapBuilder;
  }

  // Paint the terrain using a RenderTexture for high performance (1 draw call)
  public paintTerrain(): void {
    const { cols, rows, tileGrid } = this.mapBuilder;
    
    // Create a RenderTexture covering the entire world bounds
    const rt = this.scene.add.renderTexture(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    rt.setOrigin(0, 0);
    rt.setDepth(-10); // Ensure it renders behind all entities

    // Draw all tiles to the RenderTexture
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tileType = tileGrid[r][c];
        let key = 'grass';
        if (tileType === 1) key = 'dirt';
        else if (tileType === 2) key = 'water';

        rt.draw(key, c * TILE_SIZE, r * TILE_SIZE);
      }
    }

    // Freeze render texture so it doesn't clear or redraw
    rt.saveTexture('painted_world_map');
  }

  // Paint obstacles (trees, rocks, boxes, signs, flowers)
  // Water tiles also need invisible colliders or we can handle water blocking directly
  public paintObstacles(
    obstacleGroup: Phaser.Physics.Arcade.StaticGroup,
    waterGroup: Phaser.Physics.Arcade.StaticGroup
  ): void {
    const { obstacles, cols, rows, tileGrid } = this.mapBuilder;

    // 1. Add static physics bodies for obstacles
    obstacles.forEach((obs) => {
      // Tree collision box should only cover trunk (bottom of tree)
      if (obs.type === 'tree') {
        const tree = obstacleGroup.create(obs.x, obs.y, 'tree');
        tree.setOrigin(0.5, 0.75); // Pivot at trunk
        tree.body.setSize(16, 12); // Collision size matching trunk
        tree.body.setOffset(16, 42); // Offset to trunk
        tree.setDepth(obs.y); // Dynamic depth sorting
      } 
      else if (obs.type === 'rock') {
        const rock = obstacleGroup.create(obs.x, obs.y, 'rock');
        rock.body.setSize(24, 16);
        rock.body.setOffset(4, 10);
        rock.setDepth(obs.y);
      } 
      else if (obs.type === 'box') {
        const box = obstacleGroup.create(obs.x, obs.y, 'box');
        box.body.setSize(28, 28);
        box.body.setOffset(2, 2);
        box.setDepth(obs.y);
      }
      else if (obs.type === 'sign') {
        const sign = obstacleGroup.create(obs.x, obs.y, 'sign');
        sign.body.setSize(20, 8);
        sign.body.setOffset(6, 20); // collide on pole
        sign.setDepth(obs.y);
      }
      else if (obs.type === 'flower') {
        // Flowers have no collisions, just decorate
        const flower = this.scene.add.image(obs.x, obs.y, 'flower');
        flower.setDepth(obs.y);
      }
    });

    // 2. Add static bodies for water tiles
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (tileGrid[r][c] === 2) {
          // Water tile. Spawn a static body for collision
          const wx = c * TILE_SIZE + TILE_SIZE / 2;
          const wy = r * TILE_SIZE + TILE_SIZE / 2;
          // Spawn invisible sprite for physics boundary
          const waterBlock = waterGroup.create(wx, wy, undefined);
          waterBlock.setSize(TILE_SIZE, TILE_SIZE);
          waterBlock.setVisible(false); // Invisible collider
        }
      }
    }
  }
}
export default TilePainter;
