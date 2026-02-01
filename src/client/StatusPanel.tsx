import type { GatewayStatus } from './types';

interface StatusPanelProps {
  status: GatewayStatus;
  onRefresh: () => void;
  full?: boolean;
}

export function StatusPanel({ status, onRefresh, full }: StatusPanelProps) {
  const isOk = status.gateway_status === 'ok';

  return (
    <div className={`card status-panel ${full ? 'full' : ''}`}>
      <h2>OpenClaw 状态</h2>
      <div className="status-row">
        <span className="status-dot" data-status={status.gateway_status} />
        <span>{status.message}</span>
      </div>
      <p className="desc">{status.control_url}</p>
      <div className="status-actions">
        <a href={status.control_url} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
          在新窗口打开 Control UI
        </a>
        <button type="button" className="btn btn-secondary" onClick={onRefresh}>
          刷新状态
        </button>
      </div>
      {!isOk && (
        <p className="hint">
          若未配置 MOLTWORKER_URL / MOLTWORKER_MASTER_TOKEN，或云端 Moltworker 未启动，此处会显示无法连接。
          请在项目环境变量中配置并确保 Moltworker 已部署。
        </p>
      )}
    </div>
  );
}
