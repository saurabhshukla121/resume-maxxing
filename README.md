# Resume Maxxing

A local-first Chrome Manifest V3 extension for tailoring one master software-engineering resume against a job description. It uses an AI provider selected by the user to recommend evidence-linked changes, requires approval, and generates a new one-page PDF.

## Run locally

```powershell
npm install
npm run build
```

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select `.output/chrome-mv3` inside this repository.
4. Pin Resume Maxxing. Click its toolbar icon to open the side panel.
5. Open Settings, select your provider, enter a valid model ID and API key, and approve permission for that provider's host.
6. Export your resume from Overleaf as a text-based PDF. Upload it in **Master resume**, check the parsed fields, and save.
7. Optionally enter verified supplementary career facts in **Career profile**.
8. Visit a job listing, click **Read current page**, verify or paste the JD, then **Tailor resume**. Approve or reject each change. Generate the PDF, which is saved to History only once the one-page checks pass.

For a development rebuild, run `npm run dev`. For verification: `npm run check`, `npm test`, and `npm run build`.

## Architecture

- **WXT + Manifest V3 + React/TypeScript:** side panel, options page, a minimal background worker.
- **PDF.js:** extract text from the original upload and check generated PDF page count/text/bounds.
- **Zod:** validate structured AI responses.
- **Provider adapters:** OpenAI, Anthropic, Gemini and custom OpenAI-compatible base URLs. Exact provider model IDs are user-configured. Some models, accounts, or CORS/security policies may not support direct browser calls.
- **Canonical resume:** structured JSON with stable entry and bullet IDs. The original uploaded PDF is kept intact. The editable master is the only active resume; each generated version retains a snapshot, not a mutation of the master.
- **Tailoring:** model proposes text changes, never complete document replacement. The local engine blocks stale targets, overlapping edits, missing evidence, unsupported numerical claims and evidence moved across experience/project entries. User reviews the remaining proposals. Semantic truthfulness still requires judgment; no automated check can guarantee it.
- **Render:** `@react-pdf/renderer`, a single-column text-based engineering template with bounded auto-fit across margins, font size and spacing. If no safe one-page result is possible, the extension asks for additional reviewed shortening changes. It does not save an invalid PDF.
- **Scoring:** deterministic weighted JD coverage from requirements identified by the model and checks for machine-readability, page count, expected text, bounds, contacts and headings. This is an internal proxy, not a prediction of a real employer's ATS.
- **Storage:** local IndexedDB for the master and generated PDF versions; Chrome local storage for settings and facts; Chrome session storage for credentials. Removing the extension deletes its local data. Export important resumes separately.

## Security and privacy

The extension does not monitor pages in the background. Page extraction uses temporary active-tab access after user invocation. Review the JD before sending it to an external provider. Job descriptions are untrusted data, not model instructions. API requests omit browser credentials and reject redirects. Optional host permission is requested only for the configured API origin. The API key is never embedded in source code and is cleared by Chrome at the end of the browser session.

This is a **personal-use MVP**, not a production security design. Direct browser BYOK exposes keys to the client context and is not recommended by some vendors. Before public release, review provider terms, privacy disclosures, permission flow, API key protection, dependency licenses, prompt injection resistance, and consider an appropriate secure broker or local companion. No real API keys belong in this repository.

## Current limitations

- The generated PDF uses a clean generic engineering template; exact fidelity to the user's Overleaf resume still needs a visual reference and template adjustment.
- Supports text-based PDF input; scanned PDFs and editable LaTeX imports are intentionally out of scope.
- Job extraction is best-effort across websites. Long multi-job pages, inaccessible frames and collapsed content may require manual paste.
- The 30-second target excludes human review; actual provider latency and compaction retries vary. Initial AI calls time out after 28 seconds.
- Local PDF validation is a practical check, not a comprehensive visual QA or ATS certification.
- The resume editor is intentionally simple. Current project/fact additions target existing entries; extra sections can be created in the editor.

## Files

- `entrypoints/sidepanel/`: job extraction, review, generation and history UI
- `entrypoints/options/`: PDF import, resume editing, supplemental facts and provider settings
- `lib/`: data model, provider requests, parser, validation, scoring, storage and PDF rendering
- `tests/`: local unit and PDF rendering smoke tests using fictional sample content
