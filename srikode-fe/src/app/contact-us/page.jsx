"use client";

import { useState, useEffect } from "react";
import { Mail, Send, CheckCircle, Copy, Check, PenLine, Clock, ArrowRight } from "lucide-react";
import { FaGithub, FaYoutube, FaTwitter, FaLinkedin } from "react-icons/fa";
import { submitContact, getCmsConfig } from "@/lib/api";
import FormGuard, { readFormGuard, resetFormGuard } from "@/components/shared/FormGuard";
import FormError, { failMessage } from "@/components/shared/FormError";
import Container from "@/components/shared/Container";

export default function ContactUsPage() {
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [errors, setErrors] = useState({});
  const [cmsContact, setCmsContact] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    getCmsConfig()
      .then((cfg) => {
        if (cfg?.contact) setCmsContact(cfg.contact);
      })
      .catch(() => {});
  }, []);

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Name is required";
    if (!form.email.trim()) e.email = "Email is required";
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = "Enter a valid email";
    if (!form.subject.trim()) e.subject = "Subject is required";
    if (!form.message.trim()) e.message = "Message is required";
    return e;
  };

  const handleChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    if (errors[e.target.name]) setErrors((err) => ({ ...err, [e.target.name]: "" }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }
    const formEl = e.currentTarget;
    
    setLoading(true);
    try {
      const res = await submitContact({ ...form, ...readFormGuard(formEl) });
      resetFormGuard(formEl);
      if (res.success) {
        setSubmitted(true);
        setForm({ name: "", email: "", subject: "", message: "" });
      } else {
        setFormError(res.message || "Your message couldn't be sent. Please try again.");
      }
    } catch (error) {
      setFormError(failMessage(error, "Your message couldn't be sent. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const getSocialColors = (platform = "") => {
    const p = platform.toLowerCase();
    if (p.includes("git")) return { baseColor: "text-zinc-700 dark:text-zinc-300 bg-zinc-50 dark:bg-zinc-900/40 border-zinc-200 dark:border-zinc-800", hoverColor: "hover:bg-zinc-900 hover:text-white hover:border-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white", icon: FaGithub };
    if (p.includes("you") || p.includes("yt")) return { baseColor: "text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900/50", hoverColor: "hover:bg-red-600 hover:text-white hover:border-red-600 dark:hover:bg-red-600", icon: FaYoutube };
    if (p.includes("twit") || p.includes("x")) return { baseColor: "text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/20 border-sky-200 dark:border-sky-900/50", hoverColor: "hover:bg-sky-500 hover:text-white hover:border-sky-500 dark:hover:bg-sky-500", icon: FaTwitter };
    if (p.includes("link")) return { baseColor: "text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900/50", hoverColor: "hover:bg-blue-700 hover:text-white hover:border-blue-700 dark:hover:bg-blue-600", icon: FaLinkedin };
    return { baseColor: "text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/40 border-slate-200", hoverColor: "hover:bg-slate-900 hover:text-white", icon: FaGithub };
  };

  const defaultSocials = [
    {
      icon: FaGithub,
      label: "GitHub",
      handle: "@srikode-dev",
      href: "https://github.com/srikode-dev",
      baseColor: "text-zinc-700 dark:text-zinc-300 bg-zinc-50 dark:bg-zinc-900/40 border-zinc-200 dark:border-zinc-800",
      hoverColor: "hover:bg-zinc-900 hover:text-white hover:border-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white",
    },
    {
      icon: FaYoutube,
      label: "YouTube",
      handle: "@srikode",
      href: "https://www.youtube.com/@srikode",
      baseColor: "text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900/50",
      hoverColor: "hover:bg-red-600 hover:text-white hover:border-red-600 dark:hover:bg-red-600",
    },
    {
      icon: FaTwitter,
      label: "Twitter / X",
      handle: "@srikode_dev",
      href: "https://x.com/srikode_dev",
      baseColor: "text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/20 border-sky-200 dark:border-sky-900/50",
      hoverColor: "hover:bg-sky-500 hover:text-white hover:border-sky-500 dark:hover:bg-sky-500",
    },
    {
      icon: FaLinkedin,
      label: "LinkedIn",
      handle: "@srikode",
      href: "https://www.linkedin.com/company/srikode",
      baseColor: "text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900/50",
      hoverColor: "hover:bg-blue-700 hover:text-white hover:border-blue-700 dark:hover:bg-blue-600",
    },
  ];

  const socials = (cmsContact?.socials && Array.isArray(cmsContact.socials) && cmsContact.socials.length > 0)
    ? cmsContact.socials.map((s) => {
        const { baseColor, hoverColor, icon } = getSocialColors(s.platform);
        return {
          icon,
          label: s.platform,
          handle: s.handle || `@${s.platform.toLowerCase()}`,
          href: s.href || "#",
          baseColor,
          hoverColor,
        };
      })
    : defaultSocials;

  const badge = cmsContact?.badge || "Contact";
  const heading = cmsContact?.heading || "Get in Touch";
  const subtitle = cmsContact?.subheading || cmsContact?.subtitle || "Have a question, suggestion, or want to collaborate? Drop me a message — I read every one.";
  const directEmail = cmsContact?.email || "srikode.hq@gmail.com";
  const responseTime = cmsContact?.responseTime || "I typically reply within 24–48 hours.";
  const guestPostTitle = cmsContact?.guestPostTitle || "Write for SriKode";
  const guestPostText = cmsContact?.guestPostDesc || cmsContact?.guestPostText || "Got something valuable to share with the dev community? I welcome quality guest posts on web development topics.";
  const guestPostSubject = cmsContact?.guestPostSubject || "Guest Post";

  const field = (bad) =>
    `w-full rounded-xl border bg-sk-bg px-4 py-3 text-sm text-sk-text outline-none transition placeholder:text-sk-text-faint focus:ring-2 focus:ring-sk-primary/20 ${
      bad ? "border-red-400 focus:border-red-400" : "border-sk-border-strong focus:border-sk-primary"
    }`;
  const labelCls = "mb-1.5 block text-xs font-semibold text-sk-text-muted";

  const quickTopics = ["Question", "Feedback", "Collaboration", guestPostSubject];
  const setSubject = (subject) => {
    setForm((f) => ({ ...f, subject }));
    if (errors.subject) setErrors((err) => ({ ...err, subject: "" }));
  };

  const startGuestPost = () => {
    setSubmitted(false);
    setSubject(guestPostSubject);
    document.getElementById("contact-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => document.getElementById("contact-message")?.focus(), 400);
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(directEmail);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <div className="bg-sk-bg pb-10 sm:pb-16">
      {/* Header */}
      <section className="relative overflow-hidden border-b border-sk-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-60 dark:opacity-40"
          style={{ backgroundImage: "radial-gradient(circle at 50% 0%, var(--sk-primary-light), transparent 60%)" }}
        />
        <Container>
          <div className="relative py-7 text-center sm:py-12 md:py-14">
            <span className="inline-block rounded-full bg-sk-primary-light px-4 py-1 text-xs font-semibold uppercase tracking-widest text-sk-primary-text">
              {badge}
            </span>
            <h1 className="mt-3 text-[1.75rem] font-extrabold text-sk-text sm:mt-4 sm:text-3xl md:text-5xl">{heading}</h1>
            <p className="mx-auto mt-3 max-w-xl text-sm text-sk-text-muted md:text-base">{subtitle}</p>
            <p className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-sk-border bg-sk-bg-card px-3 py-1 text-xs text-sk-text-muted">
              <Clock size={13} className="text-sk-primary" /> {responseTime}
            </p>
          </div>
        </Container>
      </section>

      <Container>
        <div className="grid grid-cols-1 items-start gap-4 pt-5 sm:gap-6 sm:pt-10 lg:grid-cols-[1fr_360px] lg:gap-8">
          {/* ── Form ── */}
          <div id="contact-form" className="scroll-mt-24 rounded-2xl border border-sk-border bg-sk-bg-card p-4 shadow-sm sm:p-8">
            <h2 className="text-lg font-bold text-sk-text">Send a message</h2>
            <p className="mt-1 text-sm text-sk-text-muted">Fill this in and it lands straight in my inbox.</p>

            {submitted ? (
              <div className="mt-6 flex flex-col items-center gap-3 rounded-xl border border-green-500/25 bg-green-500/5 px-6 py-12 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-green-500/10">
                  <CheckCircle size={30} className="text-green-500" />
                </span>
                <p className="text-lg font-bold text-sk-text">Message sent!</p>
                <p className="max-w-sm text-sm text-sk-text-muted">Thanks for reaching out. I&apos;ll get back to you as soon as I can.</p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="mt-2 rounded-full border border-sk-border-strong px-5 py-2 text-sm font-semibold text-sk-text transition hover:border-sk-primary hover:text-sk-primary"
                >
                  Send another
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="relative mt-6 flex flex-col gap-5">
                <FormGuard />
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-name" className={labelCls}>
                      Your name <span className="text-red-500">*</span>
                    </label>
                    <input id="contact-name" name="name" type="text" autoComplete="name" value={form.name} onChange={handleChange} placeholder="Enter your name" className={field(errors.name)} />
                    {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name}</p>}
                  </div>
                  <div>
                    <label htmlFor="contact-email" className={labelCls}>
                      Email address <span className="text-red-500">*</span>
                    </label>
                    <input id="contact-email" name="email" type="email" autoComplete="email" value={form.email} onChange={handleChange} placeholder="you@example.com" className={field(errors.email)} />
                    {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email}</p>}
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-subject" className={labelCls}>
                    What&apos;s it about? <span className="text-red-500">*</span>
                  </label>
                  <div className="mb-2.5 flex flex-wrap gap-2">
                    {quickTopics.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setSubject(t)}
                        aria-pressed={form.subject === t}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                          form.subject === t
                            ? "border-sk-primary bg-sk-primary text-white"
                            : "border-sk-border-strong text-sk-text-muted hover:border-sk-primary hover:text-sk-primary"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  <input id="contact-subject" name="subject" type="text" value={form.subject} onChange={handleChange} placeholder="Or type your own subject" className={field(errors.subject)} />
                  {errors.subject && <p className="mt-1 text-xs text-red-500">{errors.subject}</p>}
                </div>

                <div>
                  <label htmlFor="contact-message" className={labelCls}>
                    Message <span className="text-red-500">*</span>
                  </label>
                  <textarea id="contact-message" name="message" rows={5} value={form.message} onChange={handleChange} placeholder="Tell me what's on your mind..." className={`${field(errors.message)} resize-y`} />
                  {errors.message && <p className="mt-1 text-xs text-red-500">{errors.message}</p>}
                </div>

                <FormError message={formError} />
                <div className="flex flex-col-reverse items-center gap-3 sm:flex-row sm:justify-between">
                  <p className="text-xs text-sk-text-faint">Your details are only used to reply to you.</p>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-sk-primary px-7 py-3 text-sm font-semibold text-white shadow transition hover:bg-sk-primary-hover active:scale-95 disabled:opacity-60 sm:w-auto"
                  >
                    {loading ? (
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                      <>
                        <Send size={15} /> Send message
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* ── Side ── */}
          <div className="flex flex-col gap-4 lg:sticky lg:top-24">
            {/* Email */}
            <div className="rounded-2xl border border-sk-border bg-sk-bg-card p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sk-primary-light text-sk-primary">
                  <Mail size={20} />
                </span>
                <div className="min-w-0">
                  <h3 className="font-bold text-sk-text">Prefer email?</h3>
                  <p className="text-xs text-sk-text-muted">Write to me directly</p>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-sk-border bg-sk-bg p-1.5 pl-3">
                <a href={`mailto:${directEmail}`} className="min-w-0 flex-1 truncate text-sm font-semibold text-sk-primary hover:underline">
                  {directEmail}
                </a>
                <button
                  type="button"
                  onClick={copyEmail}
                  aria-label="Copy email address"
                  className="flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-sk-text-muted transition hover:bg-sk-bg-subtle hover:text-sk-text"
                >
                  {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </div>

            {/* Socials */}
            <div className="rounded-2xl border border-sk-border bg-sk-bg-card p-5 shadow-sm">
              <h3 className="mb-3 font-bold text-sk-text">Find me on</h3>
              <div className="grid grid-cols-2 gap-2">
                {socials.map(({ icon: Icon, label, handle, href, baseColor, hoverColor }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`group flex min-w-0 flex-col gap-1.5 rounded-xl border p-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${baseColor} ${hoverColor}`}
                  >
                    <Icon size={18} />
                    <span className="truncate text-sm font-semibold">{label}</span>
                    <span className="truncate text-[11px] opacity-75 group-hover:opacity-100">{handle}</span>
                  </a>
                ))}
              </div>
            </div>

            {/* Guest post */}
            <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-sk-primary to-indigo-700 p-5 text-white shadow-sm">
              <div aria-hidden className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10" />
              <PenLine size={20} className="relative" />
              <h3 className="relative mt-3 font-bold">{guestPostTitle}</h3>
              <p className="relative mt-1.5 text-sm leading-relaxed text-white/85">{guestPostText}</p>
              <button
                type="button"
                onClick={startGuestPost}
                className="relative mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-sk-primary transition hover:bg-white/90"
              >
                Pitch a post <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
}
