import Card from './Card';

export default function StatCard({ icon: Icon, value, label, sublabel, accentColor = 'primary' }) {
  const iconBg =
    accentColor === 'accent' ? 'bg-accent/15 text-accent-dark' : 'bg-light-green text-primary';

  return (
    <Card hover className="flex flex-col justify-between">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-heading text-3xl font-bold text-dark-green tracking-tight">{value}</p>
          <p className="mt-1 text-sm font-semibold text-dark-green/85">{label}</p>
        </div>
        {Icon && (
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {sublabel && <p className="mt-3 text-xs text-dark-green/60">{sublabel}</p>}
    </Card>
  );
}
