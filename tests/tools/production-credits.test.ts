/** @fileoverview Staff credit contracts through the AniList HTTP boundary. */
import { z } from '@cyanheads/mcp-ts-core';
import { createMockContext, runToolContract } from '@cyanheads/mcp-ts-core/testing';
import { mcpTest } from '@cyanheads/mcp-ts-core/testing/vitest';
import { expect } from 'vitest';
import { animeFindCharacters } from '@/mcp-server/tools/definitions/anime-find-characters.tool.js';

const match = 'https://graphql.anilist.co/';
const actor = {
  id: 96870,
  name: { full: 'Hayao Miyazaki', native: null },
  primaryOccupations: ['Director', null],
  description: null,
};
const node = { id: 199, title: { romaji: 'Spirited Away' }, format: 'MOVIE', isAdult: false };
const adult = { id: 8861, title: { romaji: 'Hidden' }, format: 'TV', isAdult: true };
const input = { voice_actor_id: 96870, credit_type: 'production' } as const;
const graphRequest = z.object({ query: z.string(), variables: z.record(z.string(), z.unknown()) });

mcpTest(
  'production selects one ordered staffMedia page and preserves each role and unknown',
  async ({ fetchMock }) => {
    const edges = ['Director', 'Original Creator', 'Script', null].map((staffRole) => ({
      node,
      staffRole,
    }));
    fetchMock.route({
      match,
      respond: Response.json({
        data: { Staff: { ...actor, staffMedia: { pageInfo: { hasNextPage: true }, edges } } },
      }),
    });
    const summary = await runToolContract(animeFindCharacters, input);
    expect(summary.structuredContent).toMatchObject({
      mode: 'by_voice_actor',
      has_next_page: true,
      voice_actor: {
        va_id: 96870,
        primary_occupations: ['Director', null],
        roles: [],
        production_credits: [
          {
            media_id: 199,
            media_title: 'Spirited Away',
            media_format: 'MOVIE',
            staff_role: 'Director',
            is_adult: false,
          },
          { media_id: 199, staff_role: 'Original Creator' },
          { media_id: 199, staff_role: 'Script' },
          { media_id: 199, staff_role: null },
        ],
      },
    });
    const text = JSON.stringify(summary.content);
    for (const value of [
      'primary_occupations',
      'staff_role:Director',
      'staff_role:Original Creator',
      'staff_role:Script',
      'staff_role:unknown',
      'media_id:199',
      'is_adult:false',
      'media_format:MOVIE',
    ])
      expect(text).toContain(value);
    expect(fetchMock.calls).toHaveLength(1);
    const body = graphRequest.parse(await fetchMock.calls[0]!.request.clone().json());
    expect(body.variables).toEqual({ id: 96870, page: 1, perPage: 10 });
    expect(body.query).toContain('Staff(id: $id)');
    expect(body.query).toContain('primaryOccupations');
    expect(body.query).toContain(
      'staffMedia(page: $page, perPage: $perPage, sort: [POPULARITY_DESC])',
    );
    expect(body.query).not.toContain('characterMedia');
  },
);

mcpTest(
  'clamped production pages compose hidden counts and keep suggestion titles gated independently',
  async ({ fetchMock }) => {
    fetchMock.route({
      match,
      respond: async (request) => {
        const { query } = graphRequest.parse(await request.json());
        return Response.json({
          data: query.includes('PersonSuggestions')
            ? {
                Page: {
                  pageInfo: { hasNextPage: true },
                  matches: [
                    actor,
                    { id: 101738, name: null, popularMedia: { edges: [{ node: adult }] } },
                  ],
                },
              }
            : {
                Staff: {
                  ...actor,
                  primaryOccupations: null,
                  staffMedia: {
                    pageInfo: { hasNextPage: false },
                    edges: [
                      { node: adult, staffRole: 'Director' },
                      { node: adult, staffRole: 'Music' },
                    ],
                  },
                },
              },
        });
      },
    });
    const byName = {
      voice_actor_name: '  Hayao Miyazaki ',
      credit_type: 'production',
      per_page: 50,
      page: 2,
      language: '',
    } as const;
    const result = await runToolContract(animeFindCharacters, byName);
    expect(result.structuredContent).toMatchObject({
      voice_actor: { va_id: 96870, primary_occupations: null, production_credits: [], roles: [] },
      has_next_page: false,
      other_matches_has_next_page: true,
      other_matches: [{ id: 101738, media_title: null, media_id: null }],
      notice: expect.stringMatching(/requested 50, applied 25.*Omitted 2 adult production credits/),
    });
    expect(JSON.stringify(result.content)).toContain('Omitted 2 adult production credits');
    expect(JSON.stringify(result)).not.toContain('Hidden');
    expect(await fetchMock.calls[0]!.request.clone().json()).toMatchObject({
      variables: { search: 'Hayao Miyazaki', page: 2, perPage: 25 },
      query: expect.stringContaining('Staff(search: $search)'),
    });
    expect(await fetchMock.calls[1]!.request.clone().json()).toMatchObject({
      variables: { search: 'Hayao Miyazaki', perPage: 25 },
      query: expect.stringContaining('popularMedia: staffMedia('),
    });
    const allowed = await runToolContract(animeFindCharacters, {
      ...byName,
      include_adult: true,
      full_text: true,
    });
    const block = allowed.content[0];
    if (block?.type !== 'text') throw new Error('Expected full text');
    const expected = {
      voice_actor: {
        production_credits: [
          { media_id: 8861, is_adult: true, staff_role: 'Director' },
          { media_id: 8861, staff_role: 'Music' },
        ],
      },
      other_matches: [{ media_title: 'Hidden', media_id: 8861 }],
    };
    expect(allowed.structuredContent).toMatchObject(expected);
    expect(JSON.parse(block.text.slice(8, -4))).toMatchObject(expected);
  },
);

mcpTest(
  'an empty production page preserves identity and continuation at the edge of the window',
  async ({ fetchMock }) => {
    fetchMock.route({
      match,
      respond: Response.json({
        data: {
          Staff: {
            id: 292059,
            name: null,
            staffMedia: { pageInfo: { hasNextPage: true }, edges: [] },
          },
        },
      }),
    });
    const result = await runToolContract(animeFindCharacters, {
      ...input,
      voice_actor_id: 292059,
      page: 200,
      per_page: 26,
    });
    expect(result.structuredContent).toMatchObject({
      voice_actor: {
        va_id: 292059,
        va_name: null,
        primary_occupations: null,
        production_credits: [],
      },
      has_next_page: true,
      notice: expect.stringContaining('5,000'),
    });
    expect(JSON.stringify(result.content)).not.toContain('More results on next page');
    expect(JSON.stringify(result.content)).toContain('5,000');
    fetchMock.reset();
    fetchMock.route({
      match,
      respond: Response.json(
        {
          errors: [
            {
              message: 'Page depth exceeds maximum allowed for API requests (5000 entries)',
              status: 400,
            },
          ],
        },
        { status: 400 },
      ),
    });
    const past = await runToolContract(animeFindCharacters, { ...input, page: 201, per_page: 25 });
    expect(past.structuredContent).toMatchObject({
      error: {
        data: {
          reason: 'page_depth_exceeded',
          recovery: { hint: expect.stringContaining('5,000') },
        },
      },
    });
    expect(JSON.stringify(past.content)).toContain('Recovery:');
    expect(fetchMock.calls).toHaveLength(1);
  },
);

mcpTest(
  'a missing connection, continuation, edge, media or adult classification never looks like an empty page',
  async ({ fetchMock }) => {
    const pageInfo = { hasNextPage: false };
    for (const staffMedia of [
      null,
      { edges: [] },
      { pageInfo, edges: null },
      { pageInfo, edges: [null] },
      { pageInfo, edges: [{ node: null }] },
      { pageInfo, edges: [{ node: { ...node, isAdult: null } }] },
    ]) {
      fetchMock.reset();
      fetchMock.route({
        match,
        respond: Response.json({ data: { Staff: { ...actor, staffMedia } } }),
      });
      const result = await runToolContract(animeFindCharacters, input);
      expect(result.structuredContent).toMatchObject({
        error: {
          data: {
            reason: 'credits_unavailable',
            recovery: { hint: expect.stringContaining('Retry') },
          },
        },
      });
      expect(JSON.stringify(result.content)).toContain('Recovery: Retry');
    }
  },
);

mcpTest('unknown IDs keep their lookup errors beyond the paging window', async ({ fetchMock }) => {
  fetchMock.route({ match, respond: new Response(null, { status: 404 }) });
  for (const selector of [
    { id: 2147483647 },
    { character_id: 2147483647 },
    { voice_actor_id: 2147483647 },
  ]) {
    const result = await runToolContract(animeFindCharacters, {
      ...selector,
      page: 201,
      per_page: 25,
    });
    expect(result.structuredContent).toMatchObject({
      error: { data: { reason: 'id' in selector ? 'media_not_found' : 'not_found' } },
    });
    expect(JSON.stringify(result.content)).toContain('Recovery:');
  }
});

mcpTest('cancellation during a production lookup prevents advisory work', async ({ fetchMock }) => {
  const controller = new AbortController();
  fetchMock.route({
    match,
    respond: () => {
      controller.abort();
      return Response.json({ data: { Staff: null } });
    },
  });
  const ctx = createMockContext({ signal: controller.signal, errors: animeFindCharacters.errors });
  await expect(
    animeFindCharacters.handler(
      animeFindCharacters.input.parse({ voice_actor_name: 'Hayao', credit_type: 'production' }),
      ctx,
    ),
  ).rejects.toMatchObject({ name: 'AbortError' });
  expect(fetchMock.calls).toHaveLength(1);
});

mcpTest(
  'a missing character role blocks a voice page only when its credit is visible',
  async ({ fetchMock }) => {
    fetchMock.route({
      match,
      respond: Response.json({
        data: {
          Staff: {
            ...actor,
            characterMedia: {
              pageInfo: { hasNextPage: true },
              edges: [
                { node: adult, characterRole: null },
                { node, characterRole: 'SUPPORTING' },
              ],
            },
          },
        },
      }),
    });
    const visible = await runToolContract(animeFindCharacters, {
      voice_actor_id: 96870,
      include_adult: true,
    });
    expect(visible.structuredContent).toMatchObject({
      error: { data: { reason: 'credits_unavailable' } },
    });
    expect(JSON.stringify(visible.content)).toContain('Recovery: Retry');

    const filtered = await runToolContract(animeFindCharacters, { voice_actor_id: 96870 });
    expect(filtered.structuredContent).toMatchObject({
      has_next_page: true,
      notice: expect.stringContaining('Omitted 1 adult voice role'),
      voice_actor: { roles: [{ media_id: 199, character_role: 'SUPPORTING' }] },
    });
    expect(JSON.stringify(filtered.content)).toContain('Omitted 1 adult voice role');
    expect(JSON.stringify(filtered.content)).toContain('character_role:SUPPORTING');
    expect(JSON.stringify(filtered)).not.toContain('Hidden');
  },
);

mcpTest(
  'a voice edge without a role cannot silently disappear as a production credit',
  async ({ fetchMock }) => {
    fetchMock.route({
      match,
      respond: Response.json({
        data: {
          Staff: {
            ...actor,
            characterMedia: { pageInfo: { hasNextPage: false }, edges: [{ node }] },
          },
        },
      }),
    });
    const result = await runToolContract(animeFindCharacters, {
      voice_actor_id: 96870,
      credit_type: '',
    });
    expect(result.structuredContent).toMatchObject({
      error: { data: { reason: 'credits_unavailable' } },
    });
    expect(JSON.stringify(result.content)).toContain('Recovery: Retry');
  },
);
