import { io, type Socket } from 'socket.io-client';

export function createGameSocket(): Socket {
  return io({
    transports: ['websocket', 'polling'],
  });
}
