import fs from 'node:fs/promises';
import path from 'node:path';
import type { Request } from 'express';
import { type PortfolioDatabase } from '../src/data/portfolioData.ts';
import { getAppUrl } from './oauthHelpers.ts';

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function resolveRequestOrigin(req: Request): string {
  const rawForwardedHost = req.headers['x-forwarded-host'];
  const forwardedHost = Array.isArray(rawForwardedHost)
    ? rawForwardedHost[0]
    : rawForwardedHost;
  const candidateHost = (forwardedHost || req.headers.host || '').split(',')[0].trim();

  if (candidateHost && /^[a-zA-Z0-9.-]+(:\d+)?$/.test(candidateHost)) {
    const rawProto = req.headers['x-forwarded-proto'];
    const forwardedProto = (Array.isArray(rawProto) ? rawProto[0] : rawProto || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const isLocal =
      candidateHost.startsWith('localhost') ||
      candidateHost.startsWith('127.0.0.1');
    const proto =
      forwardedProto === 'http' || forwardedProto === 'https'
        ? forwardedProto
        : isLocal
        ? 'http'
        : 'https';
    return `${proto}://${candidateHost}`;
  }

  return new URL(getAppUrl()).origin;
}

function toAbsoluteUrl(rawUrl: string | undefined, origin: string): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const resolved = new URL(trimmed, origin);
    if (resolved.protocol === 'https:' || resolved.protocol === 'http:') {
      return resolved.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function buildPortfolioMetaTags(portfolio: PortfolioDatabase, origin: string): string {
  const name = portfolio.profile.name.trim() || 'Developer Portfolio';
  const role = portfolio.profile.role.trim();
  const title = role ? `${name} — ${role}` : name;

  const rawDescription = [portfolio.profile.heroHeadline, portfolio.profile.bio]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(' · ');
  const description =
    rawDescription.length > 210 ? `${rawDescription.slice(0, 207).trimEnd()}...` : rawDescription;

  const canonicalUrl = `${origin.replace(/\/+$/, '')}/`;
  const fallbackProjectImage = portfolio.projects.find((p) => !p.hidden && p.imageUrl)?.imageUrl;
  const imageUrl = toAbsoluteUrl(portfolio.profile.heroImageUrl || fallbackProjectImage, origin);
  const imageAlt =
    portfolio.profile.heroImageAlt?.trim() || `${name}${role ? ` — ${role}` : ''}`;

  const lines: string[] = [
    `<title>${escapeHtmlText(title)}</title>`,
    `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<meta name="description" content="${escapeHtmlAttr(description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeHtmlAttr(name)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(title)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(description)}" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(description)}" />`,
  ];

  if (imageUrl) {
    lines.push(
      `<meta property="og:image" content="${escapeHtmlAttr(imageUrl)}" />`,
      `<meta property="og:image:alt" content="${escapeHtmlAttr(imageAlt)}" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:image" content="${escapeHtmlAttr(imageUrl)}" />`,
      `<meta name="twitter:image:alt" content="${escapeHtmlAttr(imageAlt)}" />`
    );
  } else {
    lines.push(`<meta name="twitter:card" content="summary" />`);
  }

  return lines.join('\n    ');
}

export function injectPortfolioMeta(
  html: string,
  portfolio: PortfolioDatabase,
  origin: string
): string {
  const metaBlock = buildPortfolioMetaTags(portfolio, origin);
  const markerRegex =
    /<!--\s*DYNAMIC_META_START\s*-->[\s\S]*?<!--\s*DYNAMIC_META_END\s*-->/;

  if (markerRegex.test(html)) {
    return html.replace(
      markerRegex,
      `<!-- DYNAMIC_META_START -->\n    ${metaBlock}\n    <!-- DYNAMIC_META_END -->`
    );
  }

  return html.replace(/<title>[\s\S]*?<\/title>/i, metaBlock);
}

export async function readBuiltHtmlTemplate(): Promise<string> {
  const candidates = [
    path.resolve(process.cwd(), 'server', 'app.html'),
    path.resolve(import.meta.dirname, 'app.html'),
    path.resolve(process.cwd(), 'dist', 'app.html'),
    path.resolve(process.cwd(), 'dist', 'index.html'),
    path.resolve(import.meta.dirname, '..', 'dist', 'app.html'),
    path.resolve(import.meta.dirname, '..', 'dist', 'index.html'),
  ];

  for (const candidate of candidates) {
    try {
      return await fs.readFile(candidate, 'utf8');
    } catch {
      // Try next candidate
    }
  }

  throw new Error('Built HTML shell not found in dist/app.html or dist/index.html.');
}
