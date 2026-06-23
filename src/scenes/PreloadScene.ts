import Phaser from 'phaser';
import { BOTS_CONFIG } from '../game/constants';

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene');
  }

  preload(): void {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;
    
    const loadingText = this.make.text({
      x: width / 2,
      y: height / 2 - 50,
      text: 'Generando gráficos GBA RPG...',
      style: {
        font: '16px monospace',
        color: '#ffffff'
      }
    }).setOrigin(0.5);

    const progressBar = this.add.graphics();
    const progressBox = this.add.graphics();
    progressBox.fillStyle(0x222222, 0.8);
    progressBox.fillRect(width / 2 - 160, height / 2, 320, 30);

    // Generate GBA retro assets
    this.generateGBAAssets();

    let progress = 0;
    const timer = this.time.addEvent({
      delay: 30,
      callback: () => {
        progress += 0.1;
        progressBar.clear();
        progressBar.fillStyle(0x4caf50, 1);
        progressBar.fillRect(width / 2 - 150, height / 2 + 5, 300 * Math.min(progress, 1), 20);
        
        if (progress >= 1.0) {
          timer.destroy();
          loadingText.destroy();
          progressBar.destroy();
          progressBox.destroy();
          this.scene.start('MenuScene');
        }
      },
      loop: true
    });
  }

  private generateGBAAssets(): void {
    // 1. Grass Tile (32x32) - GBA Zelda Link to the Past style
    this.createTexture('grass', 32, 32, (ctx) => {
      // Base vibrant grass green
      ctx.fillStyle = '#55b63f';
      ctx.fillRect(0, 0, 32, 32);
      
      // Grass blades details
      ctx.fillStyle = '#3f932a';
      // Draw clusters of GBA style twin grass points
      const blades = [
        { x: 4, y: 6 }, { x: 20, y: 4 }, { x: 12, y: 16 },
        { x: 26, y: 18 }, { x: 6, y: 24 }, { x: 18, y: 26 }
      ];
      blades.forEach((b) => {
        // Draw GBA classic V-shape blades
        ctx.fillRect(b.x, b.y, 2, 4);
        ctx.fillRect(b.x - 2, b.y + 2, 2, 2);
        ctx.fillRect(b.x + 2, b.y + 2, 2, 2);
      });

      // Highlight blades
      ctx.fillStyle = '#7cd862';
      ctx.fillRect(8, 2, 2, 2);
      ctx.fillRect(24, 12, 2, 2);
      ctx.fillRect(14, 22, 2, 2);
    });

    // 2. Paved Checkerboard Pathway (32x32) - Zelda style
    this.createTexture('dirt', 32, 32, (ctx) => {
      // Base light paved grey/tan
      ctx.fillStyle = '#e8e6e1';
      ctx.fillRect(0, 0, 32, 32);

      // Checkerboard stones
      ctx.fillStyle = '#dcdad3';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillRect(16, 16, 16, 16);

      // Stone border grid lines (GBA dark gray outline)
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#a4a29a';
      ctx.strokeRect(0, 0, 32, 32);
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(16, 32);
      ctx.moveTo(0, 16);
      ctx.lineTo(32, 16);
      ctx.stroke();

      // Little stone textures
      ctx.fillStyle = '#c0beb6';
      ctx.fillRect(4, 4, 2, 2);
      ctx.fillRect(20, 20, 2, 2);
    });

    // 3. Water Tile (32x32)
    this.createTexture('water', 32, 32, (ctx) => {
      // Dark deep blue base
      ctx.fillStyle = '#2d5ea5';
      ctx.fillRect(0, 0, 32, 32);
      
      // Sea waves (GBA light wave outlines)
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#4e8bd5';
      
      // Wave 1
      ctx.beginPath();
      ctx.moveTo(2, 8);
      ctx.quadraticCurveTo(8, 5, 14, 8);
      ctx.stroke();

      // Wave 2
      ctx.beginPath();
      ctx.moveTo(18, 16);
      ctx.quadraticCurveTo(24, 13, 30, 16);
      ctx.stroke();

      // Wave 3
      ctx.beginPath();
      ctx.moveTo(6, 24);
      ctx.quadraticCurveTo(12, 21, 22, 24);
      ctx.stroke();

      // White crest highlights
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(8, 7, 2, 1);
      ctx.fillRect(24, 15, 2, 1);
      ctx.fillRect(14, 23, 2, 1);
    });

    // 4. GBA Tree Obstacle (48x64) - Round shape with outline and shadows
    this.createTexture('tree', 48, 64, (ctx) => {
      // Floor Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(24, 56, 14, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Trunk (wood shade)
      ctx.fillStyle = '#7a5135';
      ctx.fillRect(20, 36, 8, 22);
      // Trunk outline
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#000000';
      ctx.strokeRect(20, 36, 8, 22);
      
      // Trunk highlights
      ctx.fillStyle = '#a27656';
      ctx.fillRect(21, 37, 2, 20);

      // Leaves Circles (GBA Zelda style layered spheres with outline)
      const drawLeafCircle = (cx: number, cy: number, r: number, color: string) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#000000';
        ctx.stroke();
      };

      // 1. Dark bottom shadow leaves layer
      drawLeafCircle(14, 28, 14, '#175124');
      drawLeafCircle(34, 28, 14, '#175124');
      drawLeafCircle(24, 20, 20, '#175124');

      // 2. Medium green layered leaves
      drawLeafCircle(14, 26, 12, '#2e7d32');
      drawLeafCircle(34, 26, 12, '#2e7d32');
      drawLeafCircle(24, 18, 17, '#2e7d32');

      // 3. Light green top highlights
      drawLeafCircle(22, 14, 12, '#55b63f');
      drawLeafCircle(14, 22, 8, '#55b63f');
      drawLeafCircle(30, 22, 8, '#55b63f');
      
      // Topmost bright crest
      ctx.fillStyle = '#94e86a';
      ctx.beginPath();
      ctx.arc(20, 10, 5, 0, Math.PI * 2);
      ctx.fill();
    });

    // 5. GBA Rock (32x32)
    this.createTexture('rock', 32, 32, (ctx) => {
      // Floor shadow
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(16, 22, 13, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rock body with bold outline
      ctx.fillStyle = '#7a7d84';
      ctx.beginPath();
      ctx.arc(16, 16, 11, 0, Math.PI * 2);
      ctx.fill();
      
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#000000';
      ctx.stroke();

      // Rock facets/shading
      ctx.fillStyle = '#b1b4bc';
      ctx.beginPath();
      ctx.arc(13, 13, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(10, 10, 4, 3);
      ctx.fillRect(8, 13, 2, 2);
    });

    // 6. GBA Crate (32x32)
    this.createTexture('box', 32, 32, (ctx) => {
      // Crate wood base
      ctx.fillStyle = '#a67246';
      ctx.fillRect(2, 2, 28, 28);
      
      // Wood grains
      ctx.fillStyle = '#7a5135';
      ctx.fillRect(4, 4, 24, 24);

      // Crate diagonals and borders (bold black outline)
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#000000';
      ctx.strokeRect(2, 2, 28, 28);
      
      ctx.beginPath();
      ctx.moveTo(3, 3);
      ctx.lineTo(29, 29);
      ctx.moveTo(29, 3);
      ctx.lineTo(3, 29);
      ctx.stroke();

      // Metallic corner rivets
      ctx.fillStyle = '#dcdde1';
      ctx.fillRect(4, 4, 3, 3);
      ctx.fillRect(25, 4, 3, 3);
      ctx.fillRect(4, 25, 3, 3);
      ctx.fillRect(25, 25, 3, 3);
      
      ctx.fillStyle = '#000000';
      ctx.fillRect(5, 5, 1, 1);
      ctx.fillRect(26, 5, 1, 1);
      ctx.fillRect(5, 26, 1, 1);
      ctx.fillRect(26, 26, 1, 1);
    });

    // 7. GBA Flower (16x16)
    this.createTexture('flower', 16, 16, (ctx) => {
      // Stem
      ctx.fillStyle = '#175124';
      ctx.fillRect(7, 8, 2, 8);
      
      // Petals with outline
      ctx.fillStyle = '#fc5c65'; // Bright red
      ctx.fillRect(5, 4, 6, 2);
      ctx.fillRect(7, 2, 2, 6);
      
      ctx.fillStyle = '#fed330'; // Yellow center
      ctx.fillRect(7, 4, 2, 2);
      
      // Outline petals
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#000000';
      ctx.strokeRect(5, 4, 6, 2);
      ctx.strokeRect(7, 2, 2, 6);
    });

    // 8. GBA Wooden Sign (32x32)
    this.createTexture('sign', 32, 32, (ctx) => {
      // Pole
      ctx.fillStyle = '#5d4037';
      ctx.fillRect(14, 16, 4, 16);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#000000';
      ctx.strokeRect(14, 16, 4, 16);

      // Sign Board
      ctx.fillStyle = '#b07d62';
      ctx.fillRect(4, 4, 24, 12);
      ctx.strokeRect(4, 4, 24, 12);
      
      // Wood highlights
      ctx.fillStyle = '#d7a18c';
      ctx.fillRect(5, 5, 22, 2);
    });

    // 9. Character Chibi Template (32x32) - GBA bold outline style
    const drawChibiGBA = (ctx: CanvasRenderingContext2D, shirtColor: string, hairColor: string, isProfe: boolean = false) => {
      // 1. Translucent Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(16, 27, 9, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Helper outline stroke function
      const strokeOutline = () => {
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = '#000000';
        ctx.stroke();
      };

      // 2. Pants & Boots
      ctx.fillStyle = '#2f3640'; // dark blue/gray trousers
      ctx.fillRect(11, 22, 10, 4);
      ctx.fillStyle = '#775232'; // boots
      ctx.fillRect(10, 25, 4, 3);
      ctx.fillRect(18, 25, 4, 3);
      
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#000000';
      ctx.strokeRect(11, 22, 10, 4);
      ctx.strokeRect(10, 25, 4, 3);
      ctx.strokeRect(18, 25, 4, 3);

      // 3. Body/Shirt & Hands
      ctx.fillStyle = shirtColor;
      ctx.fillRect(10, 15, 12, 8);
      ctx.strokeRect(10, 15, 12, 8);

      ctx.fillStyle = '#ffcc80'; // skin tone hands
      ctx.fillRect(7, 17, 3, 3);
      ctx.fillRect(22, 17, 3, 3);
      ctx.strokeRect(7, 17, 3, 3);
      ctx.strokeRect(22, 17, 3, 3);

      // 4. Head
      ctx.fillStyle = '#ffcc80'; // skin tone face
      ctx.beginPath();
      ctx.arc(16, 10, 6.5, 0, Math.PI * 2);
      ctx.fill();
      strokeOutline();

      // Eyes (bold retro beads)
      ctx.fillStyle = '#000000';
      ctx.fillRect(13, 9, 2, 2);
      ctx.fillRect(17, 9, 2, 2);

      // Profe Glasses
      if (isProfe) {
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(11, 8, 4, 3);
        ctx.strokeRect(17, 8, 4, 3);
        ctx.beginPath();
        ctx.moveTo(15, 9);
        ctx.lineTo(17, 9);
        ctx.stroke();
      }

      // 5. Hair (layered on top)
      ctx.fillStyle = hairColor;
      ctx.fillRect(9, 3, 14, 4);
      ctx.fillRect(9, 7, 3, 4);
      ctx.fillRect(20, 7, 3, 4);

      ctx.strokeRect(9, 3, 14, 4);
      ctx.strokeRect(9, 7, 3, 4);
      ctx.strokeRect(20, 7, 3, 4);
    };

    // Create player texture (Brown hair, Green shirt)
    this.createTexture('player', 32, 32, (ctx) => {
      drawChibiGBA(ctx, '#4cd137', '#775232'); // GBA Green shirt, brown hair
    });

    // Create bot textures based on configurations
    BOTS_CONFIG.forEach((bot) => {
      let hairColor = '#2f3640'; // Black hair
      let shirtColor = '#' + bot.colorHex.toString(16).padStart(6, '0');
      let isProfe = bot.name === 'El Profe';

      if (bot.name === 'Jenny') hairColor = '#ff9ff3'; // pink
      if (bot.name === 'Sandra') hairColor = '#fecb3e'; // blonde
      if (bot.name === 'La Vecina') hairColor = '#dcdde1'; // grey/white hair

      this.createTexture(`bot_${bot.name.replace(/\s+/g, '_')}`, 32, 32, (ctx) => {
        drawChibiGBA(ctx, shirtColor, hairColor, isProfe);
      });
    });

    // 10. Firulais Mascot (Brown dog, GBA bold outlines)
    this.createTexture('firulais', 32, 32, (ctx) => {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(16, 26, 8, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dog body (light brown)
      ctx.fillStyle = '#c77d54';
      ctx.fillRect(8, 14, 14, 8);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#000000';
      ctx.strokeRect(8, 14, 14, 8);

      // Legs
      ctx.fillStyle = '#a55b30';
      ctx.fillRect(9, 22, 2, 4);
      ctx.fillRect(13, 22, 2, 4);
      ctx.fillRect(17, 22, 2, 4);
      ctx.fillRect(20, 22, 2, 4);
      
      ctx.strokeRect(9, 22, 2, 4);
      ctx.strokeRect(13, 22, 2, 4);
      ctx.strokeRect(17, 22, 2, 4);
      ctx.strokeRect(20, 22, 2, 4);

      // Neck & Head
      ctx.fillStyle = '#c77d54';
      ctx.fillRect(18, 9, 6, 6);
      ctx.strokeRect(18, 9, 6, 6);
      
      // Ears
      ctx.fillStyle = '#a55b30';
      ctx.fillRect(19, 7, 2, 3);
      ctx.fillRect(23, 7, 2, 3);
      ctx.strokeRect(19, 7, 2, 3);
      ctx.strokeRect(23, 7, 2, 3);

      // Nose
      ctx.fillStyle = '#000000';
      ctx.fillRect(24, 11, 2, 2);
      // Eye
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(20, 10, 1, 1);
    });

    // 11. Pickable Items with outlines
    const drawItemGBA = (ctx: CanvasRenderingContext2D, baseDraw: () => void) => {
      ctx.shadowColor = 'rgba(0,0,0,0.2)';
      ctx.shadowBlur = 2;
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 1;
      baseDraw();
    };

    // Medkit (24x24)
    this.createTexture('item_medkit', 24, 24, (ctx) => {
      drawItemGBA(ctx, () => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(3, 5, 18, 14);
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#000000';
        ctx.strokeRect(3, 5, 18, 14);

        ctx.fillStyle = '#eb3b5a'; // Red
        ctx.fillRect(10, 7, 4, 10);
        ctx.fillRect(7, 10, 10, 4);

        ctx.fillStyle = '#4b6584'; // handle
        ctx.fillRect(9, 2, 6, 3);
        ctx.strokeRect(9, 2, 6, 3);
      });
    });

    // Crate (24x24)
    this.createTexture('item_crate', 24, 24, (ctx) => {
      drawItemGBA(ctx, () => {
        ctx.fillStyle = '#a67246';
        ctx.fillRect(2, 2, 20, 20);
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#000000';
        ctx.strokeRect(2, 2, 20, 20);
        ctx.beginPath();
        ctx.moveTo(3, 3);
        ctx.lineTo(21, 21);
        ctx.moveTo(21, 3);
        ctx.lineTo(3, 21);
        ctx.stroke();
      });
    });

    // Weapon Bat (24x24)
    this.createTexture('item_bat', 24, 24, (ctx) => {
      drawItemGBA(ctx, () => {
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#000000'; // black outline
        ctx.beginPath();
        ctx.moveTo(3, 21);
        ctx.lineTo(19, 5);
        ctx.stroke();

        ctx.lineWidth = 2.2;
        ctx.strokeStyle = '#fed330'; // yellow wood bat fill
        ctx.beginPath();
        ctx.moveTo(4, 20);
        ctx.lineTo(18, 6);
        ctx.stroke();
        
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#a55b30'; // brown wrap grip
        ctx.beginPath();
        ctx.moveTo(4, 20);
        ctx.lineTo(8, 16);
        ctx.stroke();
      });
    });

    // Weapon Axe (24x24)
    this.createTexture('item_axe', 24, 24, (ctx) => {
      drawItemGBA(ctx, () => {
        // Wood shaft
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#000000';
        ctx.beginPath();
        ctx.moveTo(5, 19);
        ctx.lineTo(17, 7);
        ctx.stroke();

        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#a55b30';
        ctx.beginPath();
        ctx.moveTo(5, 19);
        ctx.lineTo(17, 7);
        ctx.stroke();

        // Steel Head
        ctx.fillStyle = '#b1b4bc';
        ctx.beginPath();
        ctx.moveTo(13, 4);
        ctx.lineTo(20, 4);
        ctx.lineTo(22, 11);
        ctx.lineTo(15, 11);
        ctx.closePath();
        ctx.fill();
        
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#000000';
        ctx.beginPath();
        ctx.moveTo(13, 4);
        ctx.lineTo(20, 4);
        ctx.lineTo(22, 11);
        ctx.lineTo(15, 11);
        ctx.closePath();
        ctx.stroke();

        // Highlight
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(19, 5, 2, 4);
      });
    });

    // Weapon Slingshot (24x24)
    this.createTexture('item_slingshot', 24, 24, (ctx) => {
      drawItemGBA(ctx, () => {
        // Y shape
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#000000';
        ctx.beginPath();
        ctx.moveTo(12, 18);
        ctx.lineTo(12, 12);
        ctx.lineTo(6, 6);
        ctx.moveTo(12, 12);
        ctx.lineTo(18, 6);
        ctx.stroke();

        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#a55b30';
        ctx.beginPath();
        ctx.moveTo(12, 18);
        ctx.lineTo(12, 12);
        ctx.lineTo(6, 6);
        ctx.moveTo(12, 12);
        ctx.lineTo(18, 6);
        ctx.stroke();

        // Elastic band
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(6, 6);
        ctx.lineTo(18, 6);
        ctx.stroke();
      });
    });

    // Weapon Pistol (24x24)
    this.createTexture('item_pistol', 24, 24, (ctx) => {
      drawItemGBA(ctx, () => {
        ctx.fillStyle = '#2f3640';
        // Barrel
        ctx.fillRect(7, 5, 13, 6);
        // Grip
        ctx.fillRect(5, 8, 4, 10);
        
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#000000';
        ctx.strokeRect(7, 5, 13, 6);
        ctx.strokeRect(5, 8, 4, 10);
        
        // Trigger guard
        ctx.strokeRect(9, 9, 3, 3);
      });
    });
  }

  private createTexture(key: string, width: number, height: number, drawCallback: (ctx: CanvasRenderingContext2D) => void): void {
    const canvas = this.textures.createCanvas(key, width, height);
    if (canvas) {
      const ctx = canvas.getContext();
      ctx.imageSmoothingEnabled = false;
      drawCallback(ctx);
      canvas.refresh();
    }
  }
}
export default PreloadScene;
