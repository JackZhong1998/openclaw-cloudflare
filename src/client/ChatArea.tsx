import type { GatewayStatus } from './types';

interface ChatAreaProps {
  controlUrl: string;
  status: GatewayStatus;
}

export function ChatArea({ controlUrl, status }: ChatAreaProps) {
  const isOk = status.gateway_status === 'ok';

  return (
    <div className="chat-area">
      {!isOk && (
        <div className="chat-area-banner">
          <span className="status-dot" data-status={status.gateway_status} />
          {status.message}
          <a href={controlUrl} target="_blank" rel="noopener noreferrer">
            在新窗口打开
          </a>
        </div>
      )}
      <iframe
        title="OpenClaw Control UI"
        src={controlUrl}
        className="chat-iframe"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
      />
    </div>
  );
}
