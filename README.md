# DevDock — Internal Developer Portal in VS Code

A small internal developer platform, built as a weekend project: a **VS Code extension** backed by a **secured FastAPI platform API** that gives engineers a service catalog and one-command golden-path scaffolding — CI, Dockerfile, and tests pre-wired.

Built with AI-assisted development workflows (Claude Code / GitHub Copilot) as part of the build process, which is documented below.

## Why

Developer platforms live or die on two things: **discoverability** (what services exist, who owns them, are they healthy?) and **paved roads** (starting a new service the right way should take one command, not one week). DevDock demonstrates both inside the editor engineers already live in.

## Architecture

```
┌─────────────────────────┐        X-API-Key         ┌──────────────────────────┐
│  VS Code Extension      │ ──────────────────────▶  │  DevDock Platform API    │
│  (TypeScript)           │                          │  (FastAPI, deployed on   │
│  • Service Catalog view │ ◀──────────────────────  │   Render)                │
│  • Scaffold command     │      JSON over HTTPS     │  • /api/v1/services      │
└─────────────────────────┘                          │  • /api/v1/templates     │
                                                     └──────────────────────────┘
```

## Features

- **Service Catalog sidebar** — services with owner, tier, and live health status, pulled from the platform API. Click any service to open its docs.
- **Golden-path scaffolding** — `DevDock: Scaffold New Service` pulls a template from the API and generates a complete, org-standard FastAPI service in your workspace: app code, tests, Dockerfile, and a GitHub Actions workflow, with the service name injected.
- **Secured API** — all catalog/template endpoints require an `X-API-Key` header (shared-secret for the demo; the production path is OAuth2/OIDC against the org IdP).
- **CI on the repo itself** — GitHub Actions runs backend tests and the extension build on every push.

## Run it locally

### 1. Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
# API at http://localhost:8000, docs at http://localhost:8000/docs
```

Tests:

```bash
pytest
```

### 2. Extension

```bash
cd extension
npm install
npm run compile
```

Then open the `extension/` folder in VS Code and press **F5** to launch an Extension Development Host. The DevDock icon appears in the Activity Bar.

To package a shareable `.vsix`:

```bash
npx vsce package
```

### 3. Deploy the backend (Render)

`backend/render.yaml` is included — connect the repo in Render, and it deploys with a generated `DEVDOCK_API_KEY`. Point the extension at it via the `devdock.apiBaseUrl` and `devdock.apiKey` settings.

## Demo script (90 seconds)

1. Open the DevDock sidebar → service catalog loads from the deployed API (note the degraded service's warning icon).
2. Run `DevDock: Scaffold New Service` → pick the golden-path template → name it `demo-payments`.
3. Show the generated service: app code, passing tests, Dockerfile, CI workflow — all org-standard, zero copy-paste.
4. Show the API's `/docs` page and the 401 you get without the API key.

## Deliberate scope cuts (next steps)

- **SSO/OIDC auth** instead of shared API key
- **Database-backed catalog** (Postgres) with ownership sync from GitHub CODEOWNERS
- **Marketplace publishing** and signed builds
- **Windows/macOS installer channel** (winget / Homebrew cask) for distributing internal CLI tooling
- **Template versioning** with backward-compatibility guarantees

## AI-assisted workflow notes

This project was built using AI pair-programming (Claude Code) for scaffolding, test generation, and iteration — with human review on every file. The workflow mirrors how DevAssist tools like Copilot/Gemini Code Assist fit into a real engineering loop: generate, review, test, commit.
