import { WORLD_WIDTH, WORLD_HEIGHT, TILE_SIZE } from '../game/constants';

export interface ObstacleData {
  x: number;
  y: number;
  type: 'tree' | 'rock' | 'box' | 'sign' | 'flower';
}

export class MapBuilder {
  public cols: number;
  public rows: number;
  public tileGrid: number[][]; // 0: Grass, 1: Dirt, 2: Water
  public obstacles: ObstacleData[] = [];

  constructor() {
    this.cols = Math.ceil(WORLD_WIDTH / TILE_SIZE);
    this.rows = Math.ceil(WORLD_HEIGHT / TILE_SIZE);
    this.tileGrid = [];
    this.generateMap();
  }

  private generateMap(): void {
    // 1. Initialize grid with Grass (0)
    for (let r = 0; r < this.rows; r++) {
      this.tileGrid[r] = [];
      for (let c = 0; c < this.cols; c++) {
        this.tileGrid[r][c] = 0; // default grass
      }
    }

    // 2. Lake/River in bottom-left corner
    // We will carve a circular or diagonal lake
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        // Distance to bottom-left corner (0, rows)
        const distToBL = Math.sqrt(c * c + (this.rows - r) * (this.rows - r));
        if (distToBL < 16) {
          this.tileGrid[r][c] = 2; // Water
        }
      }
    }

    // 3. Center clearing: Earth/Dirt (1)
    const centerCol = Math.floor(this.cols / 2);
    const centerRow = Math.floor(this.rows / 2);
    const clearingRadius = 8; // in tiles
    
    for (let r = centerRow - clearingRadius; r <= centerRow + clearingRadius; r++) {
      for (let c = centerCol - clearingRadius; c <= centerCol + clearingRadius; c++) {
        if (r >= 0 && r < this.rows && c >= 0 && c < this.cols) {
          // Circular layout
          const dx = c - centerCol;
          const dy = r - centerRow;
          if (Math.sqrt(dx * dx + dy * dy) <= clearingRadius) {
            this.tileGrid[r][c] = 1; // Dirt
          }
        }
      }
    }

    // 4. Dirt Path from Center to Top-Left and Bottom-Right
    // Path 1: Center to (0,0)
    this.carvePath(centerCol, centerRow, 2, 2);
    // Path 2: Center to (cols, rows)
    this.carvePath(centerCol, centerRow, this.cols - 3, this.rows - 3);

    // 5. Place Obstacles
    // Forest on top-right (col > cols*0.7, row < rows*0.4)
    for (let r = 2; r < Math.floor(this.rows * 0.4); r++) {
      for (let c = Math.floor(this.cols * 0.7); c < this.cols - 2; c++) {
        if (this.tileGrid[r][c] === 0 && Math.random() < 0.35) {
          this.obstacles.push({
            x: c * TILE_SIZE + TILE_SIZE / 2,
            y: r * TILE_SIZE + TILE_SIZE / 2,
            type: 'tree'
          });
        }
      }
    }

    // Scatter other obstacles across grass tiles
    for (let r = 2; r < this.rows - 2; r++) {
      for (let c = 2; c < this.cols - 2; c++) {
        // Skip forest zone (already processed) and center clearing
        const isForest = c > this.cols * 0.7 && r < this.rows * 0.4;
        const isCenter = Math.abs(c - centerCol) < 10 && Math.abs(r - centerRow) < 10;
        
        if (isForest || isCenter || this.tileGrid[r][c] === 2) continue;

        const rand = Math.random();
        const tx = c * TILE_SIZE + TILE_SIZE / 2;
        const ty = r * TILE_SIZE + TILE_SIZE / 2;

        if (this.tileGrid[r][c] === 0) {
          // Grass tile obstacles
          if (rand < 0.04) {
            this.obstacles.push({ x: tx, y: ty, type: 'tree' });
          } else if (rand < 0.07) {
            this.obstacles.push({ x: tx, y: ty, type: 'rock' });
          } else if (rand < 0.10) {
            this.obstacles.push({ x: tx, y: ty, type: 'flower' });
          }
        } else if (this.tileGrid[r][c] === 1) {
          // Path/Dirt clearing obstacles
          if (rand < 0.02) {
            this.obstacles.push({ x: tx, y: ty, type: 'box' });
          } else if (rand < 0.035) {
            this.obstacles.push({ x: tx, y: ty, type: 'sign' });
          }
        }
      }
    }
  }

  // Draw path with dirt tiles from start to end (Bresenham-like simple step)
  private carvePath(x1: number, y1: number, x2: number, y2: number): void {
    let curX = x1;
    let curY = y1;

    while (curX !== x2 || curY !== y2) {
      if (curX < x2) curX++;
      else if (curX > x2) curX--;

      if (curY < y2) curY++;
      else if (curY > y2) curY--;

      // Set path tile to dirt, including neighboring tiles for width
      for (let offset = -1; offset <= 1; offset++) {
        const py = curY + offset;
        const px = curX;
        if (py >= 0 && py < this.rows && px >= 0 && px < this.cols) {
          if (this.tileGrid[py][px] !== 2) {
            this.tileGrid[py][px] = 1; // Dirt path
          }
        }
      }
    }
  }
}
export default MapBuilder;
