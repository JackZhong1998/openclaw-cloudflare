import type { PendingAction } from './types';

interface HumanInTheLoopPanelProps {
  pendingActions: PendingAction[];
  full?: boolean;
}

export function HumanInTheLoopPanel({ pendingActions, full }: HumanInTheLoopPanelProps) {
  return (
    <div className={`card human-panel ${full ? 'full' : ''}`}>
      <h2>需要您配合的操作</h2>
      <p className="desc">
        当 OpenClaw 使用浏览器能力（如 Browser Use）、或需要您登录第三方账号（如 Google）、授权权限时，
        会在此列出待您完成的步骤。您完成登录/授权后点击「我已完成」，OpenClaw 即可继续任务。
      </p>
      {pendingActions.length === 0 ? (
        <div className="empty-state">
          <p>当前无待配合操作</p>
          <p className="hint">
            例如：OpenClaw 请求「请在新窗口登录 Google 并完成验证」时，此处会出现一条任务，
            您完成后再通知 OpenClaw 继续。
          </p>
        </div>
      ) : (
        <ul className="pending-list">
          {pendingActions.map((action) => (
            <li key={action.id} className="pending-item">
              <strong>{action.title}</strong>
              <p>{action.description}</p>
              {action.action_url && (
                <a href={action.action_url} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                  打开并完成
                </a>
              )}
              <button type="button" className="btn btn-secondary">
                我已完成
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
