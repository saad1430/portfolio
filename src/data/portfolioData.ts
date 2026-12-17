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
  cvPdfUrl: string;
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
  heroMetrics: HeroMetricItem[];
  sectionVisibility: SectionVisibility;
  sectionCopy: SectionCopy;
  projects: ProjectItem[];
  experience: ExperienceItem[];
  education: EducationItem[];
  certificates: CertificateItem[];
  skillGroups: SkillGroup[];
  contactChannels: ContactChannel[];
}

export interface SubmittedInquiry {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  submittedAt: string;
}

export const PORTFOLIO_STORAGE_KEY = 'saad_portfolio_cms_v1';
export const INQUIRIES_STORAGE_KEY = 'saad_portfolio_inquiries';

export const PROFILE_DATA: ProfileSummary = {
  name: 'Muhammad Saad',
  shortName: 'Muhammad Saad',
  role: 'Software Developer',
  login: 'saad1430',
  email: 'meharsaad1430@gmail.com',
  phone: '+92 324 870 8500',
  location: 'Gujranwala, Punjab, Pakistan',
  heroHeadline: 'Engineering reliable business software and automation.',
  bio: "I'm Muhammad Saad — a Software Developer building enterprise web applications with Laravel, PHP & MySQL at NBC Pepsi, leading Flutter Android SQA initiatives, and crafting Python automation tools.",
  heroImageUrl: '/src/assets/images/hero_developer_studio_1797484251218.jpg',
  heroImageAlt: 'Software developer workspace with dual monitors and clean dark desk setup',
  profileUrl: 'https://github.com/saad1430/',
  linkedinUrl: 'https://www.linkedin.com/in/saad1430/',
  cvPdfUrl: '/assets/aistudio/Muhammad_Saad_-_Software_Developer_9264d8bd.pdf',
};

export const DEFAULT_HERO_METRICS: HeroMetricItem[] = [
  { id: 'm-role', label: 'Current Role', value: 'Laravel Dev · NBC Pepsi' },
  { id: 'm-stack', label: 'Core Stack', value: 'PHP · MySQL · Python' },
  { id: 'm-mobile', label: 'Mobile & QA', value: 'Flutter · Android SQA' },
  { id: 'm-edu', label: 'Education', value: 'BSCS (Hons.) · PU' },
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
};

export const DEFAULT_SECTION_COPY: SectionCopy = {
  projectsKicker: 'Selected Work & Open Source',
  projectsHeading: 'Production systems, private architectures, and finished public releases.',
  resumeKicker: 'Curriculum Vitae',
  resumeHeading: 'Experience, education, certifications, and technical stack.',
  contactKicker: 'Get in Touch',
  contactHeading: "Let's build something dependable together.",
  contactIntro:
    'Open to software engineering opportunities, Laravel business applications, Flutter SQA initiatives, and Python automation projects.',
};

export const PROJECTS_LIST: ProjectItem[] = [
  {
    id: 'distributor-management-system',
    title: 'Distributor Management System',
    organization: 'NBC Pepsi',
    category: 'Enterprise & Web',
    visibility: 'Enterprise · Private',
    year: '2022 — Present',
    summary:
      'Laravel-powered enterprise application simplifying stock management, financial tracking, and reporting for customers and suppliers.',
    description:
      'Engineered at NBC Pepsi using the Laravel framework to streamline daily distributor operations. Combines responsive UI workflows with secure role-based authentication, structured ledger tracking, and operational reporting.',
    stack: ['Laravel', 'PHP', 'MySQL', 'CSS / SCSS', 'Reporting'],
    highlights: [
      'Centralized stock movement and financial balance tracking across customers and suppliers',
      'Built responsive, intuitive management views designed for daily operational speed',
      'Implemented secure user authentication and structured MySQL database schemas',
    ],
    imageUrl: '/src/assets/images/project_crud_angular_1797484252341.jpg',
    imageAlt: 'Clean enterprise web dashboard workspace representing the Distributor Management System',
    primaryLanguage: 'PHP / Laravel',
  },
  {
    id: 'gatepass-management-system',
    title: 'Gatepass Management System',
    organization: 'NBC Pepsi',
    category: 'Enterprise & Web',
    visibility: 'Enterprise · Private',
    year: '2022 — Present',
    summary:
      'Automated gatepass issuance, verification, and audit reporting platform built with Laravel to streamline facility logistics.',
    description:
      'Replaced manual gatepass tracking with a unified Laravel web system featuring secure user permissions, rapid entry validation, and exportable audit logs for plant operations.',
    stack: ['Laravel', 'PHP', 'MySQL', 'Authentication', 'CSS / SCSS'],
    highlights: [
      'Automated end-to-end gatepass generation, approval, and checkpoint verification',
      'Delivered comprehensive operational reporting for logistics oversight',
      'Enforced database integrity and secure authentication via Laravel middleware',
    ],
    primaryLanguage: 'PHP / Laravel',
  },
  {
    id: 'theia-sqa-flutter',
    title: 'Theia SQA Android Suite',
    organization: 'NBC Pepsi',
    category: 'Mobile & QA',
    visibility: 'Enterprise · Private',
    year: '2022 — Present',
    summary:
      'Led a team designing and developing Flutter Android applications for Software Quality Assurance on Theia, a unified database system.',
    description:
      'Directed mobile SQA application design and end-to-end testing workflows built with Flutter on top of the Theia unified database architecture, ensuring high reliability across field Android devices.',
    stack: ['Flutter', 'Android', 'SQA Testing', 'Theia Unified DB'],
    highlights: [
      'Led team architecture and implementation of Flutter-based Android QA applications',
      'Validated data consistency across Theia unified database workflows',
      'Executed thorough regression testing, debugging, and performance profiling',
    ],
    imageUrl: '/src/assets/images/project_mean_backend_1797484252122.jpg',
    imageAlt: 'Structured data nodes and server hardware representing the Theia unified database system',
    primaryLanguage: 'Flutter / Dart',
  },
  {
    id: 'git-mirror',
    title: 'git-mirror',
    organization: 'Open Source · saad1430/git-mirror',
    category: 'Open Source',
    visibility: 'Open Source · Public',
    year: 'Public Release',
    summary:
      'Public open-source repository providing reliable Git mirroring and synchronization workflows across remote hosts.',
    description:
      'A focused, finished open-source utility hosted at saad1430/git-mirror built to automate keeping Git repositories mirrored and synchronized cleanly across remotes.',
    stack: ['Git', 'Automation', 'CLI Workflow', 'Version Control'],
    highlights: [
      'Clean repository mirroring pipeline between upstream and mirror remotes',
      'Designed for predictable, repeatable synchronization without manual steps',
      'Publicly maintained and documented on GitHub under saad1430',
    ],
    repoName: 'git-mirror',
    repoUrl: 'https://github.com/saad1430/git-mirror',
    primaryLanguage: 'Git / Shell',
  },
  {
    id: 'tampermonkey-scripts',
    title: 'Tampermonkey Userscripts',
    organization: 'Open Source · saad1430/tampermonkey',
    category: 'Open Source',
    visibility: 'Open Source · Public',
    year: 'Public Release',
    summary:
      'Finished JavaScript userscripts injecting TMDb/IMDb metadata cards and episode navigation into Google, Bing, Brave, DuckDuckGo, IMDb, and Trakt.',
    description:
      'A clean collection of browser automation userscripts maintained at saad1430/tampermonkey. Enhances search engines and media tracking sites with direct metadata cards and streamlined navigation controls.',
    stack: ['JavaScript', 'DOM APIs', 'Userscripts', 'TMDb / IMDb'],
    highlights: [
      'Automatically enriches search results across Google, Bing, Brave, and DuckDuckGo',
      'Adds direct TMDb, IMDb, and episode navigation controls on tracking pages',
      'Zero external extension overhead — runs cleanly in Tampermonkey',
    ],
    repoName: 'tampermonkey',
    repoUrl: 'https://github.com/saad1430/tampermonkey',
    primaryLanguage: 'JavaScript',
  },
  {
    id: 'discord-bot-systems',
    title: 'Discord Bots & Server Systems',
    organization: 'Freelance',
    category: 'Automation',
    visibility: 'Freelance · Private',
    year: '2019 — Present',
    summary:
      'Custom Python Discord bots, automated moderation pipelines, and tailored community server architectures built for freelance clients.',
    description:
      'Ongoing freelance engineering delivering custom Python bots, permission hierarchies, automated moderation workflows, and cohesive server structure design.',
    stack: ['Python', 'Discord API', 'Automation', 'Server Architecture'],
    highlights: [
      'Built event-driven Python bots for community workflows and utility commands',
      'Architected structured roles, channel permissions, and onboarding flows',
      'Implemented automated moderation rulesets to keep communities orderly',
    ],
    primaryLanguage: 'Python',
  },
  {
    id: 'motel-management-system',
    title: 'Motel Management System',
    organization: 'University of the Punjab (Final Year Project)',
    category: 'Enterprise & Web',
    visibility: 'Academic',
    year: '2018 — 2022',
    summary:
      'Comprehensive motel booking, room inventory, and billing management system engineered using the ASP.NET framework.',
    description:
      'Completed as the BSCS (Hons.) Final Year Project at University of the Punjab, handling guest check-in/out workflows, room availability tracking, and invoicing.',
    stack: ['ASP.NET', 'C#', 'Relational DB', 'Web Forms / MVC'],
    highlights: [
      'End-to-end room reservation, occupancy tracking, and billing module',
      'Structured relational database backend supporting guest history and reports',
      'Delivered as BSCS (Hons.) capstone software engineering project',
    ],
    primaryLanguage: 'ASP.NET / C#',
  },
];

export const EXPERIENCE_LIST: ExperienceItem[] = [
  {
    id: 'nbc-pepsi-laravel',
    role: 'Laravel Developer',
    organization: 'NBC Pepsi',
    location: 'Gujranwala, Pakistan',
    period: 'Aug 2022 — Present',
    summary:
      'Developing business-critical web applications with Laravel and leading Flutter Android SQA initiatives across unified database workflows.',
    deliverables: [
      'Developed the Distributor Management System (stock management and customer/supplier financial tracking) and Gatepass Management System (automated gatepass workflows) with responsive interfaces and reporting.',
      'Utilized Laravel features for efficient database management, query optimization, and secure user authentication.',
      'Led a team to design and develop Android applications using Flutter for SQA purposes on Theia, a unified database system.',
      'Conducted thorough testing and debugging to ensure Android application reliability, and collaborated with cross-functional teams following SDLC and version control best practices.',
    ],
  },
  {
    id: 'freelance-discord',
    role: 'Discord Developer',
    organization: 'Freelance',
    location: 'Remote',
    period: 'June 2019 — Present',
    summary:
      'Custom Python bot engineering, server architecture design, and automated moderation tooling for online communities.',
    deliverables: [
      'Bot Development in Python tailored to client community automation and utility workflows.',
      'Server Designing with clear channel hierarchy, onboarding flows, and role-based access control.',
      'Server Moderation automation and tooling to maintain healthy, active communities.',
    ],
  },
  {
    id: 'fyp-punjab-university',
    role: 'Final Year Project — Motel Management System',
    organization: 'University of the Punjab',
    location: 'Gujranwala, Pakistan',
    period: '2018 — 2022',
    summary:
      'Designed and built a Motel Management System using the ASP.NET framework as the BSCS (Hons.) capstone project.',
    deliverables: [
      'Implemented room availability, reservation workflows, guest tracking, and billing using ASP.NET.',
    ],
  },
];

export const EDUCATION_LIST: EducationItem[] = [
  {
    id: 'bscs-pu',
    degree: 'Bachelor of Science in Computer Science (Hons.)',
    institution: 'Punjab University (Gujranwala)',
    period: '2018 — 2022',
    notes: 'Completed Final Year Project: Motel Management System using ASP.NET framework.',
  },
  {
    id: 'ics-punjab-college',
    degree: 'Intermediate in Computer Science',
    institution: 'Punjab College (Gujranwala)',
    period: '2016 — 2018',
  },
];

export const CERTIFICATES_LIST: CertificateItem[] = [
  {
    id: 'cert-excel-2025',
    title: 'Advanced Excel Training',
    subtitle: 'Basic to Advanced Excel 2-day training',
    date: '2025',
  },
  {
    id: 'cert-ccna-routing',
    title: 'CCNA Routing and Switching',
    subtitle: 'Routing and Switching Essentials',
    date: '02/2020',
  },
  {
    id: 'cert-ccna-intro',
    title: 'CCNA Routing and Switching',
    subtitle: 'Introduction to Networking',
    date: '02/2020',
  },
  {
    id: 'cert-graphics-ps',
    title: 'Graphics Design',
    subtitle: 'Adobe Photoshop',
    date: '07/2016',
  },
];

export const SKILL_GROUPS: SkillGroup[] = [
  {
    id: 'skill-backend',
    group: 'Backend & Databases',
    items: [
      { name: 'Laravel & PHP', context: 'Enterprise Apps, Auth, Reporting' },
      { name: 'MySQL', context: 'Schema Design, Query Management' },
      { name: 'ASP.NET', context: 'Academic / Web Systems' },
    ],
  },
  {
    id: 'skill-frontend',
    group: 'Frontend, Mobile & Scripting',
    items: [
      { name: 'CSS & SCSS', context: 'Responsive Design, UI Systems' },
      { name: 'Python', context: 'Discord Bots, Automation' },
      { name: 'Flutter & JavaScript', context: 'Android SQA Apps, Userscripts' },
    ],
  },
  {
    id: 'skill-quality',
    group: 'Quality & Engineering Practices',
    items: [
      { name: 'SQA & Debugging', context: 'Android & Web Reliability Testing' },
      { name: 'SDLC & Version Control', context: 'Git, Team Collaboration' },
      { name: 'Networking & Design', context: 'CCNA Foundations, Photoshop' },
    ],
  },
];

export const CONTACT_CHANNELS: ContactChannel[] = [
  {
    id: 'ch-email',
    label: 'Email',
    handle: 'meharsaad1430@gmail.com',
    href: 'mailto:meharsaad1430@gmail.com',
    external: false,
  },
  {
    id: 'ch-phone',
    label: 'Phone',
    handle: '+92 324 870 8500',
    href: 'tel:+923248708500',
    external: false,
  },
  {
    id: 'ch-github',
    label: 'GitHub',
    handle: 'github.com/saad1430',
    href: 'https://github.com/saad1430/',
    external: true,
  },
  {
    id: 'ch-linkedin',
    label: 'LinkedIn',
    handle: 'linkedin.com/in/saad1430',
    href: 'https://www.linkedin.com/in/saad1430/',
    external: true,
  },
];

export const DEFAULT_PORTFOLIO_DATA: PortfolioDatabase = {
  profile: PROFILE_DATA,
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

export function normalizePortfolioData(raw: Partial<PortfolioDatabase> | null | undefined): PortfolioDatabase {
  const src = raw || {};
  return {
    profile: { ...DEFAULT_PORTFOLIO_DATA.profile, ...(src.profile || {}) },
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
  };
}
