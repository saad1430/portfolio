import crypto from 'node:crypto';
import net from 'node:net';
import { type SubmittedInquiry } from '../src/data/portfolioData.ts';

type WebhookProvider = 'discord' | 'slack' | 'custom';

interface WebhookSiteMeta {
  name: string;
  url: string;
}

const DISCORD_HOSTS = new Set([
  'discord.com',
  'discordapp.com',
  'ptb.discord.com',
  'canary.discord.com',
]);

function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!lower) return true;
  if (
    lower === 'localhost' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return true;
  }

  const ipType = net.isIP(lower);
  if (ipType === 4) {
    const parts = lower.split('.').map((n) => Number(n));
    const [a, b] = parts;
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    ) {
      return true;
    }
    return true; // Reject raw IPv4 literals for outbound webhooks
  }
  if (ipType === 6) {
    return true; // Reject raw IPv6 literals for outbound webhooks
  }

  return false;
}

export function isSafeWebhookUrl(rawUrl: string | undefined, provider: WebhookProvider): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;
  if (isPrivateOrBlockedHost(parsed.hostname)) return null;

  const host = parsed.hostname.toLowerCase();
  if (provider === 'discord') {
    if (!DISCORD_HOSTS.has(host) || !parsed.pathname.startsWith('/api/webhooks/')) {
      return null;
    }
  } else if (provider === 'slack') {
    if (host !== 'hooks.slack.com' || !parsed.pathname.startsWith('/services/')) {
      return null;
    }
  }

  return parsed.toString();
}

function escapeSlackMrkdwn(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function truncate(value: string, maxLen: number): string {
  if (value.length <= maxLen) return value;
  return `${value.slice(0, Math.max(0, maxLen - 3))}...`;
}

async function postJsonWebhook(
  provider: WebhookProvider,
  url: string,
  body: string,
  extraHeaders?: Record<string, string>
): Promise<void> {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(extraHeaders || {}),
    },
    body,
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    console.warn(`[webhook] ${provider} delivery failed with HTTP ${response.status}`);
  }
}

export async function sendInquiryWebhooks(
  inquiry: SubmittedInquiry,
  site: WebhookSiteMeta
): Promise<void> {
  const tasks: Promise<void>[] = [];

  const discordUrl = isSafeWebhookUrl(process.env['DISCORD_WEBHOOK_URL'], 'discord');
  if (discordUrl) {
    const payload = JSON.stringify({
      allowed_mentions: { parse: [] },
      embeds: [
        {
          title: `New Contact Message — ${truncate(inquiry.subject, 180)}`,
          color: 0x2563eb,
          fields: [
            { name: 'From', value: truncate(inquiry.name, 120), inline: true },
            { name: 'Email', value: truncate(inquiry.email, 160), inline: true },
            { name: 'Subject', value: truncate(inquiry.subject, 180), inline: false },
            { name: 'Message', value: truncate(inquiry.message, 1024), inline: false },
          ],
          footer: {
            text: `${truncate(site.name, 80)} · ${inquiry.submittedAt}`,
          },
          timestamp: new Date().toISOString(),
        },
      ],
    });
    tasks.push(postJsonWebhook('discord', discordUrl, payload));
  }

  const slackUrl = isSafeWebhookUrl(process.env['SLACK_WEBHOOK_URL'], 'slack');
  if (slackUrl) {
    const safeName = escapeSlackMrkdwn(truncate(inquiry.name, 120));
    const safeEmail = escapeSlackMrkdwn(truncate(inquiry.email, 160));
    const safeSubject = escapeSlackMrkdwn(truncate(inquiry.subject, 180));
    const safeMessage = escapeSlackMrkdwn(truncate(inquiry.message, 2500));
    const safeSiteName = escapeSlackMrkdwn(truncate(site.name, 80));

    const payload = JSON.stringify({
      text: `New contact message on ${safeSiteName}: ${safeSubject} (from ${safeName} <${safeEmail}>)`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: truncate(`New Contact Message: ${inquiry.subject}`, 150),
            emoji: false,
          },
        },
        {
          type: 'section',
          fields: [
            { type: 'mrkdwn', text: `*From:*\n${safeName}` },
            { type: 'mrkdwn', text: `*Email:*\n${safeEmail}` },
          ],
        },
        {
          type: 'section',
          text: { type: 'mrkdwn', text: `*Message:*\n${safeMessage}` },
        },
        {
          type: 'context',
          elements: [
            { type: 'mrkdwn', text: `${safeSiteName} · ${escapeSlackMrkdwn(inquiry.submittedAt)}` },
          ],
        },
      ],
    });
    tasks.push(postJsonWebhook('slack', slackUrl, payload));
  }

  const customUrl = isSafeWebhookUrl(process.env['CUSTOM_WEBHOOK_URL'], 'custom');
  if (customUrl) {
    const payload = JSON.stringify({
      event: 'contact_inquiry',
      inquiry: {
        id: inquiry.id,
        name: inquiry.name,
        email: inquiry.email,
        subject: inquiry.subject,
        message: inquiry.message,
        submittedAt: inquiry.submittedAt,
      },
      site: {
        name: site.name,
        url: site.url,
      },
      sentAt: new Date().toISOString(),
    });
    const extraHeaders: Record<string, string> = {};
    const secret = process.env['CUSTOM_WEBHOOK_SECRET']?.trim();
    if (secret) {
      const signature = crypto.createHmac('sha256', secret).update(payload).digest('hex');
      extraHeaders['X-Webhook-Signature'] = `sha256=${signature}`;
    }
    tasks.push(postJsonWebhook('custom', customUrl, payload, extraHeaders));
  }

  if (tasks.length === 0) return;

  const results = await Promise.allSettled(tasks);
  for (const result of results) {
    if (result.status === 'rejected') {
      const errName = result.reason instanceof Error ? result.reason.name : 'Error';
      console.warn(`[webhook] delivery error: ${errName}`);
    }
  }
}
