export function getGithubPagesBasePath(options: {
  githubActions: boolean;
  repository: string;
}): string {
  if (!options.githubActions) {
    return '/';
  }

  const repositoryName = options.repository.split('/')[1] ?? '';
  if (repositoryName.length === 0) {
    return '/';
  }

  if (repositoryName.endsWith('.github.io')) {
    return '/';
  }

  return `/${repositoryName}/`;
}
