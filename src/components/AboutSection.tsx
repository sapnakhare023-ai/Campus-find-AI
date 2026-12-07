import {
  ArrowRight,
  Bot,
  Camera,
  CheckCircle2,
  CopyCheck,
  Database,
  Globe,
  Layers,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

interface AboutSectionProps {
  onStartSearch: () => void;
  onOpenReport: () => void;
}

export function PoweredByGeminiSection({
  onOpenAbout,
}: {
  onOpenAbout: () => void;
}) {
  return (
    <section
      aria-label="Powered by Google Gemini"
      className="rounded-2xl border border-indigo-200/70 bg-gradient-to-br from-blue-50/70 via-white to-indigo-50/60 p-6 sm:p-7"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-indigo-100 pb-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold tracking-wide text-indigo-700 uppercase">
            Powered by Google Gemini
          </p>
          <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900">
            How AI Semantic &amp; Multimodal Matching Works
          </h2>
        </div>
        <button
          type="button"
          onClick={onOpenAbout}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-indigo-800 whitespace-nowrap shrink-0"
        >
          <span>Read Full Architecture &amp; How It Works</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200/90 bg-white p-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <Globe className="h-4 w-4" aria-hidden="true" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-slate-900">
            Multilingual Semantics
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Understands English, Hindi, and Hinglish meaning—connecting phrases
            like &ldquo;black bag library ke paas&rdquo; to stored campus
            records.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
            <Camera className="h-4 w-4" aria-hidden="true" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-slate-900">
            Visual Photo Matching
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Inspects uploaded photos for object type, colors, stickers, and
            brand clues before ranking matching found items.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <CopyCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-slate-900">
            Duplicate Prevention
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Compares every new found-item report against existing entries to
            flag likely duplicates before writing to SQLite.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-slate-900">
            Server-Side Security
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            All Gemini API calls execute on Express backend routes with masked
            personal contacts and desk claim verification.
          </p>
        </div>
      </div>
    </section>
  );
}

export function AboutSection({
  onStartSearch,
  onOpenReport,
}: AboutSectionProps) {
  return (
    <section
      aria-label="About CampusFind AI and How It Works"
      className="space-y-8"
    >
      {/* Problem & Solution Overview */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold tracking-wide text-indigo-700 uppercase">
            About CampusFind AI
          </p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl text-balance">
            Built to solve fragmented campus lost-and-found recovery
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
            On university campuses, misplaced laptops, headphones, IDs, and
            water bottles end up across dozens of building desks, group chats,
            and static spreadsheets. Keyword search breaks whenever a finder
            writes &ldquo;charcoal sleeve with power brick&rdquo; while the
            student searches &ldquo;black MacBook bag&rdquo; or types in
            Hinglish.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-5">
            <h3 className="text-sm font-bold text-slate-900">
              Traditional Lost &amp; Found Systems
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                • Exact keyword matching misses synonyms, nicknames, and
                regional phrasing.
              </li>
              <li>
                • Fragmented logs across libraries, labs, and student unions
                create duplicate records.
              </li>
              <li>
                • Open spreadsheets expose student emails or lack ownership
                proof checks.
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-5">
            <h3 className="text-sm font-bold text-blue-950">
              The CampusFind AI Approach
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-700">
              <li>
                • Semantic &amp; visual matching powered by Google Gemini across
                English, Hindi, and Hinglish.
              </li>
              <li>
                • Automatic duplicate detection before saving newly found campus
                items.
              </li>
              <li>
                • Masked finder contacts and structured ownership-proof claim
                verification at campus desks.
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* How Semantic Matching Works */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="border-b border-slate-200 pb-4">
          <h3 className="text-lg font-bold tracking-tight text-slate-900">
            How Semantic Matching Works
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Every search query runs a real server-side Gemini inference pass over
            unclaimed SQLite records and returns structured JSON scores.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-4">
          <div className="rounded-xl border border-slate-200 p-4">
            <span className="font-mono text-xs font-semibold text-blue-700">
              01. Input
            </span>
            <h4 className="mt-2 text-sm font-bold text-slate-900">
              Natural Query or Photo
            </h4>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Students describe what they lost in English, Hindi, or Hinglish,
              upload a photo, or use the guided AI Assistant.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <span className="font-mono text-xs font-semibold text-indigo-700">
              02. Gemini Context
            </span>
            <h4 className="mt-2 text-sm font-bold text-slate-900">
              Structured Inventory Compare
            </h4>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              The Express backend sends the query alongside unclaimed SQLite
              records to Google Gemini using a strict JSON schema.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <span className="font-mono text-xs font-semibold text-blue-700">
              03. Ranked Output
            </span>
            <h4 className="mt-2 text-sm font-bold text-slate-900">
              Scores &amp; Explanations
            </h4>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Gemini scores similarity from 0–100, lists matching attributes,
              and explains why each item fits—never fabricating nonexistent IDs.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <span className="font-mono text-xs font-semibold text-emerald-700">
              04. Verification
            </span>
            <h4 className="mt-2 text-sm font-bold text-slate-900">
              Secure Desk Claim
            </h4>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Students submit hidden ownership proof for desk staff approval,
              updating item status and recovery analytics in real time.
            </p>
          </div>
        </div>
      </div>

      {/* Where Gemini API & SQLite Are Used */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              Where Google Gemini API Is Used
            </h3>
          </div>
          <ul className="mt-4 space-y-3 text-sm text-slate-600">
            <li className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-blue-700"
                aria-hidden="true"
              />
              <span>
                <strong className="text-slate-900">Multilingual Match:</strong>{' '}
                <code className="font-mono text-xs text-slate-700">
                  POST /api/match
                </code>{' '}
                evaluates English, Hindi, and Hinglish descriptions semantically.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-blue-700"
                aria-hidden="true"
              />
              <span>
                <strong className="text-slate-900">Visual Photo Search:</strong>{' '}
                <code className="font-mono text-xs text-slate-700">
                  POST /api/match-image
                </code>{' '}
                extracts item attributes from JPEG/PNG/WebP uploads.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-blue-700"
                aria-hidden="true"
              />
              <span>
                <strong className="text-slate-900">Duplicate Detection:</strong>{' '}
                <code className="font-mono text-xs text-slate-700">
                  POST /api/items/check-duplicate
                </code>{' '}
                prevents duplicate found-item logs before persistence.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Bot
                className="mt-0.5 h-4 w-4 shrink-0 text-indigo-700"
                aria-hidden="true"
              />
              <span>
                <strong className="text-slate-900">AI Intake Assistant:</strong>{' '}
                <code className="font-mono text-xs text-slate-700">
                  POST /api/assistant
                </code>{' '}
                converses with students to refine clues into one-click searches.
              </span>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              Security, Persistence &amp; Analytics
            </h3>
          </div>
          <ul className="mt-4 space-y-3 text-sm text-slate-600">
            <li className="flex items-start gap-2.5">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <span>
                API credentials are read exclusively from secure server
                environment configuration and never sent to the browser.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Database
                className="mt-0.5 h-4 w-4 shrink-0 text-blue-700"
                aria-hidden="true"
              />
              <span>
                Found items and verification claims are stored in SQLite using
                parameterized queries and power live analytics aggregations.
              </span>
            </li>
          </ul>

          <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={onStartSearch}
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
            >
              Try AI Semantic Search
            </button>
            <button
              type="button"
              onClick={onOpenReport}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Report a Found Item
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
