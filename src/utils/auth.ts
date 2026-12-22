export interface OAuthUserSummary {
  provider: 'github' | 'google';
  name: string;
  handle: string;
  email: string;
  avatarUrl?: string;
}

export interface AuthState {
  loading: boolean;
  authenticated: boolean;
  isOwner: boolean;
  user: OAuthUserSummary | null;
  providers: { github: boolean; google: boolean };
}

export interface ContactPrefill {
  name: string;
  email: string;
  nonce: number;
}

export function getDisplayAccountLabel(user: OAuthUserSummary | null | undefined): string {
  if (!user) return 'Login';
  if (user.provider === 'github') {
    return user.handle?.trim() || user.email?.trim() || user.name?.trim() || 'Account';
  }
  return user.email?.trim() || user.handle?.trim() || user.name?.trim() || 'Account';
}
