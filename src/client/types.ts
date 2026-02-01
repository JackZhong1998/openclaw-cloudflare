export interface Me {
  email: string;
  gateway_token: string;
  gateway_url: string;
  control_ui_url: string;
}

export interface Channel {
  platform: string;
  config: Record<string, string>;
  updated_at: string;
}

export interface ApiKeyInfo {
  provider: string;
  key_masked: string;
  updated_at: string;
}

export interface GatewayStatus {
  gateway_status: 'unknown' | 'ok' | 'unreachable';
  control_url: string;
  message: string;
}

export interface DocumentItem {
  id: string;
  title: string;
  type: string;
  updated_at: string;
  url?: string;
}

export interface PendingAction {
  id: string;
  type: string;
  title: string;
  description: string;
  action_url?: string;
  created_at: string;
}
