# Changelog

All notable changes to this project. Each entry links to its full per-version file in [changelog/](changelog/).

## [0.6.1](changelog/0.6.x/0.6.1.md) — 2026-12-25

Follow production staff from an anime or manga to their other credits. Oversized counts return results with a notice.

## [0.6.0](changelog/0.6.x/0.6.0.md) — 2026-11-20 · ⚠️ Breaking

Adult cast opt-in, release-date ordering for franchise entries, and language-specific manga reading links.

## [0.5.0](changelog/0.5.x/0.5.0.md) — 2026-11-13 · ⚠️ Breaking

Find anime, manga, and people by more precise criteria, with predictable behavior when supplementary data is unavailable.

## [0.4.0](changelog/0.4.x/0.4.0.md) — 2026-10-30

Source-specific recommendations, a caller guide, and readable tool summaries.

## [0.3.0](changelog/0.3.x/0.3.0.md) — 2026-10-13 · ⚠️ Breaking

Accurate franchise relations, restored character voice actors, and complete same-page text retrieval.

## [0.2.1](changelog/0.2.x/0.2.1.md) — 2026-10-07

Adopt framework error correlation and fix registry launches and multi-arch distribution.

## [0.2.0](changelog/0.2.x/0.2.0.md) — 2026-09-24 · ⚠️ Breaking

Rejects empty and contradictory tool inputs, reports only exact result counts, types AniList's page-depth refusal, and narrows the MyAnimeList search fallback to title-only queries AniList has no match for.

## [0.1.8](changelog/0.1.x/0.1.8.md) — 2026-09-19 · 🛡️ Security

Defaults HTTP to stateless sessions, paces AniList and Jikan requests, and decodes nested entity references once.

## [0.1.7](changelog/0.1.x/0.1.7.md) — 2026-08-30

Makes AniList search, character, recommendation, and schedule results more actionable and consistent.

## [0.1.6](changelog/0.1.x/0.1.6.md) — 2026-08-30

Adds actionable MCP error recovery and pagination guidance, with stateless sessions as the sample default.

## [0.1.5](changelog/0.1.x/0.1.5.md) — 2026-08-21

Repairs anime_find_characters' character-name and voice-actor-name lookups, which could not return a result, and limits truncation disclosure to pages that were actually capped.

## [0.1.4](changelog/0.1.x/0.1.4.md) — 2026-08-21

Adopts @cyanheads/mcp-ts-core ^0.12.3 (MCP SDK v2; protocol 2026-07-28 served alongside 2025; strict tool inputs; error envelope in the advertised outputSchema) and discloses pagination totals across the tool surface.

## [0.1.3](changelog/0.1.x/0.1.3.md) — 2026-06-11

Upgrade to @cyanheads/mcp-ts-core ^0.10.6: explicit name/title identity, post-pack bundle cleaner, anchored .mcpbignore patterns; three param-combination errors recoded to ValidationError.

## [0.1.2](changelog/0.1.x/0.1.2.md) — 2026-06-06

DX fixes: empty-result notices in structuredContent, description leaks removed, studio missing-identifier uses ctx.fail

## [0.1.1](changelog/0.1.x/0.1.1.md) — 2026-06-05 · 🛡️ Security

Initial public release — 8 anime/manga tools + 1 resource over AniList, Jikan, and Kitsu with input-bounds hardening
