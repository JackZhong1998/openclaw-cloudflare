import { useState } from 'react';
import type { Me, Channel } from './types';
import { ConnectionCard } from './ConnectionCard';
import { ChannelsCard } from './ChannelsCard';

interface DashboardProps {
  me: Me;
  channels: Channel[];
  onChannelsChange: (ch: Channel[]) => void;
  onRefresh: () => void;
}

export function Dashboard({ me, channels, onChannelsChange, onRefresh }: DashboardProps) {
  return (
    <div className="dashboard">
      <header className="header">
        <h1>OpenClaw 控制台</h1>
        <p className="subtitle">配置通道并连接云端 AI 助手</p>
        <span className="user">{me.email}</span>
      </header>

      <main className="main">
        <ConnectionCard me={me} />
        <ChannelsCard channels={channels} onChannelsChange={onChannelsChange} onRefresh={onRefresh} />
      </main>

      <footer className="footer">
        <a href="https://github.com/openclaw/openclaw" target="_blank" rel="noopener noreferrer">
          OpenClaw
        </a>
        {' · '}
        <a href="https://blog.cloudflare.com/moltworker-self-hosted-ai-agent/" target="_blank" rel="noopener noreferrer">
          Moltworker
        </a>
      </footer>
    </div>
  );
}
