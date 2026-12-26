/** @fileoverview Count contracts through the tool and HTTP boundaries. */
import { z } from '@cyanheads/mcp-ts-core';
import { createMockContext, runToolContract } from '@cyanheads/mcp-ts-core/testing';
import { mcpTest } from '@cyanheads/mcp-ts-core/testing/vitest';
import { expect, it, vi } from 'vitest';
import { configureLimits } from '@/config/server-config.js';
import { countLimit } from '@/mcp-server/tools/count-limit.js';
import { animeFindCharacters } from '@/mcp-server/tools/definitions/anime-find-characters.tool.js';
import { animeGetRankings } from '@/mcp-server/tools/definitions/anime-get-rankings.tool.js';
import { animeGetRecommendations } from '@/mcp-server/tools/definitions/anime-get-recommendations.tool.js';
import { animeGetRelations } from '@/mcp-server/tools/definitions/anime-get-relations.tool.js';
import { animeGetSchedule } from '@/mcp-server/tools/definitions/anime-get-schedule.tool.js';
import { animeGetStudio } from '@/mcp-server/tools/definitions/anime-get-studio.tool.js';
import { animeSearchMedia } from '@/mcp-server/tools/definitions/anime-search-media.tool.js';
import { allToolDefinitions } from '@/mcp-server/tools/index.js';
import { strictLimits } from '../helpers/strict-limits.js';

const add = vi.hoisted(() => vi.fn());
vi.mock('@cyanheads/mcp-ts-core/utils', async (original) => ({
  ...(await original<typeof import('@cyanheads/mcp-ts-core/utils')>()),
  createCounter: vi.fn(() => ({ add })),
}));

it('counts each clamp by fixed tool and field, logging only the first per pair', () => {
  const ctx = createMockContext();
  const info = vi.spyOn(ctx.log, 'info');
  const size = countLimit('anime_get_schedule', 'per_page', 50, 'Results per page.');
  const window = countLimit('anime_get_schedule', 'days_ahead', 30, 'Upcoming days.');
  const search = countLimit('anime_search_media', 'per_page', 50, 'Results per page.');
  const notices: string[] = [];
  for (const value of [1, 50]) expect(size.apply(value, ctx, notices)).toBe(value);
  expect(notices).toEqual([]);
  expect(info).not.toHaveBeenCalled();
  expect(add).not.toHaveBeenCalled();
  for (const value of [51, 99]) expect(size.apply(value, ctx, notices)).toBe(50);
  expect(window.apply(45, ctx, notices)).toBe(30);
  expect(search.apply(100, ctx, notices)).toBe(50);
  expect(info).toHaveBeenCalledTimes(3);
  expect(add.mock.calls).toEqual([
    [1, { tool: 'anime_get_schedule', field: 'per_page' }],
    [1, { tool: 'anime_get_schedule', field: 'per_page' }],
    [1, { tool: 'anime_get_schedule', field: 'days_ahead' }],
    [1, { tool: 'anime_search_media', field: 'per_page' }],
  ]);
});

const counts = [
  ['anime_search_media', 'per_page', 50, 20, { media_type: 'ANIME', query: 'One Piece' }],
  ['anime_get_rankings', 'per_page', 50, 25, { mode: 'top', media_type: 'ANIME' }],
  ['anime_get_schedule', 'per_page', 50, 25, { mode: 'upcoming' }],
  ['anime_get_schedule', 'days_ahead', 30, undefined, { mode: 'upcoming' }],
  ['anime_find_characters', 'per_page', 25, 10, { id: 1 }],
  ['anime_get_studio', 'per_page', 25, 25, { id: 1 }],
  ['anime_get_recommendations', 'per_page', 25, 25, { id: 1 }],
  ['anime_get_relations', 'max_depth', 4, 2, { id: 1 }],
] as const;

it.each(counts)(
  '%s validates and advertises %s in both modes',
  async (name, field, cap, fallback, base) => {
    const definition = allToolDefinitions.find((tool) => tool.name === name)!;
    const { input } = definition;
    for (const strict of [false, true]) {
      if (strict) strictLimits();
      const schema = z.toJSONSchema(input, { io: 'input' }).properties?.[field];
      expect(schema).toMatchObject({
        type: 'integer',
        minimum: 1,
        description: expect.stringContaining(strict ? `Maximum ${cap}` : `clamped to ${cap}`),
      });
      if (fallback !== undefined) expect(schema).toMatchObject({ default: fallback });
      if (strict) expect(schema).toMatchObject({ maximum: cap });
      else expect(JSON.parse(JSON.stringify(schema))).not.toHaveProperty('maximum');
      expect(Reflect.get(input.parse(base), field)).toBe(fallback);
      for (const count of [1, cap]) {
        expect(input.safeParse({ ...base, [field]: count }).success).toBe(true);
      }
      for (const count of [1e20, Number.MAX_VALUE]) {
        expect(input.safeParse({ ...base, [field]: count }).success).toBe(!strict);
      }
      for (const count of [-1, 0, 1.5, 20.000000000000004, cap + 0.5, Infinity, NaN]) {
        expect(input.safeParse({ ...base, [field]: count }).success).toBe(false);
      }
      const over = { ...base, [field]: cap + 1 };
      if (!strict) expect(input.safeParse(over).success).toBe(true);
      else {
        const result = await runToolContract(definition, over);
        expect(result.structuredContent).toMatchObject({
          error: {
            code: -32602,
            data: {
              reason: 'invalid_arguments',
              issues: [{ code: 'too_big', maximum: cap, inclusive: true, path: [field] }],
            },
          },
        });
        expect(JSON.stringify(result.content)).toContain(field);
      }
    }
  },
);

it('rejects malformed operator settings at setup', () => {
  expect(() => configureLimits({ ANIME_CLAMP_LIMITS: 'sometimes' })).toThrow(/ANIME_CLAMP_LIMITS/);
});

const match = /graphql\.anilist\.co/;
const pageInfo = { currentPage: 1, perPage: 50, hasNextPage: false };
const media = (id: number) => ({
  id,
  type: 'ANIME',
  isAdult: false,
  title: { romaji: `Title ${id}`, english: null },
  description: null,
});
const clamp25 = 'per_page requested 100, applied 25.';
const clamp50 = 'per_page requested 100, applied 50.';
const days = 'days_ahead requested 45, applied 30.';

function expectNotices(
  result: { structuredContent?: unknown; content: unknown },
  ...details: string[]
) {
  for (const detail of ['ANIME_CLAMP_LIMITS=false', ...details]) {
    expect(result.structuredContent).toMatchObject({ notice: expect.stringContaining(detail) });
    expect(JSON.stringify(result.content)).toContain(detail);
  }
}

mcpTest(
  'only the applied integer reaches AniList for a very large page size',
  async ({ fetchMock }) => {
    fetchMock.route({ match, respond: Response.json({ data: { Page: { pageInfo, media: [] } } }) });
    const result = await runToolContract(animeGetRankings, {
      mode: 'top',
      media_type: 'ANIME',
      per_page: 1e20,
    });
    expectNotices(result, 'per_page requested 100000000000000000000, applied 50.');
    expect(await fetchMock.calls[0]!.request.json()).toMatchObject({ variables: { perPage: 50 } });
  },
);

mcpTest('combines a cast clamp and continuation on both surfaces', async ({ fetchMock }) => {
  fetchMock.route({
    match,
    respond: Response.json({
      data: {
        Media: { isAdult: false, characters: { pageInfo: { hasNextPage: true }, edges: [] } },
      },
    }),
  });
  const result = await runToolContract(animeFindCharacters, { id: 1, per_page: 100, page: 2 });
  expect(result.structuredContent).toMatchObject({ truncated: true, cap: 25 });
  expectNotices(result, clamp25, 'page 3');
  expect(await fetchMock.calls[0]!.request.json()).toMatchObject({
    variables: { page: 2, perPage: 25 },
  });
});

mcpTest(
  'person selectors apply the same count to suggestions and retain omissions',
  async ({ fetchMock }) => {
    const person = { id: 7, name: { full: 'Name', native: null }, description: null };
    const connection = {
      pageInfo,
      edges: [{ characterRole: 'MAIN', node: { ...media(2), isAdult: true } }],
    };
    fetchMock.route({
      match,
      respond: async (request) => {
        const { query } = z.object({ query: z.string() }).parse(await request.json());
        return Response.json({
          data: {
            Character: { ...person, media: connection },
            Staff: {
              ...person,
              [query.includes('staffMedia') ? 'staffMedia' : 'characterMedia']: connection,
            },
            Page: { pageInfo, matches: [] },
          },
        });
      },
    });
    for (const selector of [
      { character_id: 7 },
      { character_name: 'Name' },
      { voice_actor_id: 7 },
      { voice_actor_name: 'Name' },
      { voice_actor_name: 'Name', credit_type: 'production' },
      { voice_actor_id: 7, credit_type: 'production' },
    ] as const) {
      const result = await runToolContract(animeFindCharacters, { ...selector, per_page: 100 });
      expectNotices(result, clamp25, 'Omitted 1 adult');
    }
    expect(fetchMock.calls).toHaveLength(9);
    for (const { request } of fetchMock.calls) {
      expect(await request.json()).toMatchObject({ variables: { perPage: 25 } });
    }
  },
);

mcpTest(
  'applies both upcoming counts together and retains hidden episode guidance',
  async ({ fetchMock }) => {
    fetchMock.route({
      match,
      respond: Response.json({
        data: {
          Page: {
            pageInfo: { hasNextPage: true },
            airingSchedules: [{ media: { isAdult: true } }],
          },
        },
      }),
    });
    const result = await runToolContract(animeGetSchedule, {
      mode: 'upcoming',
      per_page: 100,
      days_ahead: 45,
    });
    expectNotices(result, clamp50, days, 'All 1 episode', 'Continue with page 2');
    const { variables } = z
      .object({
        variables: z.object({ lessThan: z.number(), greaterThan: z.number(), perPage: z.number() }),
      })
      .parse(await fetchMock.calls[0]!.request.json());
    expect(variables.lessThan - variables.greaterThan).toBe(2592000);
    expect(variables.perPage).toBe(50);
  },
);

mcpTest(
  'empty upcoming windows never suggest increasing an applied maximum',
  async ({ fetchMock }) => {
    fetchMock.route({
      match,
      respond: Response.json({ data: { Page: { pageInfo, airingSchedules: [] } } }),
    });
    const result = await runToolContract(animeGetSchedule, { mode: 'upcoming', days_ahead: 45 });
    expectNotices(result, days, 'No upcoming episodes found within 30');
    expect(JSON.stringify(result.content)).not.toContain('Try increasing');
    const shorter = await runToolContract(animeGetSchedule, { mode: 'upcoming' });
    expect(JSON.stringify(shorter.content)).toContain('7 day(s). Try increasing');
  },
);

mcpTest(
  'season mode checks explicit days and keeps coverage guidance with a clamp',
  async ({ fetchMock }) => {
    const base = { mode: 'season', season: 'FALL', season_year: 2024, per_page: 100 } as const;
    const invalid = await runToolContract(animeGetSchedule, { ...base, days_ahead: 45 });
    expect(invalid.structuredContent).toMatchObject({
      error: { data: { reason: 'conflicting_inputs' } },
    });
    expect(JSON.stringify(invalid.content)).toContain('days_ahead');
    expect(fetchMock.calls).toHaveLength(0);
    fetchMock.route({ match, respond: Response.json({ data: { Page: { pageInfo, media: [] } } }) });
    expectNotices(await runToolContract(animeGetSchedule, base), clamp50, 'continuing series');
    expect(await fetchMock.calls[0]!.request.json()).toMatchObject({ variables: { perPage: 50 } });
  },
);

mcpTest(
  'search keeps the skipped fallback notice on an empty clamped page',
  async ({ fetchMock }) => {
    fetchMock.route({ match, respond: Response.json({ data: { Page: { pageInfo, media: [] } } }) });
    const result = await runToolContract(animeSearchMedia, {
      query: 'Empty',
      media_type: 'ANIME',
      per_page: 100,
    });
    expectNotices(result, clamp50, 'No results', 'fallback', 'skipped');
    expect(fetchMock.calls).toHaveLength(1);
    expect(await fetchMock.calls[0]!.request.json()).toMatchObject({ variables: { perPage: 50 } });
  },
);

mcpTest(
  'rankings use the applied page size up to the last reachable entry',
  async ({ fetchMock }) => {
    const base = { mode: 'top', media_type: 'ANIME', per_page: 100 } as const;
    fetchMock.route({
      match,
      respond: async (request) => {
        const {
          variables: { page },
        } = z.object({ variables: z.object({ page: z.number() }) }).parse(await request.json());
        if (page === 101)
          return Response.json(
            {
              errors: [
                {
                  message: 'Page depth exceeds maximum allowed for API requests (5000 entries)',
                  status: 400,
                },
              ],
            },
            { status: 400 },
          );
        return Response.json({
          data: {
            Page: {
              pageInfo: { ...pageInfo, currentPage: page, hasNextPage: true },
              media: Array.from({ length: 50 }, (_, i) => media(i + 1)),
            },
          },
        });
      },
    });
    const edge = await runToolContract(animeGetRankings, { ...base, page: 100 });
    expectNotices(edge, clamp50, 'Further pages are out of reach');
    expect(edge.structuredContent).toMatchObject({
      entries: expect.arrayContaining([
        expect.objectContaining({ rank: 4951 }),
        expect.objectContaining({ rank: 5000 }),
      ]),
    });
    const past = await runToolContract(animeGetRankings, { ...base, page: 101 });
    expect(past.structuredContent).toMatchObject({
      error: { data: { reason: 'page_depth_exceeded' } },
    });
    expect(JSON.stringify(past.content)).toContain('5,000');
  },
);

mcpTest('studio ID and name keep past-end guidance', async ({ fetchMock }) => {
  fetchMock.route({
    match,
    respond: Response.json({
      data: {
        Studio: {
          id: 1,
          name: 'Studio',
          isAnimationStudio: true,
          media: { pageInfo: { ...pageInfo, currentPage: 3, perPage: 25 }, edges: [] },
        },
      },
    }),
  });
  for (const selector of [{ id: 1 }, { name: 'Studio' }]) {
    const result = await runToolContract(animeGetStudio, { ...selector, page: 3, per_page: 100 });
    expectNotices(result, clamp25, 'Page 3 is past the end');
  }
  for (const { request } of fetchMock.calls)
    expect(await request.json()).toMatchObject({ variables: { perPage: 25, page: 3 } });
});

mcpTest(
  'AniList recommendations compose adult omissions with truncation',
  async ({ fetchMock }) => {
    fetchMock.route({
      match,
      respond: Response.json({
        data: {
          Media: {
            ...media(1),
            recommendations: {
              pageInfo: { hasNextPage: true },
              nodes: [{ mediaRecommendation: { ...media(2), isAdult: true } }],
            },
          },
        },
      }),
    });
    const result = await runToolContract(animeGetRecommendations, { id: 1, per_page: 100 });
    expectNotices(result, clamp25, 'Omitted 1 adult', 'page 2');
    expect(result.structuredContent).toMatchObject({ truncated: true, cap: 25, shown: 0 });
    expect(await fetchMock.calls[1]!.request.json()).toMatchObject({ variables: { perPage: 25 } });
  },
);

mcpTest('relations stop at four hops and disclose adult branches once', async ({ fetchMock }) => {
  const visited: number[] = [];
  fetchMock.route({
    match,
    respond: async (request) => {
      const {
        query,
        variables: { id },
      } = z
        .object({ query: z.string(), variables: z.object({ id: z.number() }) })
        .parse(await request.json());
      if (query.includes('GetRelations')) visited.push(id);
      const edges = [
        { relationType: 'SEQUEL', node: media(id + 1) },
        { relationType: 'SIDE_STORY', node: { ...media(99), isAdult: true } },
      ];
      return Response.json({ data: { Media: { ...media(id), relations: { edges } } } });
    },
  });
  const result = await runToolContract(animeGetRelations, { id: 1, max_depth: 6 });
  expect(visited).toEqual([1, 2, 3, 4]);
  expect(result.structuredContent).toMatchObject({ depth_reached: 4, total_entries: 5 });
  expectNotices(result, 'max_depth requested 6, applied 4.', 'Omitted 1 adult');
  expect(JSON.stringify(result.content)).toContain('5 entries · depth 4');
});
