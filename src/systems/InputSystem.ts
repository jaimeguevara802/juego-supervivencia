import Phaser from 'phaser';

export class InputSystem {
  private scene: Phaser.Scene;
  public keys: Record<string, Phaser.Input.Keyboard.Key | undefined> = {};
  

  // Virtual joystick properties
  private joystickBase: Phaser.GameObjects.Arc | null = null;
  private joystickThumb: Phaser.GameObjects.Arc | null = null;
  private joystickPointer: Phaser.Input.Pointer | null = null;
  private joystickActive: boolean = false;
  private joystickX: number = 100;
  private joystickY: number = 500;
  
  // Joystick movement vector
  public moveVector = new Phaser.Math.Vector2(0, 0);

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.setupKeys();
    this.setupMobileControls();
  }

  private setupKeys(): void {
    if (this.scene.input.keyboard) {
      this.keys = this.scene.input.keyboard.addKeys({
        up: Phaser.Input.Keyboard.KeyCodes.W,
        down: Phaser.Input.Keyboard.KeyCodes.S,
        left: Phaser.Input.Keyboard.KeyCodes.A,
        right: Phaser.Input.Keyboard.KeyCodes.D,
        upArrow: Phaser.Input.Keyboard.KeyCodes.UP,
        downArrow: Phaser.Input.Keyboard.KeyCodes.DOWN,
        leftArrow: Phaser.Input.Keyboard.KeyCodes.LEFT,
        rightArrow: Phaser.Input.Keyboard.KeyCodes.RIGHT,
        strike: Phaser.Input.Keyboard.KeyCodes.SPACE,
        skill: Phaser.Input.Keyboard.KeyCodes.E,
        helper: Phaser.Input.Keyboard.KeyCodes.Q,
        alliance: Phaser.Input.Keyboard.KeyCodes.F,
        slot1: Phaser.Input.Keyboard.KeyCodes.ONE,
        slot2: Phaser.Input.Keyboard.KeyCodes.TWO,
        slot3: Phaser.Input.Keyboard.KeyCodes.THREE
      }) as Record<string, Phaser.Input.Keyboard.Key>;
    }
  }


  private getUnzoomedPointer(pointer: Phaser.Input.Pointer): Phaser.Math.Vector2 {
    const cam = this.scene.cameras.main;
    const rx = (pointer.x - cam.width / 2) / cam.zoom + cam.width / 2;
    const ry = (pointer.y - cam.height / 2) / cam.zoom + cam.height / 2;
    return new Phaser.Math.Vector2(rx, ry);
  }

  private setupMobileControls(): void {
    const ua = navigator.userAgent.toLowerCase();
    const isMobileUA = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(ua);
    const isTouch = this.scene.sys.game.device.input.touch || (('ontouchstart' in window) || (navigator.maxTouchPoints > 0));
    const isSmallScreen = window.innerWidth < 1024;

    if (isMobileUA || isTouch || isSmallScreen) {
      this.joystickX = 100;
      this.joystickY = this.scene.cameras.main.height - 100;

      // Joystick Base ring
      this.joystickBase = this.scene.add.circle(this.joystickX, this.joystickY, 60, 0x555555, 0.4);
      this.joystickBase.setStrokeStyle(3, 0x888888);
      this.joystickBase.setScrollFactor(0);
      this.joystickBase.setDepth(10002);

      // Joystick thumb handle
      this.joystickThumb = this.scene.add.circle(this.joystickX, this.joystickY, 25, 0xcccccc, 0.7);
      this.joystickThumb.setScrollFactor(0);
      this.joystickThumb.setDepth(10003);

      this.scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        const unzoomed = this.getUnzoomedPointer(pointer);
        const dist = Phaser.Math.Distance.Between(unzoomed.x, unzoomed.y, this.joystickX, this.joystickY);
        if (dist <= 60) {
          this.joystickActive = true;
          this.joystickPointer = pointer;
        }
      });

      this.scene.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
        if (this.joystickActive && this.joystickPointer === pointer) {
          const unzoomed = this.getUnzoomedPointer(pointer);
          const angle = Phaser.Math.Angle.Between(this.joystickX, this.joystickY, unzoomed.x, unzoomed.y);
          const dist = Phaser.Math.Distance.Between(unzoomed.x, unzoomed.y, this.joystickX, this.joystickY);
          const clampedDist = Math.min(dist, 60);

          const thumbX = this.joystickX + Math.cos(angle) * clampedDist;
          const thumbY = this.joystickY + Math.sin(angle) * clampedDist;
          this.joystickThumb?.setPosition(thumbX, thumbY);

          // Calculate normalized move vector
          this.moveVector.set(Math.cos(angle) * (clampedDist / 60), Math.sin(angle) * (clampedDist / 60));
        }
      });

      this.scene.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
        if (this.joystickActive && this.joystickPointer === pointer) {
          this.joystickActive = false;
          this.joystickPointer = null;
          this.joystickThumb?.setPosition(this.joystickX, this.joystickY);
          this.moveVector.set(0, 0);
        }
      });
    }
  }
  public getMovementVector(): Phaser.Math.Vector2 {
    const vector = new Phaser.Math.Vector2(0, 0);

    // 1. Check Keyboard controls
    if (this.keys.left?.isDown || this.keys.leftArrow?.isDown) {
      vector.x = -1;
    } else if (this.keys.right?.isDown || this.keys.rightArrow?.isDown) {
      vector.x = 1;
    }

    if (this.keys.up?.isDown || this.keys.upArrow?.isDown) {
      vector.y = -1;
    } else if (this.keys.down?.isDown || this.keys.downArrow?.isDown) {
      vector.y = 1;
    }

    // Normalize keyboard vector
    if (vector.length() > 0) {
      vector.normalize();
      return vector;
    }

    // 2. Return joystick vector if keyboard is not used
    if (this.moveVector.length() > 0) {
      return this.moveVector;
    }

    return vector;
  }

  // Action checkers: check if a key was pressed just once (justDown)
  public isStrikeJustPressed(): boolean {
    return Phaser.Input.Keyboard.JustDown(this.keys.strike!);
  }

  public isSkillJustPressed(): boolean {
    return Phaser.Input.Keyboard.JustDown(this.keys.skill!);
  }

  public isHelperJustPressed(): boolean {
    return Phaser.Input.Keyboard.JustDown(this.keys.helper!);
  }

  public isAllianceJustPressed(): boolean {
    return Phaser.Input.Keyboard.JustDown(this.keys.alliance!);
  }

  // Resize callback to keep joystick positioned correctly

  public handleResize(height: number): void {
    if (this.joystickBase && this.joystickThumb) {
      this.joystickX = 100;
      this.joystickY = height - 100;
      this.joystickBase.setPosition(this.joystickX, this.joystickY);
      this.joystickThumb.setPosition(this.joystickX, this.joystickY);
    }
  }
  public destroy(): void {
    if (this.joystickBase) this.joystickBase.destroy();
    if (this.joystickThumb) this.joystickThumb.destroy();
  }
}
export default InputSystem;
