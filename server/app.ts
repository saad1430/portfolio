import crypto from 'node:crypto';
import cookieParser from 'cookie-parser';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import {
  DEFAULT_PORTFOLIO_DATA,
  normalizePortfolioData,
  type PortfolioDatabase,
  type SubmittedInquiry,
} from '../src/data/portfolioData.ts';
import {
  createInquiry,
  deleteAuthSession,
  getStorageEngine,
  listInquiries,
  readAuthSession,
  readPortfolio,
  readUploadedAsset,
  removeInquiry,
  saveAuthSession,
  saveUploadedAsset,
  writePortfolio,
} from './db.ts';
import {
  injectPortfolioMeta,
  readBuiltHtmlTemplate,
  resolveRequestOrigin,
} from './metaHtml.ts';
import { getAppVersionInfo } from './appMeta.ts';
import { buildLlmTxt, buildRobotsTxt, buildSitemapXml } from './seoFiles.ts';
import { sendInquiryEmail } from './email.ts';
import { sendInquiryWebhooks } from './webhooks.ts';
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  STATE_COOKIE_NAME,
  consumePendingGrant,
  createAdminSessionToken,
  createOAuthState,
  createPendingGrant,
  deleteAdminSession,
  getRedirectUri,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  sha256Hex,
  takePendingOAuthState,
  verifyAdminSessionToken,
  verifyNonceHash,
  type OAuthAdminUser,
  type OAuthProvider,
} from './oauthHelpers.ts';

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

function isSafeUrl(url: unknown, allowRelative = false): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:' ||
      parsed.protocol === 'tel:'
    );
  } catch {
    return false;
  }
}

function getRequestSessionTokens(req: Request): string[] {
  const tokens: string[] = [];
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (cookieToken) {
    tokens.push(cookieToken);
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice('Bearer '.length).trim();
    if (bearerToken && bearerToken !== cookieToken) {
      tokens.push(bearerToken);
    }
  }
  return tokens;
}

async function getAuthenticatedUser(req: Request): Promise<OAuthAdminUser | null> {
  for (const token of getRequestSessionTokens(req)) {
    const verification = verifyAdminSessionToken(token);
    if (verification.status === 'valid') {
      return verification.user;
    }
    if (verification.status === 'unverified_signature') {
      const persistedUser = await readAuthSession(sha256Hex(token));
      if (persistedUser) {
        return persistedUser;
      }
    }
  }
  return null;
}

async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (req.method !== 'GET' && !isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Login required.' });
      return;
    }
    const owner = await isAuthorizedOwner(user);
    if (!owner) {
      res.status(403).json({ error: 'Only the portfolio owner can perform this action.' });
      return;
    }
    next();
  } catch (err) {
    next(err);
  }
}

function parseCsvEnv(envKey: string): string[] {
  const raw = process.env[envKey];
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

function getAuthSetupStatus() {
  const ownerGithub = parseCsvEnv('ADMIN_GITHUB_LOGIN').length > 0;
  const ownerGoogle = parseCsvEnv('ADMIN_GOOGLE_EMAIL').length > 0;
  const githubOAuth = Boolean(
    process.env['GITHUB_CLIENT_ID']?.trim() && process.env['GITHUB_CLIENT_SECRET']?.trim()
  );
  const googleOAuth = Boolean(
    process.env['GOOGLE_CLIENT_ID']?.trim() && process.env['GOOGLE_CLIENT_SECRET']?.trim()
  );
  return {
    ownerGithub,
    ownerGoogle,
    hasOwner: ownerGithub || ownerGoogle,
    githubOAuth,
    googleOAuth,
    hasAnyOAuth: githubOAuth || googleOAuth,
  };
}

async function isAuthorizedOwner(user: OAuthAdminUser): Promise<boolean> {
  const envLogins = parseCsvEnv('ADMIN_GITHUB_LOGIN');
  const envEmails = parseCsvEnv('ADMIN_GOOGLE_EMAIL');

  if (envLogins.length === 0 && envEmails.length === 0) {
    return false;
  }

  if (user.provider === 'github') {
    if (envLogins.length > 0 && envLogins.includes(user.handle.toLowerCase())) {
      return true;
    }
    return Boolean(user.email && envEmails.length > 0 && envEmails.includes(user.email.toLowerCase()));
  }

  return Boolean(user.email && envEmails.length > 0 && envEmails.includes(user.email.toLowerCase()));
}

function detectImageType(buffer: Buffer): { ext: string; mime: string } | null {
  if (buffer.length < 12) return null;
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function validatePortfolioPayload(body: unknown): PortfolioDatabase | null {
  if (!body || typeof body !== 'object') return null;
  const candidate = body as PortfolioDatabase;

  if (!candidate.profile || typeof candidate.profile !== 'object') return null;
  if (
    typeof candidate.profile.name !== 'string' ||
    !candidate.profile.name.trim() ||
    candidate.profile.name.length > 120
  ) {
    return null;
  }

  const p = candidate.profile;
  if (
    !isSafeUrl(p.profileUrl) ||
    !isSafeUrl(p.linkedinUrl) ||
    (p.portfolioRepoUrl && !isSafeUrl(p.portfolioRepoUrl)) ||
    (p.cvPdfUrl && !isSafeUrl(p.cvPdfUrl, true)) ||
    !isSafeUrl(p.heroImageUrl, true)
  ) {
    return null;
  }

  if (candidate.supportLinks && typeof candidate.supportLinks === 'object') {
    if (
      (candidate.supportLinks.patreonUrl && !isSafeUrl(candidate.supportLinks.patreonUrl)) ||
      (candidate.supportLinks.kofiUrl && !isSafeUrl(candidate.supportLinks.kofiUrl))
    ) {
      return null;
    }
  }

  if (
    !Array.isArray(candidate.projects) ||
    !Array.isArray(candidate.experience) ||
    !Array.isArray(candidate.education) ||
    !Array.isArray(candidate.certificates) ||
    !Array.isArray(candidate.skillGroups) ||
    !Array.isArray(candidate.contactChannels)
  ) {
    return null;
  }

  if (candidate.projects.length > 60) return null;
  for (const proj of candidate.projects) {
    if (!proj || typeof proj.title !== 'string' || !proj.title.trim()) return null;
    if (proj.repoUrl && !isSafeUrl(proj.repoUrl)) return null;
    if (proj.imageUrl && !isSafeUrl(proj.imageUrl, true)) return null;
  }

  for (const ch of candidate.contactChannels) {
    if (!ch || typeof ch.label !== 'string' || !isSafeUrl(ch.href)) return null;
  }

  return normalizePortfolioData(candidate);
}

async function exchangeGitHubCode(code: string, redirectUri: string): Promise<OAuthAdminUser> {
  const clientId = process.env['GITHUB_CLIENT_ID'] || '';
  const clientSecret = process.env['GITHUB_CLIENT_SECRET'] || '';

  const tokenResp = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
    }),
  });

  const tokenData = (await tokenResp.json()) as { access_token?: string; error?: string };
  if (!tokenResp.ok || !tokenData.access_token) {
    throw new Error(tokenData.error || 'GitHub token exchange failed.');
  }

  const userResp = await fetch('https://api.github.com/user', {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${tokenData.access_token}`,
      'User-Agent': 'saad-portfolio-oauth',
    },
  });
  if (!userResp.ok) {
    throw new Error('Unable to fetch GitHub profile.');
  }
  const ghUser = (await userResp.json()) as {
    login?: string;
    name?: string | null;
    email?: string | null;
    avatar_url?: string;
  };
  if (!ghUser.login) {
    throw new Error('GitHub user profile missing username.');
  }

  let primaryEmail = ghUser.email || '';
  if (!primaryEmail) {
    const emailResp = await fetch('https://api.github.com/user/emails', {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${tokenData.access_token}`,
        'User-Agent': 'saad-portfolio-oauth',
      },
    });
    if (emailResp.ok) {
      const emails = (await emailResp.json()) as {
        email: string;
        primary: boolean;
        verified: boolean;
      }[];
      const verifiedPrimary =
        emails.find((e) => e.primary && e.verified) || emails.find((e) => e.verified);
      if (verifiedPrimary) primaryEmail = verifiedPrimary.email;
    }
  }

  return {
    provider: 'github',
    name: ghUser.name || ghUser.login,
    handle: ghUser.login,
    email: primaryEmail,
    avatarUrl: ghUser.avatar_url,
  };
}

async function exchangeGoogleCode(code: string, redirectUri: string): Promise<OAuthAdminUser> {
  const clientId = process.env['GOOGLE_CLIENT_ID'] || '';
  const clientSecret = process.env['GOOGLE_CLIENT_SECRET'] || '';

  const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
    }),
  });

  const tokenData = (await tokenResp.json()) as { access_token?: string; error?: string };
  if (!tokenResp.ok || !tokenData.access_token) {
    throw new Error(tokenData.error || 'Google token exchange failed.');
  }

  const profileResp = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
    },
  });
  if (!profileResp.ok) {
    throw new Error('Unable to fetch Google profile.');
  }
  const profile = (await profileResp.json()) as {
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };
  if (!profile.email || !profile.email_verified) {
    throw new Error('Google account email is not verified.');
  }

  return {
    provider: 'google',
    name: profile.name || profile.email,
    handle: profile.email.split('@')[0],
    email: profile.email,
    avatarUrl: profile.picture,
  };
}

export function createApiApp(): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(cookieParser());
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req, res) => {
    const meta = getAppVersionInfo();
    res.json({ ok: true, engine: getStorageEngine(), version: meta.version, commit: meta.commit });
  });

  app.get('/api/portfolio', async (_req, res) => {
    try {
      const portfolio = await readPortfolio();
      res.json({ portfolio, engine: getStorageEngine() });
    } catch (error) {
      console.error('Failed to read portfolio:', error);
      res.status(500).json({ error: 'Unable to load portfolio content.' });
    }
  });

  app.get('/robots.txt', async (req, res) => {
    try {
      const portfolio = await readPortfolio().catch(() => DEFAULT_PORTFOLIO_DATA);
      const body = buildRobotsTxt(portfolio, resolveRequestOrigin(req));
      res
        .status(200)
        .setHeader('Content-Type', 'text/plain; charset=utf-8')
        .setHeader('Cache-Control', 'public, max-age=300, s-maxage=300')
        .send(body);
    } catch (error) {
      console.error('Failed to generate robots.txt:', error);
      res.status(500).type('text/plain').send('User-agent: *\nAllow: /\n');
    }
  });

  app.get(['/llm.txt', '/llms.txt'], async (req, res) => {
    try {
      const portfolio = await readPortfolio().catch(() => DEFAULT_PORTFOLIO_DATA);
      const body = buildLlmTxt(portfolio, resolveRequestOrigin(req), false);
      res
        .status(200)
        .setHeader('Content-Type', 'text/plain; charset=utf-8')
        .setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
        .send(body);
    } catch (error) {
      console.error('Failed to generate llm.txt:', error);
      res.status(500).type('text/plain').send('# Portfolio context unavailable\n');
    }
  });

  app.get('/llms-full.txt', async (req, res) => {
    try {
      const portfolio = await readPortfolio().catch(() => DEFAULT_PORTFOLIO_DATA);
      const body = buildLlmTxt(portfolio, resolveRequestOrigin(req), true);
      res
        .status(200)
        .setHeader('Content-Type', 'text/plain; charset=utf-8')
        .setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
        .send(body);
    } catch (error) {
      console.error('Failed to generate llms-full.txt:', error);
      res.status(500).type('text/plain').send('# Portfolio context unavailable\n');
    }
  });

  app.get('/sitemap.xml', async (req, res) => {
    try {
      const portfolio = await readPortfolio().catch(() => DEFAULT_PORTFOLIO_DATA);
      const xml = buildSitemapXml(resolveRequestOrigin(req), portfolio.updatedAt);
      res
        .status(200)
        .setHeader('Content-Type', 'application/xml; charset=utf-8')
        .setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
        .send(xml);
    } catch (error) {
      console.error('Failed to generate sitemap.xml:', error);
      res.status(500).end();
    }
  });

  app.get('/api/auth/status', async (req, res) => {
    try {
      const user = await getAuthenticatedUser(req);
      const isOwner = user ? await isAuthorizedOwner(user) : false;
      const setup = getAuthSetupStatus();
      const meta = getAppVersionInfo();
      res.json({
        authenticated: Boolean(user),
        isOwner,
        user,
        providers: {
          github: setup.githubOAuth,
          google: setup.googleOAuth,
        },
        setup,
        version: meta.version,
        commit: meta.commit,
        callbackUrl: getRedirectUri('/auth/callback'),
        engine: getStorageEngine(),
      });
    } catch (error) {
      console.error('Failed to check auth status:', error);
      res.status(500).json({ error: 'Unable to check authentication status.' });
    }
  });

  app.get('/api/auth/url', (req, res) => {
    const rawProvider = typeof req.query['provider'] === 'string' ? req.query['provider'] : '';
    const provider: OAuthProvider | null =
      rawProvider === 'github' || rawProvider === 'google' ? rawProvider : null;

    if (!provider) {
      res.status(400).json({ error: 'Specify provider=github or provider=google.' });
      return;
    }

    const setup = getAuthSetupStatus();
    if (!setup.hasOwner) {
      res.status(400).json({
        error:
          'Configure ADMIN_GITHUB_LOGIN or ADMIN_GOOGLE_EMAIL in environment variables before enabling login.',
      });
      return;
    }

    const redirectUri = getRedirectUri('/auth/callback');

    if (provider === 'github') {
      const clientId = process.env['GITHUB_CLIENT_ID'];
      const clientSecret = process.env['GITHUB_CLIENT_SECRET'];
      if (!clientId || !clientSecret) {
        res.status(400).json({
          error:
            'GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET are not configured in environment variables.',
        });
        return;
      }

      const { state, nonce } = createOAuthState('github');
      res.cookie(STATE_COOKIE_NAME, nonce, {
        ...STATE_COOKIE_BASE,
        maxAge: 10 * 60 * 1000,
      });

      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'read:user user:email',
        state,
      });
      res.json({
        url: `https://github.com/login/oauth/authorize?${params.toString()}`,
        clientNonce: nonce,
      });
      return;
    }

    const googleClientId = process.env['GOOGLE_CLIENT_ID'];
    const googleClientSecret = process.env['GOOGLE_CLIENT_SECRET'];
    if (!googleClientId || !googleClientSecret) {
      res.status(400).json({
        error:
          'GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are not configured in environment variables.',
      });
      return;
    }

    const { state, nonce } = createOAuthState('google');
    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_BASE,
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: googleClientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      prompt: 'select_account',
      state,
    });
    res.json({
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
      clientNonce: nonce,
    });
  });

  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const errorDesc =
      typeof req.query['error_description'] === 'string'
        ? req.query['error_description']
        : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const stateNonceCookie = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

    res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

    if (error || !code) {
      const msg = errorDesc || error || 'Missing authorization code.';
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml({ type: 'OAUTH_AUTH_ERROR', error: msg }, msg));
      return;
    }

    const pendingEntry = takePendingOAuthState(state);
    if (!pendingEntry) {
      const msg = 'Invalid or expired OAuth state. Please click Login and try again.';
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml({ type: 'OAUTH_AUTH_ERROR', error: msg }, msg));
      return;
    }

    if (stateNonceCookie && !verifyNonceHash(stateNonceCookie, pendingEntry.nonceHash)) {
      const msg = 'OAuth state verification mismatch.';
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml({ type: 'OAUTH_AUTH_ERROR', error: msg }, msg));
      return;
    }

    try {
      const redirectUri = getRedirectUri('/auth/callback');
      const oauthUser =
        pendingEntry.provider === 'github'
          ? await exchangeGitHubCode(code, redirectUri)
          : await exchangeGoogleCode(code, redirectUri);

      if (stateNonceCookie) {
        const sessionToken = createAdminSessionToken(oauthUser);
        await saveAuthSession(sha256Hex(sessionToken), oauthUser, Date.now() + SESSION_TTL_MS);
        res.cookie(SESSION_COOKIE_NAME, sessionToken, {
          ...BASE_COOKIE_OPTIONS,
          maxAge: SESSION_TTL_MS,
        });
        res
          .type('html')
          .send(
            renderOAuthCallbackHtml(
              { type: 'OAUTH_AUTH_SUCCESS', appToken: sessionToken },
              'Authentication successful. This window will close automatically.'
            )
          );
        return;
      }

      const grantId = createPendingGrant(pendingEntry.nonceHash, oauthUser);
      res
        .type('html')
        .send(
          renderOAuthCallbackHtml(
            { type: 'OAUTH_COMPLETE_WITH_NONCE', grantId },
            'Completing authentication with your app window...'
          )
        );
    } catch (err) {
      console.error('OAuth callback error:', err);
      const msg = err instanceof Error ? err.message : 'Authentication exchange failed.';
      res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml({ type: 'OAUTH_AUTH_ERROR', error: msg }, msg));
    }
  });

  app.post('/api/auth/complete', async (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin.' });
      return;
    }

    const grantId = typeof req.body?.grantId === 'string' ? req.body.grantId : '';
    const nonce = typeof req.body?.nonce === 'string' ? req.body.nonce : '';
    const user = consumePendingGrant(grantId, nonce);
    if (!user) {
      res.status(401).json({ error: 'Invalid or expired OAuth verification.' });
      return;
    }

    const sessionToken = createAdminSessionToken(user);
    const isOwner = await isAuthorizedOwner(user);
    await saveAuthSession(sha256Hex(sessionToken), user, Date.now() + SESSION_TTL_MS);
    res.cookie(SESSION_COOKIE_NAME, sessionToken, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: SESSION_TTL_MS,
    });
    res.json({ authenticated: true, isOwner, user, appToken: sessionToken });
  });

  app.post('/api/auth/logout', async (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin.' });
      return;
    }
    for (const token of getRequestSessionTokens(req)) {
      deleteAdminSession(token);
      await deleteAuthSession(sha256Hex(token)).catch(() => {});
    }
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    res.json({ ok: true });
  });

  app.post('/api/uploads', requireAdmin, async (req, res) => {
    try {
      const contentBase64 =
        typeof req.body?.contentBase64 === 'string' ? req.body.contentBase64 : '';
      if (!contentBase64) {
        res.status(400).json({ error: 'Image file payload is required.' });
        return;
      }
      const cleanBase64 = contentBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (buffer.length === 0 || buffer.length > 3 * 1024 * 1024) {
        res.status(400).json({ error: 'Image must be between 1 byte and 3 MB.' });
        return;
      }

      const detected = detectImageType(buffer);
      if (!detected) {
        res.status(400).json({ error: 'Unsupported format. Upload a PNG, JPEG, or WebP image.' });
        return;
      }

      const filename = `${crypto.randomUUID()}.${detected.ext}`;
      await saveUploadedAsset(filename, detected.mime, buffer);
      res.status(201).json({ url: `/uploads/${filename}` });
    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({ error: 'Unable to save uploaded image.' });
    }
  });

  app.get('/uploads/:filename', async (req, res) => {
    const filename = String(req.params.filename || '');
    if (!/^[0-9a-f-]{36}\.(png|jpg|webp)$/.test(filename)) {
      res.status(404).end();
      return;
    }
    try {
      const asset = await readUploadedAsset(filename);
      if (!asset) {
        res.status(404).end();
        return;
      }
      res.setHeader('Content-Type', asset.mime);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(asset.buffer);
    } catch {
      res.status(404).end();
    }
  });

  app.put('/api/portfolio', requireAdmin, async (req, res) => {
    try {
      const valid = validatePortfolioPayload(req.body?.portfolio ?? req.body);
      if (!valid) {
        res.status(400).json({ error: 'Invalid portfolio data payload.' });
        return;
      }
      const saved = await writePortfolio(valid);
      res.json({ portfolio: saved });
    } catch (error) {
      console.error('Failed to save portfolio:', error);
      res.status(500).json({ error: 'Unable to save portfolio changes.' });
    }
  });

  app.post('/api/portfolio/reset', requireAdmin, async (_req, res) => {
    try {
      const saved = await writePortfolio(DEFAULT_PORTFOLIO_DATA);
      res.json({ portfolio: saved });
    } catch (error) {
      console.error('Failed to reset portfolio:', error);
      res.status(500).json({ error: 'Unable to reset portfolio data.' });
    }
  });

  app.post('/api/inquiries', async (req, res) => {
    try {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
      const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
      const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

      if (name.length < 2 || name.length > 120) {
        res.status(400).json({ error: 'Please provide your name (2–120 characters).' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
      if (!subject || subject.length > 160) {
        res.status(400).json({ error: 'Subject is required.' });
        return;
      }
      if (message.length < 10 || message.length > 4000) {
        res.status(400).json({ error: 'Message must be between 10 and 4000 characters.' });
        return;
      }

      const inquiry: SubmittedInquiry = {
        id: crypto.randomUUID(),
        name,
        email,
        subject,
        message,
        submittedAt: new Date().toLocaleString([], {
          dateStyle: 'medium',
          timeStyle: 'short',
        }),
      };

      const saved = await createInquiry(inquiry);
      const portfolio = await readPortfolio().catch(() => DEFAULT_PORTFOLIO_DATA);
      const siteMeta = {
        name: portfolio.profile.name || 'Portfolio',
        url: resolveRequestOrigin(req),
        ownerEmail: portfolio.profile.email || undefined,
      };
      const notifications = await Promise.allSettled([
        sendInquiryWebhooks(saved, { name: siteMeta.name, url: siteMeta.url }),
        sendInquiryEmail(saved, siteMeta),
      ]);
      const labels = ['webhook', 'email'] as const;
      notifications.forEach((result, idx) => {
        if (result.status === 'rejected') {
          console.warn(
            `[${labels[idx]}] dispatch skipped:`,
            result.reason instanceof Error ? result.reason.name : 'Error'
          );
        }
      });
      res.status(201).json({ inquiry: saved });
    } catch (error) {
      console.error('Failed to save inquiry:', error);
      res.status(500).json({ error: 'Unable to submit message.' });
    }
  });

  app.get('/api/inquiries', requireAdmin, async (_req, res) => {
    try {
      const inquiries = await listInquiries();
      res.json({ inquiries });
    } catch (error) {
      console.error('Failed to list inquiries:', error);
      res.status(500).json({ error: 'Unable to load inquiries.' });
    }
  });

  app.delete('/api/inquiries/:id', requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || '').trim();
      if (!id) {
        res.status(400).json({ error: 'Invalid inquiry identifier.' });
        return;
      }
      await removeInquiry(id);
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to delete inquiry:', error);
      res.status(500).json({ error: 'Unable to delete inquiry.' });
    }
  });

  app.delete('/api/inquiries', requireAdmin, async (_req, res) => {
    try {
      await removeInquiry('all');
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to clear inquiries:', error);
      res.status(500).json({ error: 'Unable to clear inquiries.' });
    }
  });

  return app;
}

export function attachProductionHtmlHandler(app: Express): void {
  app.get(/.*/, async (req, res) => {
    if (
      req.path.startsWith('/api/') ||
      req.path.startsWith('/auth/') ||
      req.path.startsWith('/uploads/') ||
      /\.[a-zA-Z0-9]{1,8}$/.test(req.path)
    ) {
      res.status(404).end();
      return;
    }

    try {
      const [template, portfolio] = await Promise.all([
        readBuiltHtmlTemplate(),
        readPortfolio().catch(() => DEFAULT_PORTFOLIO_DATA),
      ]);
      const html = injectPortfolioMeta(template, portfolio, resolveRequestOrigin(req));
      res
        .status(200)
        .setHeader('Content-Type', 'text/html; charset=utf-8')
        .setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
        .send(html);
    } catch (error) {
      console.error('Failed to render portfolio HTML:', error);
      res.status(500).send('Unable to load portfolio.');
    }
  });
}
