/**
 * NowBuild - Agent 平台 SaaS Console Worker
 * 用户自带 API Key 体验 OpenClaw，控制台管理状态、对话、文档与人机协作
 */
import { Hono } from 'hono';
import { createAccessMiddleware } from './auth';
import {
  getOrCreateUser,
  getChannelConfig,
  upsertChannelConfig,
  deleteChannelConfig,
  getUserByToken,
  getApiKeys,
  setApiKey,
  deleteApiKey,
} from './db';
import type { Env } from './env';

const app = new Hono<{ Bindings: Env; Variables: { accessEmail: string } }>();

// ========== 静态资源 (Console SPA) ==========
app.get('*', async (c) => {
  const url = new URL(c.req.url);
  if (url.pathname.startsWith('/api') || url.pathname.startsWith('/gateway')) {
    return await c.next();
  }
  return c.env.ASSETS.fetch(c.req.raw);
});

// ========== 需要 Access 认证的路由 ==========
app.use('/api/*', createAccessMiddleware());

// 当前用户信息 + gateway token
app.get('/api/me', async (c) => {
  const email = c.get('accessEmail');
  const user = await getOrCreateUser(c.env.DB, email);
  const baseUrl = new URL(c.req.url).origin;
  return c.json({
    email: user.email,
    gateway_token: user.gateway_token,
    gateway_url: `${baseUrl}/gateway?token=${user.gateway_token}`,
    control_ui_url: `${baseUrl}/gateway?token=${user.gateway_token}`,
  });
});

// 通道配置列表
app.get('/api/channels', async (c) => {
  const email = c.get('accessEmail');
  const user = await getOrCreateUser(c.env.DB, email);
  const configs = await getChannelConfig(c.env.DB, user.id);
  return c.json({
    channels: configs.map((r) => ({
      platform: r.platform,
      config: JSON.parse(r.config_json) as Record<string, string>,
      updated_at: r.updated_at,
    })),
  });
});

// 保存通道配置 (飞书 / telegram)
app.post('/api/channels', async (c) => {
  const email = c.get('accessEmail');
  const user = await getOrCreateUser(c.env.DB, email);
  const body = await c.req.json<{ platform: string; config: Record<string, string> }>();
  const { platform, config } = body;
  if (!platform || !config || typeof config !== 'object') {
    return c.json({ error: 'platform and config required' }, 400);
  }
  const allowed = ['telegram', 'feishu'];
  if (!allowed.includes(platform.toLowerCase())) {
    return c.json({ error: 'platform must be telegram or feishu' }, 400);
  }
  await upsertChannelConfig(c.env.DB, user.id, platform.toLowerCase(), config);
  return c.json({ ok: true });
});

// 删除通道配置
app.delete('/api/channels/:platform', async (c) => {
  const email = c.get('accessEmail');
  const user = await getOrCreateUser(c.env.DB, email);
  const platform = c.req.param('platform');
  await deleteChannelConfig(c.env.DB, user.id, platform);
  return c.json({ ok: true });
});

// API Keys（用户自带 Claude / OpenAI 等）
app.get('/api/api-keys', async (c) => {
  const email = c.get('accessEmail');
  const user = await getOrCreateUser(c.env.DB, email);
  const keys = await getApiKeys(c.env.DB, user.id);
  return c.json({ api_keys: keys });
});

app.post('/api/api-keys', async (c) => {
  const email = c.get('accessEmail');
  const user = await getOrCreateUser(c.env.DB, email);
  const body = await c.req.json<{ provider: string; key: string }>().catch(() => ({}));
  const { provider, key } = body;
  if (!provider || !key || typeof key !== 'string') {
    return c.json({ error: 'provider and key required' }, 400);
  }
  const normalized = provider.toLowerCase().replace(/\s/g, '');
  const prov = normalized === 'claude' ? 'anthropic' : normalized;
  if (!['anthropic', 'openai'].includes(prov)) {
    return c.json({ error: 'provider must be anthropic (Claude) or openai' }, 400);
  }
  await setApiKey(c.env.DB, user.id, prov, key.trim());
  return c.json({ ok: true });
});

app.delete('/api/api-keys/:provider', async (c) => {
  const email = c.get('accessEmail');
  const user = await getOrCreateUser(c.env.DB, email);
  const provider = c.req.param('provider').toLowerCase().replace(/\s/g, '');
  const prov = provider === 'claude' ? 'anthropic' : provider;
  await deleteApiKey(c.env.DB, user.id, prov);
  return c.json({ ok: true });
});

// OpenClaw 状态（是否可连、最后活动等）
app.get('/api/status', async (c) => {
  const email = c.get('accessEmail');
  const user = await getOrCreateUser(c.env.DB, email);
  const base = c.env.MOLTWORKER_URL?.replace(/\/$/, '') || '';
  const controlUrl = `${new URL(c.req.url).origin}/gateway?token=${user.gateway_token}`;
  let gateway_status: 'unknown' | 'ok' | 'unreachable' = 'unknown';
  if (base && c.env.MOLTWORKER_MASTER_TOKEN) {
    try {
      const res = await fetch(`${base}/?token=${encodeURIComponent(c.env.MOLTWORKER_MASTER_TOKEN)}`, {
        method: 'HEAD',
        signal: AbortSignal.timeout(8000),
      });
      gateway_status = res.ok ? 'ok' : 'unreachable';
    } catch {
      gateway_status = 'unreachable';
    }
  }
  return c.json({
    gateway_status,
    control_url: controlUrl,
    message:
      gateway_status === 'ok'
        ? 'OpenClaw 已就绪'
        : gateway_status === 'unreachable'
          ? '无法连接云端 OpenClaw，请检查 MOLTWORKER_URL'
          : '未配置 Gateway',
  });
});

// 文档列表（OpenClaw 输出）- 占位，后续可从 R2/容器同步
app.get('/api/documents', async (c) => {
  const email = c.get('accessEmail');
  await getOrCreateUser(c.env.DB, email);
  return c.json({ documents: [] });
});

// 待用户配合的操作（Human-in-the-loop）- 占位，后续由 OpenClaw 回调写入
app.get('/api/pending-actions', async (c) => {
  const email = c.get('accessEmail');
  await getOrCreateUser(c.env.DB, email);
  return c.json({ pending_actions: [] });
});

// 连接：将当前用户的通道配置推送到 Moltworker
app.post('/api/connect', async (c) => {
  const email = c.get('accessEmail');
  const user = await getOrCreateUser(c.env.DB, email);
  const body = await c.req.json<{ platform: string }>().catch(() => ({}));
  const platform = body?.platform;
  if (!platform || !['telegram', 'feishu'].includes(platform.toLowerCase())) {
    return c.json({ error: 'platform required (telegram or feishu)' }, 400);
  }

  const configs = await getChannelConfig(c.env.DB, user.id);
  const channel = configs.find((r) => r.platform === platform.toLowerCase());
  if (!channel) {
    return c.json({ error: '请先保存该通道配置' }, 400);
  }

  const base = c.env.MOLTWORKER_URL?.replace(/\/$/, '') || '';
  const master = c.env.MOLTWORKER_MASTER_TOKEN;
  if (!base || !master) {
    return c.json({ error: 'Gateway 未配置，无法连接 (MOLTWORKER_URL / MOLTWORKER_MASTER_TOKEN)' }, 503);
  }

  const config = JSON.parse(channel.config_json) as Record<string, string>;
  const payload = {
    gateway_token: user.gateway_token,
    platform: platform.toLowerCase(),
    config,
  };

  try {
    const res = await fetch(`${base}/api/channels?token=${encodeURIComponent(master)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const text = await res.text();
      let detail = text;
      try {
        const j = JSON.parse(text) as { error?: string; message?: string };
        detail = j.error || j.message || text;
      } catch {
        // use text as is
      }
      return c.json(
        {
          error: 'Moltworker 连接失败',
          detail: detail || res.statusText,
          status: res.status,
        },
        res.status >= 500 ? 502 : 400
      );
    }

    return c.json({ ok: true, message: '已连接' });
  } catch (e) {
    console.error('Connect to Moltworker failed:', e);
    return c.json(
      { error: '请求 Moltworker 失败', detail: e instanceof Error ? e.message : String(e) },
      502
    );
  }
});

// ========== Gateway 代理：用户用 token 访问，我们代理到 Moltworker 并带上 master token ==========
const gatewayBase = new Hono<{ Bindings: Env }>();

gatewayBase.all('*', async (c) => {
  const token = c.req.query('token') || new URL(c.req.url).searchParams.get('token');
  if (!token) {
    return c.json({ error: 'Missing token. Use ?token=YOUR_GATEWAY_TOKEN' }, 401);
  }

  const user = await getUserByToken(c.env.DB, token);
  if (!user) {
    return c.json({ error: 'Invalid gateway token' }, 403);
  }

  const base = c.env.MOLTWORKER_URL?.replace(/\/$/, '') || '';
  const master = c.env.MOLTWORKER_MASTER_TOKEN;
  if (!base || !master) {
    return c.json({ error: 'Gateway proxy not configured (MOLTWORKER_URL / MOLTWORKER_MASTER_TOKEN)' }, 503);
  }

  const url = new URL(c.req.url);
  const pathSeg = url.pathname.replace(/^\/gateway/, '') || '/';
  const targetUrl = new URL(pathSeg, base);
  targetUrl.searchParams.set('token', master);

  const isWebSocket = c.req.raw.headers.get('Upgrade')?.toLowerCase() === 'websocket';

  if (isWebSocket) {
    const pair = new WebSocketPair();
    const [clientWs, serverWs] = [pair[0], pair[1]];
    const upstreamRes = await fetch(targetUrl.toString(), {
      method: 'GET',
      headers: {
        Upgrade: 'websocket',
        'Sec-WebSocket-Version': '13',
        'Sec-WebSocket-Key': c.req.raw.headers.get('Sec-WebSocket-Key') || '',
      },
      redirect: 'manual',
    });
    const upstreamWs = upstreamRes.webSocket;
    if (!upstreamWs) {
      return new Response('Upstream WebSocket unavailable', { status: 502 });
    }
    serverWs.accept();
    upstreamWs.accept();
    serverWs.addEventListener('message', (e) => {
      if (upstreamWs.readyState === WebSocket.OPEN) upstreamWs.send(e.data);
    });
    upstreamWs.addEventListener('message', (e) => {
      if (serverWs.readyState === WebSocket.OPEN) serverWs.send(e.data);
    });
    serverWs.addEventListener('close', () => upstreamWs.close());
    upstreamWs.addEventListener('close', () => serverWs.close());
    return new Response(null, { status: 101, webSocket: clientWs });
  }

  const headers = new Headers(c.req.raw.headers);
  headers.delete('cf-connecting-ip');
  headers.delete('cf-ray');
  const res = await fetch(targetUrl.toString(), {
    method: c.req.method,
    headers,
    body: c.req.raw.body,
    redirect: 'manual',
  });

  const outHeaders = new Headers(res.headers);
  outHeaders.delete('content-encoding');
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers: outHeaders,
  });
});

app.route('/gateway', gatewayBase);

// WebSocket 代理需要单独处理：/gateway/ws 等
// 上面 * 会匹配 /gateway/ws，但 fetch 到 Moltworker 的 WebSocket 需要把 path 改成 /ws
// Moltworker 的 Control UI 是 / 和 /ws，所以 target 应该是 base + path 且 path 为 / 或 /ws 等
// 当前 path = pathname.replace(/^\/gateway/, '') => /ws 或 / 等，targetUrl = base + path，正确

export default app;
