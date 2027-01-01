/*
 * Publish learning materials to GitHub Pages with the Git Data API.
 *
 * The fine-grained token is passed in from component memory and is only ever
 * placed in the Authorization header. It is never stored, logged, or included
 * in commit messages, tree entries, or error messages.
 */

import { buildPublicMaterialsIndex, validateIndexBeforePublish } from './materialsService.js';

export const DEFAULT_GITHUB_OWNER = 'fayazkhan7';
export const DEFAULT_GITHUB_REPO = 'english-level-test';
export const DEFAULT_GITHUB_BRANCH = 'main';

export const REPO_INDEX_PATH = 'public/materials.json';
export const REPO_PDF_PREFIX = 'public/materials/';

const FINE_GRAINED_TOKEN_PATTERN = /^github_pat_[A-Za-z0-9_]{20,}$/;
const REPO_PDF_PATH_PATTERN = /^public\/materials\/[A-Za-z0-9][A-Za-z0-9._-]*\.pdf$/;

export class PublishError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'PublishError';
    this.status = status;
  }
}

export function validateFineGrainedToken(token) {
  const value = String(token ?? '').trim();
  if (!value) {
    return { ok: false, error: 'Paste a fine-grained GitHub token before publishing.' };
  }
  if (!FINE_GRAINED_TOKEN_PATTERN.test(value)) {
    return {
      ok: false,
      error: 'Use a fine-grained GitHub token starting with github_pat_ and grant Contents read and write access to this repository.',
    };
  }
  return { ok: true, value };
}

export function redactSecret(text, secret) {
  const value = String(text ?? '');
  const token = String(secret ?? '');
  if (!value) return '';
  return token ? value.split(token).join('[redacted]') : value;
}

function encodeBranchPath(branch) {
  return String(branch)
    .split('/')
    .filter(Boolean)
    .map(encodeURIComponent)
    .join('/');
}

function statusMessage(status, detail) {
  const fallback = redactSecret(detail, '');
  if (status === 401) {
    return 'GitHub rejected the token. Check that it is a fine-grained token with Contents read and write access to this repository.';
  }
  if (status === 403) {
    return 'GitHub denied this request. Confirm the token is fine-grained, limited to this repository, and has Contents read and write access.';
  }
  if (status === 404) {
    return 'The repository or branch could not be found. Confirm the token can access this repository and the main branch.';
  }
  if (status === 409) {
    return 'The branch changed while publishing. Reload the page and try again.';
  }
  if (status === 422) {
    return fallback
      ? `GitHub could not create the commit: ${fallback}`
      : 'GitHub could not create the commit. Check the repository branch protection rules and try again.';
  }
  return fallback
    ? `GitHub publishing failed: ${fallback}`
    : `GitHub publishing failed (HTTP ${status}).`;
}

async function githubRequest({
  token,
  url,
  method = 'GET',
  body,
  fetchImpl,
}) {
  let response;
  try {
    response = await fetchImpl(url, {
      method,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new PublishError('Could not reach GitHub. Check your connection and try again.');
  }

  if (!response.ok) {
    let detail = '';
    try {
      const data = await response.json();
      detail = typeof data?.message === 'string' ? data.message : '';
    } catch {
      detail = '';
    }
    throw new PublishError(
      redactSecret(statusMessage(response.status, detail), token),
      response.status,
    );
  }

  if (response.status === 204) return null;
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Atomically publish the index and any new/replaced PDFs as one commit.
 *
 * @param {object} options
 * @param {string} options.token Fine-grained GitHub token held in memory only.
 * @param {Array} options.items Final public materials list.
 * @param {Array<{ path: string, base64: string }>} [options.uploads] PDF blobs to add or replace.
 * @param {string[]} [options.deletedPaths] Repo paths of PDFs to delete.
 * @param {(progress: { percent: number, message: string }) => void} [options.onProgress]
 */
export async function publishMaterials({
  token,
  items,
  uploads = [],
  deletedPaths = [],
  owner = DEFAULT_GITHUB_OWNER,
  repo = DEFAULT_GITHUB_REPO,
  branch = DEFAULT_GITHUB_BRANCH,
  fetchImpl = fetch,
  onProgress = () => {},
  updatedAt = new Date().toISOString(),
}) {
  const tokenCheck = validateFineGrainedToken(token);
  if (!tokenCheck.ok) throw new PublishError(tokenCheck.error);
  const secret = tokenCheck.value;

  const indexCheck = validateIndexBeforePublish(items);
  if (!indexCheck.ok) throw new PublishError(indexCheck.error);

  const uploadList = [];
  for (const upload of uploads) {
    const path = String(upload?.path ?? '');
    if (!REPO_PDF_PATH_PATTERN.test(path)) {
      throw new PublishError('A PDF upload path is not valid.');
    }
    if (typeof upload.base64 !== 'string' || !upload.base64) {
      throw new PublishError('A PDF upload is missing its file data.');
    }
    uploadList.push({ path, base64: upload.base64 });
  }
  const uploadPaths = new Set(uploadList.map((upload) => upload.path));

  const deletionList = [];
  for (const rawPath of deletedPaths) {
    const path = String(rawPath ?? '');
    if (!REPO_PDF_PATH_PATTERN.test(path)) continue;
    if (uploadPaths.has(path)) continue;
    if (!deletionList.includes(path)) deletionList.push(path);
  }

  const apiBase = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const branchPath = encodeBranchPath(branch);
  if (!branchPath) throw new PublishError('The target branch is not valid.');

  const request = (url, method, body) => githubRequest({
    token: secret,
    url,
    method,
    body,
    fetchImpl,
  });

  onProgress({ percent: 4, message: 'Reading the latest branch…' });
  const ref = await request(`${apiBase}/git/ref/heads/${branchPath}`, 'GET');
  const headSha = ref?.object?.sha;
  if (!headSha) throw new PublishError('Could not read the latest commit on the target branch.');

  const headCommit = await request(`${apiBase}/git/commits/${headSha}`, 'GET');
  const baseTreeSha = headCommit?.tree?.sha;
  if (!baseTreeSha) throw new PublishError('Could not read the latest repository tree.');

  const treeEntries = [];

  for (let index = 0; index < uploadList.length; index += 1) {
    const upload = uploadList[index];
    const displayName = upload.path.split('/').pop() ?? 'PDF';
    onProgress({
      percent: 12 + Math.round((index / Math.max(1, uploadList.length)) * 40),
      message: `Uploading ${displayName} (${index + 1} of ${uploadList.length})…`,
    });
    const blob = await request(`${apiBase}/git/blobs`, 'POST', {
      content: upload.base64,
      encoding: 'base64',
    });
    if (!blob?.sha) throw new PublishError(`Could not upload ${displayName} to GitHub.`);
    treeEntries.push({
      path: upload.path,
      mode: '100644',
      type: 'blob',
      sha: blob.sha,
    });
  }

  onProgress({ percent: 58, message: 'Updating the materials index…' });
  const publishedIndex = buildPublicMaterialsIndex(items, updatedAt);
  const serializedIndex = `${JSON.stringify(publishedIndex, null, 2)}\n`;
  const indexBlob = await request(`${apiBase}/git/blobs`, 'POST', {
    content: serializedIndex,
    encoding: 'utf-8',
  });
  if (!indexBlob?.sha) throw new PublishError('Could not upload the materials index to GitHub.');

  treeEntries.push({
    path: REPO_INDEX_PATH,
    mode: '100644',
    type: 'blob',
    sha: indexBlob.sha,
  });

  for (const path of deletionList) {
    treeEntries.push({
      path,
      mode: '100644',
      type: 'blob',
      sha: null,
    });
  }

  onProgress({ percent: 68, message: 'Preparing the commit…' });
  const newTree = await request(`${apiBase}/git/trees`, 'POST', {
    base_tree: baseTreeSha,
    tree: treeEntries,
  });
  if (!newTree?.sha) throw new PublishError('GitHub could not prepare the updated file tree.');

  onProgress({ percent: 78, message: 'Creating the commit…' });
  const removedCount = deletionList.length;
  const commitMessage = `Update learning materials (${publishedIndex.items.length} item${publishedIndex.items.length === 1 ? '' : 's'}${removedCount ? `, ${removedCount} removed` : ''})`;
  const newCommit = await request(`${apiBase}/git/commits`, 'POST', {
    message: commitMessage,
    tree: newTree.sha,
    parents: [headSha],
  });
  if (!newCommit?.sha) throw new PublishError('GitHub could not create the commit.');

  onProgress({ percent: 90, message: 'Publishing to the main branch…' });
  await request(`${apiBase}/git/refs/heads/${branchPath}`, 'PATCH', {
    sha: newCommit.sha,
    force: false,
  });

  onProgress({ percent: 100, message: 'Published. GitHub Pages will redeploy shortly.' });
  return {
    commitSha: newCommit.sha,
    commitUrl: `https://github.com/${owner}/${repo}/commit/${newCommit.sha}`,
    index: publishedIndex,
    repo: `${owner}/${repo}`,
    branch,
  };
}
