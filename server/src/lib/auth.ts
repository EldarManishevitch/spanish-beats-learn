import type { NextFunction, Request, Response } from 'express';
import PocketBase from 'pocketbase';
import { pbAsUser } from './pocketbaseAdmin.js';

export interface AuthedRequest extends Request {
  userId?: string;
  userToken?: string;
  pbUser?: PocketBase;
}

/** Verifies the caller's PocketBase auth token and attaches userId + a scoped client. 401s otherwise. */
export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing Authorization: Bearer <token>' });

  try {
    const client = pbAsUser(token);
    const { record } = await client.collection('users').authRefresh();
    req.userId = record.id;
    req.userToken = token;
    req.pbUser = client;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session' });
  }
}
