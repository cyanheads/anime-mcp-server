/**
 * @fileoverview anime_get_studio tool — studio filmography by name or AniList studio ID.
 * @module mcp-server/tools/definitions/anime-get-studio.tool
 */

import { tool, z } from '@cyanheads/mcp-ts-core';
import { JsonRpcErrorCode } from '@cyanheads/mcp-ts-core/errors';
import {
  markdownImage,
  markdownLink,
  escapeMarkdownInline as text,
} from '@cyanheads/mcp-ts-core/utils';
import * as anilist from '@/services/anilist/anilist-service.js';
import {
  nextPageOutOfReach,
  PAGE_DEPTH_EDGE_NOTICE,
  PAGE_DEPTH_RECOVERY,
  pastEndNotice,
} from '@/services/anilist/pagination.js';
import type { MediaNode, StudioMediaEdge } from '@/services/anilist/types.js';
import { countLimit } from '../count-limit.js';
import { headingText } from '../render-text.js';

const pageSize = countLimit(
  'anime_get_studio',
  'per_page',
  25,
  'Studio credits per page, before duplicate titles are combined.',
);

/**
 * One row per distinct title on the page, in first-credit order. AniList returns
 * a separate edge per studio credit, so a title with a main and a co-credit arrives
 * twice; the row is main-studio when any of its edges is.
 */
function distinctTitles(edges: StudioMediaEdge[]): { node: MediaNode; isMainStudio: boolean }[] {
  const byId = new Map<number, { node: MediaNode; isMainStudio: boolean }>();
  for (const edge of edges) {
    const row = byId.get(edge.node.id);
    if (row) row.isMainStudio ||= edge.isMainStudio;
    else byId.set(edge.node.id, { node: edge.node, isMainStudio: edge.isMainStudio });
  }
  return [...byId.values()];
}

export const animeGetStudio = tool('anime_get_studio', {
  description:
    "Get a studio's filmography by name or AniList studio ID, sortable by year or score. Includes main and co-credits by default. Use main_only to limit the filmography to titles where the studio has a main credit.",
  annotations: { readOnlyHint: true, openWorldHint: true },

  input: z.object({
    name: z
      .string()
      .max(200)
      .optional()
      .describe(
        'Studio name to search for, e.g. "MAPPA", "Kyoto Animation", "ufotable". Trimmed; blank counts as absent. Send either name or id, not both.',
      ),
    id: z
      .number()
      .int()
      .min(1)
      .max(2147483647)
      .optional()
      .describe(
        'AniList studio ID from anime_get_media studios[].id or a studio name lookup (studio_id). Provide either id or name.',
      ),
    main_only: z
      .boolean()
      .default(false)
      .describe(
        'Return only main studio credits. By default, includes main credits and co-credits.',
      ),
    include_adult: z.boolean().default(false).describe('Include titles AniList marks as adult.'),
    sort: z
      .enum(['POPULARITY_DESC', 'SCORE_DESC', 'START_DATE_DESC', 'START_DATE'])
      .describe('AniList studio filmography sort field.')
      .or(z.literal(''))
      .default('POPULARITY_DESC')
      .describe(
        'Sort order for the filmography. ' +
          'POPULARITY_DESC: most popular first (default). ' +
          'SCORE_DESC: highest-scored first. ' +
          'START_DATE_DESC: newest first. ' +
          'START_DATE: oldest first (release chronology).',
      ),
    page: z
      .number()
      .int()
      .min(1)
      .default(1)
      .describe('1-based page number. Page × applied per_page cannot exceed 5,000.'),
    per_page: pageSize.withDefault(25),
  }),

  enrichment: {
    notice: z
      .string()
      .optional()
      .describe(
        'Reports page size adjustments, omitted adult titles, continuation guidance or a page past the end.',
      ),
    totalCount: z
      .number()
      .int()
      .optional()
      .describe(
        'Exact number of visible distinct titles, set only when the whole filmography fits on page 1. Use has_next_page to paginate.',
      ),
  },

  output: z.object({
    studio_id: z.number().int().describe('AniList studio ID.'),
    studio_name: z.string().describe('Studio name.'),
    is_animation_studio: z
      .boolean()
      .describe('True when this is classified as an animation studio.'),
    studio_site_url: z.string().nullable().describe('AniList studio page URL, or null.'),
    page: z.number().int().describe('Current page number.'),
    has_next_page: z
      .boolean()
      .describe(
        'Whether the source reports another page. Stop when false or when the notice says the next page is out of reach.',
      ),
    total_titles: z
      .number()
      .int()
      .nullable()
      .describe(
        'Exact number of visible distinct titles when the whole filmography fits on page 1. Null whenever the filmography spans more than one page.',
      ),
    filmography: z
      .array(
        z
          .object({
            id: z.number().int().describe('AniList media ID.'),
            id_mal: z.number().int().nullable().describe('MyAnimeList ID, or null.'),
            title: z.string().nullable().describe('Romanized title.'),
            title_english: z.string().nullable().describe('English title, or null.'),
            type: z.enum(['ANIME', 'MANGA']).describe('Media type.'),
            format: z.string().nullable().describe('Format: TV, MOVIE, OVA, etc.'),
            status: z.string().nullable().describe('Production status.'),
            season: z
              .string()
              .nullable()
              .describe('Broadcast season label, e.g. "FALL 2023", or null.'),
            season_year: z.number().int().nullable().describe('Season year, or null.'),
            episodes: z.number().int().nullable().describe('Episode count, or null.'),
            mean_score: z.number().nullable().describe('AniList mean score 0–100, or null.'),
            is_adult: z.boolean().describe('Whether marked adult/NSFW.'),
            is_main_studio: z
              .boolean()
              .describe(
                'True when this studio is a main studio on the title; false for a co-credit only.',
              ),
            cover_image_url: z.string().nullable().describe('Cover image URL, or null.'),
          })
          .describe('A filmography entry.'),
      )
      .describe(
        "Studio filmography, one row per distinct title within this page. AniList pages the studio's credits rather than its titles, so a title credited on two pages can appear on both.",
      ),
  }),

  errors: [
    {
      reason: 'page_depth_exceeded',
      code: JsonRpcErrorCode.ValidationError,
      when: 'AniList refuses a page beyond the first 5,000 studio credits.',
      recovery: PAGE_DEPTH_RECOVERY,
      thrownBy: 'service',
    },
    {
      reason: 'missing_identifier',
      code: JsonRpcErrorCode.ValidationError,
      when: 'Neither a non-blank name nor an id is provided',
      recovery:
        'Provide either name (e.g. "MAPPA") or id (AniList studio ID) to identify the studio.',
    },
    {
      reason: 'conflicting_inputs',
      code: JsonRpcErrorCode.ValidationError,
      when: 'Both id and a non-blank name are provided',
      recovery:
        'Send either id or name, not both. Use id when you already have it; it is the more precise lookup.',
    },
    {
      reason: 'not_found',
      code: JsonRpcErrorCode.NotFound,
      when: 'Neither name search nor ID lookup returns a result on AniList',
      recovery:
        'Check the studio name spelling (e.g. "Kyoto Animation" not "KyoAni") or use the correct AniList studio ID.',
    },
  ],

  async handler(input, ctx) {
    const name = input.name?.trim() || undefined;

    if (input.id !== undefined && name) {
      throw ctx.fail('conflicting_inputs', 'Send either id or name to look up a studio, not both');
    }
    if (input.id === undefined && !name) {
      throw ctx.fail('missing_identifier', 'Provide either name or id to look up a studio');
    }

    const notices: string[] = [];
    const options = {
      sort: input.sort || 'POPULARITY_DESC',
      page: input.page,
      perPage: pageSize.apply(input.per_page, ctx, notices),
      mainOnly: input.main_only,
      signal: ctx.signal,
    };

    let studio: Awaited<ReturnType<typeof anilist.getStudioById>>;
    if (input.id !== undefined) {
      ctx.log.info('Fetching studio by ID', { id: input.id });
      studio = await anilist.getStudioById({ id: input.id, ...options });
    } else {
      ctx.log.info('Searching studio by name', { name });
      studio = await anilist.searchStudio({ name: name ?? '', ...options });
    }

    if (!studio) {
      throw ctx.fail(
        'not_found',
        input.id !== undefined
          ? `No studio found with AniList ID ${input.id}`
          : `No studio found matching "${name}"`,
      );
    }

    const { currentPage, hasNextPage, perPage } = studio.media.pageInfo;
    const titles = distinctTitles(studio.media.edges);
    const rows = input.include_adult ? titles : titles.filter(({ node }) => !node.isAdult);
    const hidden = titles.length - rows.length;

    // AniList counts credits, not titles, and one title's credits can straddle a
    // page boundary, so only a filmography that fits entirely on page 1 has an
    // exact distinct-title count.
    const total = currentPage === 1 && !hasNextPage ? rows.length : null;
    if (total !== null) ctx.enrich.total(total);
    if (hidden > 0) {
      notices.push(
        `Omitted ${hidden} adult ${hidden === 1 ? 'title' : 'titles'} on this page. Set include_adult: true to include adult titles.`,
      );
    } else if (rows.length === 0 && currentPage > 1) {
      notices.push(pastEndNotice(currentPage, `${studio.name}'s filmography`));
    }
    if (hasNextPage) {
      notices.push(
        nextPageOutOfReach({ page: currentPage, perPage, hasNextPage })
          ? PAGE_DEPTH_EDGE_NOTICE
          : `More titles available (page ${currentPage + 1}).`,
      );
    }
    if (notices.length) ctx.enrich.notice(notices.join(' '));

    return {
      studio_id: studio.id,
      studio_name: studio.name,
      is_animation_studio: studio.isAnimationStudio,
      studio_site_url: studio.siteUrl ?? null,
      page: currentPage,
      has_next_page: hasNextPage,
      total_titles: total,
      filmography: rows.map(({ node: m, isMainStudio }) => ({
        id: m.id,
        id_mal: m.idMal ?? null,
        title: m.title.romaji,
        title_english: m.title.english,
        type: m.type,
        format: m.format ?? null,
        status: m.status ?? null,
        season: m.season && m.seasonYear ? `${m.season} ${m.seasonYear}` : (m.season ?? null),
        season_year: m.seasonYear ?? null,
        episodes: m.episodes ?? null,
        mean_score: m.meanScore ?? null,
        is_adult: m.isAdult,
        is_main_studio: isMainStudio,
        cover_image_url: m.coverImage?.large ?? null,
      })),
    };
  },

  format: (result) => {
    const lines: string[] = [
      `## ${headingText(result.studio_name)} Filmography`,
      `AniList ID: ${result.studio_id}${result.is_animation_studio ? ' · Animation Studio' : ''} | studio_site_url: ${result.studio_site_url ? markdownLink('studio', result.studio_site_url) : 'none'}`,
      `${result.total_titles !== null ? `${result.total_titles} titles` : 'Titles'} · page ${result.page}`,
      '',
    ];

    if (result.filmography.length === 0) {
      lines.push('No titles found.');
    }

    for (const m of result.filmography) {
      const displayTitle = m.title_english ?? m.title ?? 'Unknown';
      const score = m.mean_score !== null ? ` · ${m.mean_score}/100` : '';
      const fmt = m.format ? ` · ${text(m.format)}` : '';
      const ep = m.episodes !== null ? ` · ${m.episodes} eps` : '';
      const season = m.season ? ` · ${text(m.season)}` : '';
      const adult = m.is_adult ? ' · [Adult]' : '';
      const credit = m.is_main_studio ? ' · main studio' : ' · co-credit';
      const malId = m.id_mal !== null ? `/MAL:${m.id_mal}` : '';
      const typeLabel = ` type:${text(m.type)}`;
      const status = m.status ? ` status:${text(m.status)}` : '';
      const seasonYear = m.season_year !== null ? ` season_year:${m.season_year}` : '';
      const cover = m.cover_image_url ? ` cover:${markdownImage('cover', m.cover_image_url)}` : '';
      const titleRomaji = m.title ? ` title:${text(m.title)}` : '';
      lines.push(
        `**${text(displayTitle)}** [AL:${m.id}${malId}]${typeLabel}${fmt}${status}${season}${seasonYear}${ep}${score}${adult}${credit}${titleRomaji}${cover}`,
      );
    }

    return [{ type: 'text', text: lines.join('\n') }];
  },
});
