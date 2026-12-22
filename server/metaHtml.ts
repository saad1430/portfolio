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

export function toAbsoluteUrl(rawUrl: string | undefined, origin: string): string | null {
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

export function deriveSeoKeywords(portfolio: PortfolioDatabase): string[] {
  const custom = portfolio.seo?.keywords?.filter((k) => k.trim().length > 0) || [];
  if (custom.length > 0) {
    return custom.slice(0, 20);
  }

  const seen = new Set<string>();
  const add = (val?: string) => {
    const trimmed = val?.trim();
    if (!trimmed) return;
    if (!seen.has(trimmed.toLowerCase())) {
      seen.add(trimmed.toLowerCase());
      ordered.push(trimmed);
    }
  };
  const ordered: string[] = [];

  add(portfolio.profile.name);
  add(portfolio.profile.role);

  for (const group of portfolio.skillGroups) {
    if (group.hidden) continue;
    for (const item of group.items) {
      if (item.hidden) continue;
      add(item.name);
    }
  }

  for (const proj of portfolio.projects) {
    if (proj.hidden) continue;
    add(proj.primaryLanguage);
    for (const tech of proj.stack) {
      add(tech);
    }
  }

  return ordered.slice(0, 18);
}

export function buildSeoTitle(portfolio: PortfolioDatabase): string {
  const custom = portfolio.seo?.metaTitle?.trim();
  if (custom) return custom;
  const name = portfolio.profile.name.trim() || 'Developer Portfolio';
  const role = portfolio.profile.role.trim();
  return role ? `${name} — ${role}` : name;
}

export function buildSeoDescription(portfolio: PortfolioDatabase): string {
  const custom = portfolio.seo?.metaDescription?.trim();
  if (custom) return custom;

  const baseParts = [portfolio.profile.heroHeadline, portfolio.profile.bio]
    .map((s) => s?.trim())
    .filter(Boolean);

  let text = baseParts.join(' ');
  if (text.length < 120) {
    const skills = deriveSeoKeywords(portfolio).slice(2, 6).join(', ');
    if (skills) {
      text = `${text}${text ? ' ' : ''}Specializing in ${skills}.`;
    }
  }

  if (text.length <= 160) {
    return text;
  }

  const clipped = text.slice(0, 157);
  const lastSpace = clipped.lastIndexOf(' ');
  return `${(lastSpace > 100 ? clipped.slice(0, lastSpace) : clipped).trimEnd()}...`;
}

export function buildPortfolioStructuredData(
  portfolio: PortfolioDatabase,
  origin: string
): Record<string, unknown> {
  const canonicalUrl = `${origin.replace(/\/+$/, '')}/`;
  const personId = `${canonicalUrl}#person`;
  const websiteId = `${canonicalUrl}#website`;
  const profilePageId = `${canonicalUrl}#profilepage`;
  const name = portfolio.profile.name.trim() || 'Software Developer';
  const role = portfolio.profile.role.trim();
  const title = buildSeoTitle(portfolio);
  const description = buildSeoDescription(portfolio);
  const aiSummary = portfolio.seo?.aiSummary?.trim() || portfolio.profile.bio.trim();

  const fallbackProjectImage = portfolio.projects.find((p) => !p.hidden && p.imageUrl)?.imageUrl;
  const imageUrl = toAbsoluteUrl(portfolio.profile.heroImageUrl || fallbackProjectImage, origin);

  const sameAs = Array.from(
    new Set(
      [
        portfolio.profile.profileUrl,
        portfolio.profile.linkedinUrl,
        ...portfolio.contactChannels
          .filter((ch) => !ch.hidden && /^https?:\/\//i.test(ch.href))
          .map((ch) => ch.href),
      ]
        .map((url) => url?.trim())
        .filter((url): url is string => Boolean(url && /^https?:\/\//i.test(url)))
    )
  );

  const visibleExperience = portfolio.experience.filter((e) => !e.hidden);
  const visibleEducation = portfolio.education.filter((e) => !e.hidden);
  const visibleCertificates = portfolio.certificates.filter((c) => !c.hidden);
  const visibleProjects = portfolio.projects.filter((p) => !p.hidden);
  const knowsAbout = deriveSeoKeywords(portfolio).filter(
    (k) => k.toLowerCase() !== name.toLowerCase()
  );

  const personNode: Record<string, unknown> = {
    '@type': 'Person',
    '@id': personId,
    name,
    url: canonicalUrl,
    description: aiSummary || description,
  };

  if (portfolio.profile.login.trim()) {
    personNode.alternateName = portfolio.profile.login.trim();
  }
  if (role) {
    personNode.jobTitle = role;
  }
  if (imageUrl) {
    personNode.image = imageUrl;
  }
  if (portfolio.profile.location.trim()) {
    personNode.homeLocation = {
      '@type': 'Place',
      name: portfolio.profile.location.trim(),
    };
  }
  if (sameAs.length > 0) {
    personNode.sameAs = sameAs;
  }
  if (knowsAbout.length > 0) {
    personNode.knowsAbout = knowsAbout;
  }
  if (visibleExperience[0]?.organization) {
    personNode.worksFor = {
      '@type': 'Organization',
      name: visibleExperience[0].organization,
    };
  }
  if (visibleEducation.length > 0) {
    personNode.alumniOf = visibleEducation.map((edu) => ({
      '@type': 'EducationalOrganization',
      name: edu.institution,
    }));
  }
  if (visibleCertificates.length > 0) {
    personNode.hasCredential = visibleCertificates.map((cert) => ({
      '@type': 'EducationalOccupationalCredential',
      name: cert.title,
      description: cert.subtitle,
    }));
  }

  const graph: Record<string, unknown>[] = [
    personNode,
    {
      '@type': 'WebSite',
      '@id': websiteId,
      url: canonicalUrl,
      name: title,
      description,
      author: { '@id': personId },
      inLanguage: 'en',
    },
    {
      '@type': 'ProfilePage',
      '@id': profilePageId,
      url: canonicalUrl,
      name: title,
      description,
      isPartOf: { '@id': websiteId },
      mainEntity: { '@id': personId },
    },
  ];

  if (visibleProjects.length > 0) {
    graph.push({
      '@type': 'ItemList',
      '@id': `${canonicalUrl}#projects`,
      name: `${name} — Selected Projects`,
      itemListElement: visibleProjects.slice(0, 12).map((proj, index) => {
        const item: Record<string, unknown> = {
          '@type': proj.repoUrl ? 'SoftwareSourceCode' : 'CreativeWork',
          name: proj.title,
          description: proj.summary,
          creator: { '@id': personId },
        };
        if (proj.primaryLanguage) {
          item.programmingLanguage = proj.primaryLanguage;
        }
        if (proj.stack.length > 0) {
          item.keywords = proj.stack.join(', ');
        }
        if (proj.repoUrl) {
          item.codeRepository = proj.repoUrl;
          item.url = proj.repoUrl;
        }
        const projImage = toAbsoluteUrl(proj.imageUrl, origin);
        if (projImage) {
          item.image = projImage;
        }
        return {
          '@type': 'ListItem',
          position: index + 1,
          item,
        };
      }),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

export function buildPortfolioMetaTags(portfolio: PortfolioDatabase, origin: string): string {
  const name = portfolio.profile.name.trim() || 'Developer Portfolio';
  const role = portfolio.profile.role.trim();
  const title = buildSeoTitle(portfolio);
  const description = buildSeoDescription(portfolio);
  const keywords = deriveSeoKeywords(portfolio);

  const canonicalUrl = `${origin.replace(/\/+$/, '')}/`;
  const fallbackProjectImage = portfolio.projects.find((p) => !p.hidden && p.imageUrl)?.imageUrl;
  const imageUrl = toAbsoluteUrl(portfolio.profile.heroImageUrl || fallbackProjectImage, origin);
  const imageAlt =
    portfolio.profile.heroImageAlt?.trim() || `${name}${role ? ` — ${role}` : ''}`;

  const jsonLd = JSON.stringify(buildPortfolioStructuredData(portfolio, origin)).replace(
    /</g,
    '\\u003c'
  );

  const layout = portfolio.layoutSettings;
  const maxWidthCss =
    layout?.mode === 'wide'
      ? `${Math.round(Number(layout.wideMaxWidthValue) || 95)}${
          layout.wideMaxWidthUnit === 'px' ? 'px' : '%'
        }`
      : '72rem';
  const safeMaxWidthCss = /^\d+(%|px|rem)$/.test(maxWidthCss) ? maxWidthCss : '72rem';

  const initialPortfolioJson = JSON.stringify(portfolio)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

  const lines: string[] = [
    `<title>${escapeHtmlText(title)}</title>`,
    `<style>:root{--page-max-width:${safeMaxWidthCss};}</style>`,
    `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<link rel="alternate" type="text/plain" title="LLMs Context" href="${escapeHtmlAttr(`${canonicalUrl}llms.txt`)}" />`,
    `<link rel="alternate" type="text/plain" title="LLM Context" href="${escapeHtmlAttr(`${canonicalUrl}llm.txt`)}" />`,
    `<meta name="description" content="${escapeHtmlAttr(description)}" />`,
    ...(keywords.length > 0
      ? [`<meta name="keywords" content="${escapeHtmlAttr(keywords.join(', '))}" />`]
      : []),
    `<meta name="author" content="${escapeHtmlAttr(name)}" />`,
    `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />`,
    `<meta property="og:type" content="profile" />`,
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

  lines.push(`<script type="application/ld+json">${jsonLd}</script>`);
  lines.push(
    `<script id="__INITIAL_PORTFOLIO__" type="application/json">${initialPortfolioJson}</script>`
  );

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
