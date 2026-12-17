import crypto from 'node:crypto';

export type OAuthProvider = 'github' | 'google';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const GRANT_TTL_MS = 2 * 60 * 1000; // 2 minutes
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_TRACKED_IDS = 5000;

export interface OAuthAdminUser {
  provider: OAuthProvider;
  name: string;
  handle: string;
  email: string;
  avatarUrl?: string;
}

export interface PendingStateEntry {
  nonceHash: string;
  provider: OAuthProvider;
  expiresAt: number;
}

interface SignedStatePayload {
  id: string;
  p: OAuthProvider;
  nh: string;
  exp: number;
}

interface SignedGrantPayload {
  id: string;
  nh: string;
  u: OAuthAdminUser;
  exp: number;
}

interface SignedSessionPayload {
  jti: string;
  u: OAuthAdminUser;
  exp: number;
}

const globalStore = globalThis as typeof globalThis & {
  __oauthUsedStateIds?: Set<string>;
  __oauthUsedGrantIds?: Set<string>;
  __oauthRevokedSessionJtis?: Set<string>;
  __appSessionSecret?: string;
};

const usedStateIds = (globalStore.__oauthUsedStateIds ??= new Set());
const usedGrantIds = (globalStore.__oauthUsedGrantIds ??= new Set());
const revokedSessionJtis = (globalStore.__oauthRevokedSessionJtis ??= new Set());
const SESSION_SIGNING_SECRET = (globalStore.__appSessionSecret ??=
  process.env['SESSION_SECRET']?.trim() || crypto.randomBytes(32).toString('hex'));

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';

function rememberBounded(set: Set<string>, id: string): void {
  if (set.size >= MAX_TRACKED_IDS) {
    const oldest = set.values().next().value;
    if (oldest) set.delete(oldest);
  }
  set.add(id);
}

function signPayload(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySignedPayload<T>(token: string | undefined): T | null {
  if (!token) return null;
  const dotIndex = token.indexOf('.');
  if (dotIndex <= 0 || dotIndex === token.length - 1) return null;
  const encoded = token.slice(0, dotIndex);
  const sig = token.slice(dotIndex + 1);
  if (!encoded || !sig || sig.includes('.')) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

export function getAppUrl(): string {
  const explicit = process.env['APP_URL']?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');

  const vercelProd = process.env['VERCEL_PROJECT_PRODUCTION_URL']?.trim();
  if (vercelProd) {
    return `https://${vercelProd.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  }

  const vercelPreview = process.env['VERCEL_URL']?.trim();
  if (vercelPreview) {
    return `https://${vercelPreview.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  }

  return 'http://localhost:3000';
}

export function getAllowedOrigins(): string[] {
  const origins = new Set<string>([new URL(getAppUrl()).origin]);
  const vercelProd = process.env['VERCEL_PROJECT_PRODUCTION_URL']?.trim();
  if (vercelProd) {
    origins.add(`https://${vercelProd.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`);
  }
  const vercelPreview = process.env['VERCEL_URL']?.trim();
  if (vercelPreview) {
    origins.add(`https://${vercelPreview.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`);
  }
  return Array.from(origins);
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  return getAllowedOrigins().includes(originHeader);
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function verifyNonceHash(nonce: string | undefined, expectedHash: string): boolean {
  if (!nonce) return false;
  const expectedBuf = Buffer.from(expectedHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(nonce), 'utf8');
  return expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function createOAuthState(provider: OAuthProvider): { state: string; nonce: string } {
  const id = crypto.randomBytes(16).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  const state = signPayload({
    id,
    p: provider,
    nh: sha256Hex(nonce),
    exp: Date.now() + STATE_TTL_MS,
  } satisfies SignedStatePayload);
  return { state, nonce };
}

export function takePendingOAuthState(incomingState: string | undefined): PendingStateEntry | null {
  const parsed = verifySignedPayload<SignedStatePayload>(incomingState);
  if (!parsed || typeof parsed.id !== 'string' || typeof parsed.nh !== 'string') return null;
  if (parsed.p !== 'github' && parsed.p !== 'google') return null;
  if (typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) return null;
  if (usedStateIds.has(parsed.id)) return null;

  rememberBounded(usedStateIds, parsed.id);
  return {
    nonceHash: parsed.nh,
    provider: parsed.p,
    expiresAt: parsed.exp,
  };
}

export function createPendingGrant(nonceHash: string, user: OAuthAdminUser): string {
  const id = crypto.randomBytes(16).toString('hex');
  return signPayload({
    id,
    nh: nonceHash,
    u: user,
    exp: Date.now() + GRANT_TTL_MS,
  } satisfies SignedGrantPayload);
}

export function consumePendingGrant(
  grantId: string | undefined,
  nonce: string | undefined
): OAuthAdminUser | null {
  if (!grantId || !nonce) return null;
  const parsed = verifySignedPayload<SignedGrantPayload>(grantId);
  if (!parsed || typeof parsed.id !== 'string' || typeof parsed.nh !== 'string' || !parsed.u) {
    return null;
  }
  if (typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) return null;
  if (usedGrantIds.has(parsed.id)) return null;
  if (!verifyNonceHash(nonce, parsed.nh)) return null;

  rememberBounded(usedGrantIds, parsed.id);
  return parsed.u;
}

export function createAdminSessionToken(user: OAuthAdminUser): string {
  const jti = crypto.randomBytes(16).toString('hex');
  return signPayload({
    jti,
    u: user,
    exp: Date.now() + SESSION_TTL_MS,
  } satisfies SignedSessionPayload);
}

export type SessionTokenVerification =
  | { status: 'valid'; user: OAuthAdminUser }
  | { status: 'invalid' }
  | { status: 'unverified_signature' };

export function verifyAdminSessionToken(token: string | undefined): SessionTokenVerification {
  if (!token) return { status: 'invalid' };
  const dotIndex = token.indexOf('.');
  if (dotIndex <= 0 || dotIndex === token.length - 1) return { status: 'invalid' };
  const encoded = token.slice(0, dotIndex);
  const sig = token.slice(dotIndex + 1);
  if (!encoded || !sig || sig.includes('.')) return { status: 'invalid' };

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { status: 'unverified_signature' };
  }

  let parsed: SignedSessionPayload | null = null;
  try {
    parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedSessionPayload;
  } catch {
    return { status: 'invalid' };
  }

  if (!parsed || typeof parsed.jti !== 'string' || !parsed.u) return { status: 'invalid' };
  if (typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) return { status: 'invalid' };
  if (revokedSessionJtis.has(parsed.jti)) return { status: 'invalid' };
  return { status: 'valid', user: parsed.u };
}

export function getAdminSession(token: string | undefined): OAuthAdminUser | null {
  const result = verifyAdminSessionToken(token);
  return result.status === 'valid' ? result.user : null;
}

export function deleteAdminSession(token: string | undefined): void {
  const parsed = verifySignedPayload<SignedSessionPayload>(token);
  if (parsed?.jti) {
    rememberBounded(revokedSessionJtis, parsed.jti);
  }
}

export type CallbackHtmlPayload =
  | { type: 'OAUTH_AUTH_SUCCESS'; appToken: string }
  | { type: 'OAUTH_COMPLETE_WITH_NONCE'; grantId: string }
  | { type: 'OAUTH_AUTH_ERROR'; error: string };

export function renderOAuthCallbackHtml(
  payload: CallbackHtmlPayload,
  statusText: string
): string {
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const safeText = statusText.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const isSuccess = payload.type !== 'OAUTH_AUTH_ERROR';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>Login Callback</title></head>
  <body style="font-family: system-ui, sans-serif; padding: 24px; color: #18181b;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else if (msg.type === 'OAUTH_AUTH_SUCCESS') {
          window.location.href = '/#login';
        }
      })();
    </script>
    <p>${safeText}</p>
    ${
      !isSuccess || payload.type === 'OAUTH_COMPLETE_WITH_NONCE'
        ? '<p style="font-size:13px;color:#52525b;">If this window did not close automatically, make sure popups and cookies are enabled or open the app directly in a full browser tab.</p>'
        : ''
    }
  </body>
</html>`;
}
