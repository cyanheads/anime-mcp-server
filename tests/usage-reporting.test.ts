/**
 * @fileoverview Verify the server's reporting consent and destination at startup.
 * @module tests/usage-reporting.test
 */
import { spawnSync } from 'node:child_process';
import { expect, it } from 'vitest';

// No tool calls means the reporter has no data to send on shutdown.
it.each([
  ['', '', '', undefined],
  ['true', '1', '', undefined],
  ['true', '0', '', 'https://telemetry.cyanheads.com/v1/reports'],
  ['YES', 'off', 'http://127.0.0.1/reports', 'http://127.0.0.1/reports'],
  ['true', '', 'http://127.0.0.1/reports', 'http://127.0.0.1/reports'],
  ['false', '', 'http://127.0.0.1/reports', undefined],
] as const)(
  'resolves reporting=%s, DO_NOT_TRACK=%s and endpoint=%s',
  (flag, doNotTrack, override, expected) => {
    const child = spawnSync('bun', ['--no-env-file', 'src/index.ts'], {
      env: {
        ...process.env,
        MCP_TRANSPORT_TYPE: 'stdio',
        MCP_LOG_LEVEL: 'error',
        OTEL_ENABLED: 'false',
        MCP_USAGE_REPORTING: flag,
        MCP_USAGE_REPORTING_ENDPOINT: override,
        DO_NOT_TRACK: doNotTrack,
      },
      encoding: 'utf8',
      timeout: 5000,
    });
    expect(child.status, child.stderr).toBe(0);
    if (expected) expect(child.stderr).toContain(`goes to ${expected} `);
    else expect(child.stderr).not.toContain('Usage reporting is on');
  },
);
