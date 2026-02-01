import { useState } from 'react';
import type { Channel } from './types';

interface ChannelsCardProps {
  channels: Channel[];
  onChannelsChange: (ch: Channel[]) => void;
  onRefresh: () => void;
}

const PLATFORMS = [
  { id: 'telegram', name: 'Telegram', fields: [{ key: 'bot_token', label: 'Bot Token', placeholder: '从 @BotFather 获取' }] },
  {
    id: 'feishu',
    name: '飞书',
    fields: [
      { key: 'app_id', label: 'App ID', placeholder: '飞书应用 App ID' },
      { key: 'app_secret', label: 'App Secret', placeholder: '飞书应用 App Secret' },
      { key: 'verification_token', label: 'Verification Token', placeholder: '事件订阅 Verification Token' },
    ],
  },
] as const;

export function ChannelsCard({ channels, onChannelsChange, onRefresh }: ChannelsCardProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [connecting, setConnecting] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const getConfig = (platform: string) => channels.find((c) => c.platform === platform)?.config ?? {};

  const startEdit = (platform: string) => {
    setEditing(platform);
    setForm(getConfig(platform));
    setMessage(null);
  };

  const cancelEdit = () => {
    setEditing(null);
    setForm({});
    setMessage(null);
  };

  const save = async (platform: string) => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch('/api/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform, config: form }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || res.statusText);
      }
      setMessage({ type: 'ok', text: '已保存' });
      onRefresh();
      setTimeout(() => {
        setEditing(null);
        setForm({});
        setMessage(null);
      }, 1500);
    } catch (e) {
      setMessage({ type: 'err', text: e instanceof Error ? e.message : '保存失败' });
    } finally {
      setSaving(false);
    }
  };

  const connect = async (platform: string) => {
    setConnecting(platform);
    setMessage(null);
    try {
      const res = await fetch('/api/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || data.error || res.statusText);
      }
      setMessage({ type: 'ok', text: data.message || '已连接' });
      setTimeout(() => setMessage(null), 3000);
    } catch (e) {
      setMessage({ type: 'err', text: e instanceof Error ? e.message : '连接失败' });
    } finally {
      setConnecting(null);
    }
  };

  const remove = async (platform: string) => {
    if (!confirm(`确定删除 ${platform} 配置？`)) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/channels/${platform}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(res.statusText);
      setMessage({ type: 'ok', text: '已删除' });
      onRefresh();
      setEditing(null);
      setForm({});
    } catch (e) {
      setMessage({ type: 'err', text: e instanceof Error ? e.message : '删除失败' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card channels-card">
      <h2>通道配置</h2>
      <p className="desc">
        配置飞书或 Telegram 后，可在对应应用中与云端 OpenClaw 对话。请先在飞书开放平台或 Telegram BotFather 创建应用/机器人，再将凭证填入下方。
      </p>

      {PLATFORMS.map((pf) => {
        const config = getConfig(pf.id);
        const hasConfig = Object.keys(config).length > 0;
        const isEditing = editing === pf.id;

        return (
          <div key={pf.id} className="channel-block">
            <div className="channel-header">
              <h3>{pf.name}</h3>
              {!isEditing ? (
                <div className="channel-actions">
                  {hasConfig && (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => connect(pf.id)}
                        disabled={connecting === pf.id}
                        title="将通道配置推送到云端 Moltworker"
                      >
                        {connecting === pf.id ? '连接中…' : '连接'}
                      </button>
                      <button type="button" className="btn btn-ghost danger" onClick={() => remove(pf.id)}>
                        删除
                      </button>
                    </>
                  )}
                  <button type="button" className="btn btn-secondary" onClick={() => startEdit(pf.id)}>
                    {hasConfig ? '编辑' : '配置'}
                  </button>
                </div>
              ) : (
                <div className="channel-actions">
                  <button type="button" className="btn btn-ghost" onClick={cancelEdit} disabled={saving}>
                    取消
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => save(pf.id)} disabled={saving}>
                    {saving ? '保存中…' : '保存'}
                  </button>
                </div>
              )}
            </div>

            {isEditing && (
              <div className="channel-form">
                {pf.fields.map((f) => (
                  <label key={f.key} className="field">
                    <span>{f.label}</span>
                    <input
                      type={f.key.includes('secret') ? 'password' : 'text'}
                      value={form[f.key] ?? ''}
                      onChange={(e) => setForm((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      placeholder={f.placeholder}
                    />
                  </label>
                ))}
              </div>
            )}

            {!isEditing && hasConfig && (
              <p className="config-summary">已配置：{Object.keys(config).map((k) => k).join(', ')}</p>
            )}
          </div>
        );
      })}

      {message && (
        <p className={`message ${message.type}`}>
          {message.text}
        </p>
      )}

      <p className="hint">
        Telegram：在 <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer">@BotFather</a> 创建 Bot 后获取 Token。
        飞书：在 <a href="https://open.feishu.cn/app" target="_blank" rel="noopener noreferrer">飞书开放平台</a> 创建应用后获取 App ID、App Secret，并在事件订阅中设置 Verification Token。
        保存配置后点击「连接」可将通道配置推送到云端 Moltworker；若 Moltworker 未实现接收接口，请在其部署中手动设置环境变量（TELEGRAM_BOT_TOKEN、飞书相关）。
      </p>
    </section>
  );
}
