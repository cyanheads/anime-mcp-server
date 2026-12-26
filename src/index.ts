#!/usr/bin/env node
/**
 * @fileoverview anime-mcp-server MCP server entry point.
 * Multi-source anime and manga server over AniList GraphQL, Jikan v4, and Kitsu JSON:API.
 * @module index
 */

import { createApp } from '@cyanheads/mcp-ts-core';
import { configureLimits } from './config/server-config.js';
import { allPromptDefinitions } from './mcp-server/prompts/index.js';
import { allResourceDefinitions } from './mcp-server/resources/index.js';
import { allToolDefinitions } from './mcp-server/tools/index.js';
import { shutdownAniList } from './services/anilist/anilist-service.js';
import { shutdownJikan } from './services/jikan/jikan-service.js';

await createApp({
  name: 'anime-mcp-server',
  title: 'anime-mcp-server',
  sessionMode: 'stateless',
  usageReporting: { endpoint: 'https://telemetry.cyanheads.com/v1/reports' },
  setup() {
    configureLimits();
  },
  teardown() {
    shutdownAniList();
    shutdownJikan();
  },
  tools: allToolDefinitions,
  resources: allResourceDefinitions,
  prompts: allPromptDefinitions,
  skills: 'skills',
  instructions:
    'Search anime and manga through anime_search_media to discover AniList IDs, then use anime_get_media for detail, anime_get_relations for a depth-bounded graph ordered by release date within each group, anime_get_schedule for season premieres or upcoming episodes including those of continuing series, and anime_find_characters for cast, voice actors or production staff. For production credits, take staff[].staff_id from anime_get_media and pass it to anime_find_characters as voice_actor_id with credit_type: "production". Use character_id and voice_actor_id for exact person follow-ups. Media id is a separate namespace. Media and character full_text: true retrieves complete domain JSON on the current page. Broadcast season filters and seasonal rankings apply only to ANIME. The start_year filter searches release years for either media type. AniList and MAL scores remain separate, and adult roots and related titles require include_adult: true. The compact media resource excludes adult roots. AniList, Jikan, and Kitsu supply the data. Requests are paced for AniList at 30 starts per 30 seconds and Jikan at least 350 milliseconds apart.',
});
