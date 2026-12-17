import { useState } from 'react';
import { ArrowUpRight, Eye, Lock } from 'lucide-react';
import {
  type ProjectCategory,
  type ProjectItem,
  type SectionCopy,
} from '../data/portfolioData';

interface ProjectsSectionProps {
  projects: ProjectItem[];
  copy: SectionCopy;
  onSelectProject: (project: ProjectItem) => void;
}

const CATEGORIES: ProjectCategory[] = [
  'All',
  'Enterprise & Web',
  'Mobile & QA',
  'Open Source',
  'Automation',
];

function ProjectCardVisual({ project }: { project: ProjectItem }) {
  const [failed, setFailed] = useState(false);

  if (project.imageUrl && !failed) {
    return (
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-zinc-200/80 dark:border-[#323743] amoled:border-zinc-800/80 bg-zinc-100 dark:bg-[#2a2e37] amoled:bg-black">
        <img
          key={project.imageUrl}
          src={project.imageUrl}
          alt={project.imageAlt || project.title}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  const repoDisplay = project.repoUrl
    ? project.repoUrl.replace(/^https?:\/\/(www\.)?github\.com\//, '').replace(/\/+$/, '')
    : project.organization;

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-zinc-200/80 dark:border-[#323743] amoled:border-zinc-800/80 bg-zinc-100 dark:bg-[#2a2e37] amoled:bg-black p-6 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 text-xs font-mono text-zinc-500 dark:text-zinc-400">
        <span className="truncate">{repoDisplay || project.repoName || project.organization}</span>
        <span className="tabular-nums shrink-0">{project.primaryLanguage}</span>
      </div>

      <svg
        aria-hidden="true"
        viewBox="0 0 240 110"
        fill="none"
        className="w-full h-24 text-zinc-300 dark:text-zinc-600 amoled:text-zinc-700 my-auto"
      >
        <rect x="8" y="12" width="224" height="86" rx="8" stroke="currentColor" strokeWidth="1.25" />
        <line x1="24" y1="34" x2="148" y2="34" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="24" y1="52" x2="196" y2="52" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
        <line x1="24" y1="68" x2="170" y2="68" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
        <circle cx="204" cy="34" r="6" stroke="#2563EB" strokeWidth="1.5" />
      </svg>

      <div className="text-xs font-mono text-zinc-600 dark:text-zinc-300 truncate">
        {project.stack.slice(0, 3).join(' · ')}
      </div>
    </div>
  );
}

export default function ProjectsSection({
  projects,
  copy,
  onSelectProject,
}: ProjectsSectionProps) {
  const [activeCategory, setActiveCategory] = useState<ProjectCategory>('All');

  const visibleProjects = projects.filter((project) => !project.hidden);
  const filteredProjects =
    activeCategory === 'All'
      ? visibleProjects
      : visibleProjects.filter((project) => project.category === activeCategory);

  return (
    <section
      id="projects"
      className="py-12 sm:py-20 border-b border-zinc-200 dark:border-[#323743] amoled:border-zinc-800"
    >
      <div className="page-container px-4 sm:px-6 lg:px-8">
        {/* Section Header + Interactive Filters */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 sm:gap-6">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              {copy.projectsKicker}
            </p>
            <h2 className="mt-2 font-display text-2xl sm:text-4xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 headline-balance">
              {copy.projectsHeading}
            </h2>
          </div>

          <div
            role="group"
            aria-label="Filter projects by category"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full sm:flex-wrap rounded-xl bg-zinc-100 dark:bg-[#22252c] amoled:bg-zinc-950 p-1 border border-zinc-200/80 dark:border-[#323743] amoled:border-zinc-800 shrink-0"
          >
            {CATEGORIES.map((category) => {
              const active = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setActiveCategory(category)}
                  className={`min-h-[40px] sm:min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    active
                      ? 'bg-white dark:bg-[#313641] amoled:bg-zinc-900 text-zinc-950 dark:text-zinc-50 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {/* Empty State Guard */}
        {filteredProjects.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-black p-10 text-center">
            <p className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              No visible projects matched this filter.
            </p>
            {activeCategory !== 'All' && (
              <button
                type="button"
                onClick={() => setActiveCategory('All')}
                className="mt-4 inline-flex min-h-[40px] items-center rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 transition-colors cursor-pointer"
              >
                Show All Work
              </button>
            )}
          </div>
        ) : (
          <div className="mt-8 sm:mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 lg:gap-8">
            {filteredProjects.map((project, index) => {
              const isLeadBento = activeCategory === 'All' && index === 0;
              return (
                <article
                  key={project.id}
                  className={`group flex flex-col justify-between rounded-2xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-black p-4 sm:p-6 transition-colors duration-150 hover:border-zinc-300 dark:hover:border-[#424959] amoled:hover:border-zinc-700 ${
                    isLeadBento ? 'md:col-span-2 lg:col-span-2' : ''
                  }`}
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onSelectProject(project)}
                      aria-label={`Inspect ${project.title}`}
                      className="block w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xl"
                    >
                      <ProjectCardVisual project={project} />
                    </button>

                    {/* Clean Unboxed Metadata Line */}
                    <div className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                      <span className="font-medium text-zinc-700 dark:text-zinc-300">
                        {project.organization}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{project.year}</span>
                      <span aria-hidden="true">·</span>
                      <span>{project.primaryLanguage}</span>
                    </div>

                    <h3 className="mt-2 font-display text-xl sm:text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                      <button
                        type="button"
                        onClick={() => onSelectProject(project)}
                        className="text-left hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-sm"
                      >
                        {project.title}
                      </button>
                    </h3>

                    <p className="mt-2.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300 amoled:text-zinc-400">
                      {project.summary}
                    </p>
                  </div>

                  <div className="mt-5 sm:mt-6 pt-4 border-t border-zinc-100 dark:border-[#2e333e] amoled:border-zinc-900 flex flex-wrap items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                      {!project.repoUrl && <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                      <span>{project.visibility}</span>
                    </span>

                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectProject(project)}
                        className="inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Details</span>
                      </button>

                      {project.repoUrl && (
                        <a
                          href={project.repoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                        >
                          <span>GitHub</span>
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
