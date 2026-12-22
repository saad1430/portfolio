export type ProjectCategory =
  | 'All'
  | 'Enterprise & Web'
  | 'Mobile & QA'
  | 'Open Source'
  | 'Automation';

export type ProjectVisibility =
  | 'Enterprise · Private'
  | 'Freelance · Private'
  | 'Academic'
  | 'Open Source · Public';

export interface ProjectItem {
  id: string;
  title: string;
  organization: string;
  category: Exclude<ProjectCategory, 'All'>;
  visibility: ProjectVisibility;
  year: string;
  summary: string;
  description: string;
  stack: string[];
  highlights: string[];
  repoName?: string;
  repoUrl?: string;
  imageUrl?: string;
  imageAlt?: string;
  primaryLanguage: string;
  hidden?: boolean;
}

export interface HeroMetricItem {
  id: string;
  label: string;
  value: string;
  hidden?: boolean;
}

export interface SectionVisibility {
  heroMetrics: boolean;
  projects: boolean;
  resume: boolean;
  experience: boolean;
  education: boolean;
  skills: boolean;
  certificates: boolean;
  contact: boolean;
  contactForm: boolean;
  downloadCv: boolean;
}

export interface SectionCopy {
  projectsKicker: string;
  projectsHeading: string;
  resumeKicker: string;
  resumeHeading: string;
  contactKicker: string;
  contactHeading: string;
  contactIntro: string;
}

export type ThemePreference = 'system' | 'light' | 'dark' | 'amoled';

export type LayoutMode = 'boxed' | 'wide';
export type WideMaxWidthUnit = '%' | 'px';

export interface LayoutSettings {
  mode: LayoutMode;
  wideMaxWidthValue: number;
  wideMaxWidthUnit: WideMaxWidthUnit;
}

export interface SeoSettings {
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  aiSummary: string;
  allowAiCrawlers: boolean;
}

export type SupportLinksPlacement = 'navbar' | 'footer' | 'both';

export interface SupportLinksSettings {
  patreonUrl: string;
  kofiUrl: string;
  placement: SupportLinksPlacement;
}

export interface ProfileSummary {
  name: string;
  shortName: string;
  role: string;
  login: string;
  email: string;
  phone: string;
  location: string;
  heroHeadline: string;
  bio: string;
  heroImageUrl: string;
  heroImageAlt: string;
  profileUrl: string;
  linkedinUrl: string;
  portfolioRepoUrl?: string;
  cvPdfUrl?: string;
}

export interface ExperienceItem {
  id: string;
  role: string;
  organization: string;
  location: string;
  period: string;
  summary: string;
  deliverables: string[];
  hidden?: boolean;
}

export interface EducationItem {
  id: string;
  degree: string;
  institution: string;
  period: string;
  notes?: string;
  hidden?: boolean;
}

export interface CertificateItem {
  id: string;
  title: string;
  subtitle: string;
  date: string;
  hidden?: boolean;
}

export interface SkillGroup {
  id: string;
  group: string;
  items: { name: string; context: string; hidden?: boolean }[];
  hidden?: boolean;
}

export interface ContactChannel {
  id: string;
  label: string;
  handle: string;
  href: string;
  external: boolean;
  hidden?: boolean;
}

export interface PortfolioDatabase {
  profile: ProfileSummary;
  layoutSettings: LayoutSettings;
  seo: SeoSettings;
  supportLinks: SupportLinksSettings;
  heroMetrics: HeroMetricItem[];
  sectionVisibility: SectionVisibility;
  sectionCopy: SectionCopy;
  projects: ProjectItem[];
  experience: ExperienceItem[];
  education: EducationItem[];
  certificates: CertificateItem[];
  skillGroups: SkillGroup[];
  contactChannels: ContactChannel[];
  updatedAt?: string;
}

export interface SubmittedInquiry {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  submittedAt: string;
}

export const PORTFOLIO_STORAGE_KEY = 'portfolio_cms_v1';
export const INQUIRIES_STORAGE_KEY = 'portfolio_inquiries';

export const DEFAULT_LAYOUT_SETTINGS: LayoutSettings = {
  mode: 'boxed',
  wideMaxWidthValue: 95,
  wideMaxWidthUnit: '%',
};

export const DEFAULT_SEO_SETTINGS: SeoSettings = {
  metaTitle: '',
  metaDescription: '',
  keywords: [],
  aiSummary: '',
  allowAiCrawlers: true,
};

export const DEFAULT_SUPPORT_LINKS: SupportLinksSettings = {
  patreonUrl: '',
  kofiUrl: '',
  placement: 'footer',
};

export const PROFILE_DATA: ProfileSummary = {
  name: 'Alex Morgan',
  shortName: 'Alex Morgan',
  role: 'Software Developer',
  login: 'alexmorgan',
  email: 'alex@example.com',
  phone: '+1 (555) 014-2090',
  location: 'San Francisco, CA',
  heroHeadline: 'Engineering reliable web platforms and developer tools.',
  bio: "I'm Alex Morgan — a Software Developer focused on full-stack business applications, relational and document databases, mobile quality engineering, and workflow automation.",
  heroImageUrl: '/src/assets/images/hero_developer_studio_1797484251218.jpg',
  heroImageAlt: 'Software developer workspace with dual monitors and minimal desk setup',
  profileUrl: 'https://github.com/example',
  linkedinUrl: 'https://www.linkedin.com/in/example/',
};

export const DEFAULT_HERO_METRICS: HeroMetricItem[] = [
  { id: 'm-role', label: 'Current Role', value: 'Full-Stack Dev · Acme' },
  { id: 'm-stack', label: 'Core Stack', value: 'TypeScript · SQL · Python' },
  { id: 'm-mobile', label: 'Mobile & QA', value: 'Flutter · Automated QA' },
  { id: 'm-edu', label: 'Education', value: 'B.S. Computer Science' },
];

export const DEFAULT_SECTION_VISIBILITY: SectionVisibility = {
  heroMetrics: true,
  projects: true,
  resume: true,
  experience: true,
  education: true,
  skills: true,
  certificates: true,
  contact: true,
  contactForm: true,
  downloadCv: true,
};

export const DEFAULT_SECTION_COPY: SectionCopy = {
  projectsKicker: 'Selected Work & Open Source',
  projectsHeading: 'Production systems, private architectures, and public releases.',
  resumeKicker: 'Curriculum Vitae',
  resumeHeading: 'Experience, education, certifications, and technical stack.',
  contactKicker: 'Get in Touch',
  contactHeading: "Let's build something dependable together.",
  contactIntro:
    'Open to software engineering roles, full-stack web platforms, mobile QA initiatives, and developer automation projects.',
};

export const PROJECTS_LIST: ProjectItem[] = [
  {
    id: 'operations-inventory-hub',
    title: 'Operations & Inventory Hub',
    organization: 'Acme Systems',
    category: 'Enterprise & Web',
    visibility: 'Enterprise · Private',
    year: '2023 — Present',
    summary:
      'Full-stack enterprise web application simplifying stock tracking, invoicing, and role-based financial reporting across warehouses.',
    description:
      'Engineered to streamline daily distributor and warehouse operations. Combines responsive UI workflows with secure role-based authentication, structured ledger tracking, and exportable audit reporting.',
    stack: ['TypeScript', 'Node.js', 'PostgreSQL', 'Tailwind CSS', 'Reporting'],
    highlights: [
      'Centralized stock movement and financial balance tracking across accounts',
      'Built responsive, keyboard-friendly views designed for daily operational speed',
      'Implemented role-based permissions and structured relational schemas',
    ],
    imageUrl: '/src/assets/images/project_crud_angular_1797484252341.jpg',
    imageAlt: 'Clean enterprise web dashboard workspace representing the Operations Hub',
    primaryLanguage: 'TypeScript / SQL',
  },
  {
    id: 'dispatch-gatepass-portal',
    title: 'Dispatch & Access Portal',
    organization: 'Acme Systems',
    category: 'Enterprise & Web',
    visibility: 'Enterprise · Private',
    year: '2023 — Present',
    summary:
      'Automated dispatch clearance, checkpoint verification, and audit logging platform built to modernize facility logistics.',
    description:
      'Replaced manual paper tracking with a unified web portal featuring granular staff permissions, instant checkpoint validation, and exportable compliance reports.',
    stack: ['React', 'Express', 'MySQL', 'Auth Middleware', 'REST APIs'],
    highlights: [
      'Automated end-to-end clearance generation, approval, and verification',
      'Delivered live operational summaries for logistics oversight',
      'Enforced strict input validation and audit trails on every state transition',
    ],
    primaryLanguage: 'TypeScript / MySQL',
  },
  {
    id: 'mobile-qa-companion',
    title: 'Mobile QA & Telemetry Suite',
    organization: 'Northstar Apps',
    category: 'Mobile & QA',
    visibility: 'Enterprise · Private',
    year: '2022 — 2023',
    summary:
      'Cross-platform Flutter suite built to streamline regression testing, device diagnostics, and release readiness across Android devices.',
    description:
      'Directed mobile QA tooling architecture and automated end-to-end verification workflows built on a unified database backend to guarantee stability across field devices.',
    stack: ['Flutter', 'Android', 'Automated QA', 'Unified DB'],
    highlights: [
      'Led mobile architecture and implementation of field QA companion tools',
      'Validated data consistency across offline-first sync workflows',
      'Executed regression test matrices, debugging, and frame-time profiling',
    ],
    imageUrl: '/src/assets/images/project_mean_backend_1797484252122.jpg',
    imageAlt: 'Structured data nodes and server hardware representing mobile QA telemetry',
    primaryLanguage: 'Flutter / Dart',
  },
  {
    id: 'repo-sync-cli',
    title: 'repo-sync-cli',
    organization: 'Open Source · example/repo-sync-cli',
    category: 'Open Source',
    visibility: 'Open Source · Public',
    year: 'Public Release',
    summary:
      'Open-source CLI utility providing reliable Git repository mirroring and scheduled synchronization across remote hosts.',
    description:
      'A focused, zero-dependency open-source tool built to automate keeping Git repositories mirrored and synchronized cleanly across multiple remotes.',
    stack: ['Git', 'Shell', 'CLI Workflow', 'CI / CD'],
    highlights: [
      'Clean repository mirroring pipeline between upstream and backup remotes',
      'Designed for predictable, repeatable synchronization without manual steps',
      'Documented with straightforward configuration flags for headless runners',
    ],
    repoName: 'repo-sync-cli',
    repoUrl: 'https://github.com/example/repo-sync-cli',
    primaryLanguage: 'Shell / Git',
  },
  {
    id: 'browser-enhancer-scripts',
    title: 'Browser Productivity Userscripts',
    organization: 'Open Source · example/userscripts',
    category: 'Open Source',
    visibility: 'Open Source · Public',
    year: 'Public Release',
    summary:
      'Lightweight JavaScript userscripts adding keyboard shortcuts, quick metadata cards, and clean navigation overlays across web tools.',
    description:
      'A maintained collection of browser userscripts that streamline repetitive research workflows with contextual overlays and keyboard-first shortcuts.',
    stack: ['JavaScript', 'DOM APIs', 'Userscripts', 'Accessibility'],
    highlights: [
      'Injects non-intrusive metadata panels directly into supported search pages',
      'Supports instant keyboard navigation with zero external extension bloat',
      'Runs cleanly in standard userscript managers across desktop browsers',
    ],
    repoName: 'userscripts',
    repoUrl: 'https://github.com/example/userscripts',
    primaryLanguage: 'JavaScript',
  },
  {
    id: 'community-automation-bots',
    title: 'Community Automation Bots',
    organization: 'Freelance',
    category: 'Automation',
    visibility: 'Freelance · Private',
    year: '2020 — Present',
    summary:
      'Custom Python webhook services, automated moderation pipelines, and tailored community architectures built for independent teams.',
    description:
      'Freelance engineering delivering event-driven Python bots, permission hierarchies, automated moderation rulesets, and scheduled digest notifications.',
    stack: ['Python', 'REST Webhooks', 'Automation', 'Role Architecture'],
    highlights: [
      'Built event-driven Python workers for onboarding and utility commands',
      'Architected structured role hierarchies and permission guardrails',
      'Implemented automated moderation rulesets for active communities',
    ],
    primaryLanguage: 'Python',
  },
  {
    id: 'hospitality-booking-capstone',
    title: 'Property & Booking System',
    organization: 'State University (Capstone Project)',
    category: 'Enterprise & Web',
    visibility: 'Academic',
    year: '2018 — 2022',
    summary:
      'Comprehensive room reservation, availability inventory, and guest billing system engineered as a full-stack university capstone.',
    description:
      'Completed as the B.S. Computer Science capstone project, handling check-in/out lifecycles, live availability calendars, and itemized invoice generation.',
    stack: ['C#', 'ASP.NET', 'SQL Server', 'MVC'],
    highlights: [
      'End-to-end reservation, occupancy tracking, and automated invoicing module',
      'Normalized relational database schema backing guest history and reports',
      'Delivered with full documentation and automated unit test coverage',
    ],
    primaryLanguage: 'C# / ASP.NET',
  },
];

export const EXPERIENCE_LIST: ExperienceItem[] = [
  {
    id: 'acme-fullstack',
    role: 'Full-Stack Software Developer',
    organization: 'Acme Systems',
    location: 'San Francisco, CA',
    period: 'Aug 2022 — Present',
    summary:
      'Building business-critical internal web applications, database schemas, and automated reporting pipelines.',
    deliverables: [
      'Engineered the Operations & Inventory Hub and Dispatch Portal with responsive interfaces and exportable reporting.',
      'Designed normalized SQL schemas, query optimizations, and secure session/OAuth authentication flows.',
      'Collaborated across engineering and QA teams following SDLC, code review, and CI/CD best practices.',
    ],
  },
  {
    id: 'northstar-qa',
    role: 'Mobile QA & Automation Lead',
    organization: 'Northstar Apps',
    location: 'Remote',
    period: 'June 2020 — July 2022',
    summary:
      'Directed Flutter QA companion tooling and Python workflow automation scripts for multi-platform app releases.',
    deliverables: [
      'Led development of internal Flutter diagnostic utilities for validating unified database sync.',
      'Built Python automation scripts reducing manual pre-release smoke test time across builds.',
      'Maintained issue triage pipelines and cross-device regression checklists.',
    ],
  },
  {
    id: 'university-capstone',
    role: 'Capstone Engineer — Property & Booking System',
    organization: 'State University',
    location: 'Campus',
    period: '2018 — 2022',
    summary:
      'Designed and built a full-stack reservation, availability, and billing system for the B.S. Computer Science capstone.',
    deliverables: [
      'Implemented room availability search, reservation workflows, guest records, and invoice PDF exports.',
    ],
  },
];

export const EDUCATION_LIST: EducationItem[] = [
  {
    id: 'bscs-state',
    degree: 'Bachelor of Science in Computer Science',
    institution: 'State University',
    period: '2018 — 2022',
    notes: 'Capstone Project: Property & Booking Management System using relational databases and MVC architecture.',
  },
  {
    id: 'hs-stem',
    degree: 'Associate / Pre-Engineering Studies in Computer Science',
    institution: 'Metro Technical College',
    period: '2016 — 2018',
  },
];

export const CERTIFICATES_LIST: CertificateItem[] = [
  {
    id: 'cert-cloud-arch',
    title: 'Cloud & Serverless Architecture',
    subtitle: 'Distributed web deployment and API security workshop',
    date: '2025',
  },
  {
    id: 'cert-net-routing',
    title: 'Networking & Switching Essentials',
    subtitle: 'Core TCP/IP routing and network fundamentals',
    date: '2021',
  },
  {
    id: 'cert-sql-perf',
    title: 'Relational Database Performance',
    subtitle: 'Indexing, schema normalization, and query tuning',
    date: '2020',
  },
];

export const SKILL_GROUPS: SkillGroup[] = [
  {
    id: 'skill-backend',
    group: 'Backend & Databases',
    items: [
      { name: 'Node.js & TypeScript', context: 'REST APIs, Auth, Server Rendering' },
      { name: 'MySQL & MongoDB', context: 'Schema Design, Query Optimization' },
      { name: 'PHP / Laravel & .NET', context: 'Enterprise Business Platforms' },
    ],
  },
  {
    id: 'skill-frontend',
    group: 'Frontend, Mobile & Scripting',
    items: [
      { name: 'React & Tailwind CSS', context: 'Accessible Design Systems' },
      { name: 'Python', context: 'Automation Pipelines & CLI Tools' },
      { name: 'Flutter & JavaScript', context: 'Android QA Tools & Browser Scripts' },
    ],
  },
  {
    id: 'skill-quality',
    group: 'Quality & Engineering Practices',
    items: [
      { name: 'SQA & Debugging', context: 'Web & Mobile Reliability Testing' },
      { name: 'Git & CI/CD', context: 'Version Control, Serverless Deploys' },
      { name: 'Networking & Security', context: 'OAuth 2.0, Input Validation' },
    ],
  },
];

export const CONTACT_CHANNELS: ContactChannel[] = [
  {
    id: 'ch-email',
    label: 'Email',
    handle: 'alex@example.com',
    href: 'mailto:alex@example.com',
    external: false,
  },
  {
    id: 'ch-phone',
    label: 'Phone',
    handle: '+1 (555) 014-2090',
    href: 'tel:+15550142090',
    external: false,
  },
  {
    id: 'ch-github',
    label: 'GitHub',
    handle: 'github.com/example',
    href: 'https://github.com/example',
    external: true,
  },
  {
    id: 'ch-linkedin',
    label: 'LinkedIn',
    handle: 'linkedin.com/in/example',
    href: 'https://www.linkedin.com/in/example/',
    external: true,
  },
];

export const DEFAULT_PORTFOLIO_DATA: PortfolioDatabase = {
  profile: PROFILE_DATA,
  layoutSettings: DEFAULT_LAYOUT_SETTINGS,
  seo: DEFAULT_SEO_SETTINGS,
  supportLinks: DEFAULT_SUPPORT_LINKS,
  heroMetrics: DEFAULT_HERO_METRICS,
  sectionVisibility: DEFAULT_SECTION_VISIBILITY,
  sectionCopy: DEFAULT_SECTION_COPY,
  projects: PROJECTS_LIST,
  experience: EXPERIENCE_LIST,
  education: EDUCATION_LIST,
  certificates: CERTIFICATES_LIST,
  skillGroups: SKILL_GROUPS,
  contactChannels: CONTACT_CHANNELS,
};

export function normalizeLayoutSettings(
  raw: Partial<LayoutSettings> | null | undefined
): LayoutSettings {
  const mode: LayoutMode = raw?.mode === 'wide' ? 'wide' : 'boxed';
  const wideMaxWidthUnit: WideMaxWidthUnit = raw?.wideMaxWidthUnit === 'px' ? 'px' : '%';
  const rawVal = Number(raw?.wideMaxWidthValue);

  let wideMaxWidthValue: number;
  if (wideMaxWidthUnit === 'px') {
    const fallbackPx = 1600;
    const candidate = Number.isFinite(rawVal) ? Math.round(rawVal) : fallbackPx;
    wideMaxWidthValue = Math.min(3840, Math.max(960, candidate));
  } else {
    const fallbackPct = 95;
    const candidate = Number.isFinite(rawVal) ? Math.round(rawVal) : fallbackPct;
    wideMaxWidthValue = Math.min(100, Math.max(50, candidate));
  }

  return { mode, wideMaxWidthValue, wideMaxWidthUnit };
}

export function normalizeSeoSettings(
  raw: Partial<SeoSettings> | null | undefined
): SeoSettings {
  const keywords = Array.isArray(raw?.keywords)
    ? raw.keywords
        .map((k) => (typeof k === 'string' ? k.trim() : ''))
        .filter(Boolean)
        .slice(0, 30)
    : [];

  return {
    metaTitle: typeof raw?.metaTitle === 'string' ? raw.metaTitle.trim().slice(0, 120) : '',
    metaDescription:
      typeof raw?.metaDescription === 'string' ? raw.metaDescription.trim().slice(0, 320) : '',
    keywords,
    aiSummary: typeof raw?.aiSummary === 'string' ? raw.aiSummary.trim().slice(0, 600) : '',
    allowAiCrawlers: raw?.allowAiCrawlers !== false,
  };
}

export function normalizeSupportLinksSettings(
  raw: Partial<SupportLinksSettings> | null | undefined
): SupportLinksSettings {
  const placement: SupportLinksPlacement =
    raw?.placement === 'navbar' || raw?.placement === 'both' || raw?.placement === 'footer'
      ? raw.placement
      : 'footer';
  return {
    patreonUrl: typeof raw?.patreonUrl === 'string' ? raw.patreonUrl.trim().slice(0, 300) : '',
    kofiUrl: typeof raw?.kofiUrl === 'string' ? raw.kofiUrl.trim().slice(0, 300) : '',
    placement,
  };
}

export function normalizePortfolioData(
  raw: Partial<PortfolioDatabase> | null | undefined
): PortfolioDatabase {
  const src = raw || {};
  return {
    profile: { ...DEFAULT_PORTFOLIO_DATA.profile, ...(src.profile || {}) },
    layoutSettings: normalizeLayoutSettings(src.layoutSettings),
    seo: normalizeSeoSettings(src.seo),
    supportLinks: normalizeSupportLinksSettings(src.supportLinks),
    heroMetrics: Array.isArray(src.heroMetrics)
      ? src.heroMetrics
      : DEFAULT_PORTFOLIO_DATA.heroMetrics,
    sectionVisibility: {
      ...DEFAULT_PORTFOLIO_DATA.sectionVisibility,
      ...(src.sectionVisibility || {}),
    },
    sectionCopy: {
      ...DEFAULT_PORTFOLIO_DATA.sectionCopy,
      ...(src.sectionCopy || {}),
    },
    projects: Array.isArray(src.projects) ? src.projects : DEFAULT_PORTFOLIO_DATA.projects,
    experience: Array.isArray(src.experience) ? src.experience : DEFAULT_PORTFOLIO_DATA.experience,
    education: Array.isArray(src.education) ? src.education : DEFAULT_PORTFOLIO_DATA.education,
    certificates: Array.isArray(src.certificates)
      ? src.certificates
      : DEFAULT_PORTFOLIO_DATA.certificates,
    skillGroups: Array.isArray(src.skillGroups)
      ? src.skillGroups
      : DEFAULT_PORTFOLIO_DATA.skillGroups,
    contactChannels: Array.isArray(src.contactChannels)
      ? src.contactChannels
      : DEFAULT_PORTFOLIO_DATA.contactChannels,
    ...(typeof src.updatedAt === 'string' &&
    src.updatedAt.trim().length > 0 &&
    src.updatedAt.trim().length <= 40 &&
    Number.isFinite(Date.parse(src.updatedAt))
      ? { updatedAt: new Date(Date.parse(src.updatedAt)).toISOString() }
      : {}),
  };
}
