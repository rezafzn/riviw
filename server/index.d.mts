import type { Express } from 'express';

export interface CreateAppOptions {
  workspaceFilePath?: string;
  rateLimitMax?: number;
  rateLimitWindowMs?: number;
}

export function createApp(options?: CreateAppOptions): Express;
