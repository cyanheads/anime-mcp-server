/** @fileoverview AniList paging before adult filtering, credit deduplication and presentation. */
import { z } from '@cyanheads/mcp-ts-core';
import { runToolContract } from '@cyanheads/mcp-ts-core/testing';
import { mcpTest } from '@cyanheads/mcp-ts-core/testing/vitest';
import { expect } from 'vitest';
import { animeGetRecommendations } from '@/mcp-server/tools/definitions/anime-get-recommendations.tool.js';
import { animeGetSchedule } from '@/mcp-server/tools/definitions/anime-get-schedule.tool.js';
import { animeGetStudio } from '@/mcp-server/tools/definitions/anime-get-studio.tool.js';

const match = /graphql\.anilist\.co/;
const title = {
  id: 2,
  type: 'ANIME',
  title: { romaji: 'Title', english: null },
  isAdult: false,
  description: null,
};
const adult = { ...title, id: 3, isAdult: true };
const edge = 'Further pages are out of reach';
const cases = [
  [animeGetStudio, { id: 1 }, 25],
  [animeGetRecommendations, { id: 1 }, 25],
  [animeGetSchedule, { mode: 'upcoming' }, 50],
] as const;

for (const [definition, base, cap] of cases) {
  mcpTest(
    `${definition.name} retains edge, clamp and omission guidance after filtering`,
    async ({ fetchMock }) => {
      const pageInfo = { currentPage: 5000 / cap, perPage: cap, hasNextPage: true };
      const nodes = [title, adult];
      fetchMock.route({
        match,
        respond: Response.json({
          data: {
            Studio: {
              id: 1,
              name: 'Studio',
              isAnimationStudio: true,
              media: { pageInfo, edges: nodes.map((node) => ({ node, isMainStudio: true })) },
            },
            Media: {
              ...title,
              recommendations: {
                pageInfo,
                nodes: nodes.map((mediaRecommendation) => ({ mediaRecommendation })),
              },
            },
            Page: {
              pageInfo,
              airingSchedules: nodes.map((media) => ({
                media,
                episode: 5,
                airingAt: 1800000000,
                timeUntilAiring: 100,
              })),
            },
          },
        }),
      });
      const result = await runToolContract(definition, {
        ...base,
        page: pageInfo.currentPage,
        per_page: 100,
      });
      expect(result.structuredContent).toMatchObject({ has_next_page: true });
      const text = JSON.stringify(result.content);
      for (const phrase of [edge, 'Omitted 1', `per_page requested 100, applied ${cap}.`]) {
        expect(result.structuredContent).toMatchObject({ notice: expect.stringContaining(phrase) });
        expect(text).toContain(phrase);
      }
      expect(text).not.toContain(`page ${pageInfo.currentPage + 1}`);
      expect(text).not.toContain('continue with the next page');
    },
  );

  mcpTest(`${definition.name} classifies an actual over-window refusal`, async ({ fetchMock }) => {
    fetchMock.route({
      match,
      respond: async (request) => {
        const { query } = z.object({ query: z.string() }).parse(await request.json());
        if (query.includes('GetMedia(')) return Response.json({ data: { Media: title } });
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
      },
    });
    const result = await runToolContract(definition, {
      ...base,
      page: 5000 / cap + 1,
      per_page: 100,
    });
    expect(result.structuredContent).toMatchObject({
      error: {
        data: {
          reason: 'page_depth_exceeded',
          recovery: { hint: expect.stringContaining('5,000') },
        },
      },
    });
    expect(JSON.stringify(result.content)).toContain('5,000');
    expect(await fetchMock.calls.at(-1)!.request.json()).toMatchObject({
      variables: { page: 5000 / cap + 1, perPage: cap },
    });
  });
}

mcpTest(
  'unknown studio and recommendation root retain their not-found errors past the window',
  async ({ fetchMock }) => {
    fetchMock.route({
      match,
      respond: Response.json({ errors: [{ message: 'Not Found.', status: 404 }] }, { status: 404 }),
    });
    for (const tool of [animeGetStudio, animeGetRecommendations]) {
      const result = await runToolContract(tool, { id: 2147483647, page: 201, per_page: 100 });
      expect(result.structuredContent).toMatchObject({ error: { data: { reason: 'not_found' } } });
      expect(JSON.stringify(result.content)).toContain('2147483647');
    }
  },
);
