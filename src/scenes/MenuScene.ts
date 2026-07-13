import Phaser from 'phaser';
import { io, Socket } from 'socket.io-client';

export class MenuScene extends Phaser.Scene {
  private socket: Socket | null = null;

  constructor() {
    super('MenuScene');
  }

  create(): void {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    // 1. Draw a retro background with a scrolling landscape
    this.add.rectangle(width / 2, height / 2, width, height, 0x1b5e20); // green background
    
    // Add decorative trees and grass on menu
    for (let i = 0; i < 20; i++) {
      const tx = Phaser.Math.Between(50, width - 50);
      const ty = Phaser.Math.Between(50, height - 50);
      const scale = Phaser.Math.FloatBetween(0.6, 1.2);
      this.add.image(tx, ty, 'tree').setScale(scale).setAlpha(0.3);
    }

    // A dark overlay panel in the center
    const panel = this.add.graphics();
    panel.fillStyle(0x000000, 0.7);
    panel.fillRoundedRect(width / 2 - 250, height / 2 - 240, 500, 480, 16);
    panel.lineStyle(4, 0x4caf50, 1);
    panel.strokeRoundedRect(width / 2 - 250, height / 2 - 240, 500, 480, 16);

    // 2. Title Text (Shadowed retro style)
    const titleText = this.add.text(width / 2, height / 2 - 180, 'SUPERVIVENCIA Y ALIANZA', {
      fontFamily: 'monospace, Arial Black',
      fontSize: '28px',
      color: '#ffeb3b',
      align: 'center',
      stroke: '#3e2723',
      strokeThickness: 8,
    });
    titleText.setOrigin(0.5);

    // Subtitle description
    const descText = this.add.text(
      width / 2,
      height / 2 - 120,
      'Sobrevive, recoge recursos, forma alianzas\ny queda como el último sobreviviente.',
      {
        fontFamily: 'monospace, Arial',
        fontSize: '14px',
        color: '#ffffff',
        align: 'center',
        lineSpacing: 6,
      }
    );
    descText.setOrigin(0.5);

    // 3. Play Button (Local Game)
    const btnBg = this.add.graphics();
    btnBg.fillStyle(0x4caf50, 1);
    btnBg.fillRoundedRect(width / 2 - 120, height / 2 - 80, 240, 44, 12);
    
    const playButton = this.add.text(width / 2, height / 2 - 58, 'PARTIDA LOCAL', {
      fontFamily: 'monospace, Arial Black',
      fontSize: '16px',
      color: '#ffffff',
      stroke: '#1b5e20',
      strokeThickness: 4,
    });
    playButton.setOrigin(0.5);
    playButton.setInteractive({ useHandCursor: true });

    // Interactive effects
    playButton.on('pointerover', () => {
      playButton.setScale(1.08);
      playButton.setColor('#ffeb3b');
    });

    playButton.on('pointerout', () => {
      playButton.setScale(1.0);
      playButton.setColor('#ffffff');
    });


    playButton.on('pointerdown', () => {
      const dialog = document.createElement('div');
      dialog.id = 'difficulty-popup';
      dialog.style.cssText = `
        position: absolute;
        top: 50%; left: 50%;
        transform: translate(-50%, -50%);
        background: rgba(26, 26, 26, 0.95);
        border: 2px solid #4caf50;
        border-radius: 16px;
        padding: 24px;
        width: 320px;
        text-align: center;
        z-index: 100005;
        font-family: monospace, sans-serif;
        color: #fff;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.7);
        backdrop-filter: blur(8px);
      `;
      dialog.innerHTML = `
        <h3 style="margin-top:0; color:#4caf50; font-size:18px; letter-spacing:1px; margin-bottom:15px;">DIFICULTAD</h3>
        <p style="font-size:12px; line-height:1.5; color:#aaa; margin-bottom:20px;">Selecciona la dificultad de la partida local:</p>
        <div style="display:flex; flex-direction:column; gap:12px;">
          <button id="diff-easy" style="padding:10px; background:#4cb050; border:none; border-radius:8px; color:#fff; font-family:inherit; font-weight:bold; cursor:pointer; font-size:13px; transition: 0.2s;">FÁCIL (Sin Juggernauts, Bots -20% HP)</button>
          <button id="diff-normal" style="padding:10px; background:#ff9800; border:none; border-radius:8px; color:#fff; font-family:inherit; font-weight:bold; cursor:pointer; font-size:13px; transition: 0.2s;">NORMAL (Estándar)</button>
          <button id="diff-hard" style="padding:10px; background:#e53935; border:none; border-radius:8px; color:#fff; font-family:inherit; font-weight:bold; cursor:pointer; font-size:13px; transition: 0.2s;">DIFÍCIL (+10% Velocidad, Juggernauts)</button>
        </div>
        <button id="diff-cancel" style="margin-top:16px; padding:6px 12px; background:none; border:1px solid #777; border-radius:6px; color:#aaa; font-family:inherit; cursor:pointer; font-size:11px;">Cancelar</button>
      `;
      document.body.appendChild(dialog);

      const selectDifficulty = (diff: string) => {
        localStorage.setItem('game_difficulty', diff);
        dialog.remove();
        
        this.cameras.main.fadeOut(500, 0, 0, 0);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          this.scene.start('GameScene', { isMultiplayer: false });
        });
      };

      document.getElementById('diff-easy')!.addEventListener('click', () => selectDifficulty('easy'));
      document.getElementById('diff-normal')!.addEventListener('click', () => selectDifficulty('normal'));
      document.getElementById('diff-hard')!.addEventListener('click', () => selectDifficulty('hard'));
      document.getElementById('diff-cancel')!.addEventListener('click', () => dialog.remove());
    });
    const mpBtnBg = this.add.graphics();
    mpBtnBg.fillStyle(0x1976d2, 1); // blue
    mpBtnBg.fillRoundedRect(width / 2 - 120, height / 2 - 24, 240, 44, 12);

    const mpButton = this.add.text(width / 2, height / 2 - 2, 'MODO MULTIJUGADOR', {
      fontFamily: 'monospace, Arial Black',
      fontSize: '16px',
      color: '#ffffff',
      stroke: '#0d47a1',
      strokeThickness: 4,
    });
    mpButton.setOrigin(0.5);
    mpButton.setInteractive({ useHandCursor: true });

    mpButton.on('pointerover', () => {
      mpButton.setScale(1.08);
      mpButton.setColor('#ffeb3b');
    });

    mpButton.on('pointerout', () => {
      mpButton.setScale(1.0);
      mpButton.setColor('#ffffff');
    });

    mpButton.on('pointerdown', () => {
      this.showMultiplayerLobby();
    });

    // 5. Controls guide box
    const controlsY = height / 2 + 80;
    
    const controlTitle = this.add.text(width / 2, controlsY - 30, 'CONTROLES', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#ffeb3b',
      align: 'center',
    });
    controlTitle.setOrigin(0.5);

    const controlsData = [
      { key: 'WASD / Flechas', desc: 'Moverse por el mapa' },
      { key: 'Espacio (o clic GOLPE)', desc: 'Atacar al enemigo cercano / Usar item' },
      { key: 'E (o clic HABILIDAD)', desc: 'Activar poder seleccionado al inicio' },
      { key: 'Q (o clic AYUDANTE)', desc: 'Invocar a Firulais (12s)' },
      { key: 'F (o clic ALIANZA)', desc: 'Proponer alianza temporal (18s)' }
    ];

    controlsData.forEach((ctrl, idx) => {
      const py = controlsY + idx * 24;
      
      this.add.text(width / 2 - 220, py, ctrl.key, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#81c784',
        align: 'left',
        fixedWidth: 200,
      });
      
      this.add.text(width / 2, py, ctrl.desc, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ffffff',
        align: 'left',
      });
    });

    // Simple credits
    const credits = this.add.text(width / 2, height - 20, 'MVP 1.0 - Creado con Phaser 3', {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: '#a1887f',
    });
    credits.setOrigin(0.5);
  }

  private showMultiplayerLobby(): void {
    // Inject style if not present
    if (!document.getElementById('mp-lobby-styles')) {
      const style = document.createElement('style');
      style.id = 'mp-lobby-styles';
      style.innerHTML = `
        #mp-lobby-overlay {
          position: absolute;
          top: 0; left: 0; width: 100vw; height: 100vh;
          background: rgba(0, 0, 0, 0.85);
          display: flex; justify-content: center; align-items: center;
          z-index: 100000;
          font-family: monospace, sans-serif;
          color: #fff;
        }
        .mp-card {
          background: rgba(26, 26, 26, 0.95);
          border: 3px solid #1976d2;
          border-radius: 12px;
          padding: 25px;
          width: 420px;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
          text-align: center;
        }
        .mp-title {
          color: #ffeb3b;
          margin-top: 0;
          margin-bottom: 20px;
          font-size: 20px;
          text-transform: uppercase;
        }
        .mp-tabs {
          display: flex;
          margin-bottom: 20px;
          border-bottom: 2px solid #333;
        }
        .mp-tab {
          flex: 1;
          padding: 10px;
          cursor: pointer;
          background: none;
          border: none;
          color: #888;
          font-size: 13px;
          font-family: inherit;
          font-weight: bold;
        }
        .mp-tab.active {
          color: #ffeb3b;
          border-bottom: 3px solid #ffeb3b;
        }
        .mp-form-group {
          margin-bottom: 12px;
          text-align: left;
        }
        .mp-form-group label {
          display: block;
          font-size: 11px;
          color: #81c784;
          margin-bottom: 4px;
        }
        .mp-input {
          width: 100%;
          padding: 8px;
          border-radius: 6px;
          border: 1px solid #444;
          background: #000;
          color: #fff;
          font-family: inherit;
          box-sizing: border-box;
          font-size: 12px;
        }
        .mp-checkbox-container {
          display: flex;
          align-items: center;
          margin-bottom: 12px;
          font-size: 12px;
          color: #81c784;
        }
        .mp-checkbox {
          margin-right: 8px;
          accent-color: #1976d2;
        }
        .mp-btn {
          width: 100%;
          padding: 10px;
          background: #1976d2;
          border: none;
          border-radius: 6px;
          color: #fff;
          font-family: inherit;
          font-weight: bold;
          cursor: pointer;
          font-size: 13px;
          margin-top: 10px;
          transition: transform 0.1s;
        }
        .mp-btn:hover {
          background: #1e88e5;
        }
        .mp-btn:active {
          transform: scale(0.98);
        }
        .mp-btn-cancel {
          background: #e53935;
          margin-top: 8px;
        }
        .mp-btn-cancel:hover {
          background: #d32f2f;
        }
        .mp-player-list {
          list-style: none;
          padding: 0;
          margin: 15px 0;
          text-align: left;
          background: #000;
          border-radius: 6px;
          max-height: 120px;
          overflow-y: auto;
          border: 1px solid #333;
        }
        .mp-player-item {
          padding: 6px 10px;
          border-bottom: 1px solid #222;
          font-size: 11px;
          display: flex;
          justify-content: space-between;
        }
        .mp-player-item span.host {
          color: #ffeb3b;
          font-weight: bold;
        }
        .mp-status-msg {
          font-size: 11px;
          color: #ffeb3b;
          margin-top: 5px;
          min-height: 15px;
        }
      `;
      document.head.appendChild(style);
    }

    const overlay = document.createElement('div');
    overlay.id = 'mp-lobby-overlay';
    overlay.innerHTML = `
      <div class="mp-card" id="mp-lobby-card">
        <h3 class="mp-title">MODO MULTIJUGADOR</h3>
        <div id="lobby-loading" style="font-size: 13px; text-align: center; margin: 30px 0; color: #ffeb3b;">
          Conectando al servidor...
        </div>
        <div class="mp-status-msg" id="mp-status-msg"></div>
        <button class="mp-btn mp-btn-cancel" id="btn-lobby-close">VOLVER</button>
      </div>
    `;
    document.body.appendChild(overlay);

    const statusMsg = document.getElementById('mp-status-msg')!;
    
    // Connect immediately to check room status
    const socket = io(this.getServerUrl());

    document.getElementById('btn-lobby-close')!.addEventListener('click', () => {
      socket.disconnect();
      this.socket = null;
      overlay.remove();
    });

    socket.on('room_status', (status: any) => {
      const card = document.getElementById('mp-lobby-card');
      if (!card) return;

      const currentStatusText = statusMsg ? statusMsg.innerText : '';

      let formHtml = '';
      if (status.state === 'playing') {
        formHtml = `
          <div style="font-size:13px; text-align:center; color:#e53935; margin:20px 0; font-weight:bold;">
            PARTIDA EN CURSO<br>
            <span style="font-size:11px; font-weight:normal; color:#aaa;">Por favor, espera a que la ronda actual termine para poder unirte.</span>
          </div>
          <button class="mp-btn" id="btn-submit-enter" disabled style="background:#555; cursor:not-allowed; margin-top:20px;">PARTIDA EN CURSO</button>
        `;
      } else if (!status.hasHost) {
        formHtml = `
          <div id="form-multiplayer">
            <div class="mp-form-group">
              <label>TU NOMBRE (CREAR SALA)</label>
              <input type="text" class="mp-input" id="mp-player-name" placeholder="Ej: Pedro" value="Pedro">
            </div>
            
            <div class="mp-checkbox-container" style="margin-top: 15px;">
              <input type="checkbox" class="mp-checkbox" id="mp-include-bots" checked>
              <span>Incluir Bots en la partida</span>
            </div>
            
            <div class="mp-form-group" style="margin-top:10px;">
              <label>DIFICULTAD BOTS</label>
              <select class="mp-input" id="mp-bots-difficulty" style="background:#333; color:#fff; border:1px solid #555; height:34px; padding:0 8px; border-radius:6px; font-family:inherit; width: 100%;">
                <option value="easy">Fácil (Bots 80 HP)</option>
                <option value="normal" selected>Normal</option>
                <option value="hard">Difícil (+10% Velocidad, Juggernauts)</option>
              </select>
            </div>
            
            <button class="mp-btn" id="btn-submit-enter" style="margin-top: 20px;">CREAR SALA Y ENTRAR</button>
          </div>
        `;
      } else {
        const difficultyText = status.difficulty === 'easy' ? 'Fácil' : (status.difficulty === 'hard' ? 'Difícil' : 'Normal');
        formHtml = `
          <div id="form-multiplayer">
            <div style="background:#2e7d32; padding:8px; border-radius:6px; font-size:11px; color:#fff; margin-bottom:15px; text-align:center; font-weight:bold;">
              SALA ABIERTA - JUGADORES ESPERANDO
            </div>
            <div class="mp-form-group">
              <label>TU NOMBRE (UNIRSE A SALA)</label>
              <input type="text" class="mp-input" id="mp-player-name" placeholder="Ej: Pedro" value="Pedro">
            </div>
            
            <div style="font-size:12px; color:#aaa; margin-top:15px; text-align:left;">
              <div>Bots: <b>${status.withBots ? 'Habilitados' : 'Deshabilitados'}</b></div>
              <div style="margin-top:4px;">Dificultad: <b>${difficultyText}</b></div>
            </div>
            
            <button class="mp-btn" id="btn-submit-enter" style="margin-top: 20px; background:#4caf50;">UNIRSE A LA SALA</button>
          </div>
        `;
      }

      card.innerHTML = `
        <h3 class="mp-title">MODO MULTIJUGADOR</h3>
        ${formHtml}
        <div class="mp-status-msg" id="mp-status-msg">${currentStatusText}</div>
        <button class="mp-btn mp-btn-cancel" id="btn-lobby-close">VOLVER</button>
      `;

      // Re-bind back button
      document.getElementById('btn-lobby-close')!.addEventListener('click', () => {
        socket.disconnect();
        this.socket = null;
        overlay.remove();
      });

      // Re-bind submit button
      const submitBtn = document.getElementById('btn-submit-enter') as HTMLButtonElement;
      if (submitBtn && !submitBtn.disabled) {
        submitBtn.addEventListener('click', () => {
          const nameInput = document.getElementById('mp-player-name') as HTMLInputElement;
          const name = nameInput ? nameInput.value.trim() : 'Pedro';
          
          const includeBotsCheckbox = document.getElementById('mp-include-bots') as HTMLInputElement;
          const withBots = includeBotsCheckbox ? includeBotsCheckbox.checked : status.withBots;

          const difficultySelect = document.getElementById('mp-bots-difficulty') as HTMLSelectElement;
          const difficulty = difficultySelect ? difficultySelect.value : status.difficulty;

          if (!name) {
            const errLabel = document.getElementById('mp-status-msg')!;
            errLabel.innerText = 'El nombre es obligatorio.';
            return;
          }

          // Disable button immediately to prevent double connection
          submitBtn.disabled = true;
          submitBtn.innerText = 'Entrando...';
          submitBtn.style.background = '#555';
          submitBtn.style.cursor = 'not-allowed';

          const errLabel = document.getElementById('mp-status-msg')!;
          errLabel.innerText = 'Conectando a la sala...';

          socket.emit('join_room', { name, withBots, difficulty }, (res: any) => {
            if (res.success) {
              socket.off('room_status');
              this.socket = socket;
              this.showWaitingRoomUI(res, 'Multijugador');
            } else {
              errLabel.innerText = res.message;
              // Re-enable button on error
              submitBtn.disabled = false;
              submitBtn.innerText = status.hasHost ? 'UNIRSE A LA SALA' : 'CREAR SALA Y ENTRAR';
              submitBtn.style.background = status.hasHost ? '#4caf50' : '#1976d2';
              submitBtn.style.cursor = 'pointer';
            }
          });
        });
      }
    });

    socket.on('connect_error', () => {
      const errLabel = document.getElementById('mp-status-msg');
      if (errLabel) errLabel.innerText = 'Error al conectar al servidor.';
    });
  }

  private showWaitingRoomUI(joinRes: any, roomName: string): void {
    const card = document.getElementById('mp-lobby-card')!;
    const socket = this.socket!;
    
    let currentPlayers = joinRes.players;
    let hostId = joinRes.hostId;
    const withBots = joinRes.withBots;

    const renderList = () => {
      const listHtml = currentPlayers.map((p: any) => `
        <li class="mp-player-item">
          <span>${p.name} ${p.id === hostId ? '<span class="host">(Host)</span>' : ''}</span>
          <span style="color:#81c784">${p.id === socket.id ? '(Tú)' : ''}</span>
        </li>
      `).join('');

      card.innerHTML = `
        <h3 class="mp-title">SALA DE ESPERA</h3>
        <div style="font-size:12px; margin-bottom:10px; color:#81c784">SALA: <b>${roomName}</b></div>
        <div style="font-size:11px; margin-bottom:15px; color:#aaa">MODO: ${withBots ? 'CON BOTS' : 'SIN BOTS'}</div>
        
        <label style="font-size:11px; color:#81c784; text-align:left; display:block;">JUGADORES EN LA SALA:</label>
        <ul class="mp-player-list">
          ${listHtml}
        </ul>

        <div class="mp-status-msg" id="mp-waiting-msg">
          ${socket.id === hostId ? '¡Eres el Host! Presiona Iniciar para jugar.' : 'Esperando que el Host inicie la partida...'}
        </div>

        ${socket.id === hostId ? '<button class="mp-btn" id="btn-mp-start">INICIAR JUEGO</button>' : ''}
        <button class="mp-btn mp-btn-cancel" id="btn-mp-leave">SALIR DE LA SALA</button>
      `;

      // Start game
      if (socket.id === hostId) {
        document.getElementById('btn-mp-start')!.addEventListener('click', () => {
          socket.emit('start_game');
        });
      }

      // Leave room
      document.getElementById('btn-mp-leave')!.addEventListener('click', () => {
        socket.disconnect();
        this.socket = null;
        document.getElementById('mp-lobby-overlay')?.remove();
        this.showMultiplayerLobby();
      });
    };

    renderList();

    // Sockets events
    socket.on('player_joined', (newPlayer: any) => {
      currentPlayers.push(newPlayer);
      renderList();
    });

    socket.on('player_left', (leftId: string) => {
      currentPlayers = currentPlayers.filter((p: any) => p.id !== leftId);
      renderList();
    });

    socket.on('host_changed', (newHostId: string) => {
      hostId = newHostId;
      renderList();
    });

    socket.on('game_started', (data: any) => {
      // Clean up overlay DOM element
      document.getElementById('mp-lobby-overlay')?.remove();
      
      // Stop listening to lobby events
      socket.off('player_joined');
      socket.off('player_left');
      socket.off('host_changed');
      socket.off('game_started');

      // Stop and clean active menu scene
      this.cameras.main.fadeOut(500, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.scene.start('GameScene', {
          isMultiplayer: true,
          socket: socket,
          roomId: joinRes.roomId,
          players: data.players,
          botPositions: data.botPositions,
          withBots: data.withBots,
          difficulty: data.difficulty || 'normal'
        });
      });
    });
  }

  private getServerUrl(): string | undefined {
    const hostname = window.location.hostname;
    const isLocal = hostname === 'localhost' || 
                    hostname === '127.0.0.1' || 
                    hostname.startsWith('192.168.') || 
                    hostname.startsWith('10.') || 
                    hostname.startsWith('172.');
    if (isLocal) {
      return `http://${hostname}:3000`;
    }
    return localStorage.getItem('prod_server_url') || 'https://juego-supervivencia-server.onrender.com';
  }
}
export default MenuScene;
