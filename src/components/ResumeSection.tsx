import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  type CertificateItem,
  type EducationItem,
  type ExperienceItem,
  type SectionCopy,
  type SectionVisibility,
  type SkillGroup,
} from '../data/portfolioData';

interface ResumeSectionProps {
  copy: SectionCopy;
  visibility: SectionVisibility;
  experience: ExperienceItem[];
  education: EducationItem[];
  certificates: CertificateItem[];
  skillGroups: SkillGroup[];
  onDownloadCv: () => void;
  onPrintCv: () => void;
}

type ResumeView = 'all' | 'experience' | 'skills';

export default function ResumeSection({
  copy,
  visibility,
  experience,
  education,
  certificates,
  skillGroups,
  onDownloadCv,
  onPrintCv,
}: ResumeSectionProps) {
  const [view, setView] = useState<ResumeView>('all');

  const visibleExperience = visibility.experience ? experience.filter((e) => !e.hidden) : [];
  const visibleEducation = visibility.education ? education.filter((e) => !e.hidden) : [];
  const visibleSkills = visibility.skills ? skillGroups.filter((s) => !s.hidden) : [];
  const visibleCertificates = visibility.certificates ? certificates.filter((c) => !c.hidden) : [];

  const hasLeftCol = visibleExperience.length > 0 || visibleEducation.length > 0;
  const hasRightCol = visibleSkills.length > 0 || visibleCertificates.length > 0;

  const handlePrint = () => {
    onPrintCv();
  };

  return (
    <section
      id="resume"
      className="py-12 sm:py-20 border-b border-zinc-200 dark:border-[#323743] amoled:border-zinc-800"
    >
      <div className="page-container px-4 sm:px-6 lg:px-8">
        {/* Header & Actions */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 sm:gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              {copy.resumeKicker}
            </p>
            <h2 className="mt-2 font-display text-2xl sm:text-4xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 headline-balance">
              {copy.resumeHeading}
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3 no-print">
            {hasLeftCol && hasRightCol && (
              <div
                role="group"
                aria-label="Filter resume sections"
                className="grid grid-cols-3 sm:inline-flex items-center gap-1 rounded-lg bg-zinc-100 dark:bg-[#22252c] amoled:bg-zinc-900 p-1 border border-zinc-200/80 dark:border-[#323743] amoled:border-zinc-800"
              >
                {[
                  { id: 'all', label: 'Full Resume' },
                  { id: 'experience', label: 'Experience' },
                  { id: 'skills', label: 'Skills & Certs' },
                ].map((tab) => {
                  const active = view === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setView(tab.id as ResumeView)}
                      className={`min-h-[40px] sm:min-h-[36px] rounded-md px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        active
                          ? 'bg-white dark:bg-[#313641] amoled:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-sm'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-2.5">
              {visibility.downloadCv && (
                <button
                  type="button"
                  onClick={onDownloadCv}
                  className="flex-1 sm:flex-initial inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-2 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#242830] amoled:bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#2d323d] amoled:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download CV (PDF)</span>
                </button>
              )}

              <button
                type="button"
                onClick={handlePrint}
                className="flex-1 sm:flex-initial inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-2 rounded-lg bg-zinc-950 dark:bg-zinc-100 px-4 py-2 text-xs font-medium text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Print</span>
              </button>
            </div>
          </div>
        </div>

        {/* Resume Content Grid */}
        <div
          className={`mt-12 grid grid-cols-1 gap-10 lg:gap-12 ${
            view === 'all' && hasLeftCol && hasRightCol ? 'lg:grid-cols-12' : ''
          }`}
        >
          {/* Experience & Education Column */}
          {hasLeftCol && (view === 'all' || view === 'experience') && (
            <div
              className={
                view === 'all' && hasRightCol ? 'lg:col-span-7 space-y-10' : 'space-y-10 max-w-3xl'
              }
            >
              {visibleExperience.length > 0 && (
                <div>
                  <h3 className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-50 pb-4 border-b border-zinc-200 dark:border-[#323743] amoled:border-zinc-800">
                    01. Work Experience
                  </h3>

                  <div className="divide-y divide-zinc-200 dark:divide-[#323743] amoled:divide-zinc-800">
                    {visibleExperience.map((exp) => (
                      <div key={exp.id} className="py-6 first:pt-6 last:pb-0">
                        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                          <h4 className="font-display text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                            {exp.role}
                          </h4>
                          <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400 shrink-0">
                            {exp.period}
                          </span>
                        </div>

                        <p className="mt-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          <span>{exp.organization}</span>
                          <span aria-hidden="true" className="mx-2">
                            ·
                          </span>
                          <span>{exp.location}</span>
                        </p>

                        <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                          {exp.summary}
                        </p>

                        <ul className="mt-4 space-y-2">
                          {exp.deliverables.map((point, idx) => (
                            <li
                              key={`${exp.id}-d-${idx}`}
                              className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300 amoled:text-zinc-400 pl-4 relative before:content-['–'] before:absolute before:left-0 before:text-zinc-400 dark:before:text-zinc-500"
                            >
                              {point}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {visibleEducation.length > 0 && (
                <div>
                  <h3 className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-50 pb-4 border-b border-zinc-200 dark:border-[#323743] amoled:border-zinc-800">
                    02. Education
                  </h3>

                  <div className="divide-y divide-zinc-200 dark:divide-[#323743] amoled:divide-zinc-800">
                    {visibleEducation.map((edu) => (
                      <div key={edu.id} className="py-6 first:pt-6 last:pb-0">
                        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                          <h4 className="font-display text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                            {edu.degree}
                          </h4>
                          <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400 shrink-0">
                            {edu.period}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          {edu.institution}
                        </p>
                        {edu.notes && (
                          <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300 amoled:text-zinc-400">
                            {edu.notes}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Skills & Certificates Column */}
          {hasRightCol && (view === 'all' || view === 'skills') && (
            <div
              className={
                view === 'all' && hasLeftCol
                  ? 'lg:col-span-5 space-y-8'
                  : 'max-w-3xl space-y-8'
              }
            >
              {visibleSkills.length > 0 && (
                <div className="rounded-2xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-black p-5 sm:p-8 space-y-6 sm:space-y-8">
                  <div>
                    <h3 className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-50">
                      03. Technical Skills
                    </h3>
                    <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                      Core languages, frameworks, and quality engineering capabilities.
                    </p>
                  </div>

                  <div className="space-y-6 divide-y divide-zinc-100 dark:divide-[#2e333e] amoled:divide-zinc-900">
                    {visibleSkills.map((group) => (
                      <div key={group.id} className="pt-6 first:pt-0">
                        <h4 className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                          {group.group}
                        </h4>
                        <dl className="mt-3 space-y-3">
                          {group.items
                            .filter((item) => !item.hidden)
                            .map((skill, idx) => (
                              <div
                                key={`${group.id}-s-${idx}`}
                                className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1"
                              >
                                <dt className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                                  {skill.name}
                                </dt>
                                <dd className="text-xs text-zinc-500 dark:text-zinc-400">
                                  {skill.context}
                                </dd>
                              </div>
                            ))}
                        </dl>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {visibleCertificates.length > 0 && (
                <div className="rounded-2xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-black p-5 sm:p-8 space-y-5 sm:space-y-6">
                  <h3 className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-50">
                    04. Certificates
                  </h3>

                  <div className="divide-y divide-zinc-100 dark:divide-[#2e333e] amoled:divide-zinc-900">
                    {visibleCertificates.map((cert) => (
                      <div key={cert.id} className="py-3.5 first:pt-0 last:pb-0">
                        <div className="flex items-baseline justify-between gap-3">
                          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            {cert.title}
                          </p>
                          <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400 shrink-0">
                            {cert.date}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                          {cert.subtitle}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
