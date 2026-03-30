import { defineConfig } from 'vitest/config';

import { getGithubPagesBasePath } from './src/core/github-pages';

export default defineConfig({
  base: getGithubPagesBasePath({
    githubActions: process.env.GITHUB_ACTIONS === 'true',
    repository: process.env.GITHUB_REPOSITORY ?? '',
  }),
  server: {
    host: '0.0.0.0',
    port: 4173,
  },
  test: {
    environment: 'node',
  },
});
