/** @fileoverview Keep advertised count caps, strict validation and handler limits together. */
import { type Context, z } from '@cyanheads/mcp-ts-core';
import { createCounter } from '@cyanheads/mcp-ts-core/utils';
import { clampLimits } from '@/config/server-config.js';

const logged = new Set<string>();
let clamps: ReturnType<typeof createCounter> | undefined;

/** Apply once per count before paging. Compose the notices with any other guidance. */
export function countLimit(
  tool: string,
  field: 'per_page' | 'max_depth' | 'days_ahead',
  cap: number,
  description: string,
) {
  // .int() would reject large integers before the handler can reduce them to the cap.
  const schema = z
    .number()
    .check(({ value, issues }) => {
      if (!Number.isInteger(value)) {
        issues.push({ code: 'invalid_type', expected: 'int', input: value });
      } else if (!clampLimits && value > cap) {
        issues.push({
          code: 'too_big',
          origin: 'number',
          maximum: cap,
          inclusive: true,
          input: value,
        });
      }
    })
    .min(1);
  const metadata = {
    type: 'integer',
    get maximum() {
      return clampLimits ? undefined : cap;
    },
    get description() {
      return clampLimits
        ? `${description} Values above ${cap} are clamped to ${cap} with a notice.`
        : `${description} Maximum ${cap}.`;
    },
  };
  return {
    withDefault: (value: number) => schema.default(value).meta(metadata),
    optional: () => schema.optional().meta(metadata),
    apply(requested: number, ctx: Pick<Context, 'log'>, notices: string[]) {
      if (requested <= cap) return requested;
      clamps ??= createCounter(
        'anime.input.clamped',
        'Requested counts reduced to the supported limit.',
      );
      clamps.add(1, { tool, field });
      const key = `${tool}.${field}`;
      if (!logged.has(key)) {
        ctx.log.info('Clamped count to the supported limit', { tool, field, cap });
        logged.add(key);
      }
      notices.push(
        `${field} requested ${requested}, applied ${cap}.${notices.length ? '' : ' Set ANIME_CLAMP_LIMITS=false for strict validation.'}`,
      );
      return cap;
    },
  };
}
