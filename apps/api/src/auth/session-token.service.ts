import { HttpStatus, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

import { UserStatus } from '@prisma/client';

import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../prisma/prisma.service';
import type { AccessTokenPayload } from './types/authenticated-user';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresIn: number;
  refreshTokenExpiresAt: string;
}

@Injectable()
export class SessionTokenService {
  private readonly accessTokenTtl = Number(process.env.JWT_ACCESS_TTL_SECONDS ?? 900);
  private readonly refreshTokenTtlDays = Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 7);
  private readonly hashPepper =
    process.env.AUTH_HASH_PEPPER ?? 'gestor-sgsst-development-pepper-change-me';

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async createSession(
    userId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<TokenPair> {
    const sessionId = randomUUID();
    const refreshToken = this.createRefreshToken(sessionId);
    const expiresAt = this.refreshExpiration();

    await this.prisma.userSession.create({
      data: {
        id: sessionId,
        userId,
        refreshTokenHash: this.digest(refreshToken),
        expiresAt,
        ipHash: ipAddress ? this.digest(ipAddress) : null,
        userAgent: userAgent?.slice(0, 500) ?? null,
      },
    });

    return this.issuePair(userId, sessionId, refreshToken, expiresAt);
  }

  async rotate(refreshToken: string): Promise<TokenPair> {
    const sessionId = this.extractSessionId(refreshToken);
    const providedHash = this.digest(refreshToken);
    const session = await this.prisma.userSession.findUnique({
      where: { id: sessionId },
      include: { user: true },
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= new Date() ||
      !this.safeEqual(session.refreshTokenHash, providedHash)
    ) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_REFRESH_TOKEN',
        'La sesión no es válida o ya expiró.',
      );
    }

    if (session.user.status !== UserStatus.ACTIVE || session.user.deletedAt) {
      await this.prisma.userSession.updateMany({
        where: { id: session.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'SESSION_NOT_ACTIVE',
        'La sesión ya no está activa.',
      );
    }

    const rotatedToken = this.createRefreshToken(session.id);
    const rotatedHash = this.digest(rotatedToken);
    const expiresAt = this.refreshExpiration();
    const updated = await this.prisma.userSession.updateMany({
      where: {
        id: session.id,
        refreshTokenHash: providedHash,
        revokedAt: null,
      },
      data: { refreshTokenHash: rotatedHash, expiresAt },
    });

    if (updated.count !== 1) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'REFRESH_TOKEN_REUSED',
        'La sesión cambió y el token ya no puede utilizarse.',
      );
    }

    return this.issuePair(session.userId, session.id, rotatedToken, expiresAt);
  }

  async revokeSession(sessionId: string): Promise<void> {
    await this.prisma.userSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllUserSessions(userId: string): Promise<number> {
    const result = await this.prisma.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return result.count;
  }

  verifyAccessToken(token: string): Promise<AccessTokenPayload> {
    return this.jwt.verifyAsync<AccessTokenPayload>(token);
  }

  private async issuePair(
    userId: string,
    sessionId: string,
    refreshToken: string,
    refreshExpiresAt: Date,
  ): Promise<TokenPair> {
    const payload: AccessTokenPayload = { sub: userId, sid: sessionId, type: 'access' };
    const accessToken = await this.jwt.signAsync(payload, {
      expiresIn: this.accessTokenTtl,
    });

    return {
      accessToken,
      refreshToken,
      accessTokenExpiresIn: this.accessTokenTtl,
      refreshTokenExpiresAt: refreshExpiresAt.toISOString(),
    };
  }

  private createRefreshToken(sessionId: string): string {
    return `${sessionId}.${randomBytes(48).toString('base64url')}`;
  }

  private extractSessionId(token: string): string {
    const [sessionId, secret, ...extra] = token.split('.');

    if (
      !sessionId ||
      !secret ||
      extra.length > 0 ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        sessionId,
      )
    ) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_REFRESH_TOKEN',
        'La sesión no es válida o ya expiró.',
      );
    }

    return sessionId;
  }

  private digest(value: string): string {
    return createHash('sha256').update(`${this.hashPepper}:${value}`).digest('hex');
  }

  private safeEqual(expected: string, provided: string): boolean {
    const expectedBuffer = Buffer.from(expected);
    const providedBuffer = Buffer.from(provided);

    return (
      expectedBuffer.length === providedBuffer.length &&
      timingSafeEqual(expectedBuffer, providedBuffer)
    );
  }

  private refreshExpiration(): Date {
    const expiresAt = new Date();
    expiresAt.setUTCDate(expiresAt.getUTCDate() + this.refreshTokenTtlDays);
    return expiresAt;
  }
}

