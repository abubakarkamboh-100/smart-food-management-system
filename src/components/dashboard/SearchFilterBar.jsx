import { Search, SlidersHorizontal } from 'lucide-react';
import Card from '../common/Card';
import Button from '../common/Button';

export default function SearchFilterBar({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  filters = [],
  onReset,
}) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-dark-green/45" />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full rounded-xl border border-dark-green/15 bg-white py-2.5 pl-10 pr-3.5 text-sm text-dark-green placeholder:text-dark-green/40 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {filters.map((filter) => (
            <select
              key={filter.label}
              aria-label={filter.label}
              value={filter.value}
              onChange={(e) => filter.onChange(e.target.value)}
              className="rounded-xl border border-dark-green/15 bg-white px-3.5 py-2.5 text-sm text-dark-green focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {filter.options.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          ))}

          {onReset && (
            <Button variant="outline" size="sm" onClick={onReset}>
              <SlidersHorizontal className="h-4 w-4" />
              Reset
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
