import { jsPDF } from 'jspdf';
import { type PortfolioDatabase } from '../data/portfolioData';

interface LayoutTier {
  marginX: number;
  marginTop: number;
  marginBottom: number;
  nameSize: number;
  roleSize: number;
  contactSize: number;
  bioSize: number;
  bioLineH: number;
  metricSize: number;
  sectionSize: number;
  sectionGapBefore: number;
  sectionGapAfter: number;
  itemTitleSize: number;
  itemSubSize: number;
  dateSize: number;
  bodySize: number;
  bodyLineH: number;
  itemGap: number;
  maxBioLines: number;
  maxProjects: number;
  maxProjSummaryLines: number;
  maxDeliverables: number;
  maxDeliverableLines: number;
  maxExpSummaryLines: number;
  maxSkillLines: number;
  showTechLine: boolean;
  showSkillContext: boolean;
}

const TIERS: LayoutTier[] = [
  {
    marginX: 11,
    marginTop: 10.5,
    marginBottom: 9,
    nameSize: 18,
    roleSize: 9.8,
    contactSize: 7.7,
    bioSize: 8.2,
    bioLineH: 3.45,
    metricSize: 7.4,
    sectionSize: 8.2,
    sectionGapBefore: 3.4,
    sectionGapAfter: 2.2,
    itemTitleSize: 8.6,
    itemSubSize: 7.6,
    dateSize: 7.3,
    bodySize: 7.5,
    bodyLineH: 3.15,
    itemGap: 2.6,
    maxBioLines: 3,
    maxProjects: 6,
    maxProjSummaryLines: 3,
    maxDeliverables: 4,
    maxDeliverableLines: 2,
    maxExpSummaryLines: 3,
    maxSkillLines: 4,
    showTechLine: true,
    showSkillContext: true,
  },
  {
    marginX: 10,
    marginTop: 9.5,
    marginBottom: 8,
    nameSize: 16.8,
    roleSize: 9.2,
    contactSize: 7.3,
    bioSize: 7.7,
    bioLineH: 3.15,
    metricSize: 7.0,
    sectionSize: 7.8,
    sectionGapBefore: 2.8,
    sectionGapAfter: 1.9,
    itemTitleSize: 8.1,
    itemSubSize: 7.2,
    dateSize: 6.9,
    bodySize: 7.1,
    bodyLineH: 2.9,
    itemGap: 2.1,
    maxBioLines: 3,
    maxProjects: 5,
    maxProjSummaryLines: 2,
    maxDeliverables: 3,
    maxDeliverableLines: 2,
    maxExpSummaryLines: 2,
    maxSkillLines: 3,
    showTechLine: true,
    showSkillContext: false,
  },
  {
    marginX: 9,
    marginTop: 8.5,
    marginBottom: 7.5,
    nameSize: 15.5,
    roleSize: 8.6,
    contactSize: 6.9,
    bioSize: 7.2,
    bioLineH: 2.85,
    metricSize: 6.7,
    sectionSize: 7.4,
    sectionGapBefore: 2.3,
    sectionGapAfter: 1.6,
    itemTitleSize: 7.6,
    itemSubSize: 6.8,
    dateSize: 6.6,
    bodySize: 6.7,
    bodyLineH: 2.65,
    itemGap: 1.7,
    maxBioLines: 2,
    maxProjects: 4,
    maxProjSummaryLines: 2,
    maxDeliverables: 3,
    maxDeliverableLines: 1,
    maxExpSummaryLines: 2,
    maxSkillLines: 3,
    showTechLine: true,
    showSkillContext: false,
  },
  {
    marginX: 8.5,
    marginTop: 7.5,
    marginBottom: 7,
    nameSize: 14.5,
    roleSize: 8.2,
    contactSize: 6.6,
    bioSize: 6.8,
    bioLineH: 2.6,
    metricSize: 6.4,
    sectionSize: 7.0,
    sectionGapBefore: 2.0,
    sectionGapAfter: 1.4,
    itemTitleSize: 7.2,
    itemSubSize: 6.4,
    dateSize: 6.2,
    bodySize: 6.3,
    bodyLineH: 2.45,
    itemGap: 1.4,
    maxBioLines: 2,
    maxProjects: 4,
    maxProjSummaryLines: 1,
    maxDeliverables: 2,
    maxDeliverableLines: 1,
    maxExpSummaryLines: 1,
    maxSkillLines: 2,
    showTechLine: false,
    showSkillContext: false,
  },
];

function cleanText(raw: string | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...')
    .trim();
}

function clampLines(
  doc: jsPDF,
  text: string,
  maxWidth: number,
  maxLines: number
): { lines: string[]; truncated: boolean } {
  const cleaned = cleanText(text);
  if (!cleaned || maxLines <= 0) return { lines: [], truncated: false };
  const all = doc.splitTextToSize(cleaned, Math.max(10, maxWidth)) as string[];
  if (all.length <= maxLines) {
    return { lines: all, truncated: false };
  }
  const clipped = all.slice(0, maxLines);
  let last = clipped[maxLines - 1].trimEnd();
  if (last.length > 3) {
    last = last.replace(/[.,;:|\s-]+$/, '');
  }
  while (last.length > 0 && doc.getTextWidth(`${last}...`) > maxWidth) {
    last = last.slice(0, -1).trimEnd();
  }
  clipped[maxLines - 1] = `${last}...`;
  return { lines: clipped, truncated: true };
}

interface RenderResult {
  fits: boolean;
  trimmed: boolean;
}

function renderCv(doc: jsPDF, data: PortfolioDatabase, tier: LayoutTier, enforceHardStop: boolean): RenderResult {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const maxY = pageHeight - tier.marginBottom - (enforceHardStop ? 3.5 : 0);
  const fullWidth = pageWidth - tier.marginX * 2;
  const accent: [number, number, number] = [37, 99, 235];
  const ink: [number, number, number] = [15, 23, 42];
  const bodyInk: [number, number, number] = [51, 58, 70];
  const mutedInk: [number, number, number] = [100, 108, 122];
  const ruleColor: [number, number, number] = [218, 224, 232];

  let fits = true;
  let trimmed = false;

  const { profile, sectionVisibility: vis } = data;
  const visibleMetrics = vis.heroMetrics ? data.heroMetrics.filter((m) => !m.hidden) : [];
  const visibleExp = vis.resume && vis.experience ? data.experience.filter((e) => !e.hidden) : [];
  const visibleEdu = vis.resume && vis.education ? data.education.filter((e) => !e.hidden) : [];
  const visibleProjects = vis.projects ? data.projects.filter((p) => !p.hidden) : [];
  const visibleSkills = vis.resume && vis.skills ? data.skillGroups.filter((s) => !s.hidden) : [];
  const visibleCerts =
    vis.resume && vis.certificates ? data.certificates.filter((c) => !c.hidden) : [];

  const drawRule = (x: number, yPos: number, width: number) => {
    doc.setDrawColor(ruleColor[0], ruleColor[1], ruleColor[2]);
    doc.setLineWidth(0.25);
    doc.line(x, yPos, x + width, yPos);
  };

  // --- Full-width Executive Header ---
  let headerY = tier.marginTop;

  // Name
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(tier.nameSize);
  doc.setTextColor(ink[0], ink[1], ink[2]);
  const nameText = cleanText(profile.name) || 'Curriculum Vitae';
  doc.text(nameText, tier.marginX, headerY + tier.nameSize * 0.28);

  // Subtle accent bar on left edge of header
  doc.setFillColor(accent[0], accent[1], accent[2]);
  doc.rect(tier.marginX - 2.6, headerY + 0.5, 1.3, tier.nameSize * 0.34 + tier.roleSize * 0.42, 'F');

  // Role & Location right underneath name
  headerY += tier.nameSize * 0.38 + 1.4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(tier.roleSize);
  doc.setTextColor(accent[0], accent[1], accent[2]);
  const roleLine = [cleanText(profile.role), cleanText(profile.location)]
    .filter(Boolean)
    .join('  ·  ');
  if (roleLine) {
    doc.text(roleLine, tier.marginX, headerY + tier.roleSize * 0.2);
    headerY += tier.roleSize * 0.38 + 1.4;
  }

  // Contact strip
  const contactItems = [
    { label: cleanText(profile.email), url: profile.email ? `mailto:${profile.email.trim()}` : '' },
    { label: cleanText(profile.phone), url: '' },
    {
      label: cleanText(profile.profileUrl).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''),
      url: /^https?:\/\//i.test(profile.profileUrl || '') ? profile.profileUrl : '',
    },
    {
      label: cleanText(profile.linkedinUrl).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''),
      url: /^https?:\/\//i.test(profile.linkedinUrl || '') ? profile.linkedinUrl : '',
    },
  ].filter((it) => it.label);

  if (contactItems.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(tier.contactSize);
    doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
    let cx = tier.marginX;
    const sep = '   |   ';
    const sepW = doc.getTextWidth(sep);

    contactItems.forEach((item, idx) => {
      const textW = doc.getTextWidth(item.label);
      if (cx + textW > pageWidth - tier.marginX && cx > tier.marginX) {
        headerY += tier.contactSize * 0.42;
        cx = tier.marginX;
      }
      if (item.url) {
        doc.textWithLink(item.label, cx, headerY + 1, { url: item.url });
      } else {
        doc.text(item.label, cx, headerY + 1);
      }
      cx += textW;
      if (idx < contactItems.length - 1 && cx + sepW < pageWidth - tier.marginX) {
        doc.text(sep, cx, headerY + 1);
        cx += sepW;
      }
    });
    headerY += tier.contactSize * 0.46 + 1.4;
  }

  drawRule(tier.marginX, headerY, fullWidth);
  headerY += 2.6;

  // Summary / Bio
  if (profile.bio?.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(tier.bioSize);
    doc.setTextColor(bodyInk[0], bodyInk[1], bodyInk[2]);
    const bioRes = clampLines(doc, profile.bio, fullWidth, tier.maxBioLines);
    if (bioRes.truncated) trimmed = true;
    bioRes.lines.forEach((line) => {
      doc.text(line, tier.marginX, headerY + 1);
      headerY += tier.bioLineH;
    });
    headerY += 1.0;
  }

  // Highlights / Metrics single strip
  if (visibleMetrics.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(tier.metricSize);
    doc.setTextColor(71, 85, 105);
    const metricsStr = visibleMetrics
      .map((m) => `${cleanText(m.label)}: ${cleanText(m.value)}`)
      .join('   ·   ');
    const metricRes = clampLines(doc, metricsStr, fullWidth, 1);
    metricRes.lines.forEach((line) => {
      doc.text(line, tier.marginX, headerY + 0.8);
      headerY += tier.metricSize * 0.44 + 0.8;
    });
    headerY += 0.6;
  }

  const bodyTop = headerY + 1.2;
  drawRule(tier.marginX, bodyTop - 0.8, fullWidth);

  const hasLeft = visibleExp.length > 0 || visibleProjects.length > 0;
  const hasRight = visibleSkills.length > 0 || visibleEdu.length > 0 || visibleCerts.length > 0;

  const gutter = 6.5;
  const leftX = tier.marginX;
  const leftW = hasLeft && hasRight ? fullWidth * 0.63 : fullWidth;
  const rightX = hasLeft && hasRight ? leftX + leftW + gutter : tier.marginX;
  const rightW = hasLeft && hasRight ? fullWidth - leftW - gutter : fullWidth;

  let leftY = bodyTop + 1.2;
  let rightY = bodyTop + 1.2;

  const canFit = (currentY: number, needed: number): boolean => {
    if (currentY + needed <= maxY) return true;
    fits = false;
    if (enforceHardStop) {
      trimmed = true;
      return false;
    }
    return true;
  };

  const drawSectionHeading = (title: string, x: number, w: number, yPos: number): number | null => {
    if (!canFit(yPos, tier.sectionGapBefore + tier.sectionGapAfter + 6)) {
      return null;
    }
    let nextY = yPos + tier.sectionGapBefore;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(tier.sectionSize);
    doc.setTextColor(accent[0], accent[1], accent[2]);
    doc.text(title.toUpperCase(), x, nextY);
    nextY += 1.3;
    drawRule(x, nextY, w);
    nextY += tier.sectionGapAfter + 1.2;
    return nextY;
  };

  const drawTitleWithDate = (
    title: string,
    date: string,
    x: number,
    w: number,
    yPos: number
  ): number => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(tier.dateSize);
    const dateStr = cleanText(date);
    const dateW = dateStr ? doc.getTextWidth(dateStr) : 0;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(tier.itemTitleSize);
    doc.setTextColor(ink[0], ink[1], ink[2]);
    const availTitleW = dateW > 0 ? Math.max(20, w - dateW - 3) : w;
    const { lines } = clampLines(doc, title, availTitleW, 1);
    if (lines[0]) {
      doc.text(lines[0], x, yPos);
    }

    if (dateStr) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(tier.dateSize);
      doc.setTextColor(mutedInk[0], mutedInk[1], mutedInk[2]);
      doc.text(dateStr, x + w, yPos, { align: 'right' });
    }
    return yPos + tier.itemTitleSize * 0.42 + 0.5;
  };

  const drawWrapped = (
    text: string,
    x: number,
    w: number,
    yPos: number,
    opts: {
      maxLines: number;
      fontSize?: number;
      style?: 'normal' | 'bold' | 'italic';
      color?: [number, number, number];
      lineH?: number;
      indent?: number;
      bullet?: string;
    }
  ): number | null => {
    const fontSize = opts.fontSize ?? tier.bodySize;
    const lineH = opts.lineH ?? tier.bodyLineH;
    const indent = opts.indent ?? 0;
    const color = opts.color ?? bodyInk;

    doc.setFont('helvetica', opts.style ?? 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);

    const res = clampLines(doc, text, w - indent, opts.maxLines);
    if (res.truncated) trimmed = true;
    if (res.lines.length === 0) return yPos;

    let nextY = yPos;
    for (let i = 0; i < res.lines.length; i += 1) {
      if (!canFit(nextY, lineH)) {
        return i === 0 ? null : nextY;
      }
      if (i === 0 && opts.bullet) {
        doc.text(opts.bullet, x + Math.max(0, indent - 2.4), nextY);
      }
      doc.text(res.lines[i], x + indent, nextY);
      nextY += lineH;
    }
    return nextY;
  };

  // --- LEFT COLUMN: Work Experience & Selected Projects ---
  if (visibleExp.length > 0) {
    const startY = drawSectionHeading('Work Experience', leftX, leftW, leftY);
    if (startY !== null) {
      leftY = startY;
      for (const exp of visibleExp) {
        if (!canFit(leftY, 8.5)) break;
        leftY = drawTitleWithDate(exp.role, exp.period, leftX, leftW, leftY);

        const orgLine = [cleanText(exp.organization), cleanText(exp.location)]
          .filter(Boolean)
          .join(' · ');
        if (orgLine) {
          const next = drawWrapped(orgLine, leftX, leftW, leftY, {
            maxLines: 1,
            fontSize: tier.itemSubSize,
            style: 'bold',
            color: [71, 85, 105],
            lineH: tier.itemSubSize * 0.42 + 0.6,
          });
          if (next === null) break;
          leftY = next;
        }

        if (exp.summary?.trim()) {
          const next = drawWrapped(exp.summary, leftX, leftW, leftY, {
            maxLines: tier.maxExpSummaryLines,
          });
          if (next === null) break;
          leftY = next;
        }

        const deliverables = exp.deliverables.map((d) => cleanText(d)).filter(Boolean);
        if (deliverables.length > tier.maxDeliverables) trimmed = true;
        for (const bullet of deliverables.slice(0, tier.maxDeliverables)) {
          const next = drawWrapped(bullet, leftX, leftW, leftY, {
            maxLines: tier.maxDeliverableLines,
            indent: 3,
            bullet: '•',
          });
          if (next === null) break;
          leftY = next;
        }
        leftY += tier.itemGap;
      }
    }
  }

  if (visibleProjects.length > 0) {
    const startY = drawSectionHeading('Selected Projects', leftX, leftW, leftY);
    if (startY !== null) {
      leftY = startY;
      if (visibleProjects.length > tier.maxProjects) trimmed = true;
      for (const proj of visibleProjects.slice(0, tier.maxProjects)) {
        if (!canFit(leftY, 7.5)) break;
        const projMeta = [cleanText(proj.year), cleanText(proj.primaryLanguage)]
          .filter(Boolean)
          .join(' · ');
        leftY = drawTitleWithDate(proj.title, projMeta, leftX, leftW, leftY);

        if (proj.summary?.trim()) {
          const next = drawWrapped(proj.summary, leftX, leftW, leftY, {
            maxLines: tier.maxProjSummaryLines,
          });
          if (next === null) break;
          leftY = next;
        }

        if (tier.showTechLine && proj.stack.length > 0) {
          const next = drawWrapped(`Stack: ${proj.stack.slice(0, 7).join(', ')}`, leftX, leftW, leftY, {
            maxLines: 1,
            fontSize: Math.max(6.0, tier.bodySize - 0.55),
            color: mutedInk,
            lineH: Math.max(2.3, tier.bodyLineH - 0.3),
          });
          if (next === null) break;
          leftY = next;
        }
        leftY += tier.itemGap * 0.85;
      }
    }
  }

  // --- RIGHT COLUMN: Technical Skills, Education, Certificates ---
  if (visibleSkills.length > 0) {
    const startY = drawSectionHeading('Technical Skills', rightX, rightW, rightY);
    if (startY !== null) {
      rightY = startY;
      for (const group of visibleSkills) {
        const items = group.items.filter((it) => !it.hidden);
        if (items.length === 0) continue;
        if (!canFit(rightY, 6)) break;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(tier.itemSubSize);
        doc.setTextColor(ink[0], ink[1], ink[2]);
        const groupLabel = clampLines(doc, group.group, rightW, 1).lines[0];
        if (groupLabel) {
          doc.text(groupLabel, rightX, rightY);
          rightY += tier.itemSubSize * 0.43 + 0.35;
        }

        const skillText = items
          .map((it) =>
            tier.showSkillContext && it.context
              ? `${cleanText(it.name)} (${cleanText(it.context)})`
              : cleanText(it.name)
          )
          .filter(Boolean)
          .join(', ');
        const next = drawWrapped(skillText, rightX, rightW, rightY, {
          maxLines: tier.maxSkillLines,
          fontSize: tier.bodySize - 0.15,
          lineH: tier.bodyLineH,
          color: bodyInk,
        });
        if (next === null) break;
        rightY = next + tier.itemGap * 0.72;
      }
    }
  }

  if (visibleEdu.length > 0) {
    const startY = drawSectionHeading('Education', rightX, rightW, rightY);
    if (startY !== null) {
      rightY = startY;
      for (const edu of visibleEdu) {
        if (!canFit(rightY, 8)) break;

        const degRes = drawWrapped(edu.degree, rightX, rightW, rightY, {
          maxLines: 2,
          fontSize: tier.itemTitleSize - 0.2,
          style: 'bold',
          color: ink,
          lineH: tier.itemTitleSize * 0.4 + 0.2,
        });
        if (degRes === null) break;
        rightY = degRes;

        const instLine = [cleanText(edu.institution), cleanText(edu.period)]
          .filter(Boolean)
          .join(' · ');
        const instRes = drawWrapped(instLine, rightX, rightW, rightY, {
          maxLines: 2,
          fontSize: tier.itemSubSize - 0.1,
          color: mutedInk,
          lineH: tier.bodyLineH - 0.1,
        });
        if (instRes === null) break;
        rightY = instRes;

        if (edu.notes?.trim()) {
          const noteRes = drawWrapped(edu.notes, rightX, rightW, rightY, {
            maxLines: 2,
            fontSize: tier.bodySize - 0.2,
            lineH: tier.bodyLineH - 0.15,
          });
          if (noteRes === null) break;
          rightY = noteRes;
        }
        rightY += tier.itemGap * 0.8;
      }
    }
  }

  if (visibleCerts.length > 0) {
    const startY = drawSectionHeading('Certificates', rightX, rightW, rightY);
    if (startY !== null) {
      rightY = startY;
      for (const cert of visibleCerts) {
        if (!canFit(rightY, 6.5)) break;
        const titleRes = drawWrapped(cert.title, rightX, rightW, rightY, {
          maxLines: 2,
          fontSize: tier.itemSubSize,
          style: 'bold',
          color: ink,
          lineH: tier.itemSubSize * 0.42 + 0.15,
        });
        if (titleRes === null) break;
        rightY = titleRes;

        const meta = [cleanText(cert.subtitle), cleanText(cert.date)]
          .filter(Boolean)
          .join(' · ');
        if (meta) {
          const metaRes = drawWrapped(meta, rightX, rightW, rightY, {
            maxLines: 2,
            fontSize: tier.dateSize,
            color: mutedInk,
            lineH: tier.bodyLineH - 0.2,
          });
          if (metaRes === null) break;
          rightY = metaRes;
        }
        rightY += tier.itemGap * 0.65;
      }
    }
  }

  // Vertical column divider matching whichever column is taller (bounded to maxY)
  if (hasLeft && hasRight) {
    const divX = leftX + leftW + gutter / 2;
    const divBottom = Math.min(maxY, Math.max(leftY, rightY) - 1);
    if (divBottom > bodyTop + 4) {
      doc.setDrawColor(ruleColor[0], ruleColor[1], ruleColor[2]);
      doc.setLineWidth(0.22);
      doc.line(divX, bodyTop + 1.5, divX, divBottom);
    }
  }

  // Subtle single-page footer note when content was condensed
  if (enforceHardStop) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(148, 163, 184);
    const footText = trimmed
      ? `One-page summary generated from ${nameText}'s live portfolio`
      : `${nameText} — Curriculum Vitae`;
    doc.text(footText, pageWidth / 2, pageHeight - tier.marginBottom + 1.5, {
      align: 'center',
    });
  }

  if (leftY > maxY || rightY > maxY) {
    fits = false;
  }

  return { fits, trimmed };
}

export function createPortfolioCvPdf(data: PortfolioDatabase): jsPDF {
  let chosenTier: LayoutTier = TIERS[TIERS.length - 1];

  for (const tier of TIERS) {
    const probe = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const result = renderCv(probe, data, tier, false);
    if (result.fits) {
      chosenTier = tier;
      break;
    }
  }

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  renderCv(doc, data, chosenTier, true);
  return doc;
}

export function downloadPortfolioCvPdf(data: PortfolioDatabase): void {
  const doc = createPortfolioCvPdf(data);
  const safeSlug =
    data.profile.name
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'Portfolio';
  doc.save(`${safeSlug}_-_CV.pdf`);
}

let activePrintFrame: HTMLIFrameElement | null = null;
let activePrintBlobUrl: string | null = null;
let activePrintCleanupTimer: number | null = null;

function cleanupPrintFrame(): void {
  if (activePrintCleanupTimer !== null) {
    window.clearTimeout(activePrintCleanupTimer);
    activePrintCleanupTimer = null;
  }
  if (activePrintFrame?.parentNode) {
    activePrintFrame.parentNode.removeChild(activePrintFrame);
  }
  activePrintFrame = null;
  if (activePrintBlobUrl) {
    URL.revokeObjectURL(activePrintBlobUrl);
    activePrintBlobUrl = null;
  }
}

export function printPortfolioCvPdf(data: PortfolioDatabase): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  cleanupPrintFrame();

  const doc = createPortfolioCvPdf(data);
  const blobUrl = URL.createObjectURL(doc.output('blob'));
  activePrintBlobUrl = blobUrl;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.title = 'Print CV';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '1px';
  iframe.style.height = '1px';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';

  iframe.onload = () => {
    window.setTimeout(() => {
      try {
        const win = iframe.contentWindow;
        if (!win) {
          downloadPortfolioCvPdf(data);
          return;
        }
        win.focus();
        win.print();
      } catch {
        downloadPortfolioCvPdf(data);
      }
    }, 150);
  };

  iframe.src = blobUrl;
  activePrintFrame = iframe;
  document.body.appendChild(iframe);

  // Keep the blob URL alive long enough for print preview to read it
  activePrintCleanupTimer = window.setTimeout(cleanupPrintFrame, 120_000);
}
