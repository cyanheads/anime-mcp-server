# anime-mcp-server — Design

## MCP Surface

### Tools

| Name | Description | Key Inputs | Annotations |
|:-----|:------------|:-----------|:------------|
| `anime_search_media` | Search anime or manga by title, genre, tag, release year, country, format, or status; broadcast seasons apply only to anime. At least one criterion or a sort other than `SEARCH_MATCH` is required. AniList primary; optional Jikan fallback for title-only queries without AniList matches. | `media_type` (`ANIME`\|`MANGA`), `query`, `genre`, `tag`, `start_year`, `country_of_origin`, `season`, `season_year`, `format`, `status`, `sort`, `page`, `per_page`, `include_adult` | `readOnlyHint: true`, `openWorldHint: true` |
| `anime_get_media` | Title profile with synopsis, release dates, duration, origin, synonyms, trailer, studios, staff credits, genres and tags, separate AniList/MAL scores, merged streaming links, images, and direct relations. | `id`, `staff_page` (default 1), `include_adult`, `full_text` | `readOnlyHint: true`, `idempotentHint: true` |
| `anime_get_relations` | Depth-bounded BFS relation graph with first shortest visible discovery paths, origin, and main/supplementary groups ordered internally by release date. | `id`, `max_depth` (int, 1–4), `include_adult` | `readOnlyHint: true`, `idempotentHint: true` |
| `anime_get_schedule` | Airing schedule for a season or upcoming episode window. `season` mode: titles that premiered in the given season/year, with an exact count only on the final page. `upcoming` mode: scheduled episodes within a date window, with UTC timestamp and countdown. Each mode rejects the other mode's fields. | `mode` (`season`\|`upcoming`), `season` (`WINTER`\|`SPRING`\|`SUMMER`\|`FALL`) and `season_year` (season mode), `days_ahead` (upcoming mode, 1–30, 7 when omitted), `page`, `per_page` (max 50), `include_adult` | `readOnlyHint: true`, `openWorldHint: true` |
| `anime_find_characters` | Cast for a title, character appearances, or staff voice and production credits by name or exact person ID. Name modes preserve the singleton selection and show other first-page matches. Character and staff biographies support complete retrieval. | exactly one of media `id`, `character_name`, `character_id`, `voice_actor_name`, `voice_actor_id`; `language` (media cast only), `credit_type` (staff only), `page`, `per_page` (default 10, max 25), `include_adult`, `full_text` | `readOnlyHint: true`, `openWorldHint: true` |
| `anime_get_recommendations` | Source-specific AniList or Jikan recommendations with separate ratings, vote counts, adult flags and Jikan availability. Optionally echoes liked aspects. | `id`, `source`, `liked_aspects`, `page`, `per_page`, `include_adult` | `readOnlyHint: true`, `idempotentHint: true` |
| `anime_get_rankings` | Top, trending, or seasonal rankings. Filterable by genre, tag, and format. `top` returns all-time by score; `trending` returns current week; `seasonal` returns the current or specified season sorted by popularity. | `mode` (`top`\|`trending`\|`seasonal`), `media_type` (`ANIME`\|`MANGA`), `format` (AniList MediaFormat enum), `genre`, `tag`, `season` (`WINTER`\|`SPRING`\|`SUMMER`\|`FALL`) and `season_year` (together or neither in `seasonal`; filters in `top`/`trending`), `page`, `per_page` (max 50), `include_adult` | `readOnlyHint: true`, `openWorldHint: true` |
| `anime_get_studio` | Studio credits by name or AniList studio ID, optionally main credits only. Distinct titles within each page, sortable by year, popularity or score. | exactly one of `name`, `id`; `main_only`, `include_adult`, `sort` (`POPULARITY_DESC`\|`SCORE_DESC`\|`START_DATE_DESC`\|`START_DATE`), `page`, `per_page` (max 25) | `readOnlyHint: true`, `idempotentHint: true` (when `id` provided) |

#### Error Contracts

| Tool | reason | code | when |
|:-----|:-------|:-----|:-----|
| `anime_search_media` | `missing_criteria` | `ValidationError` | No criterion remains after blank `query`/`genre`/`tag` values are dropped (a `sort` other than `SEARCH_MATCH` counts); fails before any upstream call |
| `anime_search_media` | `anime_only_season` | `ValidationError` | MANGA with a meaningful `season` or `season_year`; use `start_year` for release-year filtering |
| `anime_get_media`, `anime_get_relations`, `anime_get_recommendations`, `anime_find_characters` | `adult_content` | `ValidationError` | The unfiltered root exists and is adult, but `include_adult` is false |
| `anime_search_media` | `page_depth_exceeded` | `ValidationError` | `page × per_page` reaches past AniList's first 5,000 entries; thrown by `AniListService` for any `Page` query |
| `anime_get_media` | `not_found` | `NotFound` | AniList returns null for the given ID (invalid or nonexistent) |
| `anime_get_relations` | `not_found` | `NotFound` | Root media ID not found on AniList |
| `anime_find_characters` | `not_found` | `NotFound` | The character or staff name/ID does not resolve on AniList |
| `anime_find_characters` | `media_not_found` | `NotFound` | AniList has no media record for the requested `id` |
| `anime_find_characters` | `missing_identifier` | `ValidationError` | None of the five media/person identifiers provided; blank names are absent |
| `anime_find_characters` | `conflicting_inputs` | `ValidationError` | Multiple identifiers, `language` outside a cast lookup, or `credit_type` outside a staff lookup. Rejected before querying AniList. |
| `anime_find_characters` | `credits_unavailable` | `ServiceUnavailable` | The staff page cannot establish the requested credits or continuation. Retry the lookup. |
| `anime_find_characters`, `anime_get_studio`, `anime_get_recommendations` | `page_depth_exceeded` | `ValidationError` | AniList refuses a page past its first 5,000 entries at the applied page size. Jikan recommendations page locally. |
| `anime_get_studio` | `missing_identifier` | `ValidationError` | Neither `id` nor a non-blank `name` provided |
| `anime_get_studio` | `conflicting_inputs` | `ValidationError` | Both `id` and a non-blank `name` provided; fails before any AniList call |
| `anime_get_studio` | `not_found` | `NotFound` | Neither name search nor ID lookup returns a result on AniList |
| `anime_get_schedule` | `invalid_season` | `ValidationError` | `mode: season` called without both `season` and `season_year` |
| `anime_get_schedule` | `conflicting_inputs` | `ValidationError` | `mode: upcoming` with `season` or `season_year`, or `mode: season` with `days_ahead`; fails before any AniList call |
| `anime_get_schedule` | `page_depth_exceeded` | `ValidationError` | `page × per_page` reaches past AniList's first 5,000 entries; thrown by `AniListService` |
| `anime_get_rankings` | `invalid_season` | `ValidationError` | `mode: seasonal` with exactly one of `season` / `season_year`; fails before any AniList call |
| `anime_get_rankings` | `anime_only_season` | `ValidationError` | MANGA with seasonal mode or a meaningful season/year filter; use MANGA top/trending without broadcast filters |
| `anime_get_rankings` | `page_depth_exceeded` | `ValidationError` | `page × per_page` reaches past AniList's first 5,000 entries; thrown by `AniListService` |

Baseline infra codes (`ServiceUnavailable`, `Timeout`, `ValidationError`, `InternalError`) bubble from any tool without needing declaration.

### Resources

| URI Template | Description | Pagination |
|:-------------|:------------|:-----------|
| `anime://media/{id}` | Compact media record: titles, full normalized synopsis, format/status/season, episode/chapter counts, genres, AniList/MAL scores, streaming count, cover and site URLs. Use `anime_get_media` for tags, studios, streaming links and relations. | None (single item) |

Resource IDs must be complete SDK-parsed ASCII decimal segments representing 1–2147483647; leading zeros are accepted. `invalid_id` is a `ValidationError` before service work; a valid missing ID remains `not_found`. Transport URL normalization can strip literal tabs, newlines and trailing ASCII spaces before template matching; encoded whitespace and other nondecimal suffixes remain invalid.

The compact media resource rejects adult roots as `adult_content` and directs callers to `anime_get_media` with `include_adult: true`. Its streaming count uses the same merged destinations as the tool.

### Prompts

None. This is a data-retrieval server; no interaction templates add value.

---

## Overview

Multi-source anime and manga server for fans who care about the details. The workflow isn't "query one API" — it's "what order do I watch this franchise in," "who voices this character and what else are they in," "what's airing this season," and "I liked X, what's next." No single source answers all of that well. This server normalizes AniList, MyAnimeList (via Jikan), and Kitsu into one tool surface, reconciling their incompatible ID spaces via AniList's `idMal` bridge.

**Audience:** Anime/manga fans — seasonal watchers, franchise completionists, seiyuu followers, studio stans, manga readers tracking adaptations.

**Local-only by design.** The free APIs are tightly rate-limited per IP (AniList 30 req/30s, Jikan ~3 req/sec) and Jikan is an unofficial MAL proxy. Hosting pools users onto one IP — throttled or banned quickly, and proxying an unofficial API at scale is bad citizenship. Each local user brings their own IP and modest usage. Not in the hosted fleet, plugin marketplaces, or README `/mcp` set.

---

## Requirements

- Search anime and manga by multiple dimensions (title, genre, tag, season, year, format, status)
- Full detail view including dual scores (AniList + MAL side by side — never blended)
- Franchise relation graph with depth-bounded BFS and release dates within each group
- Seasonal airing schedule and upcoming episode countdown
- Cast and production credits in both directions, from title to staff and from person to roles
- Source-specific recommendations from AniList or Jikan, with separate ratings and votes
- Top/trending rankings for anime/manga, with broadcast-season rankings and season/year filters restricted to anime
- Studio filmography by name or ID
- Adult content gated behind explicit `include_adult` opt-in (default: off)
- Spoiler flags retained in structured output and full-text retrieval; default tag summaries omit spoiler/adult tags while bounded tag details retain their flags
- All timestamps UTC; season labels echoed to avoid the winter/spring/summer/fall boundary footgun
- No synthesized composite scores — surface real AniList and MAL scores separately

---

## Services

| Service | Wraps | Used By |
|:--------|:------|:--------|
| `AniListService` | AniList GraphQL API — `https://graphql.anilist.co` (POST, keyless) | `anime_search_media`, `anime_get_media`, `anime_get_relations`, `anime_get_schedule`, `anime_find_characters`, `anime_get_recommendations`, `anime_get_rankings`, `anime_get_studio`, `anime://media/{id}` |
| `JikanService` | Jikan v4 REST API — `https://api.jikan.moe/v4` (GET, keyless, ~3 req/sec). **Endpoint routing is media-type-aware:** anime uses `/anime/{id}/full`, `/anime/{id}/recommendations`, `GET /anime?q=...`; manga uses `/manga/{id}/full`, `/manga/{id}/recommendations`, `GET /manga?q=...`. Service must branch on `media_type` for all ID and search calls. | `anime_search_media` (optional fallback for a title-only query with no AniList match; a failure leaves the AniList empty page with a notice), `anime_get_media` (MAL score supplement), `anime_get_recommendations` (optional matching votes or selected candidate source) |
| `KitsuService` | Kitsu JSON:API — `https://kitsu.io/api/edge` (GET, keyless). **Endpoint routing is media-type-aware:** anime uses `/anime/{id}` and `/anime?filter[text]=...`; manga uses `/manga/{id}` and `/manga?filter[text]=...`. Streaming links are relevant only for anime — skip Kitsu call when `media_type: MANGA`. | `anime_get_media` (streaming links supplement, anime only) |

**Source strategy:** AniList is primary for structure, relations, characters, schedule, and studio data — its GraphQL collapses what would be many REST calls into one. Jikan contributes MAL scores and recommendation depth. Kitsu contributes streaming links where AniList's `externalLinks` (type: STREAMING) is incomplete. ID reconciliation via AniList's `idMal` field bridges AniList IDs ↔ MAL IDs.

---

## Config

| Env Var | Required | Description |
|:--------|:---------|:------------|
| `ANIME_CLAMP_LIMITS` | No | Defaults to `true`. Set `false` to restore strict count maxima in the advertised schema and runtime validation. |

All three sources are keyless. The server validates the clamp setting at startup. Rate limiting stays in the service layer.

---

## Implementation Order

1. **Services** — `AniListService` (GraphQL client with retry + rate-limit backoff), `JikanService` (REST client, ~300ms between calls), `KitsuService` (JSON:API client)
2. **`anime_search_media`** — AniList Page query + optional Jikan fallback (title-only queries with no AniList match, settled with `Promise.allSettled`); establish the base search + output shape
3. **`anime_get_media`** — flagship: AniList full-detail query + Jikan score supplement + Kitsu streaming links fan-out
4. **`anime_get_relations`** — depth-bounded BFS over AniList relation graph; release dates within main and supplementary groups
5. **`anime_get_schedule`** — AniList `AiringSchedule` query (single-item) + `Page(media(...))` for season mode
6. **`anime_find_characters`** — AniList `Media.characters` + `Staff` lookup
7. **`anime_get_recommendations`** — AniList `Media.recommendations.nodes` with optional matching Jikan votes, or locally paged Jikan candidates resolved in one AniList batch
8. **`anime_get_rankings`** — AniList `Page(media(sort:...))` with mode dispatch
9. **`anime_get_studio`** — AniList `Studio(...)` query with `media` edges (`isMainStudio` + node), deduplicated per page
10. **`anime://media/{id}` resource** — compact projection over the same media services, with complete decimal-segment validation
11. Tests for each tool + service
12. Devcheck pass

---

## Domain Mapping

### AniList GraphQL — confirmed live response shapes

**Nouns:** Media, AiringSchedule, Studio, Character, Staff, Recommendation

| Noun | Operations | GraphQL entry |
|:-----|:-----------|:--------------|
| Media | search, get-full, list-by-season, list-by-sort (trending, score), get-relations, get-characters, get-recommendations | `Page.media(...)`, `Media(id/search)` |
| AiringSchedule | single-item get, list-by-time-window | `AiringSchedule(airingAt_greater, airingAt_lesser)` |
| Studio | get-by-id, search-by-name (via Page), get-filmography | `Studio(id)`, `Page.studios(search)` |
| Character | get characters for media with VA | `Media.characters(page, perPage)` → edges → `voiceActors(language)` |
| Staff | title credits and staff filmographies | `Media.staff` → `Staff(id)` → `staffMedia` for production or `characterMedia` for voice work |
| Recommendation | get recs for media | `Media.recommendations(page, perPage)` → `nodes { rating, mediaRecommendation }` |

**Key AniList quirks found during probing:**
- `recommendations` uses `.nodes { rating, mediaRecommendation }` — NOT `edges.rating` (returns 400 if queried as edge field)
- Rate limit: 30 req / 30s window (`x-ratelimit-limit: 30`, `x-ratelimit-remaining` in response headers)
- Auth-required endpoints (MediaList, user data) return `{"errors":[{"message":"Private User","status":404}]}` — treat as out of scope
- Error envelope: `{"errors":[{"message":"...","status":404,"locations":[...]}],"data":{"Media":null}}` — HTTP 200 with error in body (GraphQL standard)
- Tags include `isGeneralSpoiler` boolean — honor for spoiler-safe default
- `externalLinks` carries type `STREAMING` for streaming URLs; enabled links join Kitsu destinations in the shared projection

### Jikan v4 REST — confirmed live response shapes

| Noun | Operations | Endpoint |
|:-----|:-----------|:---------|
| Anime | search, full-detail, recommendations | `GET /anime?q=...`, `GET /anime/{id}/full`, `GET /anime/{id}/recommendations` |
| Manga | search, full-detail, recommendations | `GET /manga?q=...`, `GET /manga/{id}/full`, `GET /manga/{id}/recommendations` |

**Media-type routing (critical):** Every Jikan call must use the correct noun path. When `media_type: ANIME`, use `/anime/...`; when `media_type: MANGA`, use `/manga/...`. Manga `/full` returns `score`, `scored_by`, `rank`, `chapters`, `volumes`. Manga recommendations use the same `data[].entry.mal_id` / `data[].votes` shape as anime.

**Key Jikan quirks found during probing:**
- Some nonexistent IDs return HTTP 500 with `{"status":500,"type":"UpstreamException","message":"Request to MyAnimeList.net failed..."}`. That failure cannot establish absence: optional callers report Jikan unavailable and preserve the AniList result.
- Recommendation response: `data[].entry.mal_id`, `data[].entry.title`, `data[].votes`
- Full detail (`/full`): `score`, `scored_by`, `rank`, `popularity`, `favorites`, `streaming[{name,url}]`, `external[{name,url}]` (anime); `score`, `scored_by`, `rank`, `chapters`, `volumes` (manga)
- Rate limit: not in response headers; docs state ~3 req/sec (1000ms cache window per endpoint). Service should use minimum 350ms between calls.
- Pagination via `?page=N&limit=N`; `pagination.has_next_page` boolean

### Kitsu JSON:API — confirmed live response shapes

| Noun | Operations | Endpoint |
|:-----|:-----------|:---------|
| Anime | search, get-by-ID, get-mappings, get-streaming-links | `GET /anime?filter[text]=...`, `GET /anime/{id}`, `GET /anime/{id}/mappings`, streaming via `include=streamingLinks` |
| Manga | search, get-by-ID, get-mappings | `GET /manga?filter[text]=...`, `GET /manga/{id}`, `GET /manga/{id}/mappings` |

**Media-type routing:** Kitsu `/anime` and `/manga` are separate resource types. When `media_type: MANGA`, use `/manga/...` paths and `/manga/{id}/mappings`. Streaming links are an anime-only concept — do not call streamingLinks for manga.

**Mappings for manga:** `externalSite: "myanimelist/manga"`, `externalId: "{mal_id}"` — same pattern as anime.

**Key Kitsu quirks found during probing:**
- Streaming links require `?include=streamingLinks` — arrives in `included[]` array with `type: "streamingLinks"`, `attributes: { url, subs: [], dubs: [] }`
- Mappings endpoint confirms MAL bridge: `externalSite: "myanimelist/anime"`, `externalId: "16498"` — can resolve AniList `idMal` → Kitsu ID without separate search
- Error envelope: `{"errors":[{"title":"Record not found","detail":"...","code":"404","status":"404"}]}` — clean 404
- `averageRating` is a string (e.g. `"84.5"`) — coerce to float in service layer
- `ratingFrequencies` is a string→string map of scale 2–20 — not used, skip
- Streaming links merge with enabled AniList `externalLinks[type=STREAMING]`, retaining Kitsu language metadata for duplicate hosts

---

## Workflow Analysis

### `anime_get_media` — flagship fan-out (3 upstream services)

| # | Call | Service | Purpose | Failure mode |
|:--|:-----|:--------|:--------|:-------------|
| 1 | AniList `Media(id)` query | AniList | Full media detail: title, synopsis, format, episodes/chapters, status, season, studios, paged staff credits, genres+tags, score, relations, `idMal`, `externalLinks` | Throws `not_found` if entity absent |
| 2 | Jikan `/{media_type}/{idMal}/full` | Jikan | MAL score (`score`, `scored_by`, `rank`, `popularity`); route: `/anime/{id}/full` for ANIME, `/manga/{id}/full` for MANGA | `Promise.allSettled` — MAL scores set to `null` on failure |
| 3 | Kitsu mapping + streaming (ANIME only) | Kitsu | Streaming links with sub/dub language flags via `/anime/{kitsuId}?include=streamingLinks`; **skip entirely when `media_type: MANGA`** | Failed Kitsu reads leave enabled AniList links available and produce an unavailable-supplement notice |

Calls 2 and 3 run in parallel via `Promise.allSettled`, each under one five-second deadline with no retries. Kitsu's mapping and streaming reads share that deadline; pacing and body reads count toward the budget. Caller cancellation propagates after settlement. Missing mappings and valid empty data remain distinct from failed reads. Both the tool and compact resource report retrieved sources and name failed requests in a notice.

### `anime_get_relations` — multi-hop graph traversal

| # | Call | Purpose |
|:--|:-----|:--------|
| 1 | AniList `Media(id)` with `relations.edges` | Fetch direct relations (SEQUEL, PREQUEL, SIDE_STORY, SPIN_OFF, ALTERNATIVE, SOURCE, ADAPTATION, etc.) |
| 2–N | AniList `Media(id)` for each related node | Walk transitive hops up to `max_depth` (default 2; cap at 4 to avoid runaway queries) |
| Final | Release-date order | Main group first, then supplementary. Within each group, sort by start date, using season year when the start year is missing |

**BFS paths and ordering:** Admit only entries within `max_depth`; boundary entries are returned without fetching their relations. The first BFS discovery supplies `depth`, nullable `parent_id`, nullable `relation_to_parent`, and root-to-entry `path`. Cycles/shared descendants return once. `relation_to_root` describes only a direct root edge and is null for root/deeper entries. `depth_reached` is the largest returned depth, zero for an isolated root. Entries with equal dates retain BFS discovery order. Unknown date components follow known ones for the same prefix.

### `anime_find_characters` — cast, appearances and staff credits

**Mode A: by media ID**
| # | Call | Purpose |
|:--|:-----|:--------|
| 1 | AniList `Media.characters` | Characters for the title with VA by language |

**Mode B: by character or staff name/ID**
| # | Call | Purpose |
|:--|:-----|:--------|
| 1 | AniList `Character(search/id)` or `Staff(search/id)` | Preserve singleton name selection or select the exact person |
| 2 | `Character.media`, `Staff.characterMedia` or `Staff.staffMedia` in the same query | Character appearances, voice roles or production credits, respectively |

Name modes additionally query the first `Page.characters` or `Page.staff` page with the caller's `per_page`. Suggestions exclude the selected person and expose their own continuation/availability, independent of role pagination. A failed suggestion read leaves the selected hit intact; caller cancellation still terminates the call. Exact-ID lookups need no suggestions.

### `anime_get_recommendations` — source-specific candidate pages

| # | Call | Service | Purpose |
|:--|:-----|:--------|:--------|
| 1 | AniList `Media(id)` | AniList | Establish source existence, media type and MAL mapping; a missing source is `not_found` |
| 2a | AniList `Media.recommendations.nodes` | AniList | Default source: page community recommendations by rating, then annotate matching MAL votes when Jikan is available |
| 2b | Jikan `/{media_type}/{idMal}/recommendations` | Jikan | Jikan source: deduplicate the supplied candidate list using maximum votes; order votes descending/MAL ID ascending, then slice the requested local page |
| 3b | AniList `Page.media(idMal_in, type, isAdult)` | AniList | Resolve only the selected, at-most-25 MAL IDs in one batch with the caller's adult opt-in; restore candidate order through Map lookup |

`source` defaults to `anilist`. Both surfaces carry the selected source and `jikan_status`: `available`, `unavailable` for an optional annotation failure, or `not_applicable` without a source MAL mapping. A Jikan request without that mapping returns an empty page without Jikan or resolution calls. Selected Jikan or resolution failures are fatal with retry-or-switch recovery. Jikan rows use null AniList recommendation ratings and `sources: ["jikan"]`; unresolved rows and adult rows without opt-in are omitted, but `has_next_page` follows candidate slicing even when the resolved page is empty. Both sources expose `is_adult`; identified adult omissions receive a count without classifying unresolved candidates as adult. These are pages of the list Jikan supplies, without a global-ranking or cross-call snapshot guarantee. Ratings and vote counts remain separate.

One 50-second operation budget includes source lookup, service retries, pacing, resolution and optional annotations. The optional Jikan path makes one attempt within five seconds, so unavailable annotations cannot consume multiple long retries. Caller cancellation reaches every fetch, pacer wait and retry backoff, and never degrades into successful partial output.

---

## Design Decisions

**Adult roots are classified before supplements or traversal.** One unfiltered media lookup distinguishes a missing root from an existing adult title. Cast, media detail, relations and recommendations accept explicit adult opt-in; the resource does not. Without opt-in, related adult titles are omitted, counted when identified, and never traversed, preserving the shortest visible discovery path.

**Media destinations.** For anime the shared projection deduplicates usable HTTP(S) URLs by lowercase hostname with a leading `www.` removed. Kitsu rows win collisions to retain their sub/dub languages; enabled AniList-only streaming destinations append with provenance. For manga it retains the first enabled reading destination per hostname and language. The compact resource counts the same rows as the detail tool.

**Release years preserve partial dates.** `start_year` uses strict fuzzy-date bounds from one below `YYYY0000` to the next year's `YYYY0000`, so unknown month/day values remain searchable without admitting the following year. Detail dates preserve known precision. Country filters and returned origins use AniList's ISO alpha-2 values.

**Genre guidance is advisory.** Empty first pages can consult AniList's genre/tag vocabulary, cached only after validation for 24 hours. Successful results and later-page guidance need no catalog lookup. Failed catalog reads preserve the original empty answer and can be retried; caller cancellation remains fatal.

**No synthesized composite score.** `idea.md` is explicit: surface AniList `meanScore` and Jikan `score` side by side. Blending them into a fabricated number misleads — different scales, different communities, different methodologies. Output carries both with their population size (`scored_by`, `popularity`) so the agent can reason about weight.

**AniList primary, not parity.** AniList's GraphQL collapses media + relations + characters + schedule + studio into a single query tree. Jikan and Kitsu supplement MAL scores and streaming links. Recommendations also permit Jikan as the explicit candidate source: paging it separately avoids an invented cross-source rank and duplicate candidates across AniList pages. Optional supplement failures degrade gracefully; a selected source or required resolution failure is fatal.

**`anime_get_studio` as a dedicated tool.** Could be a filter on `anime_search_media`. Kept separate because the workflow is different (completionist filmography, not a discovery page), the result shape is a curated sorted filmography (not a search result), and the output carries studio metadata (studio name, ID) not present in search results.

**`anime_get_relations` max_depth cap at 4.** Default depth 2 and maximum 4 bound the traversed hops. Branching still determines request count; only nodes below the boundary have relations fetched. AniList pacing applies to every request.

**No `anime_get_character` / `anime_get_va` as separate tools.** `anime_find_characters` handles title-to-cast and person-to-roles through one selector. Exact character and staff IDs avoid ambiguous name matches without adding separate tools.

**Preserve credit identity.** Only the media detail tool requests `Media.staff`, in pages of 25 sorted by relevance. Resource reads and graph traversal do not need that connection. Use each `staff_id` as the existing `voice_actor_id` selector. A person can hold several production roles on one title, so `credit_type: "production"` preserves each AniList edge in `voice_actor.production_credits`. The voice-only `roles` array stays empty in that mode. Filtering out adult titles counts hidden credits and preserves upstream continuation.

**Apply count limits before paging.** Clamp `per_page` at 50 for search, schedule and rankings or 25 for character and staff lookups, recommendations and studios. Limit `days_ahead` to 30 and `max_depth` to 4. Compute offsets, ranks and continuation from the applied size so callers can follow a clamped page without skipping rows. Combine every adjustment with the existing notice. A result window constrains the requested page and cannot be resolved by moving the caller to a different page.

**Kitsu ID resolution via mappings endpoint, not search.** When AniList's `idMal` is available, use Kitsu's `/mappings?filter[externalSite]=myanimelist/anime&filter[externalId]={idMal}` to resolve the Kitsu ID directly, avoiding a text search that might match the wrong title. Confirmed live: Kitsu 7442 maps to MAL 16498 via `externalSite: "myanimelist/anime"`.

**AniList recommendations field is `nodes`, not `edges`.** Live probe confirmed: `Media.recommendations(page, perPage) { nodes { rating, mediaRecommendation {...} } }` — querying `edges.rating` returns HTTP 200 with a 400 error body. Service must use `nodes`.

**Only exact counts, derived from `hasNextPage`.** AniList documents `pageInfo.total` and `lastPage` as inaccurate: `total` reads 5000 (the page-depth ceiling) on any `Page` query until the final page, and a page past the end reports (page − 1) × perPage. The service selects neither. `exactResultCount` in `services/anilist/pagination.ts` derives a count only where the page proves it — 0 for an empty first page, (page − 1) × the echoed `perPage` + entries on a non-empty final page — and every other page reports `null`, so no placeholder is ever presented as a total. A final page that is exactly full still reports `hasNextPage: true` (measured: 7 matches at 7 per page), so it counts as `null`, and the empty page after it is where a caller paging forward stops; `pastEndNotice` words every empty later page as the end of a complete list rather than a bad request.

**Page-depth refusal is a typed error.** AniList answers HTTP 400 `Page depth exceeds maximum allowed for API requests (5000 entries)` whenever `page × perPage` exceeds 5,000 (measured: page 100 at 50 per page is served, page 101 is refused, and page 103 at 49 per page is refused although it starts at entry 4,999). The AniList service's query choke point maps that body to a `page_depth_exceeded` `ValidationError` carrying its recovery hint, so every `Page`-backed tool gets the same reason; other 400s keep `InvalidParams`. AniList still reports `hasNextPage: true` on the last page it serves, so `nextPageOutOfReach` (`(page + 1) × perPage > 5,000` with `hasNextPage`) marks that page and tools attach `PAGE_DEPTH_EDGE_NOTICE`, sparing the caller a refused request. A tool's `format()` sees only its output, so `nextPageReachable` reads the page size from the row count of a page with `has_next_page` (AniList serves full pages until the last) to drop the next-page hint on that edge page. The refusal keys on the requested window, not the list size: page 201 at 25 per page of a 117-title season is refused too.

**Contradictory inputs are rejected, not resolved by precedence.** The multi-mode tools (`anime_find_characters`, `anime_get_studio`, `anime_get_schedule`, `anime_get_rankings`) keep flat, all-optional input schemas and enforce combinations in the handler as declared `conflicting_inputs` / `invalid_season` `ValidationError`s, before any AniList call. Precedence silently dropped declared fields; a `z.discriminatedUnion` root would have forced a new required discriminator on the two tools that pick a mode by which identifier is present. Checks key on caller-supplied values, so a field the check reads carries no schema default (`days_ahead` defaults to 7 in the handler), and blank names count as absent.

**Studio filmography rows are distinct titles, counted only when page 1 holds everything.** AniList returns one `media` edge per studio credit, so rows are deduplicated per page and marked `is_main_studio` when any edge is. `main_only: true` sends `isMain: true` before pagination; false or omitted leaves both credit types eligible. The nested connection caps `per_page` at 25. Neither filter mode establishes a global distinct-title count, so `total_titles` is exact only when the entire filmography fits on page 1.

**Search requires a criterion; blank filters are absent.** A search with no filter sends an unfiltered AniList query ordered by ID, which answers nothing the caller asked. Blank or whitespace `query`/`genre`/`tag` values (form clients send `""`) are trimmed away first, and a sort other than `SEARCH_MATCH` counts as a criterion so sort-only browsing still works. An omitted sort is `SEARCH_MATCH` with a query and `POPULARITY_DESC` without one, because `SEARCH_MATCH` without a search term falls back to ID order.

**The search fallback forwards only the query, so it runs only for a query-only search.** Jikan ignores AniList filters, so a filtered search never falls back. On a page past the first, a one-row page-1 check decides whether AniList has any match (the empty page alone cannot, and `total` is unreliable); that extra request is made only on an empty later page of a query-only search. Jikan determines fallback ordering and paging. AniList supplies all row metadata, and the notice counts unresolved or ineligible candidates together. The fallback honors `include_adult` on both legs (`sfw=true` to Jikan, `isAdult: false` on the MAL-ID lookup), and it is skipped with a notice when `per_page` exceeds 25, because Jikan caps its page at 25 rows and its page N would no longer line up with the caller's page arithmetic.

**Supplement failure does not establish missing data.** Jikan may return a 500 UpstreamException for an invalid MAL ID. Services preserve that HTTP failure; optional callers report unavailable data and keep the AniList answer. An empty mapping or successful empty response is a separate no-data result. The title-search fallback shares one five-second deadline across Jikan search and AniList resolution, with no retries.

**Bounded summaries with complete retrieval.** Media and character tools expose `full_text` (default false), echoed in domain output. Default descriptions retain the first 500 normalized source characters plus ellipsis, media tag/relation details retain five items, and voice role details retain twenty. Production credits render in full for the selected page. Exact omitted character/item counts point to the same input with `full_text: true`, which renders complete domain JSON without advancing pagination. Enrichment stays in its existing trailing block. Provider strings are escaped only at rendering, after preview slicing; JSON backticks use Unicode escapes so provider text cannot close the fence. Structured terminal values stay canonical. The default tag summary hides spoiler/adult tags, while the first five tag details and full retrieval retain their flags.

**Character appearances are edge-owned.** Character-name queries select only `media.edges`, pairing each node with its role and nullable actor list. `voice_actor_data_available` is false for null provider lists and true for populated or genuinely empty lists, so unavailable actors are not presented as a known empty cast. Page/per-page and upstream `hasNextPage` stay unchanged. An identity-only row on an empty or fully filtered page carries `role: "UNKNOWN"` because no visible appearance establishes a role.

**Input boundaries reflect upstream contracts.** AniList media, studio, character and staff ID inputs require positive integers at most 2147483647. Optional enums accept only exact `""` as an absent form value; whitespace and unsupported strings remain invalid. Search sort drops blank items before criterion checks and retains omitted-sort behavior when none remain; studio blank sort uses `POPULARITY_DESC`. Required mode/media-type values remain required. MANGA seasonal mode and meaningful season/year search or ranking filters fail locally as `anime_only_season`.

**Upcoming schedules sort before pagination.** AniList receives `sort: [TIME]` on `airingSchedules`, so page selection follows nondecreasing airing time, including ties. Local adult filtering retains upstream `hasNextPage`, even on fully hidden pages, without backfill.

---

## Known Limitations

- **No cross-media chapter mapping.** The "anime ends at manga chapter 45" crosswalk is fan-maintained data not in these APIs. Out of scope; flagged in `idea.md`.
- **Jikan rate limit is informal.** The ~3 req/sec limit is empirical, not contractually documented. Service adds a 350ms floor between calls. AniList primary means Jikan is called for supplements only, not the hot path.
- **Kitsu streaming data may be stale.** Kitsu's streaming links are user-contributed and not actively maintained by a streaming platform. `updatedAt: null` on some entries is common. Treat as supplementary; `externalLinks[type=STREAMING]` from AniList is more reliable for current availability.
- **AniList 30 req/30s shared across all tools.** Deep franchise relation traversal (`anime_get_relations` with max_depth 4 on a large franchise) plus concurrent tool calls could hit the limit. Service must track the window and back off on 429. Backoff: 30s (the window size).
- **No MAL user list, watchlist, or ratings.** Jikan supports user list endpoints, but these require MAL authentication. Out of scope for a keyless server.
- **No AnimeThemes integration.** `idea.md` lists it as "optional garnish." Deferred — not enough workflow coverage to justify an eighth service dependency at v0.1.
- **Kitsu streaming links are anime-only.** Kitsu has a `/manga` resource type (confirmed live) but no streaming links relationship — that concept doesn't apply to manga. Kitsu calls are skipped entirely when `media_type: MANGA`.
- **Jikan manga recommendations use the same candidate shape as anime.** Route manga sources through `/manga/{id}/recommendations`; a valid source may have an empty list.
