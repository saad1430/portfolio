import { ArrowUpRight, SlidersHorizontal } from 'lucide-react';
import { type ProfileSummary, type SectionVisibility } from '../data/portfolioData';

interface FooterProps {
  profile: ProfileSummary;
  visibility: SectionVisibility;
  onOpenAdmin: () => void;
}

export default function Footer({ profile, visibility, onOpenAdmin }: FooterProps) {
  return (
    <footer className="border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#09090b] amoled:bg-black py-8">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
        <p>
          &copy; {new Date().getFullYear()} {profile.name} ({profile.login}) · {profile.location}
        </p>

        <div className="flex flex-wrap items-center gap-5">
          {visibility.projects && (
            <a href="#projects" className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">
              Projects
            </a>
          )}
          {visibility.resume && (
            <a href="#resume" className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">
              Resume
            </a>
          )}
          {visibility.contact && (
            <a href="#contact" className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors">
              Contact
            </a>
          )}
          {profile.linkedinUrl && (
            <a
              href={profile.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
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
              className="inline-flex items-center gap-1 font-medium text-zinc-800 dark:text-zinc-200 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              <span>GitHub</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex items-center gap-1 font-medium text-zinc-700 dark:text-zinc-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Login</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
