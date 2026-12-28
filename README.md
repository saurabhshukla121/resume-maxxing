# Resume Maxxing

<p align="center">
  <strong>Tailor a truthful, one-page software engineering resume to the role you want.</strong><br />
  A local-first browser extension with evidence-linked suggestions and a human review step.
</p>

<p align="center">
  <img alt="Chrome Manifest V3" src="https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" />
  <img alt="React" src="https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB" />
  <img alt="License not specified" src="https://img.shields.io/badge/license-not%20specified-lightgrey" />
</p>

Resume Maxxing starts from one structured master resume, compares it with a job description, and asks an AI provider to suggest focused edits. You review every suggestion before the extension creates a new PDF. Your master resume stays intact.

> **Personal-use MVP.** Bring your own API key (BYOK). API requests may be billed by your provider. Read [Security and privacy](#security-and-privacy) before adding personal information.

## Preview

The images below are illustrative UI previews, not captured product screenshots. Replace them with real screenshots when preparing a public release.

<p align="center">
  <img src="docs/images/tailor-preview.svg" width="360" alt="Illustration of the Resume Maxxing side panel with job description input and the Tailor resume action" />
  &nbsp;&nbsp;
  <img src="docs/images/review-preview.svg" width="360" alt="Illustration of the review screen with a proposed resume edit, evidence, and approve or reject controls" />
</p>

## Features

- Import a text-based resume PDF and review the parsed structure.
- Keep verified supplementary career facts in a local profile.
- Paste a job description or extract it from the active tab after granting site access.
- Connect OpenAI, Anthropic, Google Gemini, or an OpenAI-compatible API with your own key.
- Review evidence-linked edits one by one before applying them.
- Generate and save a text-based, one-page PDF when local checks pass.
- Keep resume versions and history on the device.

## Install from source

### Requirements

- Node.js 20 or newer and npm.
- Chrome 116 or newer, or a Chromium-based browser with Manifest V3 extension support (including Brave).
- An API key for a supported provider. A subscription to a provider's chat app may not include API usage; check that provider's billing terms.

### Build and load

```bash
git clone <repository-url>
cd <repository-folder>
npm install
npm run build
```

Then load the generated extension:

1. Open `chrome://extensions` in Chrome, or `brave://extensions` in Brave.
2. Enable **Developer mode**.
3. Choose **Load unpacked** and select this project's `.output/chrome-mv3` folder.
4. Pin **Resume Maxxing** and open its side panel from the toolbar.

After source changes, run `npm run build` again, then click the extension's **Reload** button on the extensions page. In development, `npm run dev` starts WXT's development workflow.

## First-time setup

1. Open the extension's **Settings**.
2. Under **AI provider**, choose a provider and enter its exact model ID and API key. For a custom OpenAI-compatible service, enter its base URL too.
3. Save the provider. Approve the requested API-host permission.
4. Under **Master resume**, upload a text-based PDF. Check the parsed content carefully and save it.
5. Optionally add verified details under **Career profile**.

## Tailor a resume

1. Open a job listing and select **Read current page**, or paste the job description into the side panel.
2. If prompted, grant access to that site. Review the extracted text before sending it.
3. Select **Tailor resume** and wait for the provider response.
4. Review each proposed change and its supporting evidence. Approve or reject every suggestion.
5. Generate the PDF. The extension saves the version to local history only when its one-page and content checks pass.

If the provider is slow or temporarily unavailable, the request can take a while or return an API error. The extension has a manual **Cancel** action; provider-side rate limits and availability remain outside the extension's control.

## How it works

```mermaid
flowchart LR
    A[Master resume PDF] --> B[PDF.js text extraction]
    B --> C[AI import and structured resume]
    C --> D[(Local resume data)]
    E[Job page or pasted description] --> F[Review job text]
    D --> G[Resume + verified facts]
    F --> H[AI provider request]
    G --> H
    H --> I[Zod schema validation]
    I --> J[Evidence and target safety checks]
    J --> K[User reviews each proposal]
    K --> L[Apply approved edits]
    L --> M[PDF rendering and local checks]
    M --> N[(Local version history)]
```

The model proposes changes; it does not replace the resume document. The local tailoring layer checks IDs, evidence references, conflicts, and factual constraints before the review screen displays proposals. After approval, the PDF renderer checks page count, text presence, and layout bounds. These checks help catch problems; they cannot guarantee that a resume is factually perfect or predict an employer's ATS result.

## Architecture

```mermaid
flowchart TB
    subgraph Extension[Browser extension — WXT / MV3]
      UI[React side panel\nTailor, review, history]
      OPT[React options page\nResume, facts, provider]
      BG[Minimal background worker]
      EXTRACT[Active-tab job extraction]
      AI[Provider request adapter]
      VALIDATE[Zod + local tailoring validation]
      PDF[PDF.js + React PDF renderer]
      STORE[(IndexedDB / Chrome storage)]
      UI --> EXTRACT
      UI --> AI
      OPT --> AI
      AI --> VALIDATE
      VALIDATE --> UI
      UI --> PDF
      PDF --> STORE
      OPT --> STORE
      UI --> STORE
      BG -. extension lifecycle .-> UI
    end
    AI -->|HTTPS, user key| Provider[Selected AI provider]
    EXTRACT -->|Only after user action and site permission| Page[Active job page]
```

### Main code areas

| Path | Responsibility |
| --- | --- |
| `entrypoints/sidepanel/` | Job input, extraction flow, proposal review, PDF generation, and history |
| `entrypoints/options/` | Provider settings, PDF import, master resume editor, and career facts |
| `lib/ai.ts` | Provider request formatting, response parsing, and schema validation |
| `lib/tailor.ts` | Proposal safety checks, resume edits, and deterministic job coverage scoring |
| `lib/storage.ts` | Local resume, settings, credential, and version persistence |
| `lib/pdf-reader.ts` | Text extraction from uploaded PDF files |
| `lib/pdf.tsx`, `lib/pdf-template.tsx` | PDF output and layout checks |
| `wxt.config.ts` | Manifest V3 permissions and extension configuration |

## Data and privacy

- Resume data and generated versions are stored locally in IndexedDB. Provider settings and career facts use Chrome local storage; the API key uses Chrome session storage.
- The extension does not monitor pages in the background. Job-page extraction happens after you invoke it and grant any requested site access.
- The selected provider receives the resume, career facts, and job description when you use AI features. Review the job text first and consult your provider's data and billing terms.
- API requests omit browser credentials and reject redirects. The key is not embedded in source code and is cleared from session storage when the browser session ends.
- Removing the extension removes its local data. Export any resume versions you want to keep.

Direct browser BYOK is intended for personal use. It exposes the key to the extension's client context and is not a suitable production credential design for a public multi-user service. Do not commit real API keys or personal resumes to this repository.

## Development

```bash
npm run dev       # WXT development mode
npm run check     # TypeScript check
npm test          # Unit tests
npm run build     # Production extension in .output/chrome-mv3
npm run zip       # Package the production extension
```

Tests use fictional sample content. Do not add real resumes, API keys, or other personal data to fixtures.

## Current limitations

- Input is text-based PDF; scanned PDFs and direct LaTeX imports are not supported.
- Job-page extraction is best-effort. Some sites, frames, or collapsed sections may require pasting the description.
- The generated PDF uses a generic, single-column engineering layout rather than reproducing the source PDF's exact design.
- Resume suggestions and match scores are aids for review, not guarantees of truth, interview outcomes, or ATS compatibility.
- Provider latency, model availability, quotas, and charges are controlled by the chosen provider.

## Contributing

Issues and pull requests are welcome. Please use fictional data in bug reports and screenshots. Never include credentials, API keys, or an identifiable resume.
