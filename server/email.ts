import nodemailer from 'nodemailer';
import { type SubmittedInquiry } from '../src/data/portfolioData.ts';

interface EmailSiteMeta {
  name: string;
  url: string;
  ownerEmail?: string;
}

const SIMPLE_EMAIL_RE = /^[^\s@<>"'`,;\r\n]{1,64}@[^\s@<>"'`,;\r\n]{1,189}\.[^\s@<>"'`,;\r\n]{2,}$/;

export function isValidEmailAddress(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 254) return false;
  return SIMPLE_EMAIL_RE.test(trimmed);
}

export function sanitizeHeaderValue(value: string, maxLen = 180): string {
  const cleaned = value
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x1f\x7f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > maxLen ? `${cleaned.slice(0, Math.max(0, maxLen - 3))}...` : cleaned;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeSiteHref(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function parseFromHeader(rawFrom: string): { label?: string; address: string } | null {
  const trimmed = sanitizeHeaderValue(rawFrom, 254);
  if (!trimmed) return null;

  const angleMatch = trimmed.match(/^(.*?)<([^<>]+)>$/);
  if (angleMatch) {
    const address = angleMatch[2].trim();
    if (!isValidEmailAddress(address)) return null;
    const label = angleMatch[1].trim().replace(/^["']|["']$/g, '').trim();
    return label ? { label: sanitizeHeaderValue(label, 80), address } : { address };
  }

  if (isValidEmailAddress(trimmed)) {
    return { address: trimmed };
  }
  return null;
}

function formatFromHeader(parsed: { label?: string; address: string }): string {
  return parsed.label ? `${parsed.label} <${parsed.address}>` : parsed.address;
}

export function buildInquiryEmailContent(inquiry: SubmittedInquiry, site: EmailSiteMeta) {
  const siteName = sanitizeHeaderValue(site.name || 'Portfolio', 80);
  const subject = sanitizeHeaderValue(`[${siteName}] ${inquiry.subject}`, 180);
  const senderName = sanitizeHeaderValue(inquiry.name, 120);
  const senderEmail = sanitizeHeaderValue(inquiry.email, 160);
  const submittedAt = sanitizeHeaderValue(inquiry.submittedAt, 80);
  const safeHref = safeSiteHref(site.url);

  const textLines = [
    `New contact form message on ${siteName}`,
    '',
    `From: ${senderName} <${senderEmail}>`,
    `Subject: ${sanitizeHeaderValue(inquiry.subject, 180)}`,
    `Submitted: ${submittedAt}`,
    '',
    'Message:',
    inquiry.message,
  ];
  if (safeHref) {
    textLines.push('', `Site: ${safeHref}`);
  }
  const text = textLines.join('\n');

  const htmlMessage = escapeHtml(inquiry.message).replace(/\r?\n/g, '<br />');
  const htmlSiteLink = safeHref
    ? `<p style="margin:20px 0 0;font-size:12px;color:#64748b;">Sent from <a href="${escapeHtml(safeHref)}" style="color:#2563eb;text-decoration:none;">${escapeHtml(safeHref)}</a></p>`
    : '';

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:24px;">
      <p style="margin:0 0 4px;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#2563eb;">New Contact Message</p>
      <h1 style="margin:0 0 18px;font-size:18px;line-height:1.35;color:#0f172a;">${escapeHtml(sanitizeHeaderValue(inquiry.subject, 180))}</h1>
      <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:14px;">
        <tr>
          <td style="padding:6px 0;width:88px;color:#64748b;vertical-align:top;">From</td>
          <td style="padding:6px 0;color:#0f172a;font-weight:600;">${escapeHtml(senderName)}</td>
        </tr>
        <tr>
          <td style="padding:6px 0;color:#64748b;vertical-align:top;">Email</td>
          <td style="padding:6px 0;"><a href="mailto:${escapeHtml(senderEmail)}" style="color:#2563eb;text-decoration:none;">${escapeHtml(senderEmail)}</a></td>
        </tr>
        <tr>
          <td style="padding:6px 0;color:#64748b;vertical-align:top;">Submitted</td>
          <td style="padding:6px 0;color:#334155;">${escapeHtml(submittedAt)}</td>
        </tr>
      </table>
      <div style="padding:16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:14px;line-height:1.6;color:#1e293b;">${htmlMessage}</div>
      ${htmlSiteLink}
    </div>
  </body>
</html>`;

  return { subject, text, html, replyTo: isValidEmailAddress(senderEmail) ? senderEmail : undefined };
}

function resolveRecipientEmail(ownerEmail?: string): string | null {
  const envTo = process.env['CONTACT_EMAIL_TO']?.trim();
  if (envTo) {
    const validList = envTo
      .split(',')
      .map((entry) => entry.trim())
      .filter((entry) => isValidEmailAddress(entry));
    if (validList.length > 0) {
      return validList.join(', ');
    }
    return null;
  }
  if (ownerEmail && isValidEmailAddress(ownerEmail)) {
    return ownerEmail.trim();
  }
  return null;
}

async function sendViaResend(params: {
  apiKey: string;
  from: string;
  to: string[];
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
}): Promise<void> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: params.from,
      to: params.to,
      reply_to: params.replyTo,
      subject: params.subject,
      text: params.text,
      html: params.html,
    }),
    signal: AbortSignal.timeout(6000),
  });

  if (!response.ok) {
    console.warn(`[email] resend delivery failed with HTTP ${response.status}`);
  }
}

async function sendViaSmtp(params: {
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  pass?: string;
  from: string;
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
}): Promise<void> {
  const transporter = nodemailer.createTransport({
    host: params.host,
    port: params.port,
    secure: params.secure,
    auth: params.user ? { user: params.user, pass: params.pass || '' } : undefined,
    connectionTimeout: 6000,
    greetingTimeout: 6000,
    socketTimeout: 8000,
  });

  try {
    await transporter.sendMail({
      from: params.from,
      to: params.to,
      replyTo: params.replyTo,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
  } finally {
    transporter.close();
  }
}

export async function sendInquiryEmail(
  inquiry: SubmittedInquiry,
  site: EmailSiteMeta
): Promise<void> {
  const recipient = resolveRecipientEmail(site.ownerEmail);
  if (!recipient) return;

  const content = buildInquiryEmailContent(inquiry, site);

  const resendKey = process.env['RESEND_API_KEY']?.trim();
  const rawFromEnv = process.env['CONTACT_EMAIL_FROM']?.trim();
  const parsedEnvFrom = rawFromEnv ? parseFromHeader(rawFromEnv) : null;

  if (resendKey && parsedEnvFrom) {
    const toList = recipient.split(',').map((entry) => entry.trim()).filter(Boolean);
    await sendViaResend({
      apiKey: resendKey,
      from: formatFromHeader(parsedEnvFrom),
      to: toList,
      replyTo: content.replyTo,
      subject: content.subject,
      text: content.text,
      html: content.html,
    });
    return;
  }

  const smtpHost = process.env['SMTP_HOST']?.trim();
  if (!smtpHost) return;

  const smtpUser = process.env['SMTP_USER']?.trim();
  const smtpPass = process.env['SMTP_PASS'] || '';
  const hasAuthPair = Boolean(smtpUser && smtpPass);
  if (smtpUser && !hasAuthPair) {
    console.warn('[email] smtp skipped: SMTP_PASS is missing for configured SMTP_USER');
    return;
  }

  const parsedSmtpFrom = parsedEnvFrom || (smtpUser ? parseFromHeader(smtpUser) : null);
  if (!parsedSmtpFrom) {
    console.warn('[email] smtp skipped: valid CONTACT_EMAIL_FROM or SMTP_USER is required');
    return;
  }

  const rawPort = Number(process.env['SMTP_PORT']);
  const port = Number.isInteger(rawPort) && rawPort >= 1 && rawPort <= 65535 ? rawPort : 587;
  const secureEnv = process.env['SMTP_SECURE']?.trim().toLowerCase();
  const secure =
    secureEnv === 'true' || secureEnv === '1'
      ? true
      : secureEnv === 'false' || secureEnv === '0'
        ? false
        : port === 465;

  await sendViaSmtp({
    host: smtpHost,
    port,
    secure,
    user: hasAuthPair ? smtpUser : undefined,
    pass: hasAuthPair ? smtpPass : undefined,
    from: formatFromHeader(parsedSmtpFrom),
    to: recipient,
    replyTo: content.replyTo,
    subject: content.subject,
    text: content.text,
    html: content.html,
  });
}
