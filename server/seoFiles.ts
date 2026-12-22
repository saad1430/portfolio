import { type PortfolioDatabase } from '../src/data/portfolioData.ts';
import { buildSeoDescription, buildSeoTitle, deriveSeoKeywords } from './metaHtml.ts';

function cleanBaseUrl(origin: string): string {
  return origin.replace(/\/+$/, '');
}

export function buildRobotsTxt(portfolio: PortfolioDatabase, origin: string): string {
  const baseUrl = cleanBaseUrl(origin);
  const allowAi = portfolio.seo?.allowAiCrawlers !== false;

  const aiCrawlers = [
    'GPTBot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'ClaudeBot',
    'Claude-Web',
    'anthropic-ai',
    'PerplexityBot',
    'Google-Extended',
    'Applebot-Extended',
    'Amazonbot',
  ];

  const lines: string[] = [
    `# Robots & AI Crawler Policy for ${portfolio.profile.name || 'Portfolio'}`,
    `# Canonical Site: ${baseUrl}/`,
    `# LLM Context: ${baseUrl}/llms.txt`,
    `# Alternate LLM Context: ${baseUrl}/llm.txt`,
    '',
    'User-agent: *',
    'Allow: /',
    'Allow: /llm.txt',
    'Allow: /llms.txt',
    'Allow: /llms-full.txt',
    'Allow: /sitemap.xml',
    'Allow: /uploads/',
    'Disallow: /api/',
    'Disallow: /auth/',
    '',
  ];

  for (const bot of aiCrawlers) {
    lines.push(`User-agent: ${bot}`);
    if (allowAi) {
      lines.push('Allow: /');
      lines.push('Allow: /llm.txt');
      lines.push('Allow: /llms.txt');
      lines.push('Allow: /llms-full.txt');
      lines.push('Disallow: /api/');
      lines.push('Disallow: /auth/');
    } else {
      lines.push('Disallow: /');
    }
    lines.push('');
  }

  lines.push(`Sitemap: ${baseUrl}/sitemap.xml`);
  return `${lines.join('\n')}\n`;
}

export function buildLlmTxt(
  portfolio: PortfolioDatabase,
  origin: string,
  detailed = false
): string {
  const baseUrl = cleanBaseUrl(origin);
  const { profile, sectionVisibility } = portfolio;
  const title = buildSeoTitle(portfolio);
  const seoDesc = buildSeoDescription(portfolio);
  const aiSummary = portfolio.seo?.aiSummary?.trim() || profile.bio.trim();
  const keywords = deriveSeoKeywords(portfolio);

  const visibleMetrics = sectionVisibility.heroMetrics
    ? portfolio.heroMetrics.filter((m) => !m.hidden)
    : [];
  const visibleProjects = sectionVisibility.projects
    ? portfolio.projects.filter((p) => !p.hidden)
    : [];
  const visibleExperience =
    sectionVisibility.resume && sectionVisibility.experience
      ? portfolio.experience.filter((e) => !e.hidden)
      : [];
  const visibleEducation =
    sectionVisibility.resume && sectionVisibility.education
      ? portfolio.education.filter((e) => !e.hidden)
      : [];
  const visibleCertificates =
    sectionVisibility.resume && sectionVisibility.certificates
      ? portfolio.certificates.filter((c) => !c.hidden)
      : [];
  const visibleSkills =
    sectionVisibility.resume && sectionVisibility.skills
      ? portfolio.skillGroups.filter((g) => !g.hidden)
      : [];
  const visibleChannels = sectionVisibility.contact
    ? portfolio.contactChannels.filter((c) => !c.hidden)
    : [];

  const lines: string[] = [
    `# ${title}`,
    '',
    `> ${profile.heroHeadline}${aiSummary ? ` ${aiSummary}` : ''}`,
    '',
  ];

  if (seoDesc) {
    lines.push(`Summary: ${seoDesc}`);
    lines.push('');
  }

  lines.push('## Identity & Canonical Links');
  lines.push(`- Name: ${profile.name}`);
  if (profile.login) lines.push(`- Handle: ${profile.login}`);
  if (profile.role) lines.push(`- Role: ${profile.role}`);
  if (profile.location) lines.push(`- Location: ${profile.location}`);
  lines.push(`- Portfolio URL: ${baseUrl}/`);
  if (profile.profileUrl) lines.push(`- GitHub: ${profile.profileUrl}`);
  if (profile.linkedinUrl) lines.push(`- LinkedIn: ${profile.linkedinUrl}`);
  for (const ch of visibleChannels) {
    lines.push(`- ${ch.label}: ${ch.handle} (${ch.href})`);
  }
  if (keywords.length > 0) {
    lines.push(`- Keywords: ${keywords.join(', ')}`);
  }
  lines.push('');

  if (visibleMetrics.length > 0) {
    lines.push('## Highlights');
    for (const metric of visibleMetrics) {
      lines.push(`- ${metric.label}: ${metric.value}`);
    }
    lines.push('');
  }

  if (visibleSkills.length > 0) {
    lines.push('## Technical Capabilities');
    for (const group of visibleSkills) {
      const items = group.items
        .filter((i) => !i.hidden)
        .map((i) => (i.context ? `${i.name} (${i.context})` : i.name));
      if (items.length > 0) {
        lines.push(`- ${group.group}: ${items.join('; ')}`);
      }
    }
    lines.push('');
  }

  if (visibleProjects.length > 0) {
    lines.push('## Selected Projects');
    for (const proj of visibleProjects) {
      const linkPart = proj.repoUrl ? ` — [Repository](${proj.repoUrl})` : '';
      lines.push(`### ${proj.title}${linkPart}`);
      lines.push(
        `- Organization: ${proj.organization} | Category: ${proj.category} | Visibility: ${proj.visibility} | Timeline: ${proj.year} | Stack: ${proj.stack.join(', ')}`
      );
      lines.push(`- Overview: ${proj.summary}`);
      if (detailed && proj.description && proj.description !== proj.summary) {
        lines.push(`- Architecture & Details: ${proj.description}`);
      }
      if (proj.highlights.length > 0) {
        for (const h of proj.highlights) {
          lines.push(`  - ${h}`);
        }
      }
      lines.push('');
    }
  }

  if (visibleExperience.length > 0) {
    lines.push('## Work Experience');
    for (const exp of visibleExperience) {
      lines.push(`### ${exp.role} — ${exp.organization} (${exp.period})`);
      if (exp.location) lines.push(`- Location: ${exp.location}`);
      lines.push(`- Summary: ${exp.summary}`);
      for (const del of exp.deliverables) {
        lines.push(`  - ${del}`);
      }
      lines.push('');
    }
  }

  if (visibleEducation.length > 0) {
    lines.push('## Education');
    for (const edu of visibleEducation) {
      lines.push(`- ${edu.degree} — ${edu.institution} (${edu.period})${edu.notes ? `: ${edu.notes}` : ''}`);
    }
    lines.push('');
  }

  if (visibleCertificates.length > 0) {
    lines.push('## Certifications');
    for (const cert of visibleCertificates) {
      lines.push(`- ${cert.title} (${cert.date}) — ${cert.subtitle}`);
    }
    lines.push('');
  }

  lines.push('## Machine-Readable Resources');
  lines.push(`- [Home & Structured Schema (JSON-LD)](${baseUrl}/): Canonical portfolio page`);
  lines.push(`- [LLMs Summary (llms.txt)](${baseUrl}/llms.txt): Concise AI-ready profile and projects index`);
  lines.push(`- [LLM Summary (llm.txt)](${baseUrl}/llm.txt): Alias for llms.txt`);
  lines.push(`- [Full AI Context (llms-full.txt)](${baseUrl}/llms-full.txt): Expanded project architecture and resume context`);
  lines.push(`- [XML Sitemap](${baseUrl}/sitemap.xml): Canonical URLs index`);
  lines.push(`- [Robots Policy](${baseUrl}/robots.txt): Search and AI crawler directives`);

  return `${lines.join('\n')}\n`;
}

function resolveSitemapLastMod(lastModified?: string): string {
  if (typeof lastModified === 'string') {
    const trimmed = lastModified.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed) && Number.isFinite(Date.parse(trimmed))) {
      return trimmed;
    }
    if (trimmed.length <= 40 && Number.isFinite(Date.parse(trimmed))) {
      return new Date(Date.parse(trimmed)).toISOString();
    }
  }
  return new Date().toISOString().split('T')[0];
}

export function buildSitemapXml(origin: string, lastModified?: string): string {
  const baseUrl = cleanBaseUrl(origin);
  const lastmod = resolveSitemapLastMod(lastModified);
  const urls = [
    { loc: `${baseUrl}/`, changefreq: 'weekly', priority: '1.0' },
    { loc: `${baseUrl}/llms.txt`, changefreq: 'weekly', priority: '0.7' },
    { loc: `${baseUrl}/llm.txt`, changefreq: 'weekly', priority: '0.6' },
    { loc: `${baseUrl}/llms-full.txt`, changefreq: 'weekly', priority: '0.6' },
  ];

  const entries = urls
    .map(
      (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
}
