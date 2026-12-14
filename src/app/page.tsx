import Image from 'next/image';
import { ThemeToggle } from '@/components/theme/ThemeToggle';

export default function ComingSoonPage() {
  return (
    <main className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-white px-6 py-8 dark:bg-[#0b0d12]">
      <div className="fixed right-4 top-4 z-30">
        <ThemeToggle />
      </div>
      {/* Top-left corner arc */}
      <svg
        className="pointer-events-none absolute left-0 top-0 z-0 h-40 w-40 sm:h-72 sm:w-72 dark:opacity-35"
        viewBox="0 0 320 320"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="0" cy="0" r="220" stroke="#FDF2F3" strokeWidth="64" />
        <path
          d="M-20 140C72 132 132 72 140 -20"
          stroke="#BC363E"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M-15 196C106 184 184 106 196 -15"
          stroke="#F0A4AB"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="176" cy="96" r="6" fill="#BC363E" />
        <circle cx="88" cy="184" r="4.5" fill="#262626" />
      </svg>

      {/* Bottom-right corner arc */}
      <svg
        className="pointer-events-none absolute bottom-0 right-0 z-0 h-40 w-40 sm:h-72 sm:w-72 dark:opacity-35"
        viewBox="0 0 320 320"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="320" cy="320" r="220" stroke="#FDF2F3" strokeWidth="64" />
        <path
          d="M340 180C248 188 188 248 180 340"
          stroke="#BC363E"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M335 124C214 136 136 214 124 335"
          stroke="#F0A4AB"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="144" cy="224" r="6" fill="#BC363E" />
        <circle cx="232" cy="136" r="4.5" fill="#262626" />
      </svg>

      <section
        aria-label="UNIPYQ Coming Soon"
        className="relative z-10 flex flex-col items-center text-center"
      >
        <Image
          src="/logo.png"
          alt="UNIPYQ - A CodeLABS Project"
          width={520}
          height={520}
          priority
          className="-my-[14%] h-auto w-[min(520px,88vw)] select-none dark:hidden"
        />
        <Image
          src="/logo-dark.png"
          alt="UNIPYQ - A CodeLABS Project"
          width={520}
          height={520}
          priority
          className="-my-[14%] hidden h-auto w-[min(520px,88vw)] select-none dark:block"
        />

        <div className="mt-3 flex flex-col items-center gap-3.5">
          <span
            className="h-0.5 w-10 rounded-full bg-[#BC363E]"
            aria-hidden="true"
          />
          <h1 className="font-serif text-2xl italic tracking-wide text-neutral-800 sm:text-3xl dark:text-neutral-200">
            Coming Soon
          </h1>
        </div>
      </section>
    </main>
  );
}
