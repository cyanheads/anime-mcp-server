/**
 * @fileoverview Tests for anime_get_recommendations tool.
 * @module tests/tools/anime-get-recommendations.tool.test
 */

import { JsonRpcErrorCode } from '@cyanheads/mcp-ts-core/errors';
import { createMockContext, runToolContract } from '@cyanheads/mcp-ts-core/testing';
import { Parser } from 'commonmark';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { animeGetRecommendations } from '@/mcp-server/tools/definitions/anime-get-recommendations.tool.js';
import type { MediaDetail, RecommendationNode } from '@/services/anilist/types.js';
import type { JikanRecommendation } from '@/services/jikan/types.js';
import { expectLiteralProse } from '../helpers/markdown.js';
import { strictLimits } from '../helpers/strict-limits.js';

vi.mock('@/services/anilist/anilist-service.js');
vi.mock('@/services/jikan/jikan-service.js');

import * as anilist from '@/services/anilist/anilist-service.js';
import * as jikan from '@/services/jikan/jikan-service.js';

const sourceDetail: MediaDetail = {
  id: 11757,
  idMal: 9253,
  countryOfOrigin: 'JP',
  duration: null,
  synonyms: [],
  type: 'ANIME' as const,
  format: 'TV',
  status: 'FINISHED',
  season: null,
  seasonYear: null,
  episodes: 25,
  chapters: null,
  volumes: null,
  meanScore: 90,
  averageScore: 90,
  popularity: 500_000,
  isAdult: false,
  title: { romaji: 'Steins;Gate', english: 'Steins;Gate', native: null },
  coverImage: null,
  bannerImage: null,
  description: null,
  source: null,
  genres: [],
  tags: [],
  studios: { edges: [] },
  relations: { edges: [] },
  externalLinks: [],
  siteUrl: null,
  nextAiringEpisode: null,
  isFavourite: false,
  favourites: null,
  hashtag: null,
  trailer: null,
  startDate: null,
  endDate: null,
};

const mockAnilistRecs: { nodes: RecommendationNode[]; hasNextPage: boolean } = {
  nodes: [
    {
      rating: 100,
      mediaRecommendation: {
        id: 9756,
        idMal: 4654,
        countryOfOrigin: 'JP',
        type: 'ANIME' as const,
        format: 'TV',
        status: 'FINISHED',
        season: null,
        seasonYear: null,
        episodes: 24,
        chapters: null,
        volumes: null,
        meanScore: 85,
        isAdult: false,
        title: {
          romaji: 'Fullmetal Alchemist: Brotherhood',
          english: 'Fullmetal Alchemist: Brotherhood',
          native: null,
        },
        coverImage: {
          large: 'https://example.com/fma.jpg',
          extraLarge: null,
          medium: null,
          color: null,
        },
      },
    },
  ],
  hasNextPage: false,
};

const mockJikanRecs: JikanRecommendation[] = [
  {
    entry: {
      mal_id: 4654,
      title: 'Fullmetal Alchemist: Brotherhood',
      url: 'https://myanimelist.net/anime/4654',
      images: null,
    },
    votes: 25,
  },
];

describe('animeGetRecommendations', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('classifies adult roots before either recommendation source is called', async () => {
    vi.mocked(anilist.getMediaById).mockResolvedValue({ ...sourceDetail, isAdult: true });
    vi.mocked(anilist.getRecommendations).mockResolvedValue({ nodes: [], hasNextPage: false });
    vi.mocked(jikan.getRecommendations).mockResolvedValue([]);
    const result = await runToolContract(animeGetRecommendations, { id: 11757 });
    expect(result.structuredContent).toMatchObject({
      error: { data: { reason: 'adult_content' } },
    });
    expect(JSON.stringify(result.content)).toContain('include_adult');
    expect(anilist.getRecommendations).not.toHaveBeenCalled();
    expect(jikan.getRecommendations).not.toHaveBeenCalled();
    const allowed = await runToolContract(animeGetRecommendations, {
      id: 11757,
      include_adult: true,
    });
    expect(allowed.isError).toBeFalsy();
    expect(anilist.getMediaById).toHaveBeenLastCalledWith(11757, true, expect.any(AbortSignal));
  });

  it.each([false, true])(
    'filters adult recommendation rows with include_adult=%s without backfill',
    async (include_adult) => {
      vi.mocked(anilist.getMediaById).mockResolvedValue(sourceDetail);
      vi.mocked(jikan.getRecommendations).mockResolvedValue([]);
      vi.mocked(anilist.getRecommendations).mockResolvedValue({
        nodes: [{ rating: 1, mediaRecommendation: { ...sourceDetail, id: 8861, isAdult: true } }],
        hasNextPage: true,
      });
      const result = await runToolContract(animeGetRecommendations, { id: 11757, include_adult });
      expect(result.structuredContent).toMatchObject({
        has_next_page: true,
        recommendations: include_adult ? [{ id: 8861, is_adult: true }] : [],
      });
      expect(anilist.getRecommendations).toHaveBeenCalledTimes(1);
      if (include_adult) expect(JSON.stringify(result.content)).toContain('is_adult: true');
      else {
        const { notice } = result.structuredContent as { notice: string };
        expect(notice).toContain('Omitted 1 adult recommendation');
        expect(notice).toContain('page 2');
        expect(JSON.stringify(result.content)).toContain('Omitted 1 adult recommendation');
      }
    },
  );

  it('passes adult opt-in through Jikan resolution and exposes it on both surfaces', async () => {
    vi.mocked(anilist.getMediaById).mockResolvedValue(sourceDetail);
    vi.mocked(jikan.getRecommendations).mockResolvedValue(mockJikanRecs);
    vi.mocked(anilist.getMediaByMalIds).mockResolvedValue(
      new Map([[4654, { ...sourceDetail, id: 8861, isAdult: true }]]),
    );
    const result = await runToolContract(animeGetRecommendations, {
      id: 11757,
      source: 'jikan',
      include_adult: true,
    });
    expect(anilist.getMediaByMalIds).toHaveBeenCalledWith(
      [4654],
      'ANIME',
      true,
      expect.any(AbortSignal),
    );
    expect(result.structuredContent).toMatchObject({
      recommendations: [{ id: 8861, is_adult: true }],
    });
    expect(JSON.stringify(result.content)).toContain('is_adult: true');
  });

  it('keeps AniList order sorted by recommendation rating and retains a zero-vote annotation', async () => {
    vi.mocked(anilist.getMediaById).mockResolvedValue(sourceDetail);
    vi.mocked(anilist.getRecommendations).mockResolvedValue(mockAnilistRecs);
    vi.mocked(jikan.getRecommendations).mockResolvedValue([{ ...mockJikanRecs[0]!, votes: 0 }]);
    const result = await runToolContract(animeGetRecommendations, { id: 11757 });
    expect(result.structuredContent).toMatchObject({
      recommendations: [{ jikan_votes: 0, sources: ['anilist', 'jikan'] }],
    });
    expect(JSON.stringify(result.content)).toContain('MAL votes: 0');
  });

  it('escapes recommended provider titles only in summaries', async () => {
    const title = '*[title]*\r\n<script>';
    vi.mocked(anilist.getRecommendations).mockResolvedValue({
      ...mockAnilistRecs,
      nodes: mockAnilistRecs.nodes.map((node) => ({
        ...node,
        mediaRecommendation: node.mediaRecommendation
          ? { ...node.mediaRecommendation, title: { romaji: title, english: title, native: null } }
          : null,
      })),
    });
    vi.mocked(anilist.getMediaById).mockResolvedValue({
      ...sourceDetail,
      title: { romaji: title, english: title, native: null },
    });
    vi.mocked(jikan.getRecommendations).mockResolvedValue([]);
    const result = await runToolContract(animeGetRecommendations, { id: 11757 });
    expect(result.structuredContent).toMatchObject({ recommendations: [{ title }] });
    expectLiteralProse(result.content, title);
  });

  it('renders ordinary punctuation and the original cover destination in CommonMark', async () => {
    const title = 'Re:Zero - Starting Life (2016)';
    const url = 'https://example.com/a_b.jpg?x=1&y=2#cover';
    vi.mocked(anilist.getMediaById).mockResolvedValue(sourceDetail);
    vi.mocked(jikan.getRecommendations).mockResolvedValue([]);
    vi.mocked(anilist.getRecommendations).mockResolvedValue({
      ...mockAnilistRecs,
      nodes: [
        {
          ...mockAnilistRecs.nodes[0]!,
          mediaRecommendation: {
            ...mockAnilistRecs.nodes[0]!.mediaRecommendation!,
            title: { romaji: title, english: title, native: null },
            format: 'TV_SHORT',
            coverImage: { large: url, extraLarge: null, medium: null, color: null },
          },
        },
      ],
    });
    const result = await runToolContract(animeGetRecommendations, { id: 11757 });
    const text = (result.content[0] as { text: string }).text;
    expect(text).toContain(title);
    expect(text).toContain('TV_SHORT');
    const walker = new Parser().parse(text).walker();
    const destinations: string[] = [];
    for (let event = walker.next(); event; event = walker.next()) {
      if (event.entering && event.node.type === 'image') destinations.push(event.node.destination!);
    }
    expect(destinations).toContain(url);
  });

  it('returns merged recommendations from AniList and Jikan', async () => {
    vi.mocked(anilist.getRecommendations).mockResolvedValue(mockAnilistRecs);
    vi.mocked(anilist.getMediaById).mockResolvedValue(sourceDetail);
    vi.mocked(jikan.getRecommendations).mockResolvedValue(mockJikanRecs);

    const ctx = createMockContext({ errors: animeGetRecommendations.errors });
    const input = animeGetRecommendations.input.parse({ id: 11757 });
    const result = await animeGetRecommendations.handler(input, ctx);

    expect(result.source_id).toBe(11757);
    expect(result.source_id_mal).toBe(9253);
    expect(result.recommendations).toHaveLength(1);

    const rec = result.recommendations[0]!;
    expect(rec.id).toBe(9756);
    expect(rec.anilist_rating).toBe(100);
    expect(rec.jikan_votes).toBe(25);
    expect(rec.sources).toContain('anilist');
    expect(rec.sources).toContain('jikan');
  });

  it('returns Jikan-only candidates in vote order using one selected-ID resolution batch', async () => {
    vi.mocked(anilist.getMediaById).mockResolvedValue(sourceDetail);
    vi.mocked(anilist.getRecommendations).mockResolvedValue(mockAnilistRecs);
    vi.mocked(jikan.getRecommendations).mockResolvedValue([
      { ...mockJikanRecs[0]!, entry: { ...mockJikanRecs[0]!.entry, mal_id: 3 }, votes: 20 },
      { ...mockJikanRecs[0]!, entry: { ...mockJikanRecs[0]!.entry, mal_id: 2 }, votes: 20 },
      { ...mockJikanRecs[0]!, entry: { ...mockJikanRecs[0]!.entry, mal_id: 2 }, votes: 1 },
    ]);
    const node = mockAnilistRecs.nodes[0]!.mediaRecommendation!;
    vi.mocked(anilist.getMediaByMalIds).mockResolvedValue(
      new Map([
        [3, { ...node, id: 103, idMal: 3 }],
        [2, { ...node, id: 102, idMal: 2 }],
      ]),
    );
    const result = await runToolContract(animeGetRecommendations, {
      id: 11757,
      source: 'jikan',
      per_page: 2,
    });
    expect(result.structuredContent).toMatchObject({
      source: 'jikan',
      jikan_status: 'available',
      recommendations: [
        { id: 102, jikan_votes: 20, anilist_rating: null, sources: ['jikan'] },
        { id: 103, jikan_votes: 20, anilist_rating: null, sources: ['jikan'] },
      ],
    });
    expect(result.isError).toBeFalsy();
    expect(anilist.getMediaByMalIds).toHaveBeenCalledExactlyOnceWith(
      [2, 3],
      'ANIME',
      false,
      expect.any(AbortSignal),
    );
    expect(anilist.getRecommendations).not.toHaveBeenCalled();
    expect(JSON.stringify(result.content)).toContain('source: jikan');
    expect(JSON.stringify(result.content)).toContain('jikan_status: available');
  });

  it('includes liked_aspects in the output when provided', async () => {
    vi.mocked(anilist.getRecommendations).mockResolvedValue({ nodes: [], hasNextPage: false });
    vi.mocked(anilist.getMediaById).mockResolvedValue(sourceDetail);
    vi.mocked(jikan.getRecommendations).mockResolvedValue([]);

    const ctx = createMockContext({ errors: animeGetRecommendations.errors });
    const input = animeGetRecommendations.input.parse({
      id: 11757,
      liked_aspects: 'the time travel plot',
    });
    const result = await animeGetRecommendations.handler(input, ctx);

    expect(result.liked_aspects).toBe('the time travel plot');
  });

  it('throws not_found when the source AniList media ID does not exist', async () => {
    vi.mocked(anilist.getRecommendations).mockResolvedValue({ nodes: [], hasNextPage: false });
    vi.mocked(anilist.getMediaById).mockResolvedValue(null);
    const ctx = createMockContext({ errors: animeGetRecommendations.errors });
    const input = animeGetRecommendations.input.parse({ id: 999_999_999 });

    await expect(animeGetRecommendations.handler(input, ctx)).rejects.toMatchObject({
      code: JsonRpcErrorCode.NotFound,
      message: 'No media found with AniList ID 999999999',
      data: { reason: 'not_found' },
    });
    expect(jikan.getRecommendations).not.toHaveBeenCalled();
  });

  it('handles Jikan failure gracefully — AniList results still returned', async () => {
    vi.mocked(anilist.getRecommendations).mockResolvedValue(mockAnilistRecs);
    vi.mocked(anilist.getMediaById).mockResolvedValue(sourceDetail);
    vi.mocked(jikan.getRecommendations).mockRejectedValue(new Error('Jikan down'));

    const ctx = createMockContext({ errors: animeGetRecommendations.errors });
    const input = animeGetRecommendations.input.parse({ id: 11757 });
    const result = await animeGetRecommendations.handler(input, ctx);

    expect(result.recommendations).toHaveLength(1);
    expect(result.recommendations[0]!.jikan_votes).toBeNull();
    expect(result.recommendations[0]!.sources).toEqual(['anilist']);
  });

  it('skips Jikan call when media has no idMal', async () => {
    const detailNoMal = { ...sourceDetail, idMal: null };
    vi.mocked(anilist.getRecommendations).mockResolvedValue(mockAnilistRecs);
    vi.mocked(anilist.getMediaById).mockResolvedValue(detailNoMal);

    const ctx = createMockContext({ errors: animeGetRecommendations.errors });
    const input = animeGetRecommendations.input.parse({ id: 11757 });
    await animeGetRecommendations.handler(input, ctx);

    expect(vi.mocked(jikan.getRecommendations)).not.toHaveBeenCalled();
  });

  it('deduplicates: same title from both sources appears once with both in sources[]', async () => {
    vi.mocked(anilist.getRecommendations).mockResolvedValue(mockAnilistRecs);
    vi.mocked(anilist.getMediaById).mockResolvedValue(sourceDetail);
    vi.mocked(jikan.getRecommendations).mockResolvedValue(mockJikanRecs);

    const ctx = createMockContext({ errors: animeGetRecommendations.errors });
    const input = animeGetRecommendations.input.parse({ id: 11757 });
    const result = await animeGetRecommendations.handler(input, ctx);

    // FMA Brotherhood appears in both sources but only once in the merged output
    const fmaEntries = result.recommendations.filter((r) => r.id_mal === 4654);
    expect(fmaEntries).toHaveLength(1);
    expect(fmaEntries[0]!.sources).toEqual(['anilist', 'jikan']);
  });

  it('formats output with AniList IDs and rating info', async () => {
    vi.mocked(anilist.getRecommendations).mockResolvedValue(mockAnilistRecs);
    vi.mocked(anilist.getMediaById).mockResolvedValue(sourceDetail);
    vi.mocked(jikan.getRecommendations).mockResolvedValue(mockJikanRecs);

    const ctx = createMockContext({ errors: animeGetRecommendations.errors });
    const input = animeGetRecommendations.input.parse({ id: 11757 });
    const result = await animeGetRecommendations.handler(input, ctx);

    const blocks = animeGetRecommendations.format!(result);
    const text = (blocks[0] as { text: string }).text;
    expect(text).toContain('AL:11757');
    expect(text).toContain('AL:9756');
    expect(text).toContain('AL rating: 100');
    expect(text).toContain('MAL votes: 25');
  });

  it('formats empty recommendations without crashing', async () => {
    vi.mocked(anilist.getRecommendations).mockResolvedValue({ nodes: [], hasNextPage: false });
    vi.mocked(anilist.getMediaById).mockResolvedValue(sourceDetail);
    vi.mocked(jikan.getRecommendations).mockResolvedValue([]);

    const ctx = createMockContext({ errors: animeGetRecommendations.errors });
    const input = animeGetRecommendations.input.parse({ id: 11757 });
    const result = await animeGetRecommendations.handler(input, ctx);

    const blocks = animeGetRecommendations.format!(result);
    expect((blocks[0] as { text: string }).text).toContain('No recommendations found');
  });
});

describe('animeGetRecommendations tool contract', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('resolves structuredContent through the framework enrichment merge', async () => {
    vi.mocked(anilist.getRecommendations).mockResolvedValue(mockAnilistRecs);
    vi.mocked(anilist.getMediaById).mockResolvedValue(sourceDetail);
    vi.mocked(jikan.getRecommendations).mockResolvedValue(mockJikanRecs);

    const result = await runToolContract(animeGetRecommendations, { id: 11757 });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({ source_id: 11757 });
  });

  it('returns not_found on both public error surfaces for a missing source', async () => {
    vi.mocked(anilist.getRecommendations).mockResolvedValue({ nodes: [], hasNextPage: false });
    vi.mocked(anilist.getMediaById).mockResolvedValue(null);

    const result = await runToolContract(animeGetRecommendations, { id: 999_999_999 });
    const recovery = 'Use anime_search_media to find a valid AniList ID and retry.';

    expect(result).toMatchObject({
      isError: true,
      structuredContent: {
        error: {
          code: JsonRpcErrorCode.NotFound,
          message: 'No media found with AniList ID 999999999',
          data: { reason: 'not_found', recovery: { hint: recovery } },
        },
      },
    });
    expect(result.content).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'text',
          text: expect.stringContaining(`Recovery: ${recovery}`),
        }),
      ]),
    );
  });

  it('discloses truncation only when the page was capped', async () => {
    vi.mocked(anilist.getMediaById).mockResolvedValue(sourceDetail);
    vi.mocked(jikan.getRecommendations).mockResolvedValue([]);

    vi.mocked(anilist.getRecommendations).mockResolvedValue(mockAnilistRecs);
    const uncapped = await runToolContract(animeGetRecommendations, { id: 11757 });
    expect(uncapped.structuredContent).not.toHaveProperty('truncated');
    expect(uncapped.structuredContent).not.toHaveProperty('shown');
    expect(uncapped.structuredContent).not.toHaveProperty('cap');
    expect(uncapped.structuredContent).not.toHaveProperty('notice');
    expect(uncapped.content).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'text',
          text: expect.stringContaining('More recommendations are available.'),
        }),
      ]),
    );

    vi.mocked(anilist.getRecommendations).mockResolvedValue({
      ...mockAnilistRecs,
      hasNextPage: true,
    });
    const capped = await runToolContract(animeGetRecommendations, { id: 11757, per_page: 1 });
    const notice =
      'More recommendations are available. Call anime_get_recommendations with page 2, source anilist, the same id, and the same per_page to continue.';
    expect(capped.structuredContent).toMatchObject({
      truncated: true,
      shown: 1,
      cap: 1,
      notice,
    });
    expect(capped.content).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'text', text: expect.stringContaining(notice) }),
      ]),
    );
  });

  it('returns an uncapped empty page past the end', async () => {
    vi.mocked(anilist.getRecommendations).mockResolvedValue({ nodes: [], hasNextPage: false });
    vi.mocked(anilist.getMediaById).mockResolvedValue(sourceDetail);
    vi.mocked(jikan.getRecommendations).mockResolvedValue([]);

    const result = await runToolContract(animeGetRecommendations, { id: 11757, page: 2 });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({
      source_id: 11757,
      has_next_page: false,
      recommendations: [],
    });
    expect(result.structuredContent).not.toHaveProperty('truncated');
    expect(result.structuredContent).not.toHaveProperty('notice');
    expect(result.content).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'text',
          text: expect.stringContaining('No recommendations found.'),
        }),
      ]),
    );
  });

  it('rejects per_page above the schema cap in strict mode', async () => {
    strictLimits();
    const result = await runToolContract(animeGetRecommendations, { id: 11757, per_page: 26 });

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({
      error: { code: JsonRpcErrorCode.InvalidParams },
    });
  });

  it.each(['unknown', '', false])(
    'rejects invalid source %j on both error surfaces',
    async (source) => {
      const input: { id: number } & Record<string, unknown> = { id: 11757, source };
      const result = await runToolContract(animeGetRecommendations, input);
      expect(result.structuredContent).toMatchObject({
        error: { code: JsonRpcErrorCode.InvalidParams },
      });
      expect(JSON.stringify(result.content)).toContain('source');
      expect(anilist.getMediaById).not.toHaveBeenCalled();
    },
  );

  it('reports optional failure and no-MAL status even on empty results', async () => {
    vi.mocked(anilist.getRecommendations).mockResolvedValue({ nodes: [], hasNextPage: false });
    vi.mocked(anilist.getMediaById).mockResolvedValue(sourceDetail);
    vi.mocked(jikan.getRecommendations).mockRejectedValue(new Error('unavailable'));
    const unavailable = await runToolContract(animeGetRecommendations, { id: 11757 });
    expect(unavailable.structuredContent).toMatchObject({
      source: 'anilist',
      jikan_status: 'unavailable',
      recommendations: [],
    });
    expect(JSON.stringify(unavailable.content)).toContain('jikan_status: unavailable');
    vi.mocked(anilist.getMediaById).mockResolvedValue({ ...sourceDetail, idMal: null });
    vi.mocked(jikan.getRecommendations).mockClear();
    vi.mocked(anilist.getRecommendations).mockClear();
    const noMal = await runToolContract(animeGetRecommendations, { id: 11757, source: 'jikan' });
    expect(noMal.structuredContent).toMatchObject({
      source: 'jikan',
      jikan_status: 'not_applicable',
      recommendations: [],
      has_next_page: false,
    });
    expect(JSON.stringify(noMal.content)).toContain('jikan_status: not_applicable');
    expect(jikan.getRecommendations).not.toHaveBeenCalled();
    expect(anilist.getMediaByMalIds).not.toHaveBeenCalled();
    expect(anilist.getRecommendations).not.toHaveBeenCalled();
  });

  it.each(['jikan_unavailable', 'resolution_unavailable'] as const)(
    'returns actionable %s on both surfaces',
    async (reason) => {
      vi.mocked(anilist.getMediaById).mockResolvedValue(sourceDetail);
      vi.mocked(jikan.getRecommendations).mockResolvedValue(mockJikanRecs);
      const failure = new Error('upstream unavailable');
      if (reason === 'jikan_unavailable')
        vi.mocked(jikan.getRecommendations).mockRejectedValue(failure);
      else vi.mocked(anilist.getMediaByMalIds).mockRejectedValue(failure);
      const result = await runToolContract(animeGetRecommendations, { id: 11757, source: 'jikan' });
      const recovery =
        reason === 'jikan_unavailable'
          ? 'Retry the same request or use source anilist for AniList recommendations.'
          : 'Retry the same Jikan page or use source anilist for AniList recommendations.';
      expect(result.structuredContent).toMatchObject({
        error: {
          code: JsonRpcErrorCode.ServiceUnavailable,
          data: { reason, recovery: { hint: recovery } },
        },
      });
      expect(JSON.stringify(result.content)).toContain(recovery);
    },
  );

  it('escapes caller liked_aspects without changing their structured meaning', async () => {
    const liked_aspects = '*_[liked](javascript:alert(1))\n<script> &copy;';
    vi.mocked(anilist.getMediaById).mockResolvedValue(sourceDetail);
    vi.mocked(anilist.getRecommendations).mockResolvedValue(mockAnilistRecs);
    vi.mocked(jikan.getRecommendations).mockResolvedValue([]);
    const result = await runToolContract(animeGetRecommendations, { id: 11757, liked_aspects });
    expect(result.structuredContent).toMatchObject({ liked_aspects });
    expectLiteralProse(result.content, liked_aspects);
  });
});
