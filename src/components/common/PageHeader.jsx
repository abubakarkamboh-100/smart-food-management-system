export default function PageHeader({ eyebrow, title, subtitle, children }) {
  return (
    <section className="bg-light-green/70 border-b border-primary/10 py-14 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          {eyebrow && (
            <span className="inline-flex items-center rounded-full bg-white px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-primary shadow-sm border border-primary/10">
              {eyebrow}
            </span>
          )}
          <h1 className="mt-4 font-heading text-3xl font-bold tracking-tight text-dark-green sm:text-4xl lg:text-5xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-4 text-base text-dark-green/75 sm:text-lg leading-relaxed">
              {subtitle}
            </p>
          )}
          {children && <div className="mt-6">{children}</div>}
        </div>
      </div>
    </section>
  );
}
