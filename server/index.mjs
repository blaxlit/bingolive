import express from 'express';
import { createServer } from 'node:http';
import { randomInt, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import {
  PATTERNS,
  createEmptyMarked,
  createShuffledDeck,
  generateCard,
  getLetterForNumber,
  validateBingo,
} from './game.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 3000);
const ROOM_TTL_MS = 4 * 60 * 60 * 1000;

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*' },
});

/** @type {Map<string, any>} */
const rooms = new Map();

function generatePin() {
  for (let attempt = 0; attempt < 50; attempt++) {
    const pin = String(randomInt(1000, 10000));
    if (!rooms.has(pin)) return pin;
  }
  return String(randomInt(100000, 1000000));
}

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] ?? []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return null;
}

function serializePlayers(room) {
  return Array.from(room.players.values()).map((p) => ({
    playerId: p.playerId,
    name: p.name,
    connected: p.connected,
    joinedAt: p.joinedAt,
  }));
}

function serializePublicRoom(room) {
  const latest = room.calledNumbers[room.calledNumbers.length - 1] ?? null;
  return {
    pin: room.pin,
    status: room.status,
    pattern: room.pattern,
    round: room.round,
    calledNumbers: room.calledNumbers,
    latestBall: latest ? { number: latest, letter: getLetterForNumber(latest) } : null,
    remainingCount: room.deck.length,
    players: serializePlayers(room),
    winners: room.winners,
  };
}

function getRoomIfHost(pin, hostToken) {
  const room = rooms.get(String(pin));
  if (!room || room.hostToken !== hostToken) return null;
  room.lastActivity = Date.now();
  return room;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.size });
});

app.get('/api/lan-info', (_req, res) => {
  res.json({ lanIp: getLanIp(), port: PORT });
});

if (process.env.NODE_ENV === 'production' || (process.env.NODE_ENV !== 'development' && fs.existsSync(path.join(DIST_DIR, 'index.html')))) {
  app.use(express.static(DIST_DIR));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

io.on('connection', (socket) => {
  socket.on('host:create', (_payload, cb) => {
    const pin = generatePin();
    const hostToken = randomUUID();
    const room = {
      pin,
      hostToken,
      hostSocketId: socket.id,
      status: 'lobby',
      pattern: 'line',
      round: 1,
      deck: createShuffledDeck(),
      calledNumbers: [],
      players: new Map(),
      winners: [],
      lastActivity: Date.now(),
    };
    rooms.set(pin, room);
    socket.join(`room:${pin}`);
    socket.data = { role: 'host', pin };
    cb?.({ ok: true, pin, hostToken, state: serializePublicRoom(room) });
  });

  socket.on('host:rejoin', ({ pin, hostToken }, cb) => {
    const room = getRoomIfHost(pin, hostToken);
    if (!room) {
      cb?.({ ok: false, error: 'Room expired or invalid host token.' });
      return;
    }
    room.hostSocketId = socket.id;
    socket.join(`room:${room.pin}`);
    socket.data = { role: 'host', pin: room.pin };
    cb?.({ ok: true, state: serializePublicRoom(room) });
  });

  socket.on('host:setPattern', ({ pin, hostToken, pattern }, cb) => {
    const room = getRoomIfHost(pin, hostToken);
    if (!room) {
      cb?.({ ok: false, error: 'Unauthorized.' });
      return;
    }
    if (!PATTERNS[pattern]) {
      cb?.({ ok: false, error: 'Invalid pattern.' });
      return;
    }
    room.pattern = pattern;
    io.to(`room:${room.pin}`).emit('room:updated', serializePublicRoom(room));
    cb?.({ ok: true });
  });

  socket.on('host:startGame', ({ pin, hostToken }, cb) => {
    const room = getRoomIfHost(pin, hostToken);
    if (!room) {
      cb?.({ ok: false, error: 'Unauthorized.' });
      return;
    }
    room.status = 'playing';
    io.to(`room:${room.pin}`).emit('room:updated', serializePublicRoom(room));
    cb?.({ ok: true });
  });

  socket.on('host:drawNumber', ({ pin, hostToken }, cb) => {
    const room = getRoomIfHost(pin, hostToken);
    if (!room) {
      cb?.({ ok: false, error: 'Unauthorized.' });
      return;
    }
    if (room.status === 'lobby') {
      room.status = 'playing';
    }
    if (room.deck.length === 0) {
      cb?.({ ok: false, error: 'All 75 numbers have been drawn!' });
      return;
    }
    const number = room.deck.pop();
    room.calledNumbers.push(number);
    const ball = { number, letter: getLetterForNumber(number) };
    const state = serializePublicRoom(room);
    io.to(`room:${room.pin}`).emit('game:numberDrawn', { ball, state });
    cb?.({ ok: true, ball, state });
  });

  socket.on('host:newRound', ({ pin, hostToken }, cb) => {
    const room = getRoomIfHost(pin, hostToken);
    if (!room) {
      cb?.({ ok: false, error: 'Unauthorized.' });
      return;
    }
    room.round += 1;
    room.status = 'playing';
    room.deck = createShuffledDeck();
    room.calledNumbers = [];
    room.winners = [];

    for (const player of room.players.values()) {
      player.card = generateCard();
      player.marked = createEmptyMarked();
      if (player.socketId) {
        io.to(player.socketId).emit('player:newCard', {
          card: player.card,
          marked: player.marked,
          round: room.round,
        });
      }
    }

    const state = serializePublicRoom(room);
    io.to(`room:${room.pin}`).emit('room:updated', state);
    cb?.({ ok: true, state });
  });

  socket.on('player:join', ({ pin, name, playerId }, cb) => {
    const cleanPin = String(pin ?? '').trim();
    const cleanName = String(name ?? '').trim().slice(0, 20);
    const room = rooms.get(cleanPin);

    if (!room) {
      cb?.({ ok: false, error: 'Room not found. Check the PIN and try again.' });
      return;
    }
    room.lastActivity = Date.now();

    // Reconnection path
    if (playerId && room.players.has(playerId)) {
      const existing = room.players.get(playerId);
      existing.socketId = socket.id;
      existing.connected = true;
      if (cleanName) existing.name = cleanName;
      socket.join(`room:${room.pin}`);
      socket.data = { role: 'player', pin: room.pin, playerId: existing.playerId };
      io.to(`room:${room.pin}`).emit('room:updated', serializePublicRoom(room));
      cb?.({
        ok: true,
        player: {
          playerId: existing.playerId,
          name: existing.name,
          card: existing.card,
          marked: existing.marked,
        },
        state: serializePublicRoom(room),
      });
      return;
    }

    if (!cleanName) {
      cb?.({ ok: false, error: 'Please enter a nickname.' });
      return;
    }

    const newPlayerId = randomUUID();
    const player = {
      playerId: newPlayerId,
      name: cleanName,
      card: generateCard(),
      marked: createEmptyMarked(),
      socketId: socket.id,
      connected: true,
      joinedAt: Date.now(),
    };
    room.players.set(newPlayerId, player);
    socket.join(`room:${room.pin}`);
    socket.data = { role: 'player', pin: room.pin, playerId: newPlayerId };

    const state = serializePublicRoom(room);
    io.to(`room:${room.pin}`).emit('room:updated', state);
    cb?.({
      ok: true,
      player: {
        playerId: player.playerId,
        name: player.name,
        card: player.card,
        marked: player.marked,
      },
      state,
    });
  });

  socket.on('player:toggleCell', ({ pin, playerId, row, col }, cb) => {
    const room = rooms.get(String(pin));
    const player = room?.players.get(playerId);
    if (!room || !player) {
      cb?.({ ok: false });
      return;
    }
    if (row < 0 || row > 4 || col < 0 || col > 4 || (row === 2 && col === 2)) {
      cb?.({ ok: false });
      return;
    }
    room.lastActivity = Date.now();
    player.marked[row][col] = !player.marked[row][col];
    cb?.({ ok: true, marked: player.marked });
  });

  socket.on('player:claimBingo', ({ pin, playerId }, cb) => {
    const room = rooms.get(String(pin));
    const player = room?.players.get(playerId);
    if (!room || !player) {
      cb?.({ ok: false, error: 'Session expired. Please rejoin.' });
      return;
    }
    room.lastActivity = Date.now();

    if (room.winners.some((w) => w.playerId === playerId)) {
      cb?.({ ok: false, error: 'You already won this round!' });
      return;
    }

    const result = validateBingo(player.card, player.marked, room.calledNumbers, room.pattern);
    if (!result.valid) {
      cb?.({ ok: false, error: result.reason });
      return;
    }

    const winner = {
      playerId: player.playerId,
      name: player.name,
      card: player.card,
      marked: player.marked,
      winningCells: result.winningCells,
      calledCount: room.calledNumbers.length,
      timestamp: Date.now(),
    };
    room.winners.push(winner);

    const state = serializePublicRoom(room);
    io.to(`room:${room.pin}`).emit('game:winner', { winner, state });
    cb?.({ ok: true, winner });
  });

  socket.on('disconnect', () => {
    const { role, pin, playerId } = socket.data ?? {};
    if (!pin) return;
    const room = rooms.get(pin);
    if (!room) return;
    if (role === 'player' && playerId) {
      const player = room.players.get(playerId);
      if (player && player.socketId === socket.id) {
        player.connected = false;
        io.to(`room:${room.pin}`).emit('room:updated', serializePublicRoom(room));
      }
    }
  });
});

// Clean up stale rooms periodically
setInterval(() => {
  const now = Date.now();
  for (const [pin, room] of rooms.entries()) {
    if (now - room.lastActivity > ROOM_TTL_MS) {
      rooms.delete(pin);
    }
  }
}, 15 * 60 * 1000).unref();

httpServer.listen(PORT, () => {
  console.log(`BingoLive server listening on http://localhost:${PORT}`);
});
