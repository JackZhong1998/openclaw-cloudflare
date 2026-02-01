import { useState } from 'react';
import type { Me, GatewayStatus, DocumentItem, ApiKeyInfo, Channel, PendingAction } from './types';
import { StatusPanel } from './StatusPanel';
import { DocumentsPanel } from './DocumentsPanel';
import { SettingsPanel } from './SettingsPanel';
import { HumanInTheLoopPanel } from './HumanInTheLoopPanel';
import { ChatArea } from './ChatArea';

export type ConsoleTab = 'chat' | 'status' | 'documents' | 'settings' | 'human';

interface ConsoleLayoutProps {
  me: Me;
  status: GatewayStatus;
  documents: DocumentItem[];
  apiKeys: ApiKeyInfo[];
  channels: Channel[];
  pendingActions: PendingAction[];
  onRefresh: () => void;
  onChannelsChange: (ch: Channel[]) => void;
}

export function ConsoleLayout({
  me,
  status,
  documents,
  apiKeys,
  channels,
  pendingActions,
  onRefresh,
  onChannelsChange,
}: ConsoleLayoutProps) {
  const [activeTab, setActiveTab] = useState<ConsoleTab>('chat');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className="console">
      <header className="console-header">
        <button
          type="button"
          className="sidebar-toggle"
          onClick={() => setSidebarOpen((o) => !o)}
          aria-label={sidebarOpen ? '收起侧栏' : '展开侧栏'}
        >
          {sidebarOpen ? '◀' : '▶'}
        </button>
        <h1 className="console-brand">
          <span className="brand-name">NowBuild</span>
          <span className="brand-tagline">· 与 OpenClaw 深度协作</span>
        </h1>
        <span className="console-user">{me.email}</span>
      </header>

      <div className="console-body">
        <aside className={`console-sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
          <nav className="sidebar-nav">
            <button
              type="button"
              className={activeTab === 'chat' ? 'active' : ''}
              onClick={() => setActiveTab('chat')}
            >
              对话
            </button>
            <button
              type="button"
              className={activeTab === 'status' ? 'active' : ''}
              onClick={() => setActiveTab('status')}
            >
              状态
            </button>
            <button
              type="button"
              className={activeTab === 'documents' ? 'active' : ''}
              onClick={() => setActiveTab('documents')}
            >
              文档
            </button>
            <button
              type="button"
              className={activeTab === 'settings' ? 'active' : ''}
              onClick={() => setActiveTab('settings')}
            >
              设置
            </button>
            <button
              type="button"
              className={activeTab === 'human' ? 'active' : ''}
              onClick={() => setActiveTab('human')}
            >
              需要配合
              {pendingActions.length > 0 && (
                <span className="badge">{pendingActions.length}</span>
              )}
            </button>
          </nav>

        </aside>

        <main className="console-main">
          {activeTab === 'chat' && <ChatArea controlUrl={me.control_ui_url} status={status} />}
          {activeTab === 'status' && <StatusPanel status={status} onRefresh={onRefresh} full />}
          {activeTab === 'documents' && <DocumentsPanel documents={documents} full />}
          {activeTab === 'settings' && (
            <SettingsPanel
              apiKeys={apiKeys}
              channels={channels}
              onChannelsChange={onChannelsChange}
              onRefresh={onRefresh}
              full
            />
          )}
          {activeTab === 'human' && <HumanInTheLoopPanel pendingActions={pendingActions} full />}
        </main>
      </div>
    </div>
  );
}
