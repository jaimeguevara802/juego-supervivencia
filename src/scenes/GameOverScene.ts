import Phaser from 'phaser';

interface GameOverData {
  result: 'win' | 'lose';
  reason: string;
  isMultiplayer?: boolean;
  socket?: any;
}

export class GameOverScene extends Phaser.Scene {
  private dataReceived!: GameOverData;
  private socket: any = null;
  private isMultiplayer: boolean = false;
  private voteStatusText: Phaser.GameObjects.Text | null = null;

  constructor() {
    super('GameOverScene');
  }

  init(data: GameOverData): void {
    this.dataReceived = data || { result: 'lose', reason: 'Te eliminaron.' };
    this.isMultiplayer = !!this.dataReceived.isMultiplayer;
    this.socket = this.dataReceived.socket || null;
  }

  create(): void {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    // Dark screen background
    this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.85);

    const isWin = this.dataReceived.result === 'win';
    
    // Panel box
    const panel = this.add.graphics();
    panel.fillStyle(0x222222, 0.9);
    panel.fillRoundedRect(width / 2 - 200, height / 2 - 150, 400, 300, 16);
    panel.lineStyle(4, isWin ? 0x4caf50 : 0xd32f2f, 1);
    panel.strokeRoundedRect(width / 2 - 200, height / 2 - 150, 400, 300, 16);

    // Title status
    const titleText = this.add.text(width / 2, height / 2 - 100, isWin ? '¡VICTORIA!' : 'FIN DEL JUEGO', {
      fontFamily: 'monospace, Arial Black',
      fontSize: '32px',
      color: isWin ? '#4caf50' : '#f44336',
      align: 'center',
      stroke: '#000000',
      strokeThickness: 6,
    });
    titleText.setOrigin(0.5);

    // Message
    const mainMsg = this.add.text(width / 2, height / 2 - 30, isWin ? '¡Felicidades! Sobreviviste a todos.' : 'Te han eliminado.', {
      fontFamily: 'monospace, Arial',
      fontSize: '16px',
      color: '#ffffff',
      align: 'center',
    });
    mainMsg.setOrigin(0.5);

    // Detailed reason
    const reasonMsg = this.add.text(width / 2, height / 2 + 10, this.dataReceived.reason, {
      fontFamily: 'monospace, Arial',
      fontSize: '13px',
      color: '#a1887f',
      align: 'center',
      fontStyle: 'italic',
    });
    reasonMsg.setOrigin(0.5);

    // Play again button
    const btnBg = this.add.graphics();
    btnBg.fillStyle(isWin ? 0x4caf50 : 0xd32f2f, 1);
    btnBg.fillRoundedRect(width / 2 - 100, height / 2 + 60, 200, 45, 10);

    const playAgainText = this.add.text(width / 2, height / 2 + 82, 'JUGAR OTRA VEZ', {
      fontFamily: 'monospace, Arial Black',
      fontSize: '15px',
      color: '#ffffff',
    });
    playAgainText.setOrigin(0.5);
    playAgainText.setInteractive({ useHandCursor: true });

    // Vote status indicator for multiplayer
    if (this.isMultiplayer) {
      this.voteStatusText = this.add.text(width / 2, height / 2 + 40, 'Esperando votos de reinicio...', {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#ffeb3b',
        align: 'center'
      }).setOrigin(0.5);
    }

    playAgainText.on('pointerover', () => {
      playAgainText.setScale(1.08);
      playAgainText.setColor('#ffeb3b');
    });

    playAgainText.on('pointerout', () => {
      playAgainText.setScale(1.0);
      playAgainText.setColor('#ffffff');
    });

    playAgainText.on('pointerdown', () => {
      if (this.isMultiplayer && this.socket) {
        this.socket.emit('vote_restart');
        playAgainText.disableInteractive();
        playAgainText.setText('VOTADO (ESPERANDO)');
        playAgainText.setColor('#888888');
      } else {
        this.cameras.main.fadeOut(500, 0, 0, 0);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          this.scene.start('GameScene', { isMultiplayer: false });
        });
      }
    });

    // Menu button
    const menuBtn = this.add.text(width / 2, height / 2 + 125, 'Volver al Menú', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#b0bec5',
      align: 'center',
    });
    menuBtn.setOrigin(0.5);
    menuBtn.setInteractive({ useHandCursor: true });
    
    menuBtn.on('pointerover', () => menuBtn.setColor('#ffffff'));
    menuBtn.on('pointerout', () => menuBtn.setColor('#b0bec5'));
    menuBtn.on('pointerdown', () => {
      if (this.socket) {
        this.socket.disconnect();
        this.socket = null;
      }
      this.scene.start('MenuScene');
    });

    // Listen to network events if in multiplayer
    if (this.isMultiplayer && this.socket) {
      this.socket.on('restart_votes_update', (data: { votes: number; total: number }) => {
        if (this.voteStatusText) {
          this.voteStatusText.setText(`Reiniciar partida: ${data.votes} / ${data.total} votos`);
        }
      });

      this.socket.on('game_started', (data: any) => {
        // Clear listeners to avoid memory leaks
        this.socket.off('restart_votes_update');
        this.socket.off('game_started');
        
        // Transition back to GameScene
        this.cameras.main.fadeOut(500, 0, 0, 0);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          this.scene.start('GameScene', {
            isMultiplayer: true,
            socket: this.socket,
            roomId: data.roomId,
            players: data.players,
            botPositions: data.botPositions,
            withBots: data.withBots,
            difficulty: data.difficulty || 'normal'
          });
        });
      });
    }
  }
}
export default GameOverScene;
