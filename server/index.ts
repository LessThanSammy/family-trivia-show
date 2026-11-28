import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import { Server } from 'socket.io';
import { GameEngine } from './gameEngine.js';
import type { AvatarConfig, ExpressionType, RoomSettings } from '../shared/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
});

const engine = new GameEngine(
  (roomCode) => broadcastRoom(roomCode),
  (roomCode, event, payload) => {
    io.to(`room:${roomCode}`).emit(event, payload);
    io.to(`host:${roomCode}`).emit(event, payload);
  }
);

function broadcastRoom(roomCode: string) {
  const room = engine.getRoom(roomCode);
  if (!room) return;
  io.to(`room:${roomCode}`).emit('room_state', engine.getPublicState(room));
  io.to(`host:${roomCode}`).emit('host_state', engine.getHostState(room));
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: 'family-trivia-show' });
});

app.get('/api/rooms/:code', (req, res) => {
  const room = engine.getRoom(req.params.code);
  if (!room) {
    res.status(404).json({ error: 'Room not found' });
    return;
  }
  res.json(engine.getPublicState(room));
});

io.on('connection', (socket) => {
  socket.on(
    'create_room',
    (
      payload: { themeId?: string } | undefined,
      cb?: (res: { roomCode: string; hostState: unknown }) => void
    ) => {
      const room = engine.createRoom(socket.id, payload?.themeId);
      socket.join(`host:${room.roomCode}`);
      const hostState = engine.getHostState(room);
      cb?.({ roomCode: room.roomCode, hostState });
      broadcastRoom(room.roomCode);
    }
  );

  socket.on(
    'join_host',
    (
      payload: { roomCode: string },
      cb?: (res: { ok: boolean; error?: string; hostState?: unknown }) => void
    ) => {
      const code = payload.roomCode.toUpperCase();
      const room = engine.attachHost(code, socket.id);
      if (!room) {
        cb?.({ ok: false, error: 'Room not found' });
        return;
      }
      socket.join(`host:${code}`);
      cb?.({ ok: true, hostState: engine.getHostState(room) });
      broadcastRoom(code);
    }
  );

  socket.on(
    'join_tv',
    (
      payload: { roomCode: string },
      cb?: (res: { ok: boolean; error?: string; roomState?: unknown }) => void
    ) => {
      const code = payload.roomCode.toUpperCase();
      const room = engine.getRoom(code);
      if (!room) {
        cb?.({ ok: false, error: 'Room not found' });
        return;
      }
      socket.join(`room:${code}`);
      cb?.({ ok: true, roomState: engine.getPublicState(room) });
    }
  );

  socket.on(
    'watch_lobby',
    (
      payload: { roomCode: string },
      cb?: (res: { ok: boolean; error?: string; roomState?: unknown }) => void
    ) => {
      const code = payload.roomCode.toUpperCase();
      const room = engine.getRoom(code);
      if (!room) {
        cb?.({ ok: false, error: 'Room not found' });
        return;
      }
      socket.join(`room:${code}`);
      cb?.({ ok: true, roomState: engine.getPublicState(room) });
    }
  );

  socket.on(
    'join_team',
    (
      payload: {
        roomCode: string;
        teamName: string;
        avatar: AvatarConfig;
        existingTeamId?: string;
      },
      cb?: (res: { ok: boolean; team?: unknown; error?: string; roomState?: unknown }) => void
    ) => {
      const code = payload.roomCode.toUpperCase();
      const result = engine.joinTeam(
        code,
        socket.id,
        payload.teamName,
        payload.avatar,
        payload.existingTeamId
      );
      if (result.error || !result.team) {
        cb?.({ ok: false, error: result.error ?? 'Could not join team' });
        return;
      }
      socket.join(`room:${code}`);
      const room = engine.getRoom(code)!;
      cb?.({ ok: true, team: result.team, roomState: engine.getPublicState(room) });
      broadcastRoom(code);
    }
  );

  socket.on('spawn_bot_team', (payload: { roomCode: string }, cb?: (res: { ok: boolean; error?: string }) => void) => {
    const code = payload.roomCode.toUpperCase();
    const res = engine.spawnBotTeam(code);
    if (res.error) {
      cb?.({ ok: false, error: res.error });
      return;
    }
    cb?.({ ok: true });
    broadcastRoom(code);
  });

  socket.on('update_settings', (payload: { roomCode: string; settings: Partial<RoomSettings> }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.updateSettings(code, payload.settings)) {
      broadcastRoom(code);
    }
  });

  socket.on('start_next_question', (payload: { roomCode: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.startNextQuestion(code)) {
      broadcastRoom(code);
    }
  });

  socket.on('toggle_pause', (payload: { roomCode: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.togglePause(code)) {
      broadcastRoom(code);
    }
  });

  socket.on('add_time', (payload: { roomCode: string; seconds?: number }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.addTime(code, payload.seconds ?? 15)) {
      broadcastRoom(code);
    }
  });

  socket.on(
    'submit_answer',
    (
      payload: { roomCode: string; teamId: string; answer: string },
      cb?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const code = payload.roomCode.toUpperCase();
      const res = engine.submitAnswer(code, payload.teamId, payload.answer);
      cb?.({ ok: res.ok, error: res.error });
      if (res.ok) broadcastRoom(code);
    }
  );

  socket.on(
    'grade_short_answer',
    (payload: { roomCode: string; teamId: string; grade: 'correct' | 'partial' | 'wrong' }) => {
      const code = payload.roomCode.toUpperCase();
      if (engine.gradeShortAnswer(code, payload.teamId, payload.grade)) {
        broadcastRoom(code);
      }
    }
  );

  socket.on('reveal_answer', (payload: { roomCode: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.revealAnswer(code)) {
      broadcastRoom(code);
    }
  });

  socket.on('advance_from_reveal', (payload: { roomCode: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.advanceFromReveal(code)) {
      broadcastRoom(code);
    }
  });

  socket.on('show_scoreboard', (payload: { roomCode: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.showScoreboard(code)) {
      broadcastRoom(code);
    }
  });

  socket.on(
    'update_expression',
    (payload: { roomCode: string; teamId: string; expression: ExpressionType }) => {
      const code = payload.roomCode.toUpperCase();
      if (engine.updateTeamExpression(code, payload.teamId, payload.expression)) {
        broadcastRoom(code);
      }
    }
  );

  socket.on('disconnect', () => {
    const code = engine.handleDisconnect(socket.id);
    if (code) broadcastRoom(code);
  });
});

// Serve production build if running in production
if (process.env.NODE_ENV === 'production') {
  const distDir = path.resolve(__dirname, '../dist');
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT ?? 3001);
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Family Trivia Show server listening on http://localhost:${PORT}`);
});
