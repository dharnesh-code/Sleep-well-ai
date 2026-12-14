import { createHash, timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';

function matchesSecret(actual: string, expected: string): boolean {
  const actualHash = createHash('sha256').update(actual).digest();
  const expectedHash = createHash('sha256').update(expected).digest();
  return timingSafeEqual(actualHash, expectedHash);
}

export function createBasicAuthMiddleware(username: string, password: string): RequestHandler {
  return (req, res, next) => {
    const authorization = req.get('authorization');
    if (!authorization || !/^Basic\s+/i.test(authorization)) {
      res.setHeader('WWW-Authenticate', 'Basic realm="SleepWell AI", charset="UTF-8"');
      res.status(401).send('Authentication required.');
      return;
    }

    const encodedCredentials = authorization.replace(/^Basic\s+/i, '');
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encodedCredentials)) {
      res.setHeader('WWW-Authenticate', 'Basic realm="SleepWell AI", charset="UTF-8"');
      res.status(401).send('Authentication required.');
      return;
    }

    const credentials = Buffer.from(encodedCredentials, 'base64').toString('utf8');
    const separator = credentials.indexOf(':');
    const usernameMatches = separator >= 0 && matchesSecret(credentials.slice(0, separator), username);
    const passwordMatches = separator >= 0 && matchesSecret(credentials.slice(separator + 1), password);
    if (!usernameMatches || !passwordMatches) {
      res.setHeader('WWW-Authenticate', 'Basic realm="SleepWell AI", charset="UTF-8"');
      res.status(401).send('Authentication required.');
      return;
    }

    next();
  };
}

export function createSameOriginWriteGuard(): RequestHandler {
  return (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      next();
      return;
    }

    const origin = req.get('origin');
    if (!origin || req.get('sec-fetch-site') === 'cross-site') {
      res.status(403).send('Cross-origin write rejected.');
      return;
    }

    let originMatchesRequest = false;
    try {
      originMatchesRequest = new URL(origin).origin === `${req.protocol}://${req.get('host')}`;
    } catch {
      originMatchesRequest = false;
    }

    if (!originMatchesRequest) {
      res.status(403).send('Cross-origin write rejected.');
      return;
    }

    next();
  };
}
