import type { Locale } from "@/lib/i18n";

// Ekran przerwy — JEDYNE, co widzi odwiedzający, gdy w panelu włączono tryb
// przerwy. Statyczny (bez menu, formularzy i linków do podstron).
export default function ClosedPage({
  locale,
  title,
  text,
  logoUrl,
}: {
  locale: Locale;
  title: string;
  text: string;
  logoUrl?: string | null;
}) {
  const pl = locale === "pl";
  const heading = title || (pl ? "Mysterium robi sobie przerwę" : "Mysterium is taking a break");
  const body =
    text ||
    (pl
      ? "Wracamy do Was na wiosnę po przerwie.\nDo zobaczenia!"
      : "We'll be back in spring after a short break.\nSee you soon!");
  const other = pl ? "en" : "pl";

  return (
    <main
      className="min-h-screen flex items-center justify-center text-center px-6 relative"
      style={{ background: "radial-gradient(ellipse at 50% 30%,rgba(13,61,58,.45),transparent 70%),var(--navy-dd)" }}
    >
      <div className="relative z-[1] max-w-[640px]">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt="Mysterium" className="mx-auto mb-6" style={{ height: 96, filter: "drop-shadow(0 0 14px rgba(201,168,76,.4))" }} />
        ) : (
          <svg viewBox="0 0 100 140" fill="none" className="mx-auto mb-6" style={{ width: 64, height: 90, filter: "drop-shadow(0 0 14px rgba(201,168,76,.4))" }} aria-hidden>
            <defs>
              <linearGradient id="cpkh" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#F5E4B0" /><stop offset=".5" stopColor="#C9A84C" /><stop offset="1" stopColor="#8B6914" />
              </linearGradient>
            </defs>
            <circle cx="50" cy="46" r="30" stroke="url(#cpkh)" strokeWidth="6" />
            <path d="M50 72 L66 126 H34 Z" stroke="url(#cpkh)" strokeWidth="6" strokeLinejoin="round" />
            <circle cx="50" cy="46" r="13" fill="rgba(201,168,76,.16)" />
          </svg>
        )}
        <div className="font-display text-gold-grad text-lg tracking-[6px] mb-8">MYSTERIUM</div>
        <h1 className="font-display text-gold-grad shimmer font-bold mb-5" style={{ fontSize: "clamp(28px,6vw,52px)", lineHeight: 1.1 }}>
          {heading}
        </h1>
        <div className="mx-auto mb-6" style={{ width: 120, height: 1, background: "linear-gradient(90deg,transparent,var(--gold),transparent)" }} />
        <p className="text-[17px] leading-[1.9] whitespace-pre-line" style={{ color: "var(--muted)" }}>{body}</p>
        <a href={`/${other}`} className="inline-block mt-10 font-serif text-[11px] tracking-[3px] uppercase no-underline" style={{ color: "var(--dim)" }}>
          {other.toUpperCase()}
        </a>
      </div>
    </main>
  );
}
