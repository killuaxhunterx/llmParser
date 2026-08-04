import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Rejects any request lacking a valid `Authorization: Bearer <apiKey>`
 * header — 401 when the header is missing entirely (no credential was
 * presented), 403 when one was presented but doesn't match the configured
 * shared key (co-politics2's only credential — see issue #7).
 */
export function createApiKeyAuth(apiKey: string): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const header = req.header('authorization');
    if (!header) {
      res.status(401).json({ error: 'missing Authorization header' });
      return;
    }

    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || token !== apiKey) {
      res.status(403).json({ error: 'invalid API key' });
      return;
    }

    next();
  };
}
