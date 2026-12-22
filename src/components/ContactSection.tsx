import { useEffect, useState, FormEvent } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Copy,
  Mail,
  MapPin,
  Send,
  UserCheck,
} from 'lucide-react';
import {
  type ContactChannel,
  type ProfileSummary,
  type SectionCopy,
  type SectionVisibility,
  type SubmittedInquiry,
} from '../data/portfolioData';
import { getDisplayAccountLabel, type ContactPrefill, type OAuthUserSummary } from '../utils/auth';

interface ContactSectionProps {
  profile: ProfileSummary;
  copy: SectionCopy;
  visibility: SectionVisibility;
  contactChannels: ContactChannel[];
  authUser: OAuthUserSummary | null;
  contactPrefill: ContactPrefill | null;
}

interface FormState {
  name: string;
  email: string;
  subject: string;
  message: string;
}

interface FormErrors {
  name?: string;
  email?: string;
  subject?: string;
  message?: string;
}

export default function ContactSection({
  profile,
  copy,
  visibility,
  contactChannels,
  authUser,
  contactPrefill,
}: ContactSectionProps) {
  const [form, setForm] = useState<FormState>({
    name: '',
    email: '',
    subject: 'Project Inquiry',
    message: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copiedHandle, setCopiedHandle] = useState<string | null>(null);
  const [lastSubmitted, setLastSubmitted] = useState<SubmittedInquiry | null>(null);

  const visibleChannels = contactChannels.filter((c) => !c.hidden);

  useEffect(() => {
    if (!contactPrefill) return;
    setLastSubmitted(null);
    setForm((prev) => ({
      ...prev,
      name: contactPrefill.name || prev.name,
      email: contactPrefill.email || prev.email,
    }));
    setErrors((prev) => ({
      ...prev,
      name: contactPrefill.name ? undefined : prev.name,
      email: contactPrefill.email ? undefined : prev.email,
    }));
  }, [contactPrefill]);

  const handleApplyAuthUser = () => {
    if (!authUser) return;
    const nextName = authUser.name || authUser.handle || '';
    const nextEmail = authUser.email || '';
    setForm((prev) => ({
      ...prev,
      name: nextName || prev.name,
      email: nextEmail || prev.email,
    }));
    setErrors((prev) => ({
      ...prev,
      name: nextName ? undefined : prev.name,
      email: nextEmail ? undefined : prev.email,
    }));
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      next.name = 'Please enter your name (at least 2 characters).';
    }
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Please provide a valid email address.';
    }
    if (!form.subject.trim()) {
      next.subject = 'Please select or enter a subject.';
    }
    if (!form.message.trim() || form.message.trim().length < 10) {
      next.message = 'Please include a brief message (at least 10 characters).';
    }
    return next;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    const validationErrors = validate();
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          subject: form.subject.trim(),
          message: form.message.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.inquiry) {
        setSubmitError(json.error || 'Unable to submit inquiry right now.');
        return;
      }

      setLastSubmitted(json.inquiry as SubmittedInquiry);
      setForm({
        name: '',
        email: '',
        subject: 'Project Inquiry',
        message: '',
      });
    } catch {
      setSubmitError('Network error while submitting your message.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async (handle: string) => {
    try {
      await navigator.clipboard.writeText(handle);
      setCopiedHandle(handle);
      window.setTimeout(() => setCopiedHandle(null), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <section id="contact" className="py-12 sm:py-20">
      <div className="page-container px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-12 items-start">
          {/* Left Column: Direct Links & Location */}
          <div className={`${visibility.contactForm ? 'lg:col-span-5' : 'lg:col-span-8'} space-y-6 sm:space-y-8`}>
            <div>
              <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                {copy.contactKicker}
              </p>
              <h2 className="mt-2 font-display text-2xl sm:text-4xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 headline-balance">
                {copy.contactHeading}
              </h2>
              <p className="mt-3 sm:mt-4 text-sm sm:text-base leading-relaxed text-zinc-600 dark:text-zinc-300 amoled:text-zinc-400">
                {copy.contactIntro}
              </p>
            </div>

            <div className="border-t border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 pt-6 space-y-4">
              <div className="flex items-center gap-3 text-sm text-zinc-700 dark:text-zinc-300">
                <MapPin className="h-4 w-4 text-zinc-400 dark:text-zinc-500 shrink-0" aria-hidden="true" />
                <span>{profile.location}</span>
              </div>

              {visibleChannels.length > 0 && (
                <div className="divide-y divide-zinc-200 dark:divide-[#323743] amoled:divide-zinc-800 border-y border-zinc-200 dark:border-[#323743] amoled:border-zinc-800">
                  {visibleChannels.map((channel) => {
                    const isCopied = copiedHandle === channel.handle;
                    return (
                      <div
                        key={channel.id}
                        className="flex items-center justify-between gap-3 py-3.5"
                      >
                        <div className="min-w-0">
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            {channel.label}
                          </p>
                          <a
                            href={channel.href}
                            target={channel.external ? '_blank' : undefined}
                            rel={channel.external ? 'noopener noreferrer' : undefined}
                            className="mt-0.5 inline-flex items-center gap-1 text-sm font-medium text-zinc-900 dark:text-zinc-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors truncate"
                          >
                            <span className="truncate">{channel.handle}</span>
                            {channel.external && (
                              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            )}
                          </a>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCopy(channel.handle)}
                          aria-label={`Copy ${channel.label}`}
                          className="inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 rounded-md border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#242830] amoled:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-[#2d323d] amoled:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Validated Contact Form */}
          {visibility.contactForm && (
            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-zinc-200 dark:border-[#323743] amoled:border-zinc-800 bg-white dark:bg-[#22252c] amoled:bg-black p-5 sm:p-8">
                {lastSubmitted ? (
                  <div className="space-y-5">
                    <div className="flex items-start gap-3 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-4">
                      <Check className="h-5 w-5 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0" aria-hidden="true" />
                      <div>
                        <h3 className="font-display text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                          Message delivered to {profile.name}
                        </h3>
                        <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                          Thanks, {lastSubmitted.name}. Your note regarding &ldquo;{lastSubmitted.subject}&rdquo; was saved on {lastSubmitted.submittedAt}.
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#2a2e37] amoled:bg-zinc-900/60 p-4 text-sm space-y-1.5">
                      <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        Submitted Details
                      </p>
                      <p className="text-zinc-900 dark:text-zinc-100 font-medium">
                        {lastSubmitted.name} · {lastSubmitted.email}
                      </p>
                      <p className="text-zinc-600 dark:text-zinc-300 leading-relaxed">
                        {lastSubmitted.message}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setLastSubmitted(null)}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-medium text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      >
                        <span>Send Another Message</span>
                      </button>

                      <a
                        href={`mailto:${profile.email}?subject=${encodeURIComponent(
                          lastSubmitted.subject
                        )}&body=${encodeURIComponent(
                          `From: ${lastSubmitted.name} (${lastSubmitted.email})\n\n${lastSubmitted.message}`
                        )}`}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-white dark:bg-[#242830] amoled:bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#2d323d] amoled:hover:bg-zinc-800 transition-colors"
                      >
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Open in Email App</span>
                      </a>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} noValidate className="space-y-5">
                    {authUser && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#2a2e37] amoled:bg-zinc-900/70 px-3.5 py-2.5">
                        <p className="text-xs text-zinc-600 dark:text-zinc-300 truncate">
                          Signed in as <span className="font-medium text-zinc-900 dark:text-zinc-100">{getDisplayAccountLabel(authUser)}</span>
                        </p>
                        <button
                          type="button"
                          onClick={handleApplyAuthUser}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-zinc-300 dark:border-[#424959] amoled:border-zinc-700 bg-white dark:bg-[#22252c] amoled:bg-black px-3 py-1 text-xs font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-[#313641] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <UserCheck className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                          <span>Use my account info</span>
                        </button>
                      </div>
                    )}

                    {submitError && (
                      <div
                        role="alert"
                        className="flex items-center gap-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-700 dark:text-red-300"
                      >
                        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{submitError}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label
                          htmlFor="contact-name"
                          className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                        >
                          Full Name
                        </label>
                        <input
                          id="contact-name"
                          name="name"
                          type="text"
                          autoComplete="name"
                          value={form.name}
                          onChange={(e) => {
                            setForm((prev) => ({ ...prev, name: e.target.value }));
                            if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                          }}
                          placeholder="Jordan Taylor"
                          aria-invalid={Boolean(errors.name)}
                          className="w-full min-h-[44px] rounded-lg border border-zinc-300 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#2a2e37] amoled:bg-zinc-900 px-3.5 py-2.5 text-base sm:text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                        {errors.name && (
                          <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{errors.name}</span>
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="contact-email"
                          className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                        >
                          Email Address
                        </label>
                        <input
                          id="contact-email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          value={form.email}
                          onChange={(e) => {
                            setForm((prev) => ({ ...prev, email: e.target.value }));
                            if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                          }}
                          placeholder="you@example.com"
                          aria-invalid={Boolean(errors.email)}
                          className="w-full min-h-[44px] rounded-lg border border-zinc-300 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#2a2e37] amoled:bg-zinc-900 px-3.5 py-2.5 text-base sm:text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                        {errors.email && (
                          <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{errors.email}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="contact-subject"
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                      >
                        Subject
                      </label>
                      <select
                        id="contact-subject"
                        name="subject"
                        value={form.subject}
                        onChange={(e) => setForm((prev) => ({ ...prev, subject: e.target.value }))}
                        className="w-full min-h-[44px] rounded-lg border border-zinc-300 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#2a2e37] amoled:bg-zinc-900 px-3.5 py-2.5 text-base sm:text-sm text-zinc-950 dark:text-zinc-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      >
                        <option value="Project Inquiry">Project Inquiry</option>
                        <option value="Software Developer Role">Software Developer Role</option>
                        <option value="Full-Stack Web Application">Full-Stack Web Application</option>
                        <option value="Automation & Developer Tooling">Automation &amp; Developer Tooling</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="contact-message"
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                      >
                        Message
                      </label>
                      <textarea
                        id="contact-message"
                        name="message"
                        rows={5}
                        value={form.message}
                        onChange={(e) => {
                          setForm((prev) => ({ ...prev, message: e.target.value }));
                          if (errors.message) setErrors((prev) => ({ ...prev, message: undefined }));
                        }}
                        placeholder="Share details about your project scope, timeline, or role..."
                        aria-invalid={Boolean(errors.message)}
                        className="w-full rounded-lg border border-zinc-300 dark:border-[#363b47] amoled:border-zinc-800 bg-zinc-50 dark:bg-[#2a2e37] amoled:bg-zinc-900 px-3.5 py-2.5 text-base sm:text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-y"
                      />
                      {errors.message && (
                        <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{errors.message}</span>
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Direct email:{' '}
                        {profile.email?.trim() ? (
                          <a
                            href={`mailto:${profile.email.trim()}`}
                            className="font-mono text-zinc-700 dark:text-zinc-300 hover:text-blue-600 dark:hover:text-blue-400 underline-offset-4 hover:underline transition-colors"
                          >
                            {profile.email.trim()}
                          </a>
                        ) : (
                          <span className="font-mono text-zinc-700 dark:text-zinc-300">—</span>
                        )}
                      </p>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#22252c] amoled:focus-visible:ring-offset-black"
                      >
                        <Send className="h-4 w-4" aria-hidden="true" />
                        <span>{submitting ? 'Sending...' : 'Send Message'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
