/**
 * @fileoverview anime_get_media tool — full detail for one anime or manga by AniList ID.
 * Fans out to Jikan (MAL score) and Kitsu (streaming links) in parallel.
 * @module mcp-server/tools/definitions/anime-get-media.tool
 */

import { tool, z } from '@cyanheads/mcp-ts-core';
import { JsonRpcErrorCode } from '@cyanheads/mcp-ts-core/errors';
import {
  markdownImage,
  markdownLink,
  escapeMarkdownInline as text,
} from '@cyanheads/mcp-ts-core/utils';
import * as anilist from '@/services/anilist/anilist-service.js';
import { PAGE_DEPTH_LIMIT, STAFF_PAGE_SIZE } from '@/services/anilist/pagination.js';
import type { MediaDetail } from '@/services/anilist/types.js';
import * as jikan from '@/services/jikan/jikan-service.js';
import * as kitsu from '@/services/kitsu/kitsu-service.js';
import { mergeStreamingLinks } from '@/services/streaming-links.js';
import { formatAiringCountdown, fullTextJson, headingText } from '../render-text.js';

const lastStaffPage = Math.floor(PAGE_DEPTH_LIMIT / STAFF_PAGE_SIZE);

/** Full title detail and one page of production staff. */
export const animeGetMedia = tool('anime_get_media', {
  description:
    'Full detail for one anime or manga by AniList ID. Returns synopsis, alternate titles, release dates, episode duration, country of origin, trailer, studios, production staff, tags, AniList and MAL scores, viewing or reading links, and direct relations. Adult roots and adult relations require include_adult: true. Use anime_search_media first to find the AniList ID.',
  annotations: { readOnlyHint: true, idempotentHint: true },

  input: z.object({
    full_text: z
      .boolean()
      .default(false)
      .describe(
        'Render complete domain JSON in text, including full synopsis and every tag/relation on this response. Default false uses bounded summaries.',
      ),
    id: z
      .number()
      .int()
      .min(1)
      .max(2147483647)
      .describe('AniList media ID. Obtain from anime_search_media results.'),
    staff_page: z
      .number()
      .int()
      .min(1)
      .max(lastStaffPage)
      .default(1)
      .describe(
        `Production staff page, starting at 1. AniList serves ${STAFF_PAGE_SIZE} credits per page through page ${lastStaffPage}.`,
      ),
    include_adult: z
      .boolean()
      .default(false)
      .describe('Include adult/NSFW content. Default false.'),
  }),

  output: z.object({
    full_text: z.boolean().describe('Whether text renders the complete domain result as JSON.'),
    id: z.number().int().describe('AniList media ID.'),
    id_mal: z
      .number()
      .int()
      .nullable()
      .describe('MyAnimeList ID used to cross-reference MAL data, or null.'),
    type: z.enum(['ANIME', 'MANGA']).describe('Media type.'),
    title: z
      .object({
        romaji: z.string().nullable().describe('Romanized title.'),
        english: z.string().nullable().describe('English title, or null.'),
        native: z.string().nullable().describe('Native script title, or null.'),
      })
      .describe('Title variants.'),
    format: z.string().nullable().describe('Format: TV, MOVIE, OVA, ONA, MANGA, NOVEL, etc.'),
    status: z.string().nullable().describe('Production status.'),
    season: z.string().nullable().describe('Broadcast season label, e.g. "FALL 2023", or null.'),
    start_date: z
      .string()
      .nullable()
      .describe(
        'Release or publication start date at known precision: YYYY, YYYY-MM, or YYYY-MM-DD.',
      ),
    end_date: z
      .string()
      .nullable()
      .describe(
        'Release or publication end date at known precision: YYYY, YYYY-MM, or YYYY-MM-DD.',
      ),
    duration_minutes: z
      .number()
      .int()
      .nullable()
      .describe('Typical anime episode duration in minutes, or null.'),
    country_of_origin: z
      .string()
      .nullable()
      .describe('AniList country of origin as an ISO 3166-1 alpha-2 code, or null.'),
    synonyms: z
      .array(z.string().describe('An alternate title.'))
      .describe('Alternate titles from AniList.'),
    trailer_url: z.string().nullable().describe('Trailer URL for a recognized provider, or null.'),
    description: z.string().nullable().describe('Normalized full plot synopsis text, or null.'),
    source: z
      .string()
      .nullable()
      .describe('Source material type, e.g. "MANGA", "LIGHT_NOVEL", "ORIGINAL".'),
    episodes: z.number().int().nullable().describe('Total episode count (anime), or null.'),
    chapters: z.number().int().nullable().describe('Total chapter count (manga), or null.'),
    volumes: z.number().int().nullable().describe('Total volume count (manga), or null.'),
    genres: z.array(z.string().describe('A genre label.')).describe('Genre list.'),
    tags: z
      .array(
        z
          .object({
            name: z.string().describe('Tag name.'),
            category: z.string().nullable().describe('Tag category, or null.'),
            rank: z.number().int().nullable().describe('Relevance rank 0–100, or null.'),
            is_spoiler: z
              .boolean()
              .describe('True when AniList marks this tag as a general spoiler.'),
            is_adult: z.boolean().describe('True when this is an adult tag.'),
          })
          .describe('A content tag entry.'),
      )
      .describe('Content tags. Spoiler-flagged tags include is_spoiler: true.'),
    studios: z
      .array(
        z
          .object({
            id: z.number().int().describe('AniList studio ID.'),
            name: z.string().describe('Studio name.'),
            is_main: z.boolean().describe('True when this is the primary production studio.'),
            is_animation_studio: z.boolean().describe('True when this is an animation studio.'),
          })
          .describe('A studio entry.'),
      )
      .describe('Production studios.'),
    staff: z
      .array(
        z
          .object({
            staff_id: z
              .number()
              .int()
              .nullable()
              .describe(
                'AniList staff ID for anime_find_characters voice_actor_id with credit_type "production", or null if unknown.',
              ),
            name: z.string().nullable().describe('Full name, if known.'),
            name_native: z.string().nullable().describe('Native name, if known.'),
            role: z.string().nullable().describe('Production role as credited, if known.'),
          })
          .describe('A production credit.'),
      )
      .nullable()
      .describe(
        'Staff credits in relevance order. Null when unavailable, empty for a known empty page.',
      ),
    staff_has_next_page: z
      .boolean()
      .nullable()
      .describe('Whether AniList reports another staff page, or null if unknown.'),
    scores: z
      .object({
        anilist_mean: z
          .number()
          .nullable()
          .describe('AniList mean score 0–100, from AniList community votes.'),
        anilist_average: z.number().nullable().describe('AniList weighted average score 0–100.'),
        anilist_popularity: z
          .number()
          .nullable()
          .describe('Number of AniList users with this in their list.'),
        mal_score: z
          .number()
          .nullable()
          .describe(
            'MAL score 0–10.0, from MyAnimeList community. Null when MAL data unavailable.',
          ),
        mal_scored_by: z.number().nullable().describe('Number of MAL users who scored this entry.'),
        mal_rank: z.number().nullable().describe('MAL rank by score, or null.'),
        mal_popularity: z
          .number()
          .nullable()
          .describe('MAL popularity rank (by list count), or null.'),
      })
      .describe(
        'Community scores. AniList uses a 0–100 scale; MAL uses 0–10.0. Both are returned separately.',
      ),
    streaming_links: z
      .array(
        z
          .object({
            site: z.string().describe('Platform name, e.g. "Crunchyroll", "Netflix".'),
            url: z.string().describe('Link to the viewing or reading page.'),
            language: z.string().nullable().describe('Language reported by AniList, or null.'),
            subs: z
              .array(z.string().describe('A language code or name.'))
              .describe('Subtitle languages available on this platform.'),
            dubs: z
              .array(z.string().describe('A language code or name.'))
              .describe('Dub languages available on this platform.'),
            source: z.enum(['kitsu', 'anilist']).describe('Which service provided this link.'),
          })
          .describe('A viewing or reading link.'),
      )
      .describe('Anime viewing or manga reading links. Empty when no usable links are available.'),
    relations: z
      .array(
        z
          .object({
            relation_type: z
              .string()
              .describe(
                'Relation type: SEQUEL, PREQUEL, SIDE_STORY, SPIN_OFF, ALTERNATIVE, SOURCE, ADAPTATION, etc.',
              ),
            id: z.number().int().describe('AniList ID of the related entry.'),
            title: z.string().nullable().describe('Romanized title of the related entry.'),
            type: z.string().nullable().describe('Media type of the related entry.'),
            format: z.string().nullable().describe('Format of the related entry.'),
            status: z.string().nullable().describe('Status of the related entry.'),
          })
          .describe('A relation entry.'),
      )
      .describe(
        'Direct relations. Use anime_get_relations for a depth-bounded graph ordered by release date within each group.',
      ),
    cover_image_url: z.string().nullable().describe('Cover image URL (extra large), or null.'),
    banner_image_url: z.string().nullable().describe('Banner image URL, or null.'),
    site_url: z.string().nullable().describe('AniList page URL.'),
    next_airing: z
      .object({
        episode: z.number().int().describe('Next episode number.'),
        airing_at_utc: z.string().describe('UTC ISO 8601 timestamp of the next airing.'),
        time_until_airing_seconds: z.number().int().describe('Seconds until next airing from now.'),
      })
      .nullable()
      .describe('Next airing episode info for currently airing anime, or null.'),
    is_adult: z.boolean().describe('Whether this entry is marked adult/NSFW.'),
    data_sources: z
      .object({
        anilist: z.boolean().describe('True when AniList data was successfully retrieved.'),
        mal: z.boolean().describe('True when MAL/Jikan data was successfully retrieved.'),
        kitsu: z.boolean().describe('True when Kitsu streaming data was successfully retrieved.'),
      })
      .describe('Provenance: which sources contributed data to this response.'),
  }),

  enrichment: {
    notice: z
      .string()
      .optional()
      .describe('Staff paging guidance, omitted adult relations and unavailable supplements.'),
  },

  errors: [
    {
      reason: 'adult_content',
      code: JsonRpcErrorCode.ValidationError,
      when: 'The requested title is adult content and include_adult is false',
      recovery: 'Retry the same ID with include_adult: true to include adult titles.',
    },
    {
      reason: 'not_found',
      code: JsonRpcErrorCode.NotFound,
      when: 'AniList returns null for the given ID (invalid or nonexistent)',
      recovery: 'Use anime_search_media to find a valid AniList ID and retry.',
    },
  ],

  async handler(input, ctx) {
    ctx.log.info('Fetching media detail', { id: input.id });

    const detail = await anilist.getMediaById(input.id, true, ctx.signal, input.staff_page);
    ctx.signal.throwIfAborted();

    if (!detail) {
      throw ctx.fail('not_found', `No media found with AniList ID ${input.id}`);
    }
    if (detail.isAdult && !input.include_adult) {
      throw ctx.fail('adult_content', 'The requested title is adult content.');
    }

    const mediaType = detail.type;

    const supplementOptions = { signal: ctx.signal, deadlineMs: 5000, maxRetries: 0 };
    const [jikanResult, kitsuResult] = await Promise.allSettled([
      detail.idMal ? jikan.getMediaFull(detail.idMal, mediaType, supplementOptions) : null,
      mediaType === 'ANIME' && detail.idMal
        ? kitsu.getAnimeStreamingByMalId(detail.idMal, supplementOptions)
        : null,
    ]);
    ctx.signal.throwIfAborted();

    const jikanData = jikanResult.status === 'fulfilled' ? jikanResult.value : null;
    const kitsuData = kitsuResult.status === 'fulfilled' ? kitsuResult.value : null;

    const notices: string[] = [];
    if (jikanResult.status === 'rejected') notices.push('Jikan MAL data is unavailable.');
    if (kitsuResult.status === 'rejected') notices.push('Kitsu streaming data is unavailable.');
    const streamingLinks = mergeStreamingLinks(
      mediaType,
      kitsuData?.streamingLinks ?? [],
      detail.externalLinks ?? [],
    );
    const relations = detail.relations?.edges ?? [];
    const visibleRelations = input.include_adult
      ? relations
      : relations.filter(({ node }) => !node.isAdult);
    const omittedRelations = relations.length - visibleRelations.length;
    if (omittedRelations > 0) {
      notices.push(
        `Omitted ${omittedRelations} adult relation ${omittedRelations === 1 ? 'entry' : 'entries'}. Set include_adult: true to include adult titles.`,
      );
    }
    const staffHasNextPage = detail.staff?.pageInfo?.hasNextPage ?? null;
    if (staffHasNextPage) {
      notices.push(
        input.staff_page < lastStaffPage
          ? `For more staff credits, repeat with staff_page: ${input.staff_page + 1}.`
          : 'AniList reports more staff credits but serves only the first 5,000.',
      );
    }
    if (notices.length) ctx.enrich.notice(notices.join(' '));

    const season =
      detail.season && detail.seasonYear
        ? `${detail.season} ${detail.seasonYear}`
        : (detail.season ?? null);

    return {
      full_text: input.full_text,
      id: detail.id,
      id_mal: detail.idMal ?? null,
      type: detail.type,
      title: {
        romaji: detail.title.romaji,
        english: detail.title.english,
        native: detail.title.native,
      },
      format: detail.format ?? null,
      status: detail.status ?? null,
      season,
      start_date: formatFuzzyDate(detail.startDate),
      end_date: formatFuzzyDate(detail.endDate),
      duration_minutes: detail.duration ?? null,
      country_of_origin: detail.countryOfOrigin ?? null,
      synonyms: detail.synonyms ?? [],
      trailer_url: trailerUrl(detail.trailer),
      description: detail.description ?? null,
      source: detail.source ?? null,
      episodes: detail.episodes ?? null,
      chapters: detail.chapters ?? null,
      volumes: detail.volumes ?? null,
      genres: detail.genres ?? [],
      staff:
        detail.staff?.edges?.map((edge) => ({
          staff_id: edge?.node?.id ?? null,
          name: edge?.node?.name?.full ?? null,
          name_native: edge?.node?.name?.native ?? null,
          role: edge?.role ?? null,
        })) ?? null,
      staff_has_next_page: staffHasNextPage,
      tags: (detail.tags ?? []).map((t) => ({
        name: t.name,
        category: t.category ?? null,
        rank: t.rank ?? null,
        is_spoiler: t.isGeneralSpoiler,
        is_adult: t.isAdult,
      })),
      studios: (detail.studios?.edges ?? []).map((e) => ({
        id: e.node.id,
        name: e.node.name,
        is_main: e.isMain,
        is_animation_studio: e.node.isAnimationStudio,
      })),
      scores: {
        anilist_mean: detail.meanScore ?? null,
        anilist_average: detail.averageScore ?? null,
        anilist_popularity: detail.popularity ?? null,
        mal_score: jikanData?.score ?? null,
        mal_scored_by: jikanData?.scored_by ?? null,
        mal_rank: jikanData?.rank ?? null,
        mal_popularity: jikanData?.popularity ?? null,
      },
      streaming_links: streamingLinks,
      relations: visibleRelations.map((e) => ({
        relation_type: e.relationType,
        id: e.node.id,
        title: e.node.title.romaji,
        type: e.node.type ?? null,
        format: e.node.format ?? null,
        status: e.node.status ?? null,
      })),
      cover_image_url: detail.coverImage?.extraLarge ?? null,
      banner_image_url: detail.bannerImage ?? null,
      site_url: detail.siteUrl ?? null,
      next_airing: detail.nextAiringEpisode
        ? {
            episode: detail.nextAiringEpisode.episode,
            airing_at_utc: new Date(detail.nextAiringEpisode.airingAt * 1000).toISOString(),
            time_until_airing_seconds: detail.nextAiringEpisode.timeUntilAiring,
          }
        : null,
      is_adult: detail.isAdult,
      data_sources: {
        anilist: true,
        mal: jikanData !== null,
        kitsu: kitsuData !== null,
      },
    };
  },

  format: (result) => {
    if (result.full_text) return [{ type: 'text', text: fullTextJson(result) }];
    const omittedCharacters = Math.max(0, (result.description?.length ?? 0) - 500);
    const title = result.title.english ?? result.title.romaji ?? result.title.native ?? 'Unknown';
    const lines: string[] = [];

    lines.push(`## ${headingText(title)}`);
    if (result.title.romaji && result.title.romaji !== title)
      lines.push(`*${text(result.title.romaji)}*`);
    lines.push('');

    const meta: string[] = [];
    if (result.format) meta.push(text(result.format));
    if (result.status) meta.push(text(result.status));
    if (result.season) meta.push(text(result.season));
    if (result.type === 'ANIME' && result.episodes) meta.push(`${result.episodes} episodes`);
    if (result.type === 'MANGA' && result.chapters) meta.push(`${result.chapters} chapters`);
    if (result.source) meta.push(`Source: ${text(result.source)}`);
    if (meta.length) lines.push(meta.join(' · '), '');
    lines.push(
      `**Release dates:** ${text(result.start_date ?? 'unknown')} to ${text(result.end_date ?? 'unknown')} · **Duration:** ${result.duration_minutes === null ? 'unknown' : `${result.duration_minutes} min`} · **Origin:** ${text(result.country_of_origin ?? 'unknown')}`,
      `**Alternate titles:** ${result.synonyms.length ? result.synonyms.map(text).join(', ') : 'none'} · **Trailer:** ${result.trailer_url ? markdownLink('watch', result.trailer_url) : 'none'}`,
      '',
    );

    if (result.description) {
      lines.push(text(result.description.slice(0, 500)) + (omittedCharacters > 0 ? '…' : ''), '');
    }

    // Scores
    const scores: string[] = [];
    if (result.scores.anilist_mean !== null) {
      scores.push(
        `AniList: ${result.scores.anilist_mean}/100${result.scores.anilist_popularity !== null ? ` (${result.scores.anilist_popularity.toLocaleString()} users)` : ''}`,
      );
    }
    if (result.scores.mal_score !== null) {
      scores.push(
        `MAL: ${result.scores.mal_score}/10${result.scores.mal_scored_by !== null ? ` (${result.scores.mal_scored_by.toLocaleString()} users)` : ''}`,
      );
    }
    if (scores.length) lines.push(`**Scores:** ${scores.join(' · ')}`, '');

    // Genres + tags (non-spoiler)
    if (result.genres.length) lines.push(`**Genres:** ${result.genres.map(text).join(', ')}`);
    const visibleTags = result.tags.filter((t) => !t.is_spoiler && !t.is_adult).slice(0, 10);
    if (visibleTags.length)
      lines.push(`**Tags:** ${visibleTags.map((t) => text(t.name)).join(', ')}`);
    const spoilerCount = result.tags.filter((t) => t.is_spoiler).length;
    if (spoilerCount) lines.push(`*${spoilerCount} spoiler tag(s) hidden from the tag summary.*`);
    if (result.genres.length || visibleTags.length) lines.push('');

    // Studios
    if (result.studios.length) {
      const mainStudios = result.studios.filter((s) => s.is_main).map((s) => text(s.name));
      if (mainStudios.length) lines.push(`**Studio(s):** ${mainStudios.join(', ')}`);
    }

    lines.push('', `staff_has_next_page: ${result.staff_has_next_page ?? 'unknown'}`);
    if (!result.staff?.length)
      lines.push(result.staff ? 'staff: none on this page' : 'staff: unavailable');
    else {
      lines.push('**Production staff:**');
      for (const credit of result.staff) {
        lines.push(
          `- staff_id:${credit.staff_id ?? 'unknown'} name:${text(credit.name ?? 'unknown')} name_native:${text(credit.name_native ?? 'unknown')} role:${text(credit.role ?? 'unknown')}`,
        );
      }
    }

    // Viewing or reading links
    if (result.streaming_links.length) {
      lines.push(
        '',
        `**${result.type === 'MANGA' ? 'Reading' : 'Streaming'}:** ${result.streaming_links.map((s) => markdownLink(s.language === null ? s.site : `${s.site} (${s.language})`, s.url)).join(', ')}`,
      );
    }

    // Relations
    if (result.relations.length) {
      lines.push('', '**Relations:**');
      for (const rel of result.relations.slice(0, 10)) {
        lines.push(`- ${text(rel.relation_type)}: ${text(rel.title ?? 'Untitled')} [AL:${rel.id}]`);
      }
    }

    // Next airing
    if (result.next_airing) {
      const seconds = result.next_airing.time_until_airing_seconds;
      const countdown = formatAiringCountdown(seconds);
      lines.push(
        '',
        `**Next airing:** Episode ${result.next_airing.episode} in ${countdown} (${text(result.next_airing.airing_at_utc)})`,
      );
    }

    // IDs and supplementary data
    const idParts = [`AL:${result.id}`];
    if (result.id_mal) idParts.push(`MAL:${result.id_mal}`);
    lines.push(
      '',
      `**IDs:** ${idParts.join(' · ')} | is_adult: ${result.is_adult}`,
      `**Volumes:** ${result.volumes ?? 'N/A'} | Chapters: ${result.chapters ?? 'N/A'}`,
      `**Cover:** ${result.cover_image_url ? markdownImage('cover', result.cover_image_url) : 'none'} | Banner: ${result.banner_image_url ? markdownImage('banner', result.banner_image_url) : 'none'}`,
      `**Title native:** ${text(result.title.native ?? 'none')} | Site: ${result.site_url ? markdownLink('site', result.site_url) : 'none'}`,
    );

    // Scores detail (all fields must appear)
    lines.push(
      '',
      `**Scores detail:** anilist_mean=${result.scores.anilist_mean} anilist_average=${result.scores.anilist_average} anilist_popularity=${result.scores.anilist_popularity} ` +
        `mal_score=${result.scores.mal_score} mal_scored_by=${result.scores.mal_scored_by} mal_rank=${result.scores.mal_rank} mal_popularity=${result.scores.mal_popularity}`,
      `**Data sources:** anilist=${result.data_sources.anilist} mal=${result.data_sources.mal} kitsu=${result.data_sources.kitsu}`,
    );

    // Tags full (for parity — include category, rank, is_adult)
    if (result.tags.length) {
      const tagDetail = result.tags
        .slice(0, 5)
        .map(
          (t) =>
            `${text(t.name)}(cat:${text(t.category ?? '?')} rank:${t.rank ?? '?'} spoiler:${t.is_spoiler} is_adult:${t.is_adult})`,
        )
        .join(', ');
      lines.push(`**Tag detail:** ${tagDetail}`);
    }

    // Studios detail (id, is_animation_studio)
    if (result.studios.length) {
      const studioDetail = result.studios
        .map((s) => `${text(s.name)}[id:${s.id} main:${s.is_main} anim:${s.is_animation_studio}]`)
        .join(', ');
      lines.push(`**Studio detail:** ${studioDetail}`);
    }

    // Link detail (url, language, subs, dubs, source)
    if (result.streaming_links.length) {
      const streamDetail = result.streaming_links
        .map(
          (s) =>
            `${text(s.site)}(url:${markdownLink('link', s.url)} language:${text(s.language ?? 'null')} subs:${s.subs.map(text).join(',')} dubs:${s.dubs.map(text).join(',')} src:${s.source})`,
        )
        .join(' | ');
      lines.push(`**Stream detail:** ${streamDetail}`);
    }

    // Relations detail (type, format, status)
    if (result.relations.length) {
      const relDetail = result.relations
        .slice(0, 5)
        .map(
          (r) =>
            `${text(r.relation_type)}:${text(r.title ?? '?')}[type:${text(r.type ?? 'null')} fmt:${text(r.format ?? 'null')} status:${text(r.status ?? 'null')}]`,
        )
        .join(', ');
      lines.push(`**Relation detail:** ${relDetail}`);
    }

    // Next airing all fields
    if (result.next_airing) {
      lines.push(
        `**Next airing full:** episode=${result.next_airing.episode} airing_at_utc=${text(result.next_airing.airing_at_utc)} time_until_airing_seconds=${result.next_airing.time_until_airing_seconds}`,
      );
    }

    const omittedTags = Math.max(0, result.tags.length - 5);
    const omittedRelations = Math.max(0, result.relations.length - 5);
    lines.push(
      `full_text: false · ${omittedCharacters} synopsis characters omitted · ${omittedTags} tag details omitted · ${omittedRelations} relation details omitted. Repeat the same input with full_text: true to retrieve the complete domain result, including spoiler/adult tag flags, without advancing pagination.`,
    );
    return [{ type: 'text', text: lines.join('\n') }];
  },
});

function formatFuzzyDate(date: MediaDetail['startDate']): string | null {
  if (date?.year == null) return null;
  const year = String(date.year).padStart(4, '0');
  if (date.month == null) return year;
  const yearMonth = `${year}-${String(date.month).padStart(2, '0')}`;
  return date.day == null ? yearMonth : `${yearMonth}-${String(date.day).padStart(2, '0')}`;
}

function trailerUrl(trailer: MediaDetail['trailer']): string | null {
  if (typeof trailer?.id !== 'string') return null;
  const { id, site } = trailer;
  if (site === 'youtube' && id.length === 11 && /^[A-Za-z0-9_-]{11}(?![\s\S])/.test(id)) {
    return `https://www.youtube.com/watch?v=${id}`;
  }
  if (site === 'dailymotion' && id.length <= 32 && /^x[A-Za-z0-9]{1,31}(?![\s\S])/.test(id)) {
    return `https://www.dailymotion.com/video/${id}`;
  }
  return null;
}
