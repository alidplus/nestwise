import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Actor } from './actor';

@Injectable()
export class SessionTokenService {
  constructor(private readonly config: ConfigService) {}

  issue(actor: Actor): string {
    const payload = Buffer.from(JSON.stringify(actor)).toString('base64url');
    return `${payload}.${this.sign(payload)}`;
  }

  verify(authorization: string | undefined): Actor | null {
    if (!authorization?.startsWith('Bearer ')) return null;
    const token = authorization.slice('Bearer '.length);
    const splitAt = token.lastIndexOf('.');
    if (splitAt <= 0) return null;
    const payload = token.slice(0, splitAt);
    const signature = token.slice(splitAt + 1);
    const expected = this.sign(payload);
    const actual = Buffer.from(signature);
    const wanted = Buffer.from(expected);
    if (actual.length !== wanted.length || !timingSafeEqual(actual, wanted)) return null;
    return parseActor(Buffer.from(payload, 'base64url').toString('utf8'));
  }

  private sign(payload: string): string {
    const secret = this.config.getOrThrow<string>('sessionSecret');
    return createHmac('sha256', secret).update(payload).digest('base64url');
  }
}

function parseActor(json: string): Actor | null {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  const role = record.role;
  if (typeof record.userId !== 'string') return null;
  if (record.tenantId !== null && typeof record.tenantId !== 'string') return null;
  if (role !== 'owner' && role !== 'member' && role !== null) return null;
  return {
    userId: record.userId,
    tenantId: record.tenantId,
    role,
  };
}
