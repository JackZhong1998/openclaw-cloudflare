import { useEffect, useState } from 'react';
import { ConsoleLayout } from './ConsoleLayout';
import type { Me, Channel, ApiKeyInfo, GatewayStatus, DocumentItem, PendingAction } from './types';

export default function App() {
  const [me, setMe] = useState<Me | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyInfo[]>([]);
  const [status, setStatus] = useState<GatewayStatus | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [pendingActions, setPendingActions] = useState<PendingAction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [meRes, chRes, keysRes, statusRes, docsRes, actionsRes] = await Promise.all([
        fetch('/api/me'),
        fetch('/api/channels'),
        fetch('/api/api-keys'),
        fetch('/api/status'),
        fetch('/api/documents'),
        fetch('/api/pending-actions'),
      ]);
      if (!meRes.ok) {
        if (meRes.status === 401) {
          setError('请先通过 Cloudflare Access 登录');
          return;
        }
        throw new Error(meRes.statusText);
      }
      if (!chRes.ok || !keysRes.ok || !statusRes.ok) throw new Error('API 请求失败');

      const meData = (await meRes.json()) as Me;
      const chData = (await chRes.json()) as { channels: Channel[] };
      const keysData = (await keysRes.json()) as { api_keys: ApiKeyInfo[] };
      const statusData = (await statusRes.json()) as GatewayStatus;
      const docsData = (await docsRes.json()) as { documents: DocumentItem[] };
      const actionsData = (await actionsRes.json()) as { pending_actions: PendingAction[] };

      setMe(meData);
      setChannels(chData.channels || []);
      setApiKeys(keysData.api_keys || []);
      setStatus(statusData);
      setDocuments(docsData.documents || []);
      setPendingActions(actionsData.pending_actions || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading && !me) {
    return (
      <div className="loading">
        <div className="spinner" />
        <p>加载中…</p>
      </div>
    );
  }

  if (error && !me) {
    return (
      <div className="error-page">
        <h1>无法访问 NowBuild 控制台</h1>
        <p>{error}</p>
        <p className="hint">请确保已配置 Cloudflare Access 并登录，或联系管理员。</p>
      </div>
    );
  }

  if (!me || !status) return null;

  return (
    <ConsoleLayout
      me={me}
      status={status}
      documents={documents}
      apiKeys={apiKeys}
      channels={channels}
      pendingActions={pendingActions}
      onRefresh={load}
      onChannelsChange={setChannels}
    />
  );
}
