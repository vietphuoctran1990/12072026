import 'fastify';
import '@fastify/jwt';
import type { Server as SocketServer } from 'socket.io';
import type { Role } from '@restaurant/shared';
import type { Db } from './db/index.js';

declare module 'fastify' {
  interface FastifyInstance {
    db: Db;
    io: SocketServer;
    authenticate: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireOwner: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
    notifyChanged: (entity: 'orders' | 'tables' | 'menu' | 'categories' | 'users') => void;
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { id: number; username: string; displayName: string; role: Role };
    user: { id: number; username: string; displayName: string; role: Role };
  }
}
