import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, ExternalLink, Home, RefreshCw } from 'lucide-react';
import { createGameSocket } from '../lib/socket.js';
import type { Socket } from 'socket.io-client';

export const SimulatorPage: React.FC = () => {
  const socketRef = useRef<Socket | null>(null);
  const [roomCode, setRoomCode] = useState<string>('');
  const [status, setStatus] = useState('Creating local simulator room...');

  const bootRoom = () => {
    setRoomCode('');
    setStatus('Creating fresh simulator room...');
    socketRef.current?.disconnect();
    const socket = createGameSocket();
    socketRef.current = socket;

    socket.emit('create_room', { themeId: 'christmas' }, (res: { roomCode: string }) => {
      setRoomCode(res.roomCode);
      setStatus(`Room ${res.roomCode} live`);
    });
  };

  useEffect(() => {
    bootRoom();
    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  const handleSpawnBot = () => {
    if (!roomCode || !socketRef.current) return;
    socketRef.current.emit('spawn_bot_team', { roomCode });
  };

  return (
    <div className="sim-shell">
      <header className="sim-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Link to="/" className="btn btn-ghost btn-sm">
            <Home size={15} /> Home
          </Link>
          <strong className="font-display" style={{ fontSize: '1.1rem' }}>
            Local Multi-Screen Simulator
          </strong>
          {roomCode && <span className="badge badge-gold">ROOM {roomCode}</span>}
          <span style={{ fontSize: '0.84rem', opacity: 0.75 }}>{status}</span>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleSpawnBot}>
            <Bot size={15} /> Spawn Bot Team
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={bootRoom}>
            <RefreshCw size={15} /> New Room
          </button>
        </div>
      </header>

      {roomCode ? (
        <div className="sim-grid">
          <div className="sim-pane">
            <div className="sim-pane-header">
              <span>📺 TV Display (Cast Screen)</span>
              <a
                href={`/tv/${roomCode}`}
                target="_blank"
                rel="noreferrer"
                style={{ color: '#f59e0b', display: 'inline-flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}
              >
                Pop out <ExternalLink size={12} />
              </a>
            </div>
            <iframe title="TV Display Simulator" src={`/tv/${roomCode}`} />
          </div>

          <div className="sim-pane">
            <div className="sim-pane-header">
              <span>🎙️ Host Controller (Stella’s Screen)</span>
              <a
                href={`/host/${roomCode}`}
                target="_blank"
                rel="noreferrer"
                style={{ color: '#f59e0b', display: 'inline-flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}
              >
                Pop out <ExternalLink size={12} />
              </a>
            </div>
            <iframe title="Host Controller Simulator" src={`/host/${roomCode}`} />
          </div>

          <div className="sim-phones-row">
            <div className="sim-pane">
              <div className="sim-pane-header">
                <span>📱 Team Phone 1</span>
                <a
                  href={`/play/${roomCode}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: '#f59e0b', display: 'inline-flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}
                >
                  Pop out <ExternalLink size={12} />
                </a>
              </div>
              <iframe title="Team Phone 1 Simulator" src={`/play/${roomCode}`} />
            </div>

            <div className="sim-pane">
              <div className="sim-pane-header">
                <span>📱 Team Phone 2</span>
                <a
                  href={`/play/${roomCode}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: '#f59e0b', display: 'inline-flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}
                >
                  Pop out <ExternalLink size={12} />
                </a>
              </div>
              <iframe title="Team Phone 2 Simulator" src={`/play/${roomCode}`} />
            </div>
          </div>
        </div>
      ) : (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {status}
        </div>
      )}
    </div>
  );
};
