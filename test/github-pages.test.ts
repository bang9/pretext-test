import { describe, expect, it } from 'vitest';

import { getGithubPagesBasePath } from '../src/core/github-pages';

describe('getGithubPagesBasePath', () => {
  it('uses root locally', () => {
    expect(
      getGithubPagesBasePath({
        githubActions: false,
        repository: '',
      })
    ).toBe('/');
  });

  it('uses the repository subpath for a project site', () => {
    expect(
      getGithubPagesBasePath({
        githubActions: true,
        repository: 'airenkang/pretext-person-silhouette',
      })
    ).toBe('/pretext-person-silhouette/');
  });

  it('uses root for a user site repository', () => {
    expect(
      getGithubPagesBasePath({
        githubActions: true,
        repository: 'airenkang/airenkang.github.io',
      })
    ).toBe('/');
  });
});
