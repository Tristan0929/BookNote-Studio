# Contributing to BookNote Studio

Thank you for your interest in improving **BookNote Studio**! Whether you are reporting a bug, sharing a sample export from an e-reader, suggesting a feature, or submitting a pull request, your feedback is genuinely appreciated.

## Reporting Bugs

If an export file, `.docx` note, or OCR flow fails or parses unexpectedly:

1. Open a GitHub Issue in this repository describing what happened and what you expected.
2. Include your **plugin version**, **Obsidian version**, **OS/device** (macOS, Windows, Linux, iOS, Android), and **reader / note source** (Kindle HTML, Kindle USB `My Clippings.txt`, WeRead, KOReader, Kobo, Readest, Thorium Reader, Onyx Boox, Moon+ Reader, Word `.docx`, or OCR).
3. If possible, attach a small anonymized snippet (2–3 highlights or notes) that reproduces the issue.

## Local Development Setup

```bash
git clone <this-repository-url>
cd BookNote-Studio
npm install
npm run build
```

To sync the compiled plugin directly into a local Obsidian test vault:

```bash
npm run sync -- "/path/to/your/Obsidian Vault"
```

Or save your vault path once in `.env.local` (ignored by Git):

```bash
OBSIDIAN_VAULT="/path/to/your/Obsidian Vault"
```

Then run `npm run sync` after any build and reload Obsidian (or use Hot Reload).

## Submitting Pull Requests

1. Fork the repository and create a feature or fix branch from `main`.
2. Keep changes focused and ensure `npm run build` compiles cleanly with zero TypeScript errors.
3. Do **not** modify `manifest.json` `"id"` (`kindle-transformation` is preserved for seamless user upgrades) or bump version numbers in PRs (releases are managed automatically via GitHub Actions).
4. Open a pull request explaining the problem solved and how you tested it.

## Code of Conduct

Be kind, constructive, and respectful to all contributors and users.
