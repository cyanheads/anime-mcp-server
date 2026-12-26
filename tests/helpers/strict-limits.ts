/** @fileoverview Test a call under the server's strict count policy. */
import { onTestFinished } from 'vitest';
import { configureLimits } from '@/config/server-config.js';

/** Restore the default even if a contract assertion fails. */
export function strictLimits() {
  configureLimits({ ANIME_CLAMP_LIMITS: 'false' });
  onTestFinished(() => configureLimits({}));
}
