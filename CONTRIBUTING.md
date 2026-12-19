# Contributing to Kindle Transformation

Thank you for your interest in improving **Kindle Transformation**! Whether you are reporting a bug, sharing a sample export from an e-reader, suggesting a feature, or submitting a pull request, your feedback is genuinely appreciated.

## Reporting Bugs

If an export file fails to import or parses unexpectedly:

1. Open a [GitHub Issue](https://github.com/Tristan0929/Kindle-Transformation/issues) describing what happened and what you expected.
2. Include your **plugin version**, **Obsidian version**, **OS/device** (macOS, Windows, iOS, Android), and **reader app** (Kindle HTML, Kindle USB `My Clippings.txt`, Readest, Thorium Reader, Onyx Boox, etc.).
3. If possible, attach a small anonymized snippet of the export file (2–3 highlights) that reproduces the issue.

## Local Development Setup

```bash
git clone https://github.com/Tristan0929/Kindle-Transformation.git
cd Kindle-Transformation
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
3. Do **not** modify `manifest.json` `"id"` or bump version numbers in PRs (releases are managed automatically via GitHub Actions).
4. Open a pull request explaining the problem solved and how you tested it.

## Code of Conduct

Be kind, constructive, and respectful to all contributors and users.
