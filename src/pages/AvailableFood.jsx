import { useMemo, useState } from 'react';
import { Info, Search, SlidersHorizontal, X } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import FoodCard from '../components/food/FoodCard';
import {
  demoFoodListings,
  foodCategories,
  foodStatuses,
} from '../data/foodListings';

export default function AvailableFood() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [selectedStatus, setSelectedStatus] = useState('All Statuses');
  const [selectedItem, setSelectedItem] = useState(null);

  const filteredListings = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return demoFoodListings.filter((item) => {
      const matchesCategory =
        selectedCategory === 'All Categories' || item.category === selectedCategory;
      const matchesStatus =
        selectedStatus === 'All Statuses' || item.status === selectedStatus;
      const matchesQuery =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) ||
        item.pickupLocation.toLowerCase().includes(query) ||
        item.storage.toLowerCase().includes(query);
      return matchesCategory && matchesStatus && matchesQuery;
    });
  }, [searchQuery, selectedCategory, selectedStatus]);

  const handleReset = () => {
    setSearchQuery('');
    setSelectedCategory('All Categories');
    setSelectedStatus('All Statuses');
  };

  return (
    <div>
      <PageHeader
        eyebrow="Surplus Food Directory"
        title="Available Food Listings"
        subtitle="Browse surplus food batches with preparation timestamps, use-by deadlines, storage conditions, and pickup locations."
      />

      <section className="py-10 sm:py-14 bg-cream">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Demonstration Data Banner */}
          <div className="mb-8 flex items-start gap-3 rounded-2xl border border-primary/20 bg-light-green/80 p-4 text-sm text-dark-green">
            <Info className="h-5 w-5 shrink-0 text-primary mt-0.5" />
            <div>
              <p className="font-semibold text-primary">Demonstration Data Notice</p>
              <p className="mt-0.5 text-dark-green/80">
                The listings below are clearly labeled demonstration data for Part 1 UI preview.
                Live database listings, NGO reservations, and pickup scheduling will be connected
                in Parts 2 and 3.
              </p>
            </div>
          </div>

          {/* Search & Filters */}
          <Card className="mb-8 p-5">
            <div className="grid gap-4 md:grid-cols-12 items-end">
              <div className="md:col-span-5">
                <label
                  htmlFor="food-search"
                  className="block text-xs font-semibold uppercase tracking-wider text-dark-green/70 mb-1.5"
                >
                  Search Food or Location
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-dark-green/45" />
                  <input
                    id="food-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search food, city, or storage..."
                    className="w-full rounded-xl border border-dark-green/15 bg-white py-2.5 pl-10 pr-3.5 text-sm text-dark-green placeholder:text-dark-green/40 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="category-filter"
                  className="block text-xs font-semibold uppercase tracking-wider text-dark-green/70 mb-1.5"
                >
                  Category
                </label>
                <select
                  id="category-filter"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full rounded-xl border border-dark-green/15 bg-white px-3.5 py-2.5 text-sm text-dark-green focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  {foodCategories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="status-filter"
                  className="block text-xs font-semibold uppercase tracking-wider text-dark-green/70 mb-1.5"
                >
                  Status
                </label>
                <select
                  id="status-filter"
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="w-full rounded-xl border border-dark-green/15 bg-white px-3.5 py-2.5 text-sm text-dark-green focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  {foodStatuses.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <Button variant="outline" size="md" className="w-full" onClick={handleReset}>
                  <SlidersHorizontal className="h-4 w-4" />
                  Reset
                </Button>
              </div>
            </div>
          </Card>

          {/* Results Count */}
          <div className="mb-6 flex items-center justify-between text-sm text-dark-green/75">
            <p>
              Showing <strong className="text-dark-green">{filteredListings.length}</strong> of{' '}
              <strong className="text-dark-green">{demoFoodListings.length}</strong> demonstration
              listings
            </p>
          </div>

          {/* Grid */}
          {filteredListings.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredListings.map((item) => (
                <FoodCard key={item.id} item={item} onSelect={setSelectedItem} />
              ))}
            </div>
          ) : (
            <Card className="py-12 text-center">
              <p className="font-heading text-lg font-semibold text-dark-green">
                No matching food listings found
              </p>
              <p className="mt-2 text-sm text-dark-green/70">
                Try adjusting your search keywords or resetting the category and status filters.
              </p>
              <div className="mt-5">
                <Button variant="secondary" onClick={handleReset}>
                  Clear All Filters
                </Button>
              </div>
            </Card>
          )}
        </div>
      </section>

      {/* Listing Detail Modal */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-dark-green/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
        >
          <Card className="relative w-full max-w-lg p-6 sm:p-7 shadow-card">
            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-dark-green/60 hover:bg-light-green hover:text-primary"
              aria-label="Close details modal"
            >
              <X className="h-5 w-5" />
            </button>

            <span className="inline-flex rounded-full bg-light-green px-3 py-1 text-xs font-semibold text-primary">
              {selectedItem.category} • {selectedItem.status}
            </span>
            <h2 id="modal-title" className="mt-3 font-heading text-2xl font-bold text-dark-green">
              {selectedItem.name}
            </h2>
            <p className="mt-1 text-xs font-medium text-primary">{selectedItem.provider}</p>
            <p className="mt-4 text-sm text-dark-green/80 leading-relaxed">
              {selectedItem.description}
            </p>

            <dl className="mt-5 grid gap-2.5 rounded-xl bg-cream/80 p-4 text-sm">
              <div>
                <dt className="text-xs font-semibold text-dark-green/60">Available Quantity</dt>
                <dd className="font-medium text-dark-green">{selectedItem.quantity}</dd>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-xs font-semibold text-dark-green/60">Prepared</dt>
                  <dd className="font-medium text-dark-green">{selectedItem.preparedAt}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-dark-green/60">Use By</dt>
                  <dd className="font-medium text-accent-dark">{selectedItem.useBy}</dd>
                </div>
              </div>
              <div>
                <dt className="text-xs font-semibold text-dark-green/60">Storage Information</dt>
                <dd className="font-medium text-dark-green">{selectedItem.storage}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-dark-green/60">Pickup Location</dt>
                <dd className="font-medium text-dark-green">{selectedItem.pickupLocation}</dd>
              </div>
            </dl>

            <p className="mt-4 text-xs text-dark-green/65">
              Note: Pickup requests and NGO matching actions will be enabled after authentication
              is implemented in Part 2 & Part 3.
            </p>

            <div className="mt-5 flex justify-end gap-3">
              <Button variant="outline" size="sm" onClick={() => setSelectedItem(null)}>
                Close
              </Button>
              <Button variant="primary" size="sm" to="/register">
                Register as NGO
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
