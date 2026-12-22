import { ArrowUpRight, SlidersHorizontal, User } from 'lucide-react';
import {
  type ProfileSummary,
  type SectionVisibility,
  type SupportLinksSettings,
} from '../data/portfolioData';
import { getDisplayAccountLabel, type OAuthUserSummary } from '../utils/auth';

interface FooterProps {
  profile: ProfileSummary;
  supportLinks: SupportLinksSettings;
  visibility: SectionVisibility;
  authUser: OAuthUserSummary | null;
  onOpenAdmin: () => void;
}

export default function Footer({
  profile,
  supportLinks,
  visibility,
  authUser,
  onOpenAdmin,
}: FooterProps) {
  const accountLabel = getDisplayAccountLabel(authUser);
  const showSupportInFooter =
    supportLinks.placement === 'footer' || supportLinks.placement === 'both';
  const safePatreonUrl =
    showSupportInFooter && /^https?:\/\//i.test(supportLinks.patreonUrl.trim())
      ? supportLinks.patreonUrl.trim()
      : '';
  const safeKofiUrl =
    showSupportInFooter && /^https?:\/\//i.test(supportLinks.kofiUrl.trim())
      ? supportLinks.kofiUrl.trim()
      : '';

  return (
    <footer className="border-t border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#1a1c20] amoled:bg-black py-8">
      <div className="page-container px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
        <div className="space-y-1">
          <p>
            &copy; {new Date().getFullYear()} {profile.name} ({profile.login}) · {profile.location}
          </p>
          <p className="text-[11px] text-zinc-500/90 dark:text-zinc-400/90">
            Template designed by{' '}
            <a
              href="https://github.com/saad1430/portfolio"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-zinc-700 dark:text-zinc-300 hover:text-blue-600 dark:hover:text-blue-400 underline-offset-4 hover:underline"
            >
              Muhammad Saad (saad1430)
            </a>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {visibility.projects && (
            <a href="#projects" className="inline-flex min-h-[36px] items-center hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">
              Projects
            </a>
          )}
          {visibility.resume && (
            <a href="#resume" className="inline-flex min-h-[36px] items-center hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">
              Resume
            </a>
          )}
          {visibility.contact && (
            <a href="#contact" className="inline-flex min-h-[36px] items-center hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">
              Contact
            </a>
          )}
          {profile.linkedinUrl && (
            <a
              href={profile.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              <span>LinkedIn</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
          {profile.profileUrl && (
            <a
              href={profile.profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1 font-medium text-zinc-800 dark:text-zinc-200 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              <span>GitHub</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
          {safePatreonUrl && (
            <a
              href={safePatreonUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              <span>Patreon</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
          {safeKofiUrl && (
            <a
              href={safeKofiUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              <span>Ko-fi</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
          <button
            type="button"
            onClick={onOpenAdmin}
            title={authUser ? `Signed in as ${accountLabel}` : 'Login'}
            className="inline-flex min-h-[36px] max-w-[200px] items-center gap-1.5 font-medium text-zinc-700 dark:text-zinc-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
          >
            {authUser ? (
              <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{accountLabel}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
