/**
 * The site's story as a simple up-and-down timeline (two sides from md up).
 */
export default function TimelineSection({ timeline = [] }) {
  return (
    <section className="mb-10 sm:mb-14">
      <div className="mb-6 flex items-center gap-3">
        <span className="h-5 w-1 rounded-full bg-sk-primary" />
        <h2 className="text-lg font-bold uppercase tracking-widest text-sk-text sm:text-xl">Our journey</h2>
      </div>

      <ol className="relative">
        {/* The line */}
        <span aria-hidden className="absolute bottom-2 left-[15px] top-2 w-0.5 rounded-full bg-sk-border-strong md:left-1/2 md:-translate-x-1/2" />

        {timeline.map(({ year, title, desc }, i) => {
          const right = i % 2 === 1;
          return (
            <li key={`${title}-${i}`} className="relative mb-6 pl-12 last:mb-0 md:grid md:grid-cols-2 md:gap-12 md:pl-0">
              {/* Dot */}
              <span
                aria-hidden
                className="absolute left-0 top-4 flex h-8 w-8 items-center justify-center rounded-full border-2 border-sk-primary bg-sk-bg-card text-[11px] font-bold text-sk-primary shadow-sm md:left-1/2 md:-translate-x-1/2"
              >
                {i + 1}
              </span>

              <div className={right ? "md:col-start-2" : "md:col-start-1 md:text-right"}>
                <div className="rounded-2xl border border-sk-border bg-sk-bg-card p-5 shadow-sm transition hover:border-sk-primary/40 hover:shadow-md">
                  <span className="inline-block rounded-full bg-sk-primary-light px-3 py-0.5 text-xs font-bold tracking-widest text-sk-primary-text">
                    {year}
                  </span>
                  <h3 className="mt-2 text-base font-bold text-sk-text">{title}</h3>
                  {desc && <p className="mt-1.5 text-sm leading-relaxed text-sk-text-muted">{desc}</p>}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
