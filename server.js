import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Serve static files from Vite build folder "dist"
app.use(express.static(path.join(__dirname, 'dist')));
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// Rooms state storage: roomId -> room object
const rooms = new Map();
rooms.set('room_mvp', {
  id: 'room_mvp',
  name: 'Sala de Supervivientes',
  password: '',
  withBots: true,
  difficulty: 'normal',
  hostId: null,
  state: 'waiting', // waiting | playing
  players: [],
  bots: [],
  items: []
});

io.on('connection', (socket) => {
  let currentRoomId = null;
  let playerName = '';

  const broadcastRoomStatus = () => {
    const r = rooms.get('room_mvp');
    if (r) {
      io.emit('room_status', {
        hasHost: r.hostId !== null,
        playersCount: r.players.length,
        state: r.state,
        difficulty: r.difficulty,
        withBots: r.withBots
      });
    }
  };

  // Emit current room status to connecting socket
  const initialRoom = rooms.get('room_mvp');
  socket.emit('room_status', {
    hasHost: initialRoom.hostId !== null,
    playersCount: initialRoom.players.length,
    state: initialRoom.state,
    difficulty: initialRoom.difficulty,
    withBots: initialRoom.withBots
  });

  // 1. Join MVP Room
  socket.on('join_room', (data, callback) => {
    const { name, difficulty, withBots } = data;
    const room = rooms.get('room_mvp');
    
    if (room.state === 'playing') {
      callback({ success: false, message: 'La partida ya comenzó. Espera a que termine.' });
      return;
    }

    // Check for duplicate names (case-insensitive)
    if (room.players.some(p => p.name.toLowerCase() === name.toLowerCase())) {
      callback({ success: false, message: 'El nombre ya está en uso en esta sala.' });
      return;
    }

    // Set host if room is empty
    if (room.players.length === 0) {
      room.hostId = socket.id;
      room.difficulty = difficulty || 'normal';
      room.withBots = withBots !== undefined ? !!withBots : true;
    }

    currentRoomId = 'room_mvp';
    playerName = name;
    
    socket.join(currentRoomId);
    
    const newPlayer = {
      id: socket.id,
      name: name,
      x: 0,
      y: 0,
      hp: 100,
      maxHp: 100,
      shieldCharges: 2,
      maxShieldCharges: 2,
      flipX: false,
      activeSlot: 0,
      equippedWeapon: null,
      chosenSkill: 'sprint',
      readyToRestart: false,
      isAlive: true
    };

    room.players.push(newPlayer);

    // Notify other players in the room
    socket.to(currentRoomId).emit('player_joined', newPlayer);

    // Broadcast room status update
    broadcastRoomStatus();

    callback({ 
      success: true, 
      roomId: currentRoomId, 
      players: room.players,
      hostId: room.hostId,
      withBots: room.withBots,
      difficulty: room.difficulty
    });
  });

  // 3. Start game (only host)
  socket.on('start_game', () => {
    const room = rooms.get(currentRoomId);
    if (!room || room.hostId !== socket.id) return;

    room.state = 'playing';
    room.players.forEach(p => {
      p.isAlive = true;
      p.hp = 100;
      p.shieldCharges = 2;
      p.readyToRestart = false;
    });
    room.items = []; // Reset room items
    broadcastRoomStatus();
    room.bots = [];

    // Calculate circular starting positions for all players and possible bots
    const botCount = room.withBots ? 9 : 0;
    const totalCount = room.players.length + botCount;
    
    const positions = [];
    const cx = 2000 / 2; // WORLD_WIDTH
    const cy = 1400 / 2; // WORLD_HEIGHT
    const radius = 300;

    for (let i = 0; i < totalCount; i++) {
      const angle = (i / totalCount) * Math.PI * 2;
      positions.push({
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius
      });
    }

    // Assign positions to players
    room.players.forEach((p, idx) => {
      p.x = positions[idx].x;
      p.y = positions[idx].y;
    });

    // Notify all room sockets that game started with their positions
    io.to(currentRoomId).emit('game_started', {
      players: room.players,
      botPositions: positions.slice(room.players.length),
      withBots: room.withBots,
      difficulty: room.difficulty
    });
  });

  // 4. Update coordinates/state of player
  socket.on('update_player', (data) => {
    const room = rooms.get(currentRoomId);
    if (!room) return;

    const p = room.players.find(player => player.id === socket.id);
    if (p) {
      p.x = data.x;
      p.y = data.y;
      p.hp = data.hp;
      p.shieldCharges = data.shieldCharges;
      p.flipX = data.flipX;
      p.activeSlot = data.activeSlot;
      p.equippedWeapon = data.equippedWeapon;
      p.isAlive = data.isAlive;
      p.chosenSkill = data.chosenSkill;

      // Broadcast changes to others in room
      socket.to(currentRoomId).emit('player_updated', p);
    }
  });

  // 5. Host broadcasts bots positions and states
  socket.on('update_bots', (botsList) => {
    const room = rooms.get(currentRoomId);
    if (!room || room.hostId !== socket.id) return;
    
    room.bots = botsList;
    socket.to(currentRoomId).emit('bots_updated', botsList);
  });

  // 6. Host broadcasts item spawned
  socket.on('item_spawned', (item) => {
    const room = rooms.get(currentRoomId);
    if (room) {
      if (!room.items.some(i => i.itemId === item.itemId)) {
        room.items.push(item);
      }
    }
    socket.to(currentRoomId).emit('item_spawned', item);
  });

  // 7. Item pickup synchronization
  socket.on('pickup_item', (itemId, callback) => {
    const room = rooms.get(currentRoomId);
    if (room) {
      room.items = room.items.filter(i => i.itemId !== itemId);
    }
    io.to(currentRoomId).emit('item_removed', itemId);
    if (callback) callback();
  });

  // 7.5 Get all current items
  socket.on('get_items', (callback) => {
    const room = rooms.get(currentRoomId);
    if (room && callback) {
      callback(room.items);
    } else if (callback) {
      callback([]);
    }
  });

  // 8. Sync player attacks
  socket.on('player_attack', (data) => {
    socket.to(currentRoomId).emit('player_attacked', {
      playerId: socket.id,
      x: data.x,
      y: data.y,
      targetX: data.targetX,
      targetY: data.targetY,
      weaponType: data.weaponType
    });
  });

  // 9. Sync helper spawning
  socket.on('spawn_helper', (data) => {
    socket.to(currentRoomId).emit('helper_spawned', {
      id: data.id,
      x: data.x,
      y: data.y,
      ownerId: socket.id
    });
  });

  // 10. Sync helper coordinate updates (by owner/host)
  socket.on('update_helpers', (helpersList) => {
    socket.to(currentRoomId).emit('helpers_updated', helpersList);
  });

  // 11. Helper damage sync
  socket.on('damage_helper', (data) => {
    io.to(currentRoomId).emit('helper_damaged', data);
  });

  // 12. Damage target player
  socket.on('damage_player', (data) => {
    io.to(currentRoomId).emit('player_damaged_network', data);
  });

  // 13. Alliance proposals
  socket.on('propose_alliance_network', (data) => {
    // Send proposal request to target player
    io.to(data.targetPlayerId).emit('alliance_proposed_network', {
      proposerId: socket.id,
      proposerName: playerName
    });
  });

  // 14. Alliance response
  socket.on('respond_alliance_network', (data) => {
    const room = rooms.get(currentRoomId);
    if (!room) return;

    if (data.accepted) {
      // Broadcast alliance formed between these two players to room
      io.to(currentRoomId).emit('alliance_formed_network', {
        playerA: data.proposerId,
        playerB: socket.id
      });
    } else {
      io.to(data.proposerId).emit('alliance_rejected_network', {
        targetName: playerName
      });
    }
  });

  // 15. Vote for restarting play again
  socket.on('vote_restart', () => {
    const room = rooms.get(currentRoomId);
    if (!room) return;

    const p = room.players.find(player => player.id === socket.id);
    if (p) {
      p.readyToRestart = true;
    }

    // Check if everyone voted
    const allReady = room.players.every(player => player.readyToRestart);
    if (allReady) {
      // Restart game!
      room.state = 'playing';
      room.players.forEach(player => {
        player.readyToRestart = false;
        player.isAlive = true;
        player.hp = 100;
        player.shieldCharges = 2;
      });
      room.bots = [];
      room.items = [];

      const botCount = room.withBots ? 9 : 0;
      const totalCount = room.players.length + botCount;
      
      const positions = [];
      const cx = 2000 / 2;
      const cy = 1400 / 2;
      const radius = 300;

      for (let i = 0; i < totalCount; i++) {
        const angle = (i / totalCount) * Math.PI * 2;
        positions.push({
          x: cx + Math.cos(angle) * radius,
          y: cy + Math.sin(angle) * radius
        });
      }

      room.players.forEach((player, idx) => {
        player.x = positions[idx].x;
        player.y = positions[idx].y;
      });

      io.to(currentRoomId).emit('game_started', {
        players: room.players,
        botPositions: positions.slice(room.players.length),
        withBots: room.withBots,
        difficulty: room.difficulty
      });
    } else {
      // Broadcast current votes
      io.to(currentRoomId).emit('restart_votes_update', {
        votes: room.players.filter(player => player.readyToRestart).length,
        total: room.players.length
      });
    }
  });

  // 16. Disconnection handler
  socket.on('disconnect', () => {
    if (currentRoomId) {
      const room = rooms.get(currentRoomId);
      if (room) {
        room.players = room.players.filter(p => p.id !== socket.id);
        
        // Notify others
        socket.to(currentRoomId).emit('player_left', socket.id);
        if (room.players.length === 0) {
          room.hostId = null;
          room.state = 'waiting';
          room.players = [];
          room.bots = [];
          room.items = [];
        } else if (room.hostId === socket.id) {
          // Elect new host
          room.hostId = room.players[0].id;
          io.to(currentRoomId).emit('host_changed', room.hostId);
        }
        broadcastRoomStatus();
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Servidor multijugador corriendo en http://localhost:${PORT}`);
});
