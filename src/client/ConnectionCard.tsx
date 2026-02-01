import { useState } from 'react';
import type { Me } from './types';

interface ConnectionCardProps {
  me: Me;
}

export function ConnectionCard({ me }: ConnectionCardProps) {
  const [copied, setCopied] = useState(false);

  const copyUrl = () => {
    navigator.clipboard.writeText(me.control_ui_url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="card connection-card">
      <h2>连接云端 OpenClaw</h2>
      <p className="desc">
        使用下方链接在浏览器中打开 Control UI，与云端 Clawdbot 对话。首次使用需在 Admin 中完成设备配对。
      </p>
      <div className="url-row">
        <input
          type="text"
          readOnly
          value={me.control_ui_url}
          className="url-input"
        />
        <button type="button" onClick={copyUrl} className="btn btn-secondary">
          {copied ? '已复制' : '复制'}
        </button>
        <a href={me.control_ui_url} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
          打开 Control UI
        </a>
      </div>
      <p className="hint">
        请妥善保管此链接（内含您的 token）。您也可以在 Moltworker 部署中配置飞书/Telegram 等通道，使 AI 助手在对应应用中可用。
      </p>
    </section>
  );
}
