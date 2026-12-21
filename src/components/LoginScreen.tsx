import React from 'react';
import { ArrowRight, ShieldCheck, Globe2, Factory } from 'lucide-react';
import { ASSETS } from '../data/seedData';
import { useERP } from '../context/ERPContext';

export function LoginScreen() {
  const { signInWithGoogle, enterDemoWorkspace, state, setLanguage } = useERP();
  const lang = state.company.language;

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white dark:bg-slate-950">
      {/* Left Visual Manufacturing Column */}
      <div className="relative hidden lg:flex lg:col-span-7 flex-col justify-between overflow-hidden bg-navy-950 p-10 text-white">
        <img
          src={ASSETS.factoryHero}
          alt="Modern garments manufacturing floor in Dhaka"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/75 to-navy-900/60" />

        <div className="relative z-10 flex items-center gap-4">
          {state.company.logoUrl ? (
            <div className="overflow-hidden rounded-lg border border-amber-300/35 bg-[#0a3525] shadow-xl">
              <img
                src={state.company.logoUrl}
                alt={`${state.company.shortName} — ${state.company.tagline}`}
                className="block h-16 xl:h-20 w-auto object-contain"
              />
            </div>
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-300/40 bg-[#0a3525] text-amber-100 font-bold text-base tracking-tight">
              {state.company.logoText}
            </div>
          )}
          <div>
            <div className="text-lg font-bold tracking-tight">{state.company.shortName} ERP</div>
            <div className="text-xs text-slate-300">{state.company.tagline}</div>
          </div>
        </div>

        <div className="relative z-10 max-w-xl">
          <h1 className="text-4xl font-bold leading-tight tracking-tight text-white [text-wrap:balance]">
            {lang === 'bn'
              ? 'বাংলাদেশের গার্মেন্টস ফ্যাক্টরির পূর্ণাঙ্গ ডিজিটাল ইআরপি'
              : 'Integrated Apparel Manufacturing ERP for Export Factories'}
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            {lang === 'bn'
              ? 'অর্ডার, উৎপাদন, ইনভেন্টরি, অটো কস্টিং, CAD ফ্যাব্রিক বুকিং, এইচআর ও বেতন, কোয়ালিটি, শিপমেন্ট এবং ডাবল-এন্ট্রি অ্যাকাউন্টিং—সবকিছু এক প্ল্যাটফর্মে।'
              : 'Manage denim, T-shirts, gabardine, chinos, woven shirts, polo shirts, and panjabi workflows—from buyer PO and CAD marker booking to sewing WIP, AQL inspection, export CBM, and double-entry accounting.'}
          </p>

          <div className="mt-8 grid grid-cols-3 gap-6 border-t border-white/15 pt-6">
            <div>
              <Factory className="h-4 w-4 text-sky-300 mb-2" />
              <div className="text-sm font-semibold">Multi-Unit Control</div>
              <div className="text-xs text-slate-300 mt-0.5">Ashulia &amp; Gazipur lines</div>
            </div>
            <div>
              <ShieldCheck className="h-4 w-4 text-sky-300 mb-2" />
              <div className="text-sm font-semibold">Role-Based Access</div>
              <div className="text-xs text-slate-300 mt-0.5">13 factory RBAC roles</div>
            </div>
            <div>
              <Globe2 className="h-4 w-4 text-sky-300 mb-2" />
              <div className="text-sm font-semibold">BDT · USD · EUR · GBP</div>
              <div className="text-xs text-slate-300 mt-0.5">English &amp; বাংলা ready</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-400">
          {state.company.address} · Timezone: Asia/Dhaka
        </div>
      </div>

      {/* Right Authentication Panel */}
      <div className="lg:col-span-5 flex flex-col justify-between p-6 sm:p-10 lg:p-12">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:hidden">
            {state.company.logoUrl ? (
              <div className="overflow-hidden rounded-md border border-amber-300/30 bg-[#0a3525]">
                <img
                  src={state.company.logoUrl}
                  alt={`${state.company.shortName} logo`}
                  className="block h-10 w-auto object-contain"
                />
              </div>
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-md border border-amber-300/40 bg-[#0a3525] text-amber-100 font-bold text-xs">
                {state.company.logoText}
              </div>
            )}
            <span className="font-bold text-slate-900 dark:text-white">
              {state.company.shortName} ERP
            </span>
          </div>
          <div className="ml-auto flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                lang === 'en'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLanguage('bn')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                lang === 'bn'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              বাংলা
            </button>
          </div>
        </div>

        <div className="mx-auto w-full max-w-sm my-auto py-10">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {lang === 'bn' ? 'সিস্টেমে প্রবেশ করুন' : 'Sign in to ERP Workspace'}
          </h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'লাইভ ফায়ারবেস ডেটাবেস ব্যবহার করতে গুগল অ্যাকাউন্ট দিয়ে সাইন ইন করুন অথবা ডেমো ওয়ার্কস্পেস দেখুন।'
              : 'Authenticate with Google to connect to Cloud Firestore, or explore the full ERP with sample Bangladesh factory data.'}
          </p>

          <div className="mt-8 space-y-3">
            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full flex items-center justify-center gap-3 rounded-lg bg-navy-800 hover:bg-navy-700 px-4 py-3 text-sm font-semibold text-white transition-colors cursor-pointer"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#fff" d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z" />
              </svg>
              <span>{lang === 'bn' ? 'Google দিয়ে সাইন ইন করুন' : 'Sign in with Google'}</span>
            </button>

            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200 dark:border-slate-800" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-white dark:bg-slate-950 px-3 text-xs text-slate-500">
                  {lang === 'bn' ? 'অথবা' : 'or'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={enterDemoWorkspace}
              className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
            >
              <span>{lang === 'bn' ? 'ডেমো ওয়ার্কস্পেসে প্রবেশ করুন' : 'Open Demo Factory Workspace'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-6 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5 text-xs text-slate-600 dark:text-slate-400">
            <div className="font-semibold text-slate-800 dark:text-slate-200 mb-1">
              Demo vs. Production Environment
            </div>
            Demo mode runs locally with realistic seed data and resets anytime from Settings. Live mode syncs authenticated records to Cloud Firestore under role-based security rules.
          </div>
        </div>

        <div className="text-xs text-slate-400">
          © 2026 {state.company.name} · Secured by Firebase Auth &amp; Firestore
        </div>
      </div>
    </div>
  );
}
