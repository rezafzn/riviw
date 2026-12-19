import type { Express } from 'express';

export interface CreateAppOptions {
  workspaceFilePath?: string;
  staticDir?: string;
  rateLimitMax?: number;
  rateLimitWindowMs?: number;
}

export function createApp(options?: CreateAppOptions): Express;
