import { useEffect, useState } from 'react';
import { Download, Mail, Phone, User, X } from 'lucide-react';

export interface ReportLead {
  id: string;
  name: string;
  email: string;
  phone: string;
  reportLabel: string;
  websiteHostname: string;
  submittedAt: string;
}

interface LeadCaptureModalProps {
  open: boolean;
  reportLabel: string;
  websiteHostname: string;
  defaultValues?: {
    name?: string;
    email?: string;
    phone?: string;
  };
  onClose: () => void;
  onSubmit: (lead: { name: string; email: string; phone: string }) => void;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function LeadCaptureModal({
  open,
  reportLabel,
  websiteHostname,
  defaultValues,
  onClose,
  onSubmit,
}: LeadCaptureModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<{ name?: string; email?: string; phone?: string }>({});

  useEffect(() => {
    if (open) {
      setName(defaultValues?.name ?? '');
      setEmail(defaultValues?.email ?? '');
      setPhone(defaultValues?.phone ?? '');
      setErrors({});
    }
  }, [open, defaultValues?.name, defaultValues?.email, defaultValues?.phone]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();
    const digitsOnly = trimmedPhone.replace(/\D/g, '');

    const nextErrors: { name?: string; email?: string; phone?: string } = {};
    if (trimmedName.length < 2) {
      nextErrors.name = 'Please enter your full name.';
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (digitsOnly.length < 7 || digitsOnly.length > 15) {
      nextErrors.phone = 'Please enter a valid phone number (7–15 digits).';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSubmit({
      name: trimmedName,
      email: trimmedEmail,
      phone: trimmedPhone,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lead-modal-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Panel */}
      <div className="relative z-10 w-full max-w-md bg-[#0E2238] border border-white/15 rounded-xl shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-[#0F2A45] to-[#0B1F33] border-b border-[#14B8A6]/40 flex items-start justify-between gap-3">
          <div>
            <h2 id="lead-modal-title" className="font-display text-lg font-bold text-white">
              Download Your Report
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {reportLabel} · <span className="font-mono text-[#5EEAD4]">{websiteHostname}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close download form"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          <p className="text-xs text-slate-300 leading-relaxed">
            Enter your contact details below to unlock and immediately download your requested report.
          </p>

          <div>
            <label htmlFor="lead-name" className="block text-xs font-medium text-slate-200 mb-1.5">
              Full Name <span className="text-red-400">*</span>
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="lead-name"
                type="text"
                autoFocus
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                placeholder="Jane Doe"
                className={`w-full h-10 pl-9 pr-3 rounded-lg bg-[#06111D] border text-white placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-[#14B8A6] ${
                  errors.name ? 'border-red-400/70' : 'border-white/15'
                }`}
              />
            </div>
            {errors.name && <p className="text-xs text-red-400 mt-1">{errors.name}</p>}
          </div>

          <div>
            <label htmlFor="lead-email" className="block text-xs font-medium text-slate-200 mb-1.5">
              Email Address <span className="text-red-400">*</span>
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="lead-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                }}
                placeholder="jane@company.com"
                className={`w-full h-10 pl-9 pr-3 rounded-lg bg-[#06111D] border text-white placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-[#14B8A6] ${
                  errors.email ? 'border-red-400/70' : 'border-white/15'
                }`}
              />
            </div>
            {errors.email && <p className="text-xs text-red-400 mt-1">{errors.email}</p>}
          </div>

          <div>
            <label htmlFor="lead-phone" className="block text-xs font-medium text-slate-200 mb-1.5">
              Phone Number <span className="text-red-400">*</span>
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="lead-phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                }}
                placeholder="+1 555 123 4567"
                className={`w-full h-10 pl-9 pr-3 rounded-lg bg-[#06111D] border text-white placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-[#14B8A6] ${
                  errors.phone ? 'border-red-400/70' : 'border-white/15'
                }`}
              />
            </div>
            {errors.phone && <p className="text-xs text-red-400 mt-1">{errors.phone}</p>}
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg border border-white/15 text-xs font-medium text-slate-200 hover:bg-white/8 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Submit & Download
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
