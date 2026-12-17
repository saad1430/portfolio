import crypto from 'node:crypto';

export type OAuthProvider = 'github' | 'google';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const GRANT_TTL_MS = 2 * 60 * 1000; // 2 minutes
const MAX_PENDING_STATES = 1000;
const MAX_PENDING_GRANTS = 500;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_SESSIONS = 5000;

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

interface PendingGrantEntry {
  nonceHash: string;
  user: OAuthAdminUser;
  expiresAt: number;
}

interface SessionEntry {
  user: OAuthAdminUser;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __oauthPendingStates?: Map<string, PendingStateEntry>;
  __oauthPendingGrants?: Map<string, PendingGrantEntry>;
  __oauthSessions?: Map<string, SessionEntry>;
  __appSessionSecret?: string;
};

const pendingStates = (globalStore.__oauthPendingStates ??= new Map());
const pendingGrants = (globalStore.__oauthPendingGrants ??= new Map());
const sessions = (globalStore.__oauthSessions ??= new Map());
const SESSION_SIGNING_SECRET = (globalStore.__appSessionSecret ??=
  process.env['SESSION_SECRET']?.trim() || crypto.randomBytes(32).toString('hex'));

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  return Boolean(originHeader && originHeader === getExpectedOrigin());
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
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    provider,
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function takePendingOAuthState(incomingState: string | undefined): PendingStateEntry | null {
  if (!incomingState) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry) return null;
  pendingStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= Date.now()) return null;
  return entry;
}

export function createPendingGrant(nonceHash: string, user: OAuthAdminUser): string {
  const now = Date.now();
  for (const [key, entry] of pendingGrants.entries()) {
    if (entry.expiresAt <= now) pendingGrants.delete(key);
  }
  while (pendingGrants.size >= MAX_PENDING_GRANTS) {
    const oldestKey = pendingGrants.keys().next().value;
    if (!oldestKey) break;
    pendingGrants.delete(oldestKey);
  }
  const grantId = crypto.randomBytes(32).toString('hex');
  pendingGrants.set(grantId, {
    nonceHash,
    user,
    expiresAt: now + GRANT_TTL_MS,
  });
  return grantId;
}

export function consumePendingGrant(
  grantId: string | undefined,
  nonce: string | undefined
): OAuthAdminUser | null {
  if (!grantId || !nonce) return null;
  const entry = pendingGrants.get(grantId);
  if (!entry) return null;
  pendingGrants.delete(grantId); // Single-use
  if (entry.expiresAt <= Date.now()) return null;
  if (!verifyNonceHash(nonce, entry.nonceHash)) return null;
  return entry.user;
}

export function saveAdminSession(sessionId: string, user: OAuthAdminUser): void {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  sessions.set(sessionId, { user, expiresAt: now + SESSION_TTL_MS });
}

export function getAdminSession(sessionId: string | undefined): OAuthAdminUser | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry.user;
}

export function deleteAdminSession(sessionId: string | undefined): void {
  if (sessionId) sessions.delete(sessionId);
}

export function signAppToken(sessionId: string): string {
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(sessionId)
    .digest('base64url');
  return `${sessionId}.${sig}`;
}

export function verifyAppToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [sessionId, sig] = parts;
  if (!sessionId || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(sessionId)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  return sessionId;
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
