import { createMiddleware } from 'hono/factory';
import * as jose from 'jose';
import type { Env } from './env';

export type AccessPayload = {
  email?: string;
  sub?: string;
  aud?: string;
};

/**
 * 从请求中读取 Cloudflare Access JWT（由 Access 注入的 header），验证并解析出 identity。
 * DEV_MODE=true 时跳过验证，使用 X-Dev-User-Email 或固定测试邮箱。
 */
export function createAccessMiddleware() {
  return createMiddleware<Env, string, { Variables: { accessEmail: string; accessPayload?: AccessPayload } }>(
    async (c, next) => {
      if (c.env.DEV_MODE === 'true') {
        const devEmail = c.req.header('X-Dev-User-Email') || 'dev@example.com';
        c.set('accessEmail', devEmail);
        return next();
      }

      const teamDomain = c.env.CF_ACCESS_TEAM_DOMAIN;
      const aud = c.env.CF_ACCESS_AUD;
      if (!teamDomain || !aud) {
        return c.json({ error: 'Access not configured' }, 503);
      }

      const jwtHeader = c.req.header('Cf-Access-Jwt-Assertion');
      if (!jwtHeader) {
        const accept = c.req.header('Accept') || '';
        if (accept.includes('text/html')) {
          return c.redirect('https://' + teamDomain.replace('.cloudflareaccess.com', '') + '.cloudflareaccess.com');
        }
        return c.json({ error: 'Missing Cf-Access-Jwt-Assertion' }, 401);
      }

      try {
        const jwksUrl = `https://${teamDomain}/cdn-cgi/access/certs`;
        const res = await fetch(jwksUrl);
        const jwks = await res.json() as jose.JWTVerifyGetKeyInput;
        const JWKS = jose.createRemoteJWKSet(new URL(jwksUrl));
        const { payload } = await jose.jwtVerify(jwtHeader, JWKS, { audience: aud });
        const email = (payload as { email?: string }).email || (payload as { sub?: string }).sub || '';
        if (!email) {
          return c.json({ error: 'No identity in token' }, 401);
        }
        c.set('accessEmail', email);
        c.set('accessPayload', payload as AccessPayload);
        return next();
      } catch (e) {
        console.error('JWT verify error:', e);
        return c.json({ error: 'Invalid token' }, 401);
      }
    }
  );
}
