import Image from 'next/image';
import { BookOpen, FileText, ShieldCheck, Youtube } from 'lucide-react';

export default function HomePage() {
  return (
    <main className="min-h-screen bg-white text-neutral-900">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-center px-6 py-20 text-center">
        <Image
          src="/logo.png"
          alt="UniPYQ — A CodeLABS Project"
          width={260}
          height={260}
          priority
          className="-my-10 h-auto w-60 select-none"
        />

        <span className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-medium text-emerald-800">
          <ShieldCheck className="h-3.5 w-3.5" />
          MVP Scaffold (Local Dev Branch)
        </span>

        <h1 className="mt-6 max-w-2xl text-3xl font-semibold tracking-tight text-neutral-900 sm:text-4xl">
          Free university PYQs, notes, and curated video resources.
        </h1>

        <p className="mt-4 max-w-xl text-base text-neutral-600">
          Organised by university, institute, programme, scheme, semester, and
          subject. Open browsing with no login required.
        </p>

        <div className="mt-12 grid w-full max-w-3xl gap-4 text-left sm:grid-cols-3">
          <div className="rounded-xl border border-neutral-200 p-5">
            <FileText className="h-5 w-5 text-emerald-600" />
            <h2 className="mt-3 font-medium text-neutral-900">PYQ Archive</h2>
            <p className="mt-1 text-sm text-neutral-600">
              End-sem &amp; mid-sem papers indexed by subject code and session.
            </p>
          </div>
          <div className="rounded-xl border border-neutral-200 p-5">
            <BookOpen className="h-5 w-5 text-emerald-600" />
            <h2 className="mt-3 font-medium text-neutral-900">Class Notes</h2>
            <p className="mt-1 text-sm text-neutral-600">
              CR-submitted and moderator-reviewed notes with clear attribution.
            </p>
          </div>
          <div className="rounded-xl border border-neutral-200 p-5">
            <Youtube className="h-5 w-5 text-emerald-600" />
            <h2 className="mt-3 font-medium text-neutral-900">Video Links</h2>
            <p className="mt-1 text-sm text-neutral-600">
              Privacy-friendly YouTube embeds curated per syllabus topic.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
