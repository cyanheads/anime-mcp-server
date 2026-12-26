# anime-mcp-server - Directory Structure

Generated on: 2026-12-26 00:57:34

```text
anime-mcp-server/
├── .claude-plugin/
│   └── plugin.json
├── .codex-plugin/
│   ├── mcp.json
│   └── plugin.json
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.yml
│   │   ├── config.yml
│   │   └── feature_request.yml
│   ├── workflows/
│   │   └── codeql.yml
│   ├── CODE_OF_CONDUCT.md
│   ├── CONTRIBUTING.md
│   ├── FUNDING.yml
│   └── SECURITY.md
├── .vscode/
│   ├── extensions.json
│   └── settings.json
├── changelog/
│   ├── 0.1.x/
│   ├── 0.2.x/
│   ├── 0.3.x/
│   ├── 0.4.x/
│   ├── 0.5.x/
│   ├── 0.6.x/
│   └── template.md
├── docs/
│   ├── design.md
│   └── idea.md
├── framework-skills/
│   ├── add-app-tool/
│   │   └── SKILL.md
│   ├── add-prompt/
│   │   └── SKILL.md
│   ├── add-resource/
│   │   └── SKILL.md
│   ├── add-service/
│   │   └── SKILL.md
│   ├── add-skill/
│   │   └── SKILL.md
│   ├── add-test/
│   │   └── SKILL.md
│   ├── add-tool/
│   │   └── SKILL.md
│   ├── api-auth/
│   │   └── SKILL.md
│   ├── api-canvas/
│   │   └── SKILL.md
│   ├── api-config/
│   │   └── SKILL.md
│   ├── api-context/
│   │   └── SKILL.md
│   ├── api-errors/
│   │   └── SKILL.md
│   ├── api-linter/
│   │   └── SKILL.md
│   ├── api-mirror/
│   │   └── SKILL.md
│   ├── api-services/
│   │   ├── references/
│   │   │   ├── graph.md
│   │   │   ├── llm.md
│   │   │   └── speech.md
│   │   └── SKILL.md
│   ├── api-telemetry/
│   │   └── SKILL.md
│   ├── api-testing/
│   │   └── SKILL.md
│   ├── api-utils/
│   │   ├── references/
│   │   │   ├── formatting.md
│   │   │   ├── parsing.md
│   │   │   └── security.md
│   │   └── SKILL.md
│   ├── api-workers/
│   │   └── SKILL.md
│   ├── code-simplifier/
│   │   └── SKILL.md
│   ├── design-mcp-server/
│   │   └── SKILL.md
│   ├── field-test/
│   │   └── SKILL.md
│   ├── git-wrapup/
│   │   └── SKILL.md
│   ├── maintenance/
│   │   └── SKILL.md
│   ├── orchestrations/
│   │   ├── workflows/
│   │   │   ├── field-test-fix.md
│   │   │   ├── fix-wrapup-release.md
│   │   │   ├── greenfield-build.md
│   │   │   └── maintenance-release.md
│   │   └── SKILL.md
│   ├── polish-docs-meta/
│   │   ├── references/
│   │   │   ├── agent-protocol.md
│   │   │   ├── package-meta.md
│   │   │   ├── readme.md
│   │   │   └── server-json.md
│   │   └── SKILL.md
│   ├── release-and-publish/
│   │   └── SKILL.md
│   ├── release-pr-review/
│   │   └── SKILL.md
│   ├── report-issue-framework/
│   │   └── SKILL.md
│   ├── report-issue-local/
│   │   └── SKILL.md
│   ├── security-pass/
│   │   └── SKILL.md
│   ├── setup/
│   │   └── SKILL.md
│   ├── techniques/
│   │   ├── references/
│   │   │   └── outline-on-overflow.md
│   │   └── SKILL.md
│   └── tool-defs-analysis/
│       └── SKILL.md
├── scripts/
│   ├── build-changelog.ts
│   ├── build.ts
│   ├── check-dependency-specifiers.ts
│   ├── check-docs-sync.ts
│   ├── check-framework-antipatterns.ts
│   ├── check-skill-versions.ts
│   ├── check-skills-sync.ts
│   ├── clean-mcpb.ts
│   ├── clean.ts
│   ├── devcheck.ts
│   ├── install-otel.ts
│   ├── lint-mcp.ts
│   ├── lint-packaging.ts
│   ├── list-skills.ts
│   ├── prune-musl-packages.ts
│   ├── release-github.ts
│   └── tree.ts
├── skills/
│   └── anime-guide/
│       └── SKILL.md
├── src/
│   ├── config/
│   │   └── server-config.ts
│   ├── mcp-server/
│   │   ├── prompts/
│   │   │   ├── definitions/
│   │   │   └── index.ts
│   │   ├── resources/
│   │   │   ├── definitions/
│   │   │   │   └── anime-media.resource.ts
│   │   │   └── index.ts
│   │   └── tools/
│   │       ├── definitions/
│   │       │   ├── anime-find-characters.tool.ts
│   │       │   ├── anime-get-media.tool.ts
│   │       │   ├── anime-get-rankings.tool.ts
│   │       │   ├── anime-get-recommendations.tool.ts
│   │       │   ├── anime-get-relations.tool.ts
│   │       │   ├── anime-get-schedule.tool.ts
│   │       │   ├── anime-get-studio.tool.ts
│   │       │   └── anime-search-media.tool.ts
│   │       ├── count-limit.ts
│   │       ├── index.ts
│   │       └── render-text.ts
│   ├── services/
│   │   ├── anilist/
│   │   │   ├── anilist-service.ts
│   │   │   ├── normalize-description.test.ts
│   │   │   ├── normalize-description.ts
│   │   │   ├── pagination.ts
│   │   │   └── types.ts
│   │   ├── jikan/
│   │   │   ├── jikan-service.ts
│   │   │   └── types.ts
│   │   ├── kitsu/
│   │   │   ├── kitsu-service.ts
│   │   │   └── types.ts
│   │   └── streaming-links.ts
│   └── index.ts
├── tests/
│   ├── helpers/
│   │   ├── markdown.ts
│   │   ├── request-media-resource.ts
│   │   └── strict-limits.ts
│   ├── prompts/
│   ├── resources/
│   │   └── anime-media.resource.test.ts
│   ├── services/
│   │   ├── anilist/
│   │   │   ├── anilist-discovery.test.ts
│   │   │   ├── anilist-service.test.ts
│   │   │   └── pagination.test.ts
│   │   ├── jikan-service.test.ts
│   │   ├── kitsu-service.test.ts
│   │   ├── pacing.test.ts
│   │   └── streaming-links.test.ts
│   ├── tools/
│   │   ├── anime-find-characters.tool.test.ts
│   │   ├── anime-get-media.contract.test.ts
│   │   ├── anime-get-media.tool.test.ts
│   │   ├── anime-get-rankings.tool.test.ts
│   │   ├── anime-get-recommendations.contract.test.ts
│   │   ├── anime-get-recommendations.tool.test.ts
│   │   ├── anime-get-relations.contract.test.ts
│   │   ├── anime-get-relations.tool.test.ts
│   │   ├── anime-get-schedule.tool.test.ts
│   │   ├── anime-get-studio.tool.test.ts
│   │   ├── anime-search-media.contract.test.ts
│   │   ├── anime-search-media.tool.test.ts
│   │   ├── count-limits.test.ts
│   │   ├── input-boundaries.test.ts
│   │   ├── optional-upstream.test.ts
│   │   ├── page-window.test.ts
│   │   ├── production-credits.test.ts
│   │   └── render-text.test.ts
│   ├── description-contract.test.ts
│   ├── packaging-agent-docs.test.ts
│   ├── session-mode.test.ts
│   └── usage-reporting.test.ts
├── .dockerignore
├── .env.example
├── .gitattributes
├── .gitignore
├── .mcpbignore
├── AGENTS.md
├── biome.json
├── bun.lock
├── bunfig.toml
├── CHANGELOG.md
├── CLAUDE.md
├── devcheck.config.json
├── Dockerfile
├── LICENSE
├── manifest.json
├── mcp.json
├── package.json
├── plugin.json
├── README.md
├── server.json
├── tsconfig.build.json
├── tsconfig.json
├── tsconfig.scripts.json
└── vitest.config.ts
```

_Note: This tree excludes files and directories matched by .gitignore and default patterns._
