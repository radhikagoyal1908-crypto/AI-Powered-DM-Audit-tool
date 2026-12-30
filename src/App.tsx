import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Bell,
  CheckCircle2,
  Download,
  FileBarChart2,
  FileText,
  Globe,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Menu,
  Radar,
  Search,
  SearchCheck,
  Settings,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { AiSearchView } from './components/AiSearchView.tsx';
import { ContentAnalysisView } from './components/ContentAnalysisView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { KeywordResearchView } from './components/KeywordResearchView.tsx';
import { LeadCaptureModal, type ReportLead } from './components/LeadCaptureModal.tsx';
import { ReportsView } from './components/ReportsView.tsx';
import { SeoAnalysisView } from './components/SeoAnalysisView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { TechnicalSeoView } from './components/TechnicalSeoView.tsx';
import { WebsiteAuditView } from './components/WebsiteAuditView.tsx';
import type {
  AuditResult,
  KeywordSuggestion,
  NavSection,
  ServerIntegrationStatus,
  UserProfilePrefs,
} from './types/audit.ts';
import {
  exportAuditJson,
  exportIssuesCsv,
  exportKeywordsCsv,
  generateAuditPdf,
} from './utils/export.ts';

const STORAGE_KEYS = {
  history: 'marketlens_audit_history_v1',
  manualChecks: 'marketlens_manual_checks_v1',
  extraKeywords: 'marketlens_extra_keywords_v1',
  profile: 'marketlens_profile_v1',
  leads: 'marketlens_report_leads_v1',
};

const PROGRESS_STEPS = [
  'Validating URL and verifying public host...',
  'Fetching live HTML, metadata, headings, images, and links...',
  'Checking robots.txt, XML sitemap, and sample link health...',
  'Calculating transparent SEO, content, technical, and AI scores...',
  'Generating structured AI recommendations and keyword strategy...',
];

const SAMPLE_SITES = [
  'https://developer.mozilla.org',
  'https://stripe.com',
  'https://www.wikipedia.org',
];

const DEFAULT_PROFILE: UserProfilePrefs = {
  name: 'Marketing Lead',
  role: 'SEO Strategist',
  agencyName: 'MarketLens Workspace',
  email: '',
  notificationsEnabled: true,
  autoRunAi: true,
};

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'website-audit', label: 'Website Audit', icon: Globe },
  { id: 'seo-analysis', label: 'SEO Analysis', icon: SearchCheck },
  { id: 'keyword-research', label: 'Keyword Research', icon: KeyRound },
  { id: 'content-analysis', label: 'Content Analysis', icon: FileText },
  { id: 'technical-seo', label: 'Technical SEO', icon: Wrench },
  { id: 'ai-search', label: 'AI Search Optimization', icon: Radar },
  { id: 'reports', label: 'Reports', icon: FileBarChart2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function validateClientUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return 'Please enter a website URL.';
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'Only HTTP and HTTPS URLs are supported.';
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return 'Please enter a valid domain name (for example, example.com).';
    }
    return null;
  } catch {
    return 'Invalid URL format. Please enter a valid website URL such as https://example.com.';
  }
}

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const [history, setHistory] = useState<AuditResult[]>(() =>
    safeReadJson<AuditResult[]>(STORAGE_KEYS.history, [])
  );
  const [activeAuditId, setActiveAuditId] = useState<string | null>(() => {
    const saved = safeReadJson<AuditResult[]>(STORAGE_KEYS.history, []);
    return saved[0]?.id ?? null;
  });

  const [manualChecksByAudit, setManualChecksByAudit] = useState<
    Record<string, Record<string, boolean>>
  >(() => safeReadJson(STORAGE_KEYS.manualChecks, {}));

  const [extraKeywordsByAudit, setExtraKeywordsByAudit] = useState<
    Record<string, KeywordSuggestion[]>
  >(() => safeReadJson(STORAGE_KEYS.extraKeywords, {}));

  const [profile, setProfile] = useState<UserProfilePrefs>(() => ({
    ...DEFAULT_PROFILE,
    ...safeReadJson<Partial<UserProfilePrefs>>(STORAGE_KEYS.profile, {}),
  }));

  const [integrations, setIntegrations] = useState<ServerIntegrationStatus | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progressStep, setProgressStep] = useState(0);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [isRegeneratingRecs, setIsRegeneratingRecs] = useState(false);

  const [leads, setLeads] = useState<ReportLead[]>(() =>
    safeReadJson<ReportLead[]>(STORAGE_KEYS.leads, [])
  );
  const [pendingDownload, setPendingDownload] = useState<{
    label: string;
    execute: () => void;
  } | null>(null);
  const [downloadToast, setDownloadToast] = useState<string | null>(null);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const activeAudit = useMemo(
    () => history.find((a) => a.id === activeAuditId) ?? history[0] ?? null,
    [history, activeAuditId]
  );

  const currentManualChecks = activeAudit ? manualChecksByAudit[activeAudit.id] ?? {} : {};
  const currentExtraKeywords = activeAudit ? extraKeywordsByAudit[activeAudit.id] ?? [] : [];
  const allActiveKeywords = useMemo(() => {
    if (!activeAudit) return [];
    return [...currentExtraKeywords, ...(activeAudit.ai?.keywords ?? [])];
  }, [activeAudit, currentExtraKeywords]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history.slice(0, 10)));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.manualChecks, JSON.stringify(manualChecksByAudit));
    } catch {
      // Ignore
    }
  }, [manualChecksByAudit]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.extraKeywords, JSON.stringify(extraKeywordsByAudit));
    } catch {
      // Ignore
    }
  }, [extraKeywordsByAudit]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
    } catch {
      // Ignore
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.leads, JSON.stringify(leads.slice(0, 100)));
    } catch {
      // Ignore
    }
  }, [leads]);

  useEffect(() => {
    fetch('/api/config/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setIntegrations(data as ServerIntegrationStatus);
      })
      .catch(() => {
        // Ignore
      });
  }, []);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => {
    if (!isAnalyzing) return;
    const interval = setInterval(() => {
      setProgressStep((prev) => (prev < PROGRESS_STEPS.length - 1 ? prev + 1 : prev));
    }, 2200);
    return () => clearInterval(interval);
  }, [isAnalyzing]);

  const handleAnalyze = async (explicitUrl?: string) => {
    const target = (explicitUrl ?? urlInput).trim();
    const validationError = validateClientUrl(target);
    if (validationError) {
      setAuditError(validationError);
      return;
    }

    setAuditError(null);
    setIsAnalyzing(true);
    setProgressStep(0);

    try {
      const response = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: target, runAi: profile.autoRunAi }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Website audit failed. Please check the URL and try again.');
      }

      const result = payload as AuditResult;
      setHistory((prev) => [result, ...prev.filter((item) => item.id !== result.id)].slice(0, 10));
      setActiveAuditId(result.id);
      setUrlInput(result.crawl.finalUrl);
      setActiveNav('dashboard');
    } catch (err) {
      setAuditError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the audit server. Please check your connection and try again.'
      );
    } finally {
      setIsAnalyzing(false);
      setProgressStep(0);
    }
  };

  const handleBannerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleAnalyze(urlInput);
  };

  const handleToggleManualCheck = (itemId: string) => {
    if (!activeAudit) return;
    setManualChecksByAudit((prev) => {
      const current = prev[activeAudit.id] ?? {};
      return {
        ...prev,
        [activeAudit.id]: {
          ...current,
          [itemId]: !current[itemId],
        },
      };
    });
  };

  const handleAddKeywords = (keywords: KeywordSuggestion[]) => {
    if (!activeAudit || keywords.length === 0) return;
    setExtraKeywordsByAudit((prev) => ({
      ...prev,
      [activeAudit.id]: [...keywords, ...(prev[activeAudit.id] ?? [])],
    }));
  };

  const handleRegenerateRecommendations = async (focusArea?: string) => {
    if (!activeAudit || !activeAudit.ai) return;
    setIsRegeneratingRecs(true);
    try {
      const res = await fetch('/api/recommendations/regenerate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          crawl: activeAudit.crawl,
          issues: activeAudit.issues,
          focusArea,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to regenerate recommendations.');
      setHistory((prev) =>
        prev.map((item) =>
          item.id === activeAudit.id && item.ai
            ? {
                ...item,
                ai: {
                  ...item.ai,
                  recommendations: data.recommendations,
                  generatedAt: data.generatedAt ?? new Date().toISOString(),
                },
              }
            : item
        )
      );
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : 'Unable to regenerate recommendations.');
    } finally {
      setIsRegeneratingRecs(false);
    }
  };

  const requestDownload = (label: string, execute: () => void) => {
    if (!activeAudit) return;
    setPendingDownload({ label, execute });
  };

  const handleDownloadPdf = () => {
    if (!activeAudit) return;
    const targetAudit = activeAudit;
    const targetChecks = currentManualChecks;
    const targetKeywords = allActiveKeywords;
    requestDownload('Executive Audit Report (PDF)', () => {
      const mergedAudit: AuditResult = targetAudit.ai
        ? {
            ...targetAudit,
            ai: {
              ...targetAudit.ai,
              keywords: targetKeywords,
            },
          }
        : targetAudit;
      generateAuditPdf(mergedAudit, targetChecks);
    });
  };

  const handleExportKeywordsCsv = (keywordsToExport?: KeywordSuggestion[]) => {
    if (!activeAudit) return;
    const list = keywordsToExport ?? allActiveKeywords;
    if (list.length === 0) return;
    const url = activeAudit.crawl.finalUrl;
    requestDownload('Keyword Suggestions (CSV)', () => exportKeywordsCsv(list, url));
  };

  const handleExportIssuesCsv = () => {
    if (!activeAudit) return;
    const issues = activeAudit.issues;
    const url = activeAudit.crawl.finalUrl;
    requestDownload('Audit Issues (CSV)', () => exportIssuesCsv(issues, url));
  };

  const handleExportJson = () => {
    if (!activeAudit) return;
    const targetAudit = activeAudit;
    requestDownload('Structured Audit Data (JSON)', () => exportAuditJson(targetAudit));
  };

  const handleLeadSubmit = (info: { name: string; email: string; phone: string }) => {
    if (!pendingDownload || !activeAudit) return;
    const newLead: ReportLead = {
      id: `lead-${Date.now()}`,
      name: info.name,
      email: info.email,
      phone: info.phone,
      reportLabel: pendingDownload.label,
      websiteHostname: activeAudit.crawl.hostname,
      submittedAt: new Date().toISOString(),
    };
    setLeads((prev) => [newLead, ...prev].slice(0, 100));
    const action = pendingDownload.execute;
    const label = pendingDownload.label;
    setPendingDownload(null);
    action();
    setDownloadToast(`Thank you, ${info.name}. Downloading ${label}.`);
    setTimeout(() => setDownloadToast(null), 4500);
  };

  const handleClearHistory = () => {
    setHistory([]);
    setActiveAuditId(null);
    setManualChecksByAudit({});
    setExtraKeywordsByAudit({});
    setUrlInput('');
    setAuditError(null);
  };

  const handleClearLeads = () => {
    setLeads([]);
  };

  const criticalAlerts = useMemo(() => {
    if (!activeAudit || !profile.notificationsEnabled) return [];
    return activeAudit.issues.filter((i) => i.severity === 'Critical' || i.severity === 'High').slice(0, 6);
  }, [activeAudit, profile.notificationsEnabled]);

  const activeNavLabel = NAV_ITEMS.find((item) => item.id === activeNav)?.label ?? 'Dashboard';

  const navigate = (section: NavSection) => {
    setActiveNav(section);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const initials =
    profile.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'ML';

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#09192A] text-slate-200 border-r border-white/10">
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="flex items-center gap-2.5 text-left cursor-pointer"
        >
          <span className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center shrink-0">
            <BarChart3 className="w-4.5 h-4.5 text-white" />
          </span>
          <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
            MarketLens AI
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-300 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left cursor-pointer ${
                isActive
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-300 hover:bg-white/6 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 text-xs shrink-0">
        {activeAudit ? (
          <div>
            <p className="text-slate-400">Active Audit</p>
            <p className="font-mono text-white truncate mt-0.5">{activeAudit.crawl.hostname}</p>
            <p className="text-[#2DD4BF] font-mono tabular-nums mt-0.5">
              Score: {activeAudit.scores.overall.score}/100
            </p>
          </div>
        ) : (
          <p className="text-slate-400">No active audit yet</p>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#06111D] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full shadow-2xl">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-16 bg-[#09192A]/95 backdrop-blur-md border-b border-white/10 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-300 hover:text-white cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0 text-sm">
              <span className="lg:hidden font-display font-bold text-white whitespace-nowrap">
                MarketLens AI
              </span>
              <span className="hidden lg:inline text-slate-400 whitespace-nowrap">
                MarketLens AI
              </span>
              <span className="hidden lg:inline text-slate-600" aria-hidden="true">/</span>
              <span className="hidden lg:inline font-display font-semibold text-white truncate">
                {activeNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {activeAudit && (
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Report
              </button>
            )}

            {/* Notifications Menu */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                aria-label="View audit alerts"
                className="relative p-2 rounded-lg text-slate-300 hover:bg-white/8 hover:text-white transition-colors cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {criticalAlerts.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-[#0E2238] border border-white/15 rounded-xl shadow-2xl p-3 z-40">
                  <div className="flex items-center justify-between pb-2 border-b border-white/10">
                    <span className="font-display text-xs font-semibold text-white">
                      Audit Alerts
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {criticalAlerts.length} priority
                    </span>
                  </div>
                  {criticalAlerts.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">
                      {activeAudit
                        ? 'No critical or high-severity alerts for the active audit.'
                        : 'Run a website audit to view priority issue alerts.'}
                    </p>
                  ) : (
                    <div className="divide-y divide-white/10 max-h-64 overflow-y-auto">
                      {criticalAlerts.map((alert) => (
                        <button
                          key={alert.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            navigate('seo-analysis');
                          }}
                          className="w-full text-left py-2.5 hover:bg-white/5 px-1.5 rounded transition-colors cursor-pointer"
                        >
                          <p className="text-xs font-semibold text-white">{alert.title}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {alert.severity} · {alert.category}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* User Profile Menu */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                aria-label="Open profile menu"
                className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-lg hover:bg-white/8 transition-colors cursor-pointer"
              >
                <span className="w-8 h-8 rounded-lg bg-[#14B8A6]/20 border border-[#14B8A6]/40 text-[#5EEAD4] text-xs font-semibold flex items-center justify-center shrink-0">
                  {initials}
                </span>
                <span className="hidden md:block text-left leading-tight">
                  <span className="block text-xs font-semibold text-white whitespace-nowrap">
                    {profile.name}
                  </span>
                  <span className="block text-[11px] text-slate-400 whitespace-nowrap">
                    {profile.role}
                  </span>
                </span>
              </button>
              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-[#0E2238] border border-white/15 rounded-xl shadow-2xl p-2 z-40">
                  <div className="px-3 py-2 border-b border-white/10">
                    <p className="text-xs font-semibold text-white truncate">{profile.name}</p>
                    <p className="text-[11px] text-slate-400 truncate">{profile.agencyName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('settings');
                    }}
                    className="w-full mt-1 px-3 py-2 rounded-lg text-left text-xs text-slate-200 hover:bg-white/8 flex items-center gap-2 cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5" />
                    Workspace Settings
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Persistent Top Website Audit Banner */}
        <section className="w-full bg-gradient-to-r from-[#0F2A45] via-[#0B1F33] to-[#0A2236] border-b border-[#14B8A6]/35 px-4 sm:px-6 lg:px-8 py-6">
          <div className="max-w-[1440px] mx-auto">
            <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
              <div className="max-w-2xl">
                <h1
                  className="font-display text-xl sm:text-2xl lg:text-[28px] font-bold tracking-tight text-white leading-tight"
                  style={{ textWrap: 'balance' }}
                >
                  Audit any website for SEO, content, technical health, and AI search readiness.
                </h1>
                <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
                  Enter a publicly accessible URL to extract live HTML metadata, headings, links,
                  schema, robots.txt, and sitemap signals — scored transparently and interpreted by AI.
                </p>
              </div>

              <div className="w-full xl:max-w-lg shrink-0">
                <form onSubmit={handleBannerSubmit} className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      inputMode="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://example.com"
                      disabled={isAnalyzing}
                      aria-label="Website URL"
                      className="w-full h-11 pl-10 pr-4 rounded-lg bg-[#06111D] border border-white/20 text-white placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#14B8A6] focus:border-transparent disabled:opacity-70"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isAnalyzing}
                    className="h-11 px-6 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-blue-500/70 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-wait"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Analysing...
                      </>
                    ) : (
                      <>
                        <Search className="w-4 h-4" />
                        Analyse Website
                      </>
                    )}
                  </button>
                </form>

                {!activeAudit && !isAnalyzing && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
                    <span className="text-slate-400">Try a live site:</span>
                    {SAMPLE_SITES.map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => {
                          setUrlInput(sample);
                          handleAnalyze(sample);
                        }}
                        className="text-[#5EEAD4] hover:text-white underline underline-offset-2 transition-colors cursor-pointer"
                      >
                        {sample.replace('https://', '')}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {isAnalyzing && (
              <div className="mt-4 pt-3.5 border-t border-white/10">
                <div className="flex items-center justify-between text-xs text-slate-200 mb-2">
                  <span>{PROGRESS_STEPS[progressStep] ?? 'Processing audit...'}</span>
                  <span className="tabular-nums font-mono text-[#5EEAD4]">
                    {Math.min(100, Math.round(((progressStep + 1) / PROGRESS_STEPS.length) * 100))}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#14B8A6] transition-all duration-500 ease-out"
                    style={{
                      width: `${Math.min(100, ((progressStep + 1) / PROGRESS_STEPS.length) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {auditError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 text-sm text-red-200 bg-red-950/60 border border-red-400/35 rounded-lg px-4 py-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-300" />
                <span>{auditError}</span>
              </div>
            )}
          </div>
        </section>

        {/* Main Workspace Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {activeNav === 'dashboard' && (
            <DashboardView
              audit={activeAudit}
              history={history}
              onSelectAudit={(selected) => {
                setActiveAuditId(selected.id);
                setUrlInput(selected.crawl.finalUrl);
              }}
              onNavigate={navigate}
              onDownloadPdf={handleDownloadPdf}
              onRegenerateRecommendations={handleRegenerateRecommendations}
              isRegeneratingRecs={isRegeneratingRecs}
            />
          )}

          {activeNav === 'website-audit' && (
            <WebsiteAuditView audit={activeAudit} onStartAudit={() => navigate('dashboard')} />
          )}

          {activeNav === 'seo-analysis' && (
            <SeoAnalysisView
              audit={activeAudit}
              onExportIssuesCsv={handleExportIssuesCsv}
              onStartAudit={() => navigate('dashboard')}
            />
          )}

          {activeNav === 'keyword-research' && (
            <KeywordResearchView
              audit={activeAudit}
              extraKeywords={currentExtraKeywords}
              onAddKeywords={handleAddKeywords}
              onExportKeywordsCsv={handleExportKeywordsCsv}
              onStartAudit={() => navigate('dashboard')}
            />
          )}

          {activeNav === 'content-analysis' && (
            <ContentAnalysisView audit={activeAudit} onStartAudit={() => navigate('dashboard')} />
          )}

          {activeNav === 'technical-seo' && (
            <TechnicalSeoView
              audit={activeAudit}
              manualChecks={currentManualChecks}
              onToggleManualCheck={handleToggleManualCheck}
              onStartAudit={() => navigate('dashboard')}
            />
          )}

          {activeNav === 'ai-search' && (
            <AiSearchView audit={activeAudit} onStartAudit={() => navigate('dashboard')} />
          )}

          {activeNav === 'reports' && (
            <ReportsView
              audit={activeAudit}
              allKeywords={allActiveKeywords}
              manualChecks={currentManualChecks}
              onDownloadPdf={handleDownloadPdf}
              onExportKeywordsCsv={() => handleExportKeywordsCsv(allActiveKeywords)}
              onExportIssuesCsv={handleExportIssuesCsv}
              onExportJson={handleExportJson}
              onStartAudit={() => navigate('dashboard')}
            />
          )}

          {activeNav === 'settings' && (
            <SettingsView
              profile={profile}
              onUpdateProfile={setProfile}
              integrations={integrations}
              historyCount={history.length}
              onClearHistory={handleClearHistory}
              leads={leads}
              onClearLeads={handleClearLeads}
            />
          )}
        </main>

        <footer className="border-t border-white/10 bg-[#09192A] px-4 sm:px-6 lg:px-8 py-3.5 text-xs text-slate-400 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          <span>MarketLens AI – Digital Marketing Audit Tool</span>
          <span>Measured HTML data is separated from AI-generated strategic estimates.</span>
        </footer>
      </div>

      {/* Lead Capture Modal for Report Downloads */}
      <LeadCaptureModal
        open={Boolean(pendingDownload)}
        reportLabel={pendingDownload?.label ?? 'Audit Report'}
        websiteHostname={activeAudit?.crawl.hostname ?? ''}
        defaultValues={{
          name: leads[0]?.name ?? '',
          email: leads[0]?.email ?? profile.email ?? '',
          phone: leads[0]?.phone ?? '',
        }}
        onClose={() => setPendingDownload(null)}
        onSubmit={handleLeadSubmit}
      />

      {/* Download Confirmation Toast */}
      {downloadToast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-[#0E2238] border border-[#14B8A6]/50 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-2xl"
        >
          <CheckCircle2 className="w-4 h-4 text-[#2DD4BF] shrink-0" />
          <span>{downloadToast}</span>
        </div>
      )}
    </div>
  );
}
