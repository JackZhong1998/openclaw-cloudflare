export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  MOLTWORKER_URL?: string;
  MOLTWORKER_MASTER_TOKEN?: string;
  DEV_MODE?: string;
}
