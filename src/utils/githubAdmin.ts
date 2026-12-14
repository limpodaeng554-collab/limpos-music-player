export interface VerifiedGitHubSession {
  token: string;
  userLogin: string;
  userName: string;
  avatarUrl: string;
  repoSlug: string;
  branch: string;
  permissionRole: 'Admin' | 'Editor';
}

const REPO_SLUG_REGEX = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/;
const BRANCH_REGEX = /^[a-zA-Z0-9_./-]+$/;
const SAFE_FILENAME_REGEX = /^[a-zA-Z0-9._-]+$/;

export function parseRepoSlug(input: string): {owner: string; repo: string; slug: string} {
  const clean = input.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '');
  if (!REPO_SLUG_REGEX.test(clean) || clean.includes('..')) {
    throw new Error('Format repositori harus "username/nama-repositori".');
  }
  const [owner, repo] = clean.split('/');
  return {owner, repo, slug: `${owner}/${repo}`};
}

export function sanitizeUploadFilename(rawName: string): string {
  const base = rawName.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9._-]/g, '');
  if (!base || base.startsWith('.') || base.includes('..') || !SAFE_FILENAME_REGEX.test(base)) {
    throw new Error('Nama file tidak valid. Gunakan huruf, angka, titik, atau tanda hubung.');
  }
  return base;
}

function githubHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUtf8(b64: string): string {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function fileToBase64(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function verifyGitHubAdminSession(
  rawToken: string,
  rawRepoSlug: string,
): Promise<VerifiedGitHubSession> {
  const token = rawToken.trim();
  if (!token || token.length < 10) {
    throw new Error('Masukkan Token Akses GitHub (Personal Access Token) yang valid.');
  }

  const {owner, repo, slug} = parseRepoSlug(rawRepoSlug);

  const userRes = await fetch('https://api.github.com/user', {
    headers: githubHeaders(token),
  });
  if (userRes.status === 401) {
    throw new Error('Token GitHub tidak valid atau sudah kedaluwarsa.');
  }
  if (!userRes.ok) {
    throw new Error(`Gagal memverifikasi akun GitHub (HTTP ${userRes.status}).`);
  }

  const userData = (await userRes.json()) as {
    login?: string;
    name?: string | null;
    avatar_url?: string;
  };

  if (!userData.login) {
    throw new Error('Respons akun GitHub tidak valid.');
  }

  const repoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
    headers: githubHeaders(token),
  });
  if (repoRes.status === 404) {
    throw new Error(`Repositori "${slug}" tidak ditemukan atau token tidak memiliki akses.`);
  }
  if (!repoRes.ok) {
    throw new Error(`Gagal memeriksa izin repositori (HTTP ${repoRes.status}).`);
  }

  const repoData = (await repoRes.json()) as {
    default_branch?: string;
    permissions?: {admin?: boolean; push?: boolean; pull?: boolean};
  };

  const hasWriteAccess = Boolean(repoData.permissions?.admin || repoData.permissions?.push);
  if (!hasWriteAccess) {
    throw new Error(
      `Akun @${userData.login} hanya memiliki akses baca dan tidak berhak mengelola "${slug}".`,
    );
  }

  const avatarUrl =
    typeof userData.avatar_url === 'string' && /^https:\/\//i.test(userData.avatar_url)
      ? userData.avatar_url
      : '';

  const defaultBranch =
    typeof repoData.default_branch === 'string' &&
    BRANCH_REGEX.test(repoData.default_branch) &&
    !repoData.default_branch.includes('..')
      ? repoData.default_branch
      : 'main';

  return {
    token,
    userLogin: userData.login,
    userName: userData.name || userData.login,
    avatarUrl,
    repoSlug: slug,
    branch: defaultBranch,
    permissionRole: repoData.permissions?.admin ? 'Admin' : 'Editor',
  };
}

export async function fetchRepoMusicJson(session: VerifiedGitHubSession): Promise<{
  catalogData: Record<string, unknown>;
  sha: string;
}> {
  const {owner, repo} = parseRepoSlug(session.repoSlug);
  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/public/music.json?ref=${encodeURIComponent(session.branch)}`,
    {headers: githubHeaders(session.token), cache: 'no-store'},
  );
  if (!res.ok) {
    throw new Error(`Gagal membaca public/music.json dari GitHub (HTTP ${res.status}).`);
  }
  const payload = (await res.json()) as {content?: string; sha?: string};
  if (!payload.content || !payload.sha) {
    throw new Error('Respons konten public/music.json dari GitHub tidak lengkap.');
  }
  const decoded = base64ToUtf8(payload.content);
  const parsed = JSON.parse(decoded) as Record<string, unknown>;
  return {catalogData: parsed, sha: payload.sha};
}

export async function commitRepoMusicJson(
  session: VerifiedGitHubSession,
  updatedCatalog: Record<string, unknown>,
  sha: string,
  commitMessage: string,
): Promise<void> {
  const {owner, repo} = parseRepoSlug(session.repoSlug);
  const jsonText = JSON.stringify(updatedCatalog, null, 2) + '\n';
  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/public/music.json`,
    {
      method: 'PUT',
      headers: {
        ...githubHeaders(session.token),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: commitMessage.slice(0, 120),
        content: utf8ToBase64(jsonText),
        sha,
        branch: session.branch,
      }),
    },
  );
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as {message?: string};
    throw new Error(errBody.message || `Gagal menyimpan public/music.json (HTTP ${res.status}).`);
  }
}

const MAX_DIRECT_GITHUB_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB safe browser API limit

export async function uploadAssetToGitHubRepo(
  session: VerifiedGitHubSession,
  folder: 'music' | 'covers',
  file: File,
  onProgress?: (percent: number) => void,
): Promise<string> {
  if (file.size > MAX_DIRECT_GITHUB_UPLOAD_BYTES) {
    throw new Error(
      'Ukuran file melebihi batas unggah langsung API (20 MB). Gunakan GitHub Releases atau Internet Archive untuk file besar.',
    );
  }

  const safeName = sanitizeUploadFilename(file.name);
  if (folder === 'music' && !safeName.endsWith('.mp3')) {
    throw new Error('File audio yang diunggah harus berformat .mp3.');
  }
  if (folder === 'covers' && !/\.(jpg|jpeg|png|webp)$/i.test(safeName)) {
    throw new Error('File sampul harus berformat .jpg, .jpeg, .png, atau .webp.');
  }

  onProgress?.(5);
  const {owner, repo} = parseRepoSlug(session.repoSlug);
  const targetPath = `public/${folder}/${safeName}`;

  // Check if file already exists to supply sha on overwrite
  let existingSha: string | undefined;
  const checkRes = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/${targetPath}?ref=${encodeURIComponent(session.branch)}`,
    {headers: githubHeaders(session.token)},
  );
  if (checkRes.ok) {
    const existing = (await checkRes.json()) as {sha?: string};
    existingSha = existing.sha;
  }

  onProgress?.(15);
  const contentBase64 = await fileToBase64(file);
  const payload = JSON.stringify({
    message: `Unggah aset ${folder}/${safeName} melalui Panel Admin`,
    content: contentBase64,
    branch: session.branch,
    ...(existingSha ? {sha: existingSha} : {}),
  });

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', `https://api.github.com/repos/${owner}/${repo}/contents/${targetPath}`, true);
    xhr.setRequestHeader('Authorization', `Bearer ${session.token}`);
    xhr.setRequestHeader('Accept', 'application/vnd.github+json');
    xhr.setRequestHeader('X-GitHub-Api-Version', '2022-11-28');
    xhr.setRequestHeader('Content-Type', 'application/json');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.max(15, Math.round(15 + (event.loaded / event.total) * 84)));
        onProgress?.(pct);
      }
    };

    xhr.onerror = () => reject(new Error(`Koneksi terputus saat mengunggah ${safeName} ke GitHub.`));
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
        return;
      }
      let msg = `Gagal mengunggah ${safeName} ke GitHub (HTTP ${xhr.status}).`;
      try {
        const errBody = JSON.parse(xhr.responseText) as {message?: string};
        if (errBody.message) msg = errBody.message;
      } catch {
        // ignore JSON parse error
      }
      reject(new Error(msg));
    };

    xhr.send(payload);
  });

  return `${folder}/${safeName}`;
}

export function buildJsDelivrAssetUrl(
  session: VerifiedGitHubSession,
  relativeAssetPath: string,
): string {
  const cleanPath = relativeAssetPath.replace(/^\/+/, '');
  return `https://cdn.jsdelivr.net/gh/${session.repoSlug}@${session.branch}/public/${cleanPath}`;
}

