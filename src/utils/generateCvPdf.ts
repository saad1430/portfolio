import { jsPDF } from 'jspdf';
import { type PortfolioDatabase } from '../data/portfolioData';

export function downloadPortfolioCvPdf(data: PortfolioDatabase): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const marginBottom = 16;
  const contentWidth = pageWidth - marginX * 2;
  let y = 18;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - marginBottom) {
      doc.addPage();
      y = 18;
    }
  };

  const drawDivider = () => {
    doc.setDrawColor(218, 222, 228);
    doc.setLineWidth(0.3);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 5;
  };

  const drawSectionTitle = (title: string) => {
    ensureSpace(14);
    y += 3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(37, 99, 235);
    doc.text(title.toUpperCase(), marginX, y);
    y += 2.5;
    drawDivider();
  };

  const drawWrappedText = (
    text: string,
    opts?: {
      fontSize?: number;
      style?: 'normal' | 'bold' | 'italic';
      color?: [number, number, number];
      indent?: number;
      lineHeight?: number;
      bullet?: string;
    }
  ) => {
    const fontSize = opts?.fontSize ?? 9.5;
    const style = opts?.style ?? 'normal';
    const color = opts?.color ?? [45, 50, 58];
    const indent = opts?.indent ?? 0;
    const lineHeight = opts?.lineHeight ?? 4.6;

    doc.setFont('helvetica', style);
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);

    const maxWidth = contentWidth - indent;
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    lines.forEach((line, index) => {
      ensureSpace(lineHeight + 1);
      if (index === 0 && opts?.bullet) {
        doc.text(opts.bullet, marginX + Math.max(0, indent - 3.5), y);
      }
      doc.text(line, marginX + indent, y);
      y += lineHeight;
    });
  };

  const { profile, sectionVisibility: vis } = data;

  // Header: Name & Role
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(21);
  doc.setTextColor(15, 23, 42);
  doc.text(profile.name, marginX, y);
  y += 6.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(37, 99, 235);
  doc.text(`${profile.role}${profile.location ? ` · ${profile.location}` : ''}`, marginX, y);
  y += 5.5;

  const contactBits = [
    profile.email,
    profile.phone,
    profile.profileUrl ? profile.profileUrl.replace(/^https?:\/\/(www\.)?/, '') : '',
    profile.linkedinUrl ? profile.linkedinUrl.replace(/^https?:\/\/(www\.)?/, '') : '',
  ]
    .map((s) => s.trim())
    .filter(Boolean);

  if (contactBits.length > 0) {
    drawWrappedText(contactBits.join('  |  '), {
      fontSize: 8.8,
      color: [90, 98, 112],
      lineHeight: 4.2,
    });
  }

  y += 2;
  drawDivider();

  // Summary / Bio
  if (profile.bio?.trim()) {
    drawWrappedText(profile.bio.trim(), {
      fontSize: 9.8,
      color: [40, 45, 55],
      lineHeight: 4.8,
    });
    y += 2;
  }

  // Highlights Strip
  const visibleMetrics = vis.heroMetrics ? data.heroMetrics.filter((m) => !m.hidden) : [];
  if (visibleMetrics.length > 0) {
    const summaryLine = visibleMetrics.map((m) => `${m.label}: ${m.value}`).join('   ·   ');
    drawWrappedText(summaryLine, {
      fontSize: 8.8,
      style: 'bold',
      color: [65, 72, 85],
      lineHeight: 4.4,
    });
    y += 2;
  }

  // Experience
  const visibleExp = vis.resume && vis.experience ? data.experience.filter((e) => !e.hidden) : [];
  if (visibleExp.length > 0) {
    drawSectionTitle('Work Experience');
    for (const exp of visibleExp) {
      ensureSpace(18);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      doc.text(exp.role, marginX, y);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(100, 108, 122);
      doc.text(exp.period, pageWidth - marginX, y, { align: 'right' });
      y += 4.6;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(75, 82, 95);
      doc.text(
        `${exp.organization}${exp.location ? ` · ${exp.location}` : ''}`,
        marginX,
        y
      );
      y += 4.8;

      if (exp.summary?.trim()) {
        drawWrappedText(exp.summary.trim(), {
          fontSize: 9.2,
          color: [55, 62, 74],
          lineHeight: 4.4,
        });
      }

      for (const bullet of exp.deliverables) {
        if (!bullet.trim()) continue;
        drawWrappedText(bullet.trim(), {
          fontSize: 9,
          color: [65, 72, 84],
          indent: 4,
          bullet: '-',
          lineHeight: 4.3,
        });
      }
      y += 3;
    }
  }

  // Education
  const visibleEdu = vis.resume && vis.education ? data.education.filter((e) => !e.hidden) : [];
  if (visibleEdu.length > 0) {
    drawSectionTitle('Education');
    for (const edu of visibleEdu) {
      ensureSpace(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.2);
      doc.setTextColor(15, 23, 42);
      doc.text(edu.degree, marginX, y);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(100, 108, 122);
      doc.text(edu.period, pageWidth - marginX, y, { align: 'right' });
      y += 4.5;

      drawWrappedText(edu.institution, {
        fontSize: 9,
        style: 'bold',
        color: [75, 82, 95],
        lineHeight: 4.4,
      });

      if (edu.notes?.trim()) {
        drawWrappedText(edu.notes.trim(), {
          fontSize: 9,
          color: [65, 72, 84],
          lineHeight: 4.3,
        });
      }
      y += 2;
    }
  }

  // Selected Projects
  const visibleProjects = vis.projects ? data.projects.filter((p) => !p.hidden) : [];
  if (visibleProjects.length > 0) {
    drawSectionTitle('Selected Projects');
    for (const proj of visibleProjects.slice(0, 8)) {
      ensureSpace(16);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(proj.title, marginX, y);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(100, 108, 122);
      doc.text(`${proj.year} · ${proj.primaryLanguage}`, pageWidth - marginX, y, { align: 'right' });
      y += 4.5;

      drawWrappedText(proj.summary, {
        fontSize: 9,
        color: [60, 68, 80],
        lineHeight: 4.3,
      });

      if (proj.stack.length > 0) {
        drawWrappedText(`Tech: ${proj.stack.join(', ')}`, {
          fontSize: 8.5,
          color: [95, 103, 118],
          lineHeight: 4,
        });
      }
      y += 2;
    }
  }

  // Technical Skills
  const visibleSkills = vis.resume && vis.skills ? data.skillGroups.filter((s) => !s.hidden) : [];
  if (visibleSkills.length > 0) {
    drawSectionTitle('Technical Skills');
    for (const group of visibleSkills) {
      const visibleItems = group.items.filter((it) => !it.hidden);
      if (visibleItems.length === 0) continue;
      const line = `${group.group}: ${visibleItems
        .map((it) => (it.context ? `${it.name} (${it.context})` : it.name))
        .join(', ')}`;
      drawWrappedText(line, {
        fontSize: 9.2,
        color: [45, 52, 64],
        lineHeight: 4.5,
      });
      y += 1;
    }
    y += 1.5;
  }

  // Certificates
  const visibleCerts =
    vis.resume && vis.certificates ? data.certificates.filter((c) => !c.hidden) : [];
  if (visibleCerts.length > 0) {
    drawSectionTitle('Certificates');
    for (const cert of visibleCerts) {
      ensureSpace(10);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`${cert.title} — ${cert.subtitle}`, marginX, y);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(100, 108, 122);
      doc.text(cert.date, pageWidth - marginX, y, { align: 'right' });
      y += 4.8;
    }
  }

  const safeSlug =
    profile.name
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'Portfolio';
  doc.save(`${safeSlug}_-_CV.pdf`);
}
