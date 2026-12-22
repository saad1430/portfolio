import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

export interface AppVersionInfo {
  version: string;
  commit: string | null;
}

let cachedInfo: AppVersionInfo | null = null;

function readPackageVersion(): string {
  const candidates = [
    path.resolve(process.cwd(), 'package.json'),
    path.resolve(import.meta.dirname, '..', 'package.json'),
  ];
  for (const filePath of candidates) {
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw) as { version?: unknown };
      if (typeof parsed.version === 'string' && parsed.version.trim()) {
        return parsed.version.trim();
      }
    } catch {
      // Try next candidate
    }
  }
  return '1.0.0';
}

function readCommitSha(): string | null {
  const envCandidates = [
    process.env['VERCEL_GIT_COMMIT_SHA'],
    process.env['GITHUB_SHA'],
    process.env['COMMIT_SHA'],
    process.env['SOURCE_VERSION'],
    process.env['RENDER_GIT_COMMIT'],
    process.env['BUILD_COMMIT_SHA'],
  ];

  for (const raw of envCandidates) {
    const trimmed = raw?.trim();
    if (trimmed && /^[a-fA-F0-9]{7,40}$/.test(trimmed)) {
      return trimmed.slice(0, 7).toLowerCase();
    }
  }

  try {
    const sha = execSync('git rev-parse --short=7 HEAD', {
      stdio: ['ignore', 'pipe', 'ignore'],
      encoding: 'utf8',
    }).trim();
    if (/^[a-fA-F0-9]{7,40}$/.test(sha)) {
      return sha.slice(0, 7).toLowerCase();
    }
  } catch {
    // Git metadata unavailable in this environment
  }

  return null;
}

export function getAppVersionInfo(): AppVersionInfo {
  if (!cachedInfo) {
    cachedInfo = {
      version: readPackageVersion(),
      commit: readCommitSha(),
    };
  }
  return cachedInfo;
}
