import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, Contrast, Menu, Monitor, Moon, Sun, X } from 'lucide-react';
import {
  type SectionVisibility,
  type SupportLinksSettings,
  type ThemePreference,
} from '../data/portfolioData';

interface NavbarProps {
  brandName: string;
  githubUrl: string;
  supportLinks: SupportLinksSettings;
  visibility: SectionVisibility;
  theme: ThemePreference;
  onSelectTheme: (theme: ThemePreference) => void;
}

const THEME_OPTIONS: {
  id: ThemePreference;
  label: string;
  Icon: typeof Monitor;
  iconClass: string;
}[] = [
  { id: 'system', label: 'System', Icon: Monitor, iconClass: 'text-zinc-600 dark:text-zinc-300' },
  { id: 'light', label: 'Light', Icon: Sun, iconClass: 'text-amber-500' },
  { id: 'dark', label: 'Dark', Icon: Moon, iconClass: 'text-blue-500 dark:text-blue-400' },
  { id: 'amoled', label: 'AMOLED', Icon: Contrast, iconClass: 'text-zinc-950 dark:text-zinc-100' },
];

export default function Navbar({
  brandName,
  githubUrl,
  supportLinks,
  visibility,
  theme,
  onSelectTheme,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement | null>(null);

  const showSupportInNav =
    supportLinks.placement === 'navbar' || supportLinks.placement === 'both';
  const safePatreonUrl =
    showSupportInNav && /^https?:\/\//i.test(supportLinks.patreonUrl.trim())
      ? supportLinks.patreonUrl.trim()
      : '';
  const safeKofiUrl =
    showSupportInNav && /^https?:\/\//i.test(supportLinks.kofiUrl.trim())
      ? supportLinks.kofiUrl.trim()
      : '';

  const navLinks = [
    visibility.projects ? { label: 'Projects', href: '#projects', external: false } : null,
    visibility.resume ? { label: 'Resume', href: '#resume', external: false } : null,
    visibility.contact ? { label: 'Contact', href: '#contact', external: false } : null,
    githubUrl ? { label: 'GitHub', href: githubUrl, external: true } : null,
    safePatreonUrl ? { label: 'Patreon', href: safePatreonUrl, external: true } : null,
    safeKofiUrl ? { label: 'Ko-fi', href: safeKofiUrl, external: true } : null,
  ].filter(Boolean) as { label: string; href: string; external: boolean }[];

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setMobileOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!themeMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(event.target as Node)) {
        setThemeMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setThemeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [themeMenuOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  const currentThemeOption =
    THEME_OPTIONS.find((item) => item.id === theme) || THEME_OPTIONS[0];
  const ActiveIcon = currentThemeOption.Icon;

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/50 dark:border-[#323743]/70 amoled:border-zinc-800/60 bg-zinc-50/75 dark:bg-[#1a1c20]/80 amoled:bg-black/75 backdrop-blur-xl">
      <div className="page-container flex h-16 items-center justify-between gap-4 md:gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#top"
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 whitespace-nowrap truncate min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-sm"
        >
          {brandName}
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600 dark:text-zinc-300"
        >
          {navLinks.map((item) => (
            <a
              key={item.label}
              href={item.href}
              target={item.external ? '_blank' : undefined}
              rel={item.external ? 'noopener noreferrer' : undefined}
              className="whitespace-nowrap shrink-0 py-1 hover:text-zinc-950 dark:hover:text-white transition-colors duration-150 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-sm"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Icon-only Theme Dropdown + Mobile Drawer Trigger */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative" ref={themeMenuRef}>
            <button
              type="button"
              onClick={() => setThemeMenuOpen((prev) => !prev)}
              aria-label={`Theme: ${currentThemeOption.label}. Open theme menu`}
              aria-haspopup="menu"
              aria-expanded={themeMenuOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200/80 dark:border-[#363b47] amoled:border-zinc-800/80 bg-white/70 dark:bg-[#242830]/80 amoled:bg-zinc-950/80 text-zinc-900 dark:text-zinc-100 hover:bg-white dark:hover:bg-[#2c313b] amoled:hover:bg-zinc-900 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <ActiveIcon className={`h-4 w-4 ${currentThemeOption.iconClass}`} aria-hidden="true" />
            </button>

            {themeMenuOpen && (
              <div
                role="menu"
                aria-label="Theme selector"
                className="absolute right-0 mt-2 w-44 rounded-xl border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white/95 dark:bg-[#22252c]/95 amoled:bg-black/95 backdrop-blur-xl p-1.5 shadow-xl"
              >
                {THEME_OPTIONS.map((opt) => {
                  const Icon = opt.Icon;
                  const active = theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => {
                        onSelectTheme(opt.id);
                        setThemeMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                          : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-[#2d323d] amoled:hover:bg-zinc-900'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className={`h-4 w-4 ${opt.iconClass}`} aria-hidden="true" />
                        <span>{opt.label}</span>
                      </span>
                      {active && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex md:hidden min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-zinc-200/80 dark:border-[#363b47] amoled:border-zinc-800/80 bg-white/70 dark:bg-[#242830]/80 amoled:bg-zinc-950/80 text-zinc-900 dark:text-zinc-100 hover:bg-white dark:hover:bg-[#2c313b] amoled:hover:bg-zinc-900 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-zinc-200/60 dark:border-[#323743]/70 amoled:border-zinc-800/60 bg-zinc-50/95 dark:bg-[#1a1c20]/95 amoled:bg-black/95 backdrop-blur-xl px-4 py-3"
        >
          <div className="flex flex-col divide-y divide-zinc-200/60 dark:divide-[#2e333e]/80 amoled:divide-zinc-900">
            {navLinks.map((item) => (
              <a
                key={item.label}
                href={item.href}
                target={item.external ? '_blank' : undefined}
                rel={item.external ? 'noopener noreferrer' : undefined}
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[48px] items-center justify-between px-2 py-2.5 text-base font-medium text-zinc-800 dark:text-zinc-200 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
              >
                <span>{item.label}</span>
                {item.external && (
                  <ArrowUpRight className="h-4 w-4 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
                )}
              </a>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
