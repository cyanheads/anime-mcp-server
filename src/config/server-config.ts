/** @fileoverview Server-specific count validation policy. */
import { z } from '@cyanheads/mcp-ts-core';
import { parseEnvConfig } from '@cyanheads/mcp-ts-core/config';

const schema = z.object({ clampLimits: z.stringbool().default(true) });

/** Tool metadata can be inspected before setup, when only the default is known. */
export let clampLimits = true;

/** Validate operator settings during startup, before tool registration. */
export function configureLimits(env = process.env): void {
  ({ clampLimits } = parseEnvConfig(schema, { clampLimits: 'ANIME_CLAMP_LIMITS' }, env));
}
