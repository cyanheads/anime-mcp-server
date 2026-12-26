/**
 * @fileoverview anime_get_relations tool — depth-bounded franchise graph traversal.
 * BFS discovery paths with release-date ordering within each group.
 * @module mcp-server/tools/definitions/anime-get-relations.tool
 */

import { tool, z } from '@cyanheads/mcp-ts-core';
import { JsonRpcErrorCode } from '@cyanheads/mcp-ts-core/errors';
import { markdownImage, escapeMarkdownInline as text } from '@cyanheads/mcp-ts-core/utils';
import * as anilist from '@/services/anilist/anilist-service.js';
import type { MediaRelationEdge, MediaRelationType } from '@/services/anilist/types.js';
import { countLimit } from '../count-limit.js';

const traversalDepth = countLimit(
  'anime_get_relations',
  'max_depth',
  4,
  'Maximum hops from the root entry. Defaults to 2. Deeper traversal makes more AniList requests. Use 3–4 only for large franchises.',
);

const SUPPLEMENTARY_TYPES = new Set([
  'SIDE_STORY',
  'SPIN_OFF',
  'CHARACTER',
  'OTHER',
  'COMPILATION',
  'SUMMARY',
  'CONTAINS',
  'ALTERNATIVE',
]);

export const animeGetRelations = tool('anime_get_relations', {
  description:
    'Walk the related-works graph from a media ID across multiple hops to find sequels, prequels, side stories, movies, OVAs, sources, and adaptations. Returns main entries followed by supplementary entries, in release-date order within each group. Use anime_get_media first to confirm the ID.',
  annotations: { readOnlyHint: true, idempotentHint: true },

  input: z.object({
    id: z
      .number()
      .int()
      .min(1)
      .max(2147483647)
      .describe('AniList media ID of any entry in the franchise.'),
    include_adult: z
      .boolean()
      .default(false)
      .describe('Include adult roots and related titles. Default false.'),
    max_depth: traversalDepth.withDefault(2),
  }),

  output: z.object({
    root_id: z.number().int().describe('The AniList ID used as the traversal root.'),
    total_entries: z.number().int().describe('Total unique entries found across the franchise.'),
    depth_reached: z.number().int().describe('Actual traversal depth reached.'),
    entries: z
      .array(
        z
          .object({
            id: z.number().int().describe('AniList media ID.'),
            id_mal: z.number().int().nullable().describe('MyAnimeList ID, or null.'),
            title: z.string().nullable().describe('Romanized title.'),
            title_english: z.string().nullable().describe('English title, or null.'),
            type: z.string().nullable().describe('Media type: ANIME or MANGA.'),
            format: z
              .string()
              .nullable()
              .describe('Format: TV, MOVIE, OVA, ONA, MANGA, NOVEL, etc.'),
            status: z.string().nullable().describe('Production status.'),
            season: z
              .string()
              .nullable()
              .describe('Broadcast season label, e.g. "FALL 2023", or null.'),
            season_year: z.number().int().nullable().describe('Year of the season, or null.'),
            episodes: z.number().int().nullable().describe('Episode count, or null.'),
            chapters: z.number().int().nullable().describe('Chapter count, or null.'),
            mean_score: z.number().nullable().describe('AniList mean score 0–100, or null.'),
            is_adult: z.boolean().describe('Whether marked adult/NSFW.'),
            country_of_origin: z
              .string()
              .nullable()
              .describe('Country of origin as an ISO alpha-2 code, or null.'),
            cover_image_url: z.string().nullable().describe('Cover image URL, or null.'),
            relation_to_root: z
              .string()
              .nullable()
              .describe('Direct root-edge relation only; null for the root and deeper entries.'),
            depth: z
              .number()
              .int()
              .describe('Hop count along the first shortest BFS discovery path.'),
            parent_id: z
              .number()
              .int()
              .nullable()
              .describe('Discovery parent ID; null for the root.'),
            relation_to_parent: z
              .string()
              .nullable()
              .describe('Discovery parent edge relation; null for the root.'),
            path: z
              .array(z.number().int().describe('AniList media ID.'))
              .describe('Root-to-entry IDs along the first shortest BFS path.'),
            watch_order_category: z
              .enum(['main', 'supplementary'])
              .describe(
                'Group assigned from the discovery edge: "supplementary" for side stories, spin-offs, character links, compilations, summaries, contained works, alternatives, and other relations. The root and remaining entries are "main".',
              ),
            is_root: z.boolean().describe('True for the traversal root entry.'),
          })
          .describe('A franchise entry with discovery path and presentation group.'),
      )
      .describe(
        'Reached franchise entries, main group first and supplementary group second. Each group is sorted by release date, with missing date components after known ones for the same prefix.',
      ),
  }),

  enrichment: {
    notice: z
      .string()
      .optional()
      .describe('Traversal depth adjustments and counts of omitted adult titles.'),
    totalCount: z
      .number()
      .int()
      .describe('Total unique franchise entries found — the response is complete, not paged.'),
  },

  errors: [
    {
      reason: 'adult_content',
      code: JsonRpcErrorCode.ValidationError,
      when: 'The root is adult content and include_adult is false',
      recovery: 'Retry the same ID with include_adult: true to include adult titles.',
    },
    {
      reason: 'not_found',
      code: JsonRpcErrorCode.NotFound,
      when: 'Root media ID not found on AniList',
      recovery: 'Use anime_search_media to find a valid AniList ID and retry.',
    },
  ],

  async handler(input, ctx) {
    const notices: string[] = [];
    const maxDepth = traversalDepth.apply(input.max_depth, ctx, notices);
    ctx.log.info('Walking franchise relations', { id: input.id, maxDepth });
    const rootMedia = await anilist.getMediaById(input.id, true, ctx.signal);
    if (!rootMedia) throw ctx.fail('not_found', `No media found with AniList ID ${input.id}`);
    if (rootMedia.isAdult && !input.include_adult) {
      throw ctx.fail('adult_content', 'The requested franchise root is adult content.');
    }

    type VisitedEntry = {
      node: MediaRelationEdge['node'];
      relationType: MediaRelationType | null;
      depth: number;
      parentId: number | null;
      path: number[];
    };

    // Record each node when discovered so its first path is the shortest.
    const rootPath = [input.id];
    const visited = new Map<number, VisitedEntry>();
    visited.set(input.id, {
      node: rootMedia,
      relationType: null,
      depth: 0,
      parentId: null,
      path: rootPath,
    });
    const omittedAdultIds = new Set<number>();
    let maxDepthReached = 0;

    // BFS queue: items whose relations we still need to fetch
    const toVisit: Array<{ id: number; depth: number; path: number[] }> = [
      { id: input.id, depth: 0, path: rootPath },
    ];

    for (let item = toVisit.shift(); item !== undefined; item = toVisit.shift()) {
      const edges = await anilist.getMediaRelations(item.id, ctx.signal);

      if (item.depth === 0 && edges === null) {
        throw ctx.fail('not_found', `No media found with AniList ID ${input.id}`);
      }

      if (edges === null) continue;

      const depth = item.depth + 1;
      for (const edge of edges) {
        const childId = edge.node.id;
        if (edge.node.isAdult && !input.include_adult) {
          omittedAdultIds.add(childId);
          continue;
        }
        if (visited.has(childId)) continue;
        const path = [...item.path, childId];
        visited.set(childId, {
          node: edge.node,
          relationType: edge.relationType,
          depth,
          parentId: item.id,
          path,
        });
        maxDepthReached = Math.max(maxDepthReached, depth);
        if (depth < maxDepth) {
          toVisit.push({ id: childId, depth, path });
        }
      }
    }

    // Sort after traversal so equal dates retain BFS discovery order.
    const entries = Array.from(visited.values());
    ctx.enrich.total(visited.size);
    if (omittedAdultIds.size) {
      notices.push(
        `Omitted ${omittedAdultIds.size} adult relation ${omittedAdultIds.size === 1 ? 'entry' : 'entries'}. Set include_adult: true to include adult titles.`,
      );
    }
    if (notices.length) ctx.enrich.notice(notices.join(' '));
    entries.sort((a, b) => {
      const category =
        Number(SUPPLEMENTARY_TYPES.has(a.relationType ?? '')) -
        Number(SUPPLEMENTARY_TYPES.has(b.relationType ?? ''));
      if (category !== 0) return category;
      const unknown = Number.MAX_SAFE_INTEGER;
      const aDate = a.node.startDate;
      const bDate = b.node.startDate;
      return (
        (aDate?.year ?? a.node.seasonYear ?? unknown) -
          (bDate?.year ?? b.node.seasonYear ?? unknown) ||
        (aDate?.month ?? unknown) - (bDate?.month ?? unknown) ||
        (aDate?.day ?? unknown) - (bDate?.day ?? unknown)
      );
    });

    return {
      root_id: input.id,
      total_entries: visited.size,
      depth_reached: maxDepthReached,
      entries: entries.map((e) => ({
        id: e.node.id,
        id_mal: e.node.idMal ?? null,
        title: e.node.title.romaji,
        title_english: e.node.title.english,
        type: e.node.type ?? null,
        format: e.node.format ?? null,
        status: e.node.status ?? null,
        season:
          e.node.season && e.node.seasonYear
            ? `${e.node.season} ${e.node.seasonYear}`
            : (e.node.season ?? null),
        season_year: e.node.seasonYear ?? null,
        episodes: e.node.episodes ?? null,
        chapters: e.node.chapters ?? null,
        mean_score: e.node.meanScore ?? null,
        is_adult: e.node.isAdult,
        country_of_origin: e.node.countryOfOrigin ?? null,
        cover_image_url: e.node.coverImage?.large ?? null,
        relation_to_root: e.depth === 1 ? e.relationType : null,
        depth: e.depth,
        parent_id: e.parentId,
        relation_to_parent: e.relationType,
        path: e.path,
        watch_order_category: (SUPPLEMENTARY_TYPES.has(e.relationType ?? '')
          ? 'supplementary'
          : 'main') as 'main' | 'supplementary',
        is_root: e.node.id === input.id,
      })),
    };
  },

  format: (result) => {
    const lines: string[] = [
      `## Franchise Relations (root: AL:${result.root_id})`,
      'Release-date order within each group.',
      `${result.total_entries} entries · depth ${result.depth_reached}`,
      '',
    ];
    lines.push(`watch_order_category: main / supplementary`);

    const main = result.entries.filter((e) => e.watch_order_category === 'main');
    const supplementary = result.entries.filter((e) => e.watch_order_category === 'supplementary');

    if (main.length) {
      lines.push('**Main entries:**');
      for (let i = 0; i < main.length; i++) {
        const e = main[i];
        if (!e) continue;
        const title = e.title_english ?? e.title ?? 'Unknown';
        const score = e.mean_score !== null ? ` (${e.mean_score}/100)` : '';
        const ep =
          e.episodes !== null
            ? ` · ${e.episodes} eps`
            : e.chapters !== null
              ? ` · ${e.chapters} ch`
              : '';
        const rel = e.is_root
          ? ' ← ROOT'
          : e.relation_to_root
            ? ` [${text(e.relation_to_root)}]`
            : '';
        const typeLabel = e.type ? ` type:${text(e.type)}` : '';
        const fmt = e.format ? ` fmt:${text(e.format)}` : '';
        const status = e.status ? ` status:${text(e.status)}` : '';
        const season = e.season ? ` season:${text(e.season)}` : '';
        const seasonYear = e.season_year !== null ? ` season_year:${e.season_year}` : '';
        const adult = e.is_adult ? ' [Adult]' : '';
        const cover = e.cover_image_url
          ? ` cover:${markdownImage('cover', e.cover_image_url)}`
          : '';
        const malId = e.id_mal !== null ? `/MAL:${e.id_mal}` : '';
        const chap = e.chapters !== null ? ` chapters:${e.chapters}` : '';
        lines.push(
          `${i + 1}. **${text(title)}** (${text(e.title ?? '?')}) [AL:${e.id}${malId}]${typeLabel}${fmt}${status}${score}${ep}${chap}${season}${seasonYear}${adult}${rel}`,
          `   relation_to_root: ${text(e.relation_to_root ?? 'none')} | depth: ${e.depth} | parent_id: ${e.parent_id ?? 'none'} | relation_to_parent: ${text(e.relation_to_parent ?? 'none')} | path: ${e.path.join(' → ')} | is_root: ${e.is_root} | is_adult: ${e.is_adult} | country_of_origin: ${text(e.country_of_origin ?? 'N/A')}${cover}`,
        );
      }
    }

    if (supplementary.length) {
      lines.push('', '**Supplementary (side stories, OVAs, spin-offs):**');
      for (const e of supplementary) {
        const title = e.title_english ?? e.title ?? 'Unknown';
        const score = e.mean_score !== null ? ` (${e.mean_score}/100)` : '';
        const fmt = e.format ? ` fmt:${text(e.format)}` : '';
        const rel = e.relation_to_root ? ` [${text(e.relation_to_root)}]` : '';
        const typeLabel = e.type ? ` type:${text(e.type)}` : '';
        const status = e.status ? ` status:${text(e.status)}` : '';
        const season = e.season ? ` season:${text(e.season)}` : '';
        const seasonYear = e.season_year !== null ? ` season_year:${e.season_year}` : '';
        const adult = e.is_adult ? ' [Adult]' : '';
        const cover = e.cover_image_url
          ? ` cover:${markdownImage('cover', e.cover_image_url)}`
          : '';
        const malId = e.id_mal !== null ? `/MAL:${e.id_mal}` : '';
        const chap = e.chapters !== null ? ` chapters:${e.chapters}` : '';
        lines.push(
          `- **${text(title)}** (${text(e.title ?? '?')}) [AL:${e.id}${malId}]${typeLabel}${fmt}${status}${score}${chap}${season}${seasonYear}${adult}${rel}`,
          `  relation_to_root: ${text(e.relation_to_root ?? 'none')} | depth: ${e.depth} | parent_id: ${e.parent_id ?? 'none'} | relation_to_parent: ${text(e.relation_to_parent ?? 'none')} | path: ${e.path.join(' → ')} | is_root: ${e.is_root} | is_adult: ${e.is_adult} | country_of_origin: ${text(e.country_of_origin ?? 'N/A')}${cover}`,
        );
      }
    }

    return [{ type: 'text', text: lines.join('\n') }];
  },
});
