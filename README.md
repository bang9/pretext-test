# Pretext Person Silhouette

Desktop-focused webcam demo that fills a live person silhouette with continuously reflowed text using `@chenglou/pretext`.

## Local development

```bash
npm install
npm run dev
```

## GitHub Pages

This project is configured for GitHub Pages deployment through GitHub Actions.

1. Push this folder to a GitHub repository.
2. Keep the default branch name as `main`, or update `.github/workflows/deploy-pages.yml`.
3. In the repository settings, open `Settings -> Pages` and set the source to `GitHub Actions` if GitHub asks for it.
4. Push to `main` or run the `Deploy to GitHub Pages` workflow manually.

`vite.config.ts` automatically uses:

- `/` for local development
- `/repo-name/` for normal project pages repositories
- `/` for `username.github.io` repositories
