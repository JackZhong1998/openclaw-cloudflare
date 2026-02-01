import { useState } from 'react';
import type { ApiKeyInfo, Channel } from './types';
import { ChannelsCard } from './ChannelsCard';

interface SettingsPanelProps {
  apiKeys: ApiKeyInfo[];
  channels: Channel[];
  onChannelsChange: (ch: Channel[]) => void;
  onRefresh: () => void;
  full?: boolean;
}

const PROVIDERS = [
  { id: 'anthropic', name: 'Claude (Anthropic)', key: 'anthropic', placeholder: 'sk-ant-...' },
  { id: 'openai', name: 'OpenAI', key: 'openai', placeholder: 'sk-...' },
] as const;

export function SettingsPanel({
  apiKeys,
  channels,
  onChannelsChange,
  onRefresh,
  full,
}: SettingsPanelProps) {
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [keyValue, setKeyValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const saveKey = async (provider: string) => {
    if (!keyValue.trim()) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch('/api/api-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, key: keyValue.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || res.statusText);
      setMessage({ type: 'ok', text: '已保存' });
      onRefresh();
      setEditingKey(null);
      setKeyValue('');
    } catch (e) {
      setMessage({ type: 'err', text: e instanceof Error ? e.message : '保存失败' });
    } finally {
      setSaving(false);
    }
  };

  const removeKey = async (provider: string) => {
    if (!confirm(`确定删除 ${provider} API Key？`)) return;
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/api-keys/${provider}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(res.statusText);
      setMessage({ type: 'ok', text: '已删除' });
      onRefresh();
      setEditingKey(null);
    } catch (e) {
      setMessage({ type: 'err', text: e instanceof Error ? e.message : '删除失败' });
    } finally {
      setSaving(false);
    }
  };

  const hasKey = (provider: string) => apiKeys.some((k) => k.provider === provider);
  const getMasked = (provider: string) => apiKeys.find((k) => k.provider === provider)?.key_masked;

  return (
    <div className={`card settings-panel ${full ? 'full' : ''}`}>
      <h2>API Keys</h2>
      <p className="desc">
        添加您的 Claude / OpenAI 等 API Key，用于在 NowBuild 中体验 OpenClaw 的完整能力（对话、任务、浏览器能力等）。
        密钥仅存储在您的账户下，用于连接云端 OpenClaw 时注入。
      </p>

      {PROVIDERS.map((p) => {
        const has = hasKey(p.key);
        const isEditing = editingKey === p.key;

        return (
          <div key={p.id} className="settings-block">
            <div className="settings-block-header">
              <h3>{p.name}</h3>
              {!isEditing ? (
                <div className="channel-actions">
                  {has && (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => {
                          setEditingKey(p.key);
                          setKeyValue('');
                        }}
                      >
                        更换
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost danger"
                        onClick={() => removeKey(p.key)}
                        disabled={saving}
                      >
                        删除
                      </button>
                    </>
                  )}
                  {!has && (
                    <button type="button" className="btn btn-primary" onClick={() => setEditingKey(p.key)}>
                      添加
                    </button>
                  )}
                </div>
              ) : (
                <div className="channel-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => { setEditingKey(null); setKeyValue(''); }} disabled={saving}>
                    取消
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => saveKey(p.key)}
                    disabled={saving || !keyValue.trim()}
                  >
                    {saving ? '保存中…' : '保存'}
                  </button>
                </div>
              )}
            </div>

            {isEditing && (
              <div className="channel-form">
                <label className="field">
                  <span>API Key</span>
                  <input
                    type="password"
                    value={keyValue}
                    onChange={(e) => setKeyValue(e.target.value)}
                    placeholder={p.placeholder}
                  />
                </label>
              </div>
            )}

            {!isEditing && has && (
              <p className="config-summary">已设置：{getMasked(p.key)}</p>
            )}
          </div>
        );
      })}

      {message && <p className={`message ${message.type}`}>{message.text}</p>}

      <hr className="settings-divider" />

      <ChannelsCard
        channels={channels}
        onChannelsChange={onChannelsChange}
        onRefresh={onRefresh}
      />
    </div>
  );
}
