import { CheckCircle2, MinusCircle, Trash2 } from 'lucide-react';
import type { ServerIntegrationStatus, UserProfilePrefs } from '../types/audit.ts';
import type { ReportLead } from './LeadCaptureModal.tsx';

interface SettingsViewProps {
  profile: UserProfilePrefs;
  onUpdateProfile: (next: UserProfilePrefs) => void;
  integrations: ServerIntegrationStatus | null;
  historyCount: number;
  onClearHistory: () => void;
  leads: ReportLead[];
  onClearLeads: () => void;
}

export function SettingsView({
  profile,
  onUpdateProfile,
  integrations,
  historyCount,
  onClearHistory,
  leads,
  onClearLeads,
}: SettingsViewProps) {
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="font-display text-2xl font-bold text-white">Settings</h2>
        <p className="text-sm text-slate-300 mt-1">
          Manage your workspace profile, audit preferences, data provider connectivity, and local history.
        </p>
      </div>

      {/* Profile Preferences */}
      <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5 lg:p-6">
        <h3 className="font-display text-base font-semibold text-white pb-3 border-b border-white/10">
          Workspace Profile (Saved Locally)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Full Name</span>
            <input
              type="text"
              value={profile.name}
              onChange={(e) => onUpdateProfile({ ...profile, name: e.target.value })}
              className="mt-1 w-full h-10 px-3 rounded-lg border border-white/15 bg-[#06111D] text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Role / Title</span>
            <input
              type="text"
              value={profile.role}
              onChange={(e) => onUpdateProfile({ ...profile, role: e.target.value })}
              className="mt-1 w-full h-10 px-3 rounded-lg border border-white/15 bg-[#06111D] text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Agency or Company</span>
            <input
              type="text"
              value={profile.agencyName}
              onChange={(e) => onUpdateProfile({ ...profile, agencyName: e.target.value })}
              className="mt-1 w-full h-10 px-3 rounded-lg border border-white/15 bg-[#06111D] text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">Work Email</span>
            <input
              type="email"
              value={profile.email}
              onChange={(e) => onUpdateProfile({ ...profile, email: e.target.value })}
              className="mt-1 w-full h-10 px-3 rounded-lg border border-white/15 bg-[#06111D] text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </label>
        </div>

        <div className="mt-5 pt-4 border-t border-white/10 space-y-3">
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <span className="text-sm font-medium text-white">Run AI interpretation automatically</span>
              <span className="block text-xs text-slate-400">
                When enabled, website audits run Gemini AI analysis immediately after live HTML crawling.
              </span>
            </div>
            <input
              type="checkbox"
              checked={profile.autoRunAi}
              onChange={(e) => onUpdateProfile({ ...profile, autoRunAi: e.target.checked })}
              className="w-4 h-4 accent-[#2563EB]"
            />
          </label>
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <span className="text-sm font-medium text-white">Show audit alert notifications</span>
              <span className="block text-xs text-slate-400">
                Displays critical issue alerts in the top navigation bell menu after each audit.
              </span>
            </div>
            <input
              type="checkbox"
              checked={profile.notificationsEnabled}
              onChange={(e) =>
                onUpdateProfile({ ...profile, notificationsEnabled: e.target.checked })
              }
              className="w-4 h-4 accent-[#2563EB]"
            />
          </label>
        </div>
      </section>

      {/* Server Data Integrations Status */}
      <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5 lg:p-6">
        <h3 className="font-display text-base font-semibold text-white pb-3 border-b border-white/10">
          Connected Data Providers (Server-Side)
        </h3>
        <p className="text-xs text-slate-400 mt-2">
          External API credentials are managed securely in server environment secrets rather than in the browser.
        </p>

        <div className="divide-y divide-white/10 mt-3">
          {[
            {
              name: 'Google Gemini AI',
              detail: 'Powers audit interpretation, keyword strategy, content outlines, and AEO/GEO analysis.',
              connected: Boolean(integrations?.geminiConfigured),
              envNote: 'Configured via server secret GEMINI_API_KEY',
            },
            {
              name: 'Google PageSpeed Insights API',
              detail: 'Provides live mobile Lighthouse scores and Core Web Vitals (LCP, INP, CLS).',
              connected: Boolean(integrations?.pageSpeedConfigured),
              envNote: 'Optional server variable PAGESPEED_API_KEY',
            },
            {
              name: 'Backlink Intelligence Provider',
              detail: 'Required for verified backlink counts, referring domains, and Domain Authority.',
              connected: false,
              envNote: 'Not connected — qualitative assessment displayed instead',
            },
            {
              name: 'Keyword Search Volume API',
              detail: 'Required for verified Google monthly search volume, CPC, and difficulty scores.',
              connected: false,
              envNote: 'Not connected — AI-estimated competition displayed instead',
            },
          ].map((provider) => (
            <div key={provider.name} className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-white">{provider.name}</h4>
                <p className="text-xs text-slate-300 mt-0.5">{provider.detail}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{provider.envNote}</p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 whitespace-nowrap ${
                  provider.connected ? 'text-emerald-400' : 'text-slate-400'
                }`}
              >
                {provider.connected ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Connected
                  </>
                ) : (
                  <>
                    <MinusCircle className="w-4 h-4" />
                    Not connected
                  </>
                )}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Transparent Scoring Formula */}
      <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5 lg:p-6">
        <h3 className="font-display text-base font-semibold text-white pb-3 border-b border-white/10">
          Transparent Scoring Weights
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4">
          {[
            { name: 'SEO Score', weight: '30%' },
            { name: 'Content Quality', weight: '25%' },
            { name: 'Technical SEO', weight: '25%' },
            { name: 'AI Search (AEO/GEO)', weight: '20%' },
          ].map((w) => (
            <div key={w.name} className="bg-[#09192A] border border-white/10 rounded-lg p-3.5">
              <p className="text-xs text-slate-400">{w.name}</p>
              <p className="font-display text-xl font-bold text-white tabular-nums mt-1">
                {w.weight}
              </p>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-400 mt-3">
          Scores are calculated strictly from measurable crawl criteria. Any criterion that cannot be
          measured (for example, PageSpeed Core Web Vitals when no API key is configured) is marked
          unavailable and excluded from the denominator.
        </p>
      </section>

      {/* Captured Report Leads */}
      <section className="bg-[#0E2238] border border-white/10 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Report Download Leads
            </h3>
            <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
              {leads.length} submission(s) collected from the download form in this browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClearLeads}
            disabled={leads.length === 0}
            className="px-3.5 py-2 rounded-lg border border-red-400/40 text-red-300 hover:bg-red-950/50 disabled:opacity-40 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Leads
          </button>
        </div>

        {leads.length === 0 ? (
          <p className="px-5 py-6 text-xs text-slate-400">
            No leads captured yet. Details submitted before downloading a report will appear here.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 bg-[#09192A]/60 text-left text-xs font-medium text-slate-400">
                  <th className="px-5 py-2.5">Name</th>
                  <th className="px-4 py-2.5">Email</th>
                  <th className="px-4 py-2.5">Phone</th>
                  <th className="px-4 py-2.5">Report</th>
                  <th className="px-5 py-2.5 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-white/4">
                    <td className="px-5 py-2.5 text-xs font-medium text-white whitespace-nowrap">
                      {lead.name}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-200 whitespace-nowrap">
                      {lead.email}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-mono text-slate-300 whitespace-nowrap">
                      {lead.phone}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-300">
                      {lead.reportLabel}
                      <span className="block text-[11px] font-mono text-slate-500">
                        {lead.websiteHostname}
                      </span>
                    </td>
                    <td className="px-5 py-2.5 text-right text-xs text-slate-400 tabular-nums whitespace-nowrap">
                      {new Date(lead.submittedAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Local Data Management */}
      <section className="bg-[#0E2238] border border-white/10 rounded-xl p-5 lg:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="font-display text-base font-semibold text-white">
            Saved Audit History
          </h3>
          <p className="text-xs text-slate-300 mt-1 tabular-nums">
            {historyCount} audit record(s) and manual checklist review marks stored in this browser.
          </p>
        </div>
        <button
          type="button"
          onClick={onClearHistory}
          disabled={historyCount === 0}
          className="px-4 py-2 rounded-lg border border-red-400/40 text-red-300 hover:bg-red-950/50 disabled:opacity-40 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear Saved Audits
        </button>
      </section>
    </div>
  );
}
