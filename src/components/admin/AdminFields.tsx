import { ChangeEvent, useState } from 'react';
import { Eye, EyeOff, Image as ImageIcon, Upload } from 'lucide-react';
import {
  type ProjectCategory,
  type ProjectVisibility,
  type SectionVisibility,
} from '../../data/portfolioData';

export const PROJECT_CATEGORIES: Exclude<ProjectCategory, 'All'>[] = [
  'Enterprise & Web',
  'Mobile & QA',
  'Open Source',
  'Automation',
];

export const PROJECT_VISIBILITIES: ProjectVisibility[] = [
  'Enterprise · Private',
  'Freelance · Private',
  'Academic',
  'Open Source · Public',
];

export const PRESET_IMAGES = [
  { label: 'No cover image (Typographic / icon fallback)', value: '' },
  {
    label: 'Developer Studio Desk (Hero Default)',
    value: '/src/assets/images/hero_developer_studio_1797484251218.jpg',
  },
  {
    label: 'Enterprise Dashboard Workspace',
    value: '/src/assets/images/project_crud_angular_1797484252341.jpg',
  },
  {
    label: 'Backend Server & Unified DB Nodes',
    value: '/src/assets/images/project_mean_backend_1797484252122.jpg',
  },
  {
    label: 'Minimalist Commerce Storefront',
    value: '/src/assets/images/project_nxshop_commerce_1797484251931.jpg',
  },
  {
    label: 'Digital Gallery Display',
    value: '/src/assets/images/project_sami_arts_1797484251516.jpg',
  },
];

export const VISIBILITY_CONTROLS: { key: keyof SectionVisibility; label: string }[] = [
  { key: 'heroMetrics', label: 'Hero Metrics Strip' },
  { key: 'downloadCv', label: 'Download CV (PDF) Button' },
  { key: 'projects', label: 'Projects Section' },
  { key: 'resume', label: 'Resume Section' },
  { key: 'experience', label: 'Work Experience' },
  { key: 'education', label: 'Education List' },
  { key: 'skills', label: 'Technical Skills Card' },
  { key: 'certificates', label: 'Certificates Card' },
  { key: 'contact', label: 'Contact Section' },
  { key: 'contactForm', label: 'Contact Form' },
];

export function engineLabel(engine: string): string {
  if (engine === 'mongodb') return 'MongoDB';
  if (engine === 'mysql') return 'MySQL';
  return 'Local NoSQL Store';
}

export function VisibilityButton({
  hidden,
  onToggle,
}: {
  hidden: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      title={hidden ? 'Hidden — click to show' : 'Visible — click to hide'}
      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors shrink-0 cursor-pointer ${
        hidden
          ? 'border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-100 dark:bg-[#2a2e37] amoled:bg-zinc-900 text-zinc-500 dark:text-zinc-400'
          : 'border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-zinc-950 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#2c313b]'
      }`}
    >
      {hidden ? (
        <>
          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Hidden</span>
        </>
      ) : (
        <>
          <Eye className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span>Visible</span>
        </>
      )}
    </button>
  );
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
        {label}
      </label>
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-h-[40px] rounded-lg border border-zinc-300 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#2a2e37] amoled:bg-zinc-900 px-3 py-2 text-base sm:text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-blue-600 focus:outline-none"
      />
    </div>
  );
}

export function TextAreaField({
  label,
  value,
  rows,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  rows: number;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
        {label}
      </label>
      <textarea
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-zinc-300 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#2a2e37] amoled:bg-zinc-900 px-3 py-2 text-base sm:text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-blue-600 focus:outline-none resize-y"
      />
    </div>
  );
}

export function ImageEditorField({
  title,
  sessionToken,
  imageUrl,
  imageAlt,
  onChangeUrl,
  onChangeAlt,
}: {
  title: string;
  sessionToken: string | null;
  imageUrl: string;
  imageAlt: string;
  onChangeUrl: (url: string) => void;
  onChangeAlt: (alt: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);

    if (file.size > 3 * 1024 * 1024) {
      setUploadError('Please select an image smaller than 3 MB.');
      e.target.value = '';
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/uploads', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
        },
        body: JSON.stringify({
          filename: file.name,
          contentBase64: dataUrl,
        }),
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        setUploadError(json.error || 'Image upload failed.');
        return;
      }
      onChangeUrl(json.url);
    } catch {
      setUploadError('Unable to upload image right now.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="rounded-xl border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50/70 dark:bg-[#1f2228] amoled:bg-zinc-900/40 p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
          <ImageIcon className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span>{title}</span>
        </span>

        <div className="flex items-center gap-2">
          <label className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-zinc-100 px-3 py-1 text-xs font-medium text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{uploading ? 'Uploading...' : 'Upload Image'}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={uploading}
              onChange={(e) => void handleFileChange(e)}
              className="sr-only"
            />
          </label>

          {imageUrl && (
            <button
              type="button"
              onClick={() => onChangeUrl('')}
              className="inline-flex min-h-[34px] items-center rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#2a2e37] amoled:bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      {imageUrl && (
        <div className="relative h-36 w-full overflow-hidden rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-100 dark:bg-zinc-900">
          <img
            src={imageUrl}
            alt={imageAlt || title}
            className="h-full w-full object-cover"
          />
        </div>
      )}

      {uploadError && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {uploadError}
        </p>
      )}

      <div>
        <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
          Cover Visual Preset
        </label>
        <select
          value={
            PRESET_IMAGES.some((img) => img.value === imageUrl)
              ? imageUrl
              : '__custom__'
          }
          onChange={(e) => {
            if (e.target.value !== '__custom__') {
              onChangeUrl(e.target.value);
            }
          }}
          className="w-full min-h-[40px] rounded-lg border border-zinc-300 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#2a2e37] amoled:bg-zinc-900 px-3 py-2 text-sm text-zinc-950 dark:text-zinc-100"
        >
          {PRESET_IMAGES.map((img) => (
            <option key={img.label} value={img.value}>
              {img.label}
            </option>
          ))}
          <option value="__custom__">Uploaded / Custom Image URL</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field
          label="Image Path or HTTPS URL"
          value={imageUrl}
          onChange={onChangeUrl}
        />
        <Field
          label="Image Alt Text"
          value={imageAlt}
          onChange={onChangeAlt}
        />
      </div>
    </div>
  );
}
