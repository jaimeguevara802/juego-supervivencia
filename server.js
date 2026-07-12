const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Rooms state storage: roomId -> room object
const rooms = new Map();

io.on('connection', (socket) => {
  let currentRoomId = null;
  let playerName = '';

  // 1. Create a room
  socket.on('create_room', (data, callback) => {
    const { roomName, password, withBots, difficulty } = data;
    
    // Check if room name already exists
    for (const [id, room] of rooms.entries()) {
      if (room.name === roomName) {
        callback({ success: false, message: 'La sala ya existe.' });
        return;
      }
    }

    const roomId = 'room_' + Math.random().toString(36).substring(2, 9);
    rooms.set(roomId, {
      id: roomId,
      name: roomName,
      password: password,
      withBots: !!withBots,
      difficulty: difficulty || 'normal',
      hostId: socket.id,
      state: 'waiting', // waiting | playing
      players: [],      // array of { id, name, x, y, hp, shield, activeSlot, currentItemType, weaponStats, flipX, readyToRestart }
      bots: [],
      items: []
    });

    callback({ success: true, roomId });
  });

  // 2. Join a room
  socket.on('join_room', (data, callback) => {
    const { name, roomName, password } = data;
    
    let targetRoom = null;
    for (const room of rooms.values()) {
      if (room.name === roomName) {
        targetRoom = room;
        break;
      }
    }

    if (!targetRoom) {
      callback({ success: false, message: 'La sala no existe.' });
      return;
    }

    if (targetRoom.password && targetRoom.password !== password) {
      callback({ success: false, message: 'Contraseña incorrecta.' });
      return;
    }

    if (targetRoom.state === 'playing') {
      callback({ success: false, message: 'La partida ya comenzó.' });
      return;
    }

    // Add player to the room
    currentRoomId = targetRoom.id;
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

    targetRoom.players.push(newPlayer);

    // Notify other players in the room
    socket.to(currentRoomId).emit('player_joined', newPlayer);

    callback({ 
      success: true, 
      roomId: currentRoomId, 
      players: targetRoom.players,
      hostId: targetRoom.hostId,
      withBots: targetRoom.withBots,
      difficulty: targetRoom.difficulty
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
    socket.to(currentRoomId).emit('item_spawned', item);
  });

  // 7. Item pickup synchronization
  socket.on('pickup_item', (itemId, callback) => {
    const room = rooms.get(currentRoomId);
    if (!room) return;

    // Send cleanup event to room
    io.to(currentRoomId).emit('item_removed', itemId);
    if (callback) callback();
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
          rooms.delete(currentRoomId);
        } else if (room.hostId === socket.id) {
          // Elect new host
          room.hostId = room.players[0].id;
          io.to(currentRoomId).emit('host_changed', room.hostId);
        }
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Servidor multijugador corriendo en http://localhost:${PORT}`);
});
