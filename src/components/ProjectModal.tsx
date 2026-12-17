import { useEffect } from 'react';
import { X, ArrowUpRight, Check, Lock } from 'lucide-react';
import { ProjectItem } from '../data/portfolioData';

interface ProjectModalProps {
  project: ProjectItem | null;
  onClose: () => void;
}

export default function ProjectModal({ project, onClose }: ProjectModalProps) {
  useEffect(() => {
    if (!project) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [project, onClose]);

  if (!project) return null;

  const repoDisplay = project.repoUrl
    ? project.repoUrl.replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '')
    : project.organization;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-zinc-950/75 backdrop-blur-sm p-2 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-black text-zinc-950 dark:text-zinc-100 shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Media Header */}
        {project.imageUrl ? (
          <div className="relative aspect-[16/9] w-full bg-zinc-100 dark:bg-[#2a2e37] amoled:bg-zinc-900 border-b border-zinc-200 dark:border-[#323743] amoled:border-zinc-800">
            <img
              src={project.imageUrl}
              alt={project.imageAlt || project.title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/25 pointer-events-none" />
          </div>
        ) : (
          <div className="relative min-h-[144px] sm:h-44 w-full border-b border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-zinc-100 dark:bg-[#2a2e37] amoled:bg-zinc-900 flex items-center justify-between gap-4 px-5 py-6 sm:px-8 pr-16">
            <div className="min-w-0">
              <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {repoDisplay || project.repoName || project.organization}
              </p>
              <p className="mt-1 font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                {project.title}
              </p>
            </div>
            <svg
              aria-hidden="true"
              className="hidden sm:block h-24 w-24 text-zinc-300 dark:text-zinc-600 amoled:text-zinc-700 shrink-0"
              viewBox="0 0 100 100"
              fill="none"
            >
              <rect x="8" y="8" width="84" height="84" rx="12" stroke="currentColor" strokeWidth="1.5" />
              <path d="M24 36H76M24 52H62M24 68H48" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </div>
        )}

        {/* High-Contrast Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close project details"
          className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-950/85 text-white hover:bg-zinc-900 border border-white/15 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        {/* Modal Body */}
        <div className="p-5 sm:p-8 space-y-5 sm:space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <span>{project.category}</span>
              <span aria-hidden="true">·</span>
              <span>{project.organization}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{project.year}</span>
              <span aria-hidden="true">·</span>
              <span>{project.primaryLanguage}</span>
            </div>

            <h3 id="project-modal-title" className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {project.title}
            </h3>

            <p className="mt-3 text-sm sm:text-base leading-relaxed text-zinc-600 dark:text-zinc-300">
              {project.description}
            </p>
          </div>

          <div className="border-t border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 pt-5">
            <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Key Outcomes &amp; Architecture
            </h4>
            <ul className="mt-3 space-y-2.5">
              {project.highlights.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-zinc-600 dark:text-zinc-300">
                  <Check className="h-4 w-4 mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 pt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              <span className="font-medium text-zinc-800 dark:text-zinc-200">Technologies: </span>
              <span>{project.stack.join(' · ')}</span>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {project.repoUrl ? (
                <a
                  href={project.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <span>View on GitHub</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : (
                <span className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#2a2e37] amoled:bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-300 whitespace-nowrap shrink-0">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{project.visibility}</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
