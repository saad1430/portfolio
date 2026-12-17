import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Code2, FileText } from 'lucide-react';
import {
  type HeroMetricItem,
  type ProfileSummary,
  type SectionVisibility,
} from '../data/portfolioData';

interface HeroProps {
  profile: ProfileSummary;
  metrics: HeroMetricItem[];
  visibility: SectionVisibility;
  onDownloadCv: () => void;
}

export default function Hero({ profile, metrics, visibility, onDownloadCv }: HeroProps) {
  const [imgError, setImgError] = useState(false);
  const visibleMetrics = metrics.filter((m) => !m.hidden);

  useEffect(() => {
    setImgError(false);
  }, [profile.heroImageUrl]);

  return (
    <section id="hero" className="pt-10 pb-12 sm:pt-14 sm:pb-16 lg:pt-20 lg:pb-20">
      <div className="page-container px-4 sm:px-6 lg:px-8">
        {/* Split-Screen Hero */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left Column: Typographic Hierarchy */}
          <div className="lg:col-span-7 flex flex-col justify-between py-2">
            <div>
              <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400 tracking-normal">
                <span>{profile.location}</span>
                <span aria-hidden="true" className="mx-2 text-zinc-400 dark:text-zinc-500">
                  ·
                </span>
                <span>{profile.role}</span>
              </p>

              <h1 className="mt-4 font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight leading-[1.08] text-zinc-950 dark:text-zinc-50 headline-balance">
                {profile.heroHeadline}
              </h1>

              <p className="mt-6 max-w-2xl text-base sm:text-lg leading-relaxed text-zinc-600 dark:text-zinc-300 amoled:text-zinc-400">
                {profile.bio}
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              {visibility.projects && (
                <a
                  href="#projects"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1a1c20] amoled:focus-visible:ring-offset-black"
                >
                  <span>Explore Work</span>
                  <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
                </a>
              )}

              {visibility.downloadCv && (
                <button
                  type="button"
                  onClick={onDownloadCv}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-zinc-300 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#242830] amoled:bg-black px-5 py-2.5 text-sm font-medium text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-[#2d323d] amoled:hover:bg-zinc-950 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <FileText className="h-4 w-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                  <span>Download CV</span>
                </button>
              )}

              {profile.profileUrl && (
                <a
                  href={profile.profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1 px-2 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
                >
                  <span>GitHub</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          {/* Right Column: Matched-height Visual Frame */}
          <div className="lg:col-span-5">
            <div className="relative h-72 sm:h-96 lg:h-full min-h-[300px] overflow-hidden rounded-2xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-zinc-100 dark:bg-[#22252c] amoled:bg-black">
              {profile.heroImageUrl && !imgError ? (
                <img
                  src={profile.heroImageUrl}
                  alt={
                    profile.heroImageAlt ||
                    `${profile.name} — ${profile.role} workspace`
                  }
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover object-center transition-transform duration-500 hover:scale-[1.02]"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-zinc-100 to-zinc-200 dark:from-[#22252c] dark:to-[#1a1c20] amoled:from-black amoled:to-zinc-950 p-8 text-center">
                  <Code2 className="h-10 w-10 text-blue-600 dark:text-blue-400 mb-3" aria-hidden="true" />
                  <p className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                    {profile.name} · {profile.role}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    {profile.location}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full-Width Key Metrics Strip */}
        {visibility.heroMetrics && visibleMetrics.length > 0 && (
          <div
            className={`mt-12 sm:mt-14 grid grid-cols-2 ${
              visibleMetrics.length >= 4
                ? 'lg:grid-cols-4'
                : visibleMetrics.length === 3
                ? 'lg:grid-cols-3'
                : visibleMetrics.length === 2
                ? 'lg:grid-cols-2'
                : 'lg:grid-cols-1'
            } border-y border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200 dark:divide-[#323743] amoled:divide-zinc-800`}
          >
            {visibleMetrics.map((metric, idx) => (
              <div
                key={metric.id}
                className={`py-5 ${
                  idx % 2 === 0 ? 'pr-4' : 'pl-4'
                } lg:px-6 lg:first:pl-0 lg:last:pr-0`}
              >
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{metric.label}</p>
                <p className="mt-1 font-display text-xl sm:text-2xl font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                  {metric.value}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
