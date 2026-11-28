import { createMiddleware } from 'hono/factory';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { AppEnv } from '../types';

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function getJwks(teamDomain: string) {
  const cached = jwksCache.get(teamDomain);
  if (cached) return cached;

  const jwks = createRemoteJWKSet(
    new URL(`https://${teamDomain}/cdn-cgi/access/certs`),
  );
  jwksCache.set(teamDomain, jwks);
  return jwks;
}

function readCookie(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;

  for (const part of cookieHeader.split(';')) {
    const [rawKey, ...rawValue] = part.trim().split('=');
    if (rawKey === name) {
      return decodeURIComponent(rawValue.join('='));
    }
  }

  return undefined;
}

export const accessAuth = createMiddleware<AppEnv>(async (c, next) => {
  if (c.env.DEV_AUTH_EMAIL) {
    c.set('user', { email: c.env.DEV_AUTH_EMAIL });
    await next();
    return;
  }

  const teamDomain = c.env.ACCESS_TEAM_DOMAIN;
  const audience = c.env.ACCESS_AUD;

  if (!teamDomain || !audience) {
    return c.json({ error: 'access_not_configured' }, 500);
  }

  const token =
    c.req.header('Cf-Access-Jwt-Assertion') ??
    readCookie(c.req.header('Cookie'), 'CF_Authorization');

  if (!token) {
    return c.json({ error: 'unauthorized' }, 401);
  }

  try {
    const { payload } = await jwtVerify(token, getJwks(teamDomain), {
      issuer: `https://${teamDomain}`,
      audience,
    });

    const email =
      typeof payload.email === 'string' ? payload.email : String(payload.sub ?? 'unknown');

    c.set('user', {
      email,
      name: typeof payload.name === 'string' ? payload.name : undefined,
    });

    await next();
  } catch {
    return c.json({ error: 'invalid_token' }, 401);
  }
});
