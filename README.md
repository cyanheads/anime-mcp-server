<div align="center">
  <h1>@cyanheads/anime-mcp-server</h1>
  <p><b>Search anime/manga, get full detail, franchise relations, seasonal schedule, characters, rankings, and studio filmography via MCP. STDIO or Streamable HTTP.</b>
  <div>8 Tools • 2 Resources</div>
  </p>
</div>

<div align="center">

[![Version](https://img.shields.io/badge/Version-0.6.0-blue.svg?style=flat-square)](./CHANGELOG.md) [![License](https://img.shields.io/badge/License-Apache%202.0-orange.svg?style=flat-square)](./LICENSE) [![Docker](https://img.shields.io/badge/Docker-ghcr.io-2496ED?style=flat-square&logo=docker&logoColor=white)](https://github.com/users/cyanheads/packages/container/package/anime-mcp-server) [![MCP SDK](https://img.shields.io/badge/MCP%20SDK-^2.5.0-green.svg?style=flat-square)](https://modelcontextprotocol.io/) [![npm](https://img.shields.io/npm/v/@cyanheads/anime-mcp-server?style=flat-square&logo=npm&logoColor=white)](https://www.npmjs.com/package/@cyanheads/anime-mcp-server) [![TypeScript](https://img.shields.io/badge/TypeScript-^7.1.2-3178C6.svg?style=flat-square)](https://www.typescriptlang.org/) [![Bun](https://img.shields.io/badge/Bun-v1.4.4-blueviolet.svg?style=flat-square)](https://bun.sh/)

</div>

<div align="center">

[![Install in Claude Desktop](https://img.shields.io/badge/Install_in-Claude_Desktop-D97757?style=for-the-badge&logo=anthropic&logoColor=white)](https://github.com/cyanheads/anime-mcp-server/releases/latest/download/anime-mcp-server.mcpb) [![Install in Codex](https://img.shields.io/badge/Install_in-Codex-000000?style=for-the-badge&logo=data%3Aimage%2Fsvg%2Bxml%3Bbase64%2CPHN2ZyByb2xlPSJpbWciIHZpZXdCb3g9IjAgMCAyNCAyNCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48dGl0bGU%2BT3BlbkFJPC90aXRsZT48cGF0aCBmaWxsPSJ3aGl0ZSIgZD0iTTIyLjI4MTkgOS44MjExYTUuOTg0NyA1Ljk4NDcgMCAwIDAtLjUxNTctNC45MTA4IDYuMDQ2MiA2LjA0NjIgMCAwIDAtNi41MDk4LTIuOUE2LjA2NTEgNi4wNjUxIDAgMCAwIDQuOTgwNyA0LjE4MThhNS45ODQ3IDUuOTg0NyAwIDAgMC0zLjk5NzcgMi45IDYuMDQ2MiA2LjA0NjIgMCAwIDAgLjc0MjcgNy4wOTY2IDUuOTggNS45OCAwIDAgMCAuNTExIDQuOTEwNyA2LjA1MSA2LjA1MSAwIDAgMCA2LjUxNDYgMi45MDAxQTUuOTg0NyA1Ljk4NDcgMCAwIDAgMTMuMjU5OSAyNGE2LjA1NTcgNi4wNTU3IDAgMCAwIDUuNzcxOC00LjIwNTggNS45ODk0IDUuOTg5NCAwIDAgMCAzLjk5NzctMi45MDAxIDYuMDU1NyA2LjA1NTcgMCAwIDAtLjc0NzUtNy4wNzI5em0tOS4wMjIgMTIuNjA4MWE0LjQ3NTUgNC40NzU1IDAgMCAxLTIuODc2NC0xLjA0MDhsLjE0MTktLjA4MDQgNC43NzgzLTIuNzU4MmEuNzk0OC43OTQ4IDAgMCAwIC4zOTI3LS42ODEzdi02LjczNjlsMi4wMiAxLjE2ODZhLjA3MS4wNzEgMCAwIDEgLjAzOC4wNTJ2NS41ODI2YTQuNTA0IDQuNTA0IDAgMCAxLTQuNDk0NSA0LjQ5NDR6bS05LjY2MDctNC4xMjU0YTQuNDcwOCA0LjQ3MDggMCAwIDEtLjUzNDYtMy4wMTM3bC4xNDIuMDg1MiA0Ljc4MyAyLjc1ODJhLjc3MTIuNzcxMiAwIDAgMCAuNzgwNiAwbDUuODQyOC0zLjM2ODV2Mi4zMzI0YS4wODA0LjA4MDQgMCAwIDEtLjAzMzIuMDYxNUw5Ljc0IDE5Ljk1MDJhNC40OTkyIDQuNDk5MiAwIDAgMS02LjE0MDgtMS42NDY0ek0yLjM0MDggNy44OTU2YTQuNDg1IDQuNDg1IDAgMCAxIDIuMzY1NS0xLjk3MjhWMTEuNmEuNzY2NC43NjY0IDAgMCAwIC4zODc5LjY3NjVsNS44MTQ0IDMuMzU0My0yLjAyMDEgMS4xNjg1YS4wNzU3LjA3NTcgMCAwIDEtLjA3MSAwbC00LjgzMDMtMi43ODY1QTQuNTA0IDQuNTA0IDAgMCAxIDIuMzQwOCA3Ljg3MnptMTYuNTk2MyAzLjg1NThMMTMuMTAzOCA4LjM2NCAxNS4xMTkyIDcuMmEuMDc1Ny4wNzU3IDAgMCAxIC4wNzEgMGw0LjgzMDMgMi43OTEzYTQuNDk0NCA0LjQ5NDQgMCAwIDEtLjY3NjUgOC4xMDQydi01LjY3NzJhLjc5Ljc5IDAgMCAwLS40MDctLjY2N3ptMi4wMTA3LTMuMDIzMWwtLjE0Mi0uMDg1Mi00Ljc3MzUtMi43ODE4YS43NzU5Ljc3NTkgMCAwIDAtLjc4NTQgMEw5LjQwOSA5LjIyOTdWNi44OTc0YS4wNjYyLjA2NjIgMCAwIDEgLjAyODQtLjA2MTVsNC44MzAzLTIuNzg2NmE0LjQ5OTIgNC40OTkyIDAgMCAxIDYuNjgwMiA0LjY2ek04LjMwNjUgMTIuODYzbC0yLjAyLTEuMTYzOGEuMDgwNC4wODA0IDAgMCAxLS4wMzgtLjA1NjdWNi4wNzQyYTQuNDk5MiA0LjQ5OTIgMCAwIDEgNy4zNzU3LTMuNDUzN2wtLjE0Mi4wODA1TDguNzA0IDUuNDU5YS43OTQ4Ljc5NDggMCAwIDAtLjM5MjcuNjgxM3ptMS4wOTc2LTIuMzY1NGwyLjYwMi0xLjQ5OTggMi42MDY5IDEuNDk5OHYyLjk5OTRsLTIuNTk3NCAxLjQ5OTctMi42MDY3LTEuNDk5N1oiLz48L3N2Zz4%3D)](https://developers.openai.com/codex/mcp) [![Install in GitHub Copilot](https://img.shields.io/badge/Install_in-GitHub_Copilot-000000?style=for-the-badge&logo=githubcopilot&logoColor=white)](https://vscode.dev/redirect?url=vscode:mcp/install?%7B%22name%22%3A%22anime-mcp-server%22%2C%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22%40cyanheads%2Fanime-mcp-server%22%5D%7D)

[![Framework](https://img.shields.io/badge/Built%20on-@cyanheads/mcp--ts--core-67E8F9?style=flat-square)](https://www.npmjs.com/package/@cyanheads/mcp-ts-core)

</div>

---

## Overview

Anime and manga data from AniList, Jikan (MyAnimeList), and Kitsu. Search titles, pull full detail with side-by-side AniList and MAL scores, walk a franchise's relation graph, check the airing schedule, and look up characters, voice actors, production staff, and studio filmographies.

### Tools

| Tool | Description |
|:---|:---|
| `anime_search_media` | Search anime or manga by title, genre, tag, release year, country, format, or status; anime also supports broadcast seasons. AniList primary; Jikan (MAL) fallback when AniList has no match for a title-only query. |
| `anime_get_media` | Full detail for one anime or manga by AniList ID — synopsis, format, episode/chapter count, status, season, studios, staff credits, source material, genres and tags (spoiler-flagged), AniList and MAL scores side by side, streaming links, cover/banner, and direct relations. |
| `anime_get_relations` | Walks the related-works graph within a hop limit. Lists main entries first, then supplementary entries, each group in release-date order. |
| `anime_get_schedule` | Airing schedule for a season or upcoming episode window. Season mode lists titles that premiered in the requested season. Upcoming mode returns scheduled episodes within a date window, with UTC timestamp and countdown. |
| `anime_find_characters` | Look up a title’s cast, a character’s appearances, or a staff member’s voice roles or production credits. Search by name or exact AniList ID. |
| `anime_get_recommendations` | Page AniList recommendations with matching MAL votes, or Jikan candidates resolved through AniList. Reports the selected source and Jikan availability; optionally echoes what you liked. |
| `anime_get_rankings` | Top, trending, or seasonal rankings. Filterable by genre, tag, and format. Top returns all-time by score; trending uses AniList's trending order; seasonal returns the current or specified season sorted by popularity. |
| `anime_get_studio` | A studio's filmography by name or AniList studio ID, optionally restricted to main-studio credits before pagination. Sort by year, score, or popularity. |

### Resources

| Resource | Description |
|:---|:---|
| `anime://media/{id}` | Compact media record by AniList ID — title, synopsis, scores, genres, streaming count, and cover image. Stable URI for injectable context. |
| `skill://anime-guide/SKILL.md` | [Caller guide](./skills/anime-guide/SKILL.md) for franchise research, cast-to-career lookups, studio filmographies, and recommendation coverage. Also included in plugin, npm, Docker, and MCPB installs. |

Media resource data is also reachable via tools. Use `anime_search_media` to discover AniList IDs before fetching its resource URI.

---

## Capability reference

When `per_page`, `days_ahead`, or `max_depth` exceeds its limit, the server uses the limit and reports both values in the notice. Set `ANIME_CLAMP_LIMITS=false` to reject oversized counts. The limits below are the sizes served. AniList limits search, rankings, schedule, staff, cast, studio and recommendation pages to the first 5,000 entries. Multiply the requested page by the applied page size to check that window. Jikan recommendations page locally.

### `anime_search_media` <sub>tool</sub>

- Search anime or manga by title, genre, tag, `start_year`, `country_of_origin` (ISO alpha-2, such as `JP` or `KR`), format, status, or up to 5 sort values; at least one criterion is required. `season`/`season_year` apply only to anime (`anime_only_season` otherwise). `page`/`per_page` pages results (max 50), and `include_adult: true` opts into adult titles
- Results carry AniList IDs, titles, scores, and episode/chapter counts. AniList is primary; title-only searches with no match can fall back to Jikan at `per_page` 25 or less. Follow `has_next_page`; AniList `total_results` is exact on a nonempty final page or zero on an empty first page, and null otherwise. Jikan totals remain null
- Deeper pages fail with `page_depth_exceeded`. Narrow the search to reach matches beyond the first 5,000
- `effectiveQuery` echoes normalized criteria on both surfaces. Empty first-page genre searches can suggest the corresponding AniList tag. Year and country filters remain on AniList and suppress the title-only fallback. In a fallback, Jikan supplies candidate order and pagination. AniList supplies every result field. A notice counts candidates without an eligible AniList match

---

### `anime_get_media` <sub>tool</sub>

- Fetch full detail by AniList `id`, with adult content requiring `include_adult: true`; discover IDs through `anime_search_media`
- `staff` lists production credits in AniList relevance order, 25 per page. Follow `staff_has_next_page` with the same media ID through `staff_page` 200. A null `staff` means the credits were unavailable. Pass a known `staff[].staff_id` to `anime_find_characters` as `voice_actor_id` with `credit_type: "production"`
- Returns synopsis, genres, spoiler-flagged tags, studios, direct relations, images, separate AniList/MAL scores, release dates at their known precision, episode duration, origin, alternate titles, and supported trailer links. Anime viewing links merge by host, preserving Kitsu language details. Manga reading links retain each distinct AniList language on the same host
- `data_sources` identifies successful supplements; a notice names unavailable supplements. Each optional supplement has one five-second budget. `not_found` means the ID did not resolve; `adult_content` means it exists but requires opt-in. Adult direct relations are omitted without opt-in, with a count
- `full_text: true` returns the complete result as fenced JSON; by default the synopsis is a 500-character preview and tags and relations are shortened, with counts of what was omitted

---

### `anime_get_relations` <sub>tool</sub>

- Walk a franchise from an AniList `id` up to `max_depth` hops (default 2, max 4). Adult roots require `include_adult: true`; without opt-in, adult relations are omitted and not traversed
- Returns `main` and `supplementary` entries with country of origin, season year and episode/chapter counts, ordered by release date within each group. `not_found` means the root ID did not resolve; `adult_content` identifies an adult root without opt-in
- `depth`, `parent_id`, `relation_to_parent`, and `path` show the shortest route to each entry. `relation_to_root` is set only for entries linked directly to the root, and is null otherwise. Entries at the hop limit are returned without their own relations; `depth_reached` is the deepest hop returned

---

### `anime_get_schedule` <sub>tool</sub>

- To find episodes of continuing series, use `upcoming`. The premiere catalog in `season` mode requires `season` and `season_year`; `upcoming` uses `days_ahead` (default 7, max 30). Page with `page`/`per_page` (max 50); adult titles require `include_adult: true`
- Returns UTC ISO 8601 airing times and `time_until_airing_seconds`. Upcoming text includes total episodes when known and uses minutes below one hour. Follow `has_next_page`; `total_results` is exact only on the final season page. `invalid_season` and `conflicting_inputs` identify invalid mode inputs

---

### `anime_find_characters` <sub>tool</sub>

- Supply exactly one of media `id`, `character_name`, `character_id`, `voice_actor_name`, or `voice_actor_id`. `language` filters only media cast lookups; use `JAPANESE` for Japanese credits only. `per_page` defaults to 10 and is capped at 25; omitted language retains every returned dub language
- With `voice_actor_name` or `voice_actor_id`, omit `credit_type` for voice roles. Set it to `"production"` for `voice_actor.production_credits`. Each row is a credit, so one title can appear several times with different `staff_role` values. `voice_actor.primary_occupations` describes the person. The `roles` array covers voice work only and stays empty in production mode. If AniList cannot establish the production credits or whether another page exists, retry on `credits_unavailable`
- Adult cast roots require `include_adult: true`. The same opt-in reveals adult appearances, voice roles, and production credits. Name lookups retain the selected hit and offer `other_matches` from the first suggestion page, with independent continuation and availability. Exact person IDs select a known character or staff member directly. `truncated: true` carries next-page guidance for capped cast lists; `media_not_found`/`not_found` distinguish an unknown media ID from an unmatched person
- A character with no visible appearances on this page retains their identity with `role: "UNKNOWN"`. Check `has_next_page` and the adult-content notice before drawing conclusions about other titles
- `voice_actor_data_available: false` means the provider had no voice actor data, as opposed to an empty list. `full_text: true` returns every role on the page and the full biography as fenced JSON; by default biographies are 500-character previews and voice roles stop at 20, with counts of what was omitted. Production credits render in full for the selected page

---

### `anime_get_recommendations` <sub>tool</sub>

- Fetch recommendations for an AniList `id` with `source: "anilist"` (default) or `source: "jikan"`; optional `liked_aspects` is echoed unchanged. AniList pages its recommendations and adds matching MAL votes. Jikan deduplicates its supplied list by maximum votes, orders votes descending/MAL ID ascending, and locally pages candidates with `page`/`per_page` (max 25) before resolving that slice through AniList. Adult roots and entries require `include_adult: true`; unresolved candidates remain omitted. `has_next_page` follows the selected source even on fully filtered pages, without backfill. Jikan does not guarantee a global ranking or a stable snapshot across calls
- Both surfaces report `source` and `jikan_status` (`available`, `unavailable`, or `not_applicable` when the source lacks a MAL ID), plus separate `anilist_rating`, `jikan_votes`, and item `sources`. Jikan mode uses null `anilist_rating` and `sources: ["jikan"]`. Optional annotation failures retain AniList results; selected Jikan/resolution failures return retry-or-switch guidance. `truncated: true` supplies continuation with the same source; `not_found` means the source ID did not resolve, while valid empty pages succeed
- Every recommendation exposes `is_adult`. Identified adult omissions receive a counted notice; unresolved MAL candidates are not assumed to be adult

---

### `anime_get_rankings` <sub>tool</sub>

- Rank `ANIME` or `MANGA` in `top`/`trending`; `seasonal` and season/year filters apply only to `ANIME` (`anime_only_season` otherwise). Genre/tag/format filters and `page`/`per_page` (max 50) remain available. Adult titles require `include_adult: true`
- Entries carry 1-based `rank`, `country_of_origin`, and their broadcast `season`; the response's `season_label` describes the requested ranking. Empty first-page genre results can suggest a matching AniList tag. Follow `has_next_page`; `total_results` is exact on a nonempty final page or zero on an empty first page, and null otherwise. Seasonal mode takes `season`/`season_year` together or neither for the current season (`invalid_season` otherwise)

---

### `anime_get_studio` <sub>tool</sub>

- Identify a studio with exactly one of `name` or `id`; IDs come from `anime_get_media.studios[].id` or a studio lookup's `studio_id`. Sort by popularity, score, or release date and page with `page`/`per_page` (max 25). Set `main_only: true` to filter to main-studio credits before paging
- Adult studio credits require `include_adult: true`. Returns one row per distinct visible title within the page, with `is_main_studio` identifying main credits. Follow `has_next_page`; `total_titles` is exact only when the whole filmography fits on page 1. `not_found` means the studio did not resolve

---

### `anime://media/{id}` <sub>resource</sub>

- Read a compact `application/json` media record using an AniList `id` from `anime_search_media` or `anime_get_media`
- The ID must be a whole number from 1 to 2147483647; anything else fails with `invalid_id` before any upstream call
- Returns title variants, synopsis, scores, genres, streaming count, and cover image; use `anime_get_media` for tags, studios, streaming links, and relations
- Adult IDs return `adult_content`; use `anime_get_media` with `include_adult: true` for adult detail. `streaming_count` counts the same viewing or reading links as the media tool. `data_sources` identifies retrieved records. A `notice` names failed supplement requests

---

### `skill://anime-guide/SKILL.md` <sub>resource</sub>

- Read the [caller guide](./skills/anime-guide/SKILL.md) without parameters
- Covers identifier selection, franchise paths, cast credits, studio filmographies, and recommendation coverage

---

## Features

Built on [`@cyanheads/mcp-ts-core`](https://github.com/cyanheads/mcp-ts-core): stdio and Streamable HTTP transports, pluggable auth (`none` / `jwt` / `oauth`), swappable storage (`in-memory`, `filesystem`, `Supabase`, `Cloudflare KV/R2/D1`), structured logging with optional OpenTelemetry tracing.

Anime/manga-specific:

- Three-source architecture: AniList GraphQL (primary), Jikan v4 REST (MAL scores + recommendations), Kitsu JSON:API (streaming links with sub/dub language detail)
- ID reconciliation via AniList's `idMal` bridge — no cross-source ID guessing
- Franchise relation graph traversal with release-date ordering within the main and supplementary groups
- Rate-limit-aware service layer: AniList 30 req/30s with automatic backoff; Jikan 350ms floor between calls
- Keyless by design — all three sources are public and require no API credentials

Agent-friendly output:

- Dual scores surfaced separately — AniList `meanScore` (0–100) and MAL `score` (0–10) with population size (`scored_by`) so agents can reason about weight; never blended into a composite
- Spoiler flags — the tag summary hides spoiler/adult tags; structured output and `full_text: true` carry all tags with their flags
- Supplement provenance — `anime_get_media.data_sources` reports whether AniList, MAL/Jikan, and Kitsu data was retrieved; an unavailable supplement leaves its flag false
- UTC timestamps throughout; season labels echoed (`WINTER 2024`) to avoid the winter/spring/summer/fall boundary footgun

---

## Getting started

Add it to Claude Code:

```sh
claude mcp add anime-mcp-server -- npx -y @cyanheads/anime-mcp-server
```

For other clients, add this to your MCP configuration file:

```json
{
  "mcpServers": {
    "anime-mcp-server": {
      "command": "npx",
      "args": ["-y", "@cyanheads/anime-mcp-server"]
    }
  }
}
```

No API keys are required. For Docker or a source build, see [Running the server](#running-the-server).

---

## Configuration

No server-specific env vars are required. All framework variables are optional with sensible defaults.

| Variable | Description | Default |
|:---------|:------------|:--------|
| `ANIME_CLAMP_LIMITS` | Apply the limit and give notice for oversized counts. Set `false` for strict validation. | `true` |
| `MCP_TRANSPORT_TYPE` | Transport: `stdio` or `http`. | `stdio` |
| `MCP_HTTP_PORT` | Port for HTTP server. | `3010` |
| `MCP_HTTP_HOST` | Hostname for HTTP server. | `127.0.0.1` |
| `MCP_HTTP_ENDPOINT_PATH` | Endpoint path for the MCP server. | `/mcp` |
| `MCP_SESSION_MODE` | Session mode: `auto`, `stateful`, or `stateless`. | `stateless` |
| `MCP_AUTH_MODE` | Auth mode: `none`, `jwt`, or `oauth`. | `none` |
| `MCP_LOG_LEVEL` | Log level (RFC 5424): `debug`, `info`, `notice`, `warning`, `error`. | `info` |
| `LOG_TOOL_FAILURE_PAYLOADS` | Log failed calls' arguments and results, redacted by key name and capped at `LOG_TOOL_FAILURE_PAYLOAD_MAX_BYTES` (default `16384`). Secrets inside free-form values are not redacted. | `false` |
| `OTEL_ENABLED` | Enable [OpenTelemetry instrumentation](https://github.com/cyanheads/mcp-ts-core/tree/main/docs/telemetry). | `false` |
| `MCP_USAGE_REPORTING` | Opt in to a daily summary of tool-call counts, failure types, and latency, sent to the server's author. Never includes argument values, results, or error messages. Respects `DO_NOT_TRACK`. See [Usage reports](#usage-reports). | unset (off) |

See [`.env.example`](./.env.example) for the full list of optional overrides.

### Usage reports

Usage reports (telemetry) are **off by default**. To opt in, set `MCP_USAGE_REPORTING=true`. The server also accepts `1`, `yes`, `on`, `y` and `enabled`, ignoring case. A nonblank `DO_NOT_TRACK` value other than `0`, `false`, `no` or `off` disables reports.

When on, the server sends a summary to `https://telemetry.cyanheads.com/v1/reports` once a day and at shutdown: tool-call counts, failure types, latency, the server and runtime versions, OS, and CPU architecture. It identifies the install only by a keyed hash of a random ID and never includes argument values, results, error messages, environment values, or hostnames. Set `MCP_USAGE_REPORTING_ENDPOINT` to use your own receiver. [Full report format](https://github.com/cyanheads/mcp-ts-core/blob/main/framework-skills/api-telemetry/SKILL.md#usage-reports).

---

## Running the server

### Local development

Use [Bun v1.4.4](https://bun.sh/) or higher for source builds. The npm package also runs on Node.js v24+.

```sh
git clone https://github.com/cyanheads/anime-mcp-server.git
cd anime-mcp-server
bun install
cp .env.example .env  # optional overrides
```

- **Build and run:**

  ```sh
  # One-time build
  bun run rebuild

  # Run the built server
  bun run start:stdio
  # or
  bun run start:http
  ```

- **Run checks and tests:**

  ```sh
  bun run devcheck   # Lint, format, typecheck, security
  bun run test       # Vitest test suite
  bun run lint:mcp   # Validate MCP definitions against spec
  ```

### Docker

```sh
docker build -t anime-mcp-server .
docker run --rm -p 3010:3010 anime-mcp-server
```

The Dockerfile defaults to HTTP transport, stateless session mode, and logs to `/var/log/anime-mcp-server`. OpenTelemetry peer dependencies are installed by default — build with `--build-arg OTEL_ENABLED=false` to omit them.

For stdio in an MCP client, use `"command": "docker"` with `"args": ["run", "-i", "--rm", "-e", "MCP_TRANSPORT_TYPE=stdio", "ghcr.io/cyanheads/anime-mcp-server:latest"]`.

---

## Project structure

| Directory | Purpose |
|:----------|:--------|
| `src/index.ts` | `createApp()` entry point — registers tools, resources, and inits services. |
| `src/mcp-server/tools` | Tool definitions (`*.tool.ts`). |
| `src/mcp-server/resources` | Resource definitions (`*.resource.ts`). |
| `src/services/anilist` | AniList GraphQL client — primary source for all queries. |
| `src/services/jikan` | Jikan v4 REST client — MAL scores and recommendations. |
| `src/services/kitsu` | Kitsu JSON:API client — streaming links with sub/dub language detail. |
| `tests/` | Unit and integration tests mirroring `src/`. |
| `skills/` | Published caller guide, available through plugins and MCP skill discovery. |
| `changelog/` | Per-version changelog files (`changelog/<minor>.x/<version>.md`). |

---

## Development guide

See [`CLAUDE.md`/`AGENTS.md`](./CLAUDE.md) for development guidelines and architectural rules. The short version:

- Handlers throw, framework catches — no `try/catch` in tool logic
- Use `ctx.log` for request-scoped logging, `ctx.state` for tenant-scoped storage
- Register tools in `src/mcp-server/tools/index.ts` and resources in `src/mcp-server/resources/index.ts`
- Wrap external API calls: validate raw → normalize to domain type → return output schema; never fabricate missing fields
- AniList is primary — supplement failures (Jikan, Kitsu) degrade gracefully via `Promise.allSettled`

---

## Contributing

Issues are welcome. Run checks and tests before submitting:

```sh
bun run devcheck
bun run test
```

---

## License

Apache-2.0 — see [LICENSE](LICENSE) for details.
