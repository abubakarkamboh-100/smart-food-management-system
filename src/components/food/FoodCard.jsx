import { useState } from 'react';
import { Calendar, Clock, MapPin, Package, Thermometer, Tag } from 'lucide-react';
import Card from '../common/Card';
import Button from '../common/Button';

const statusStyles = {
  Available: 'bg-light-green text-primary border-primary/20',
  'Expiring Soon': 'bg-accent/15 text-[#9A5B0B] border-accent/30',
  Reserved: 'bg-dark-green/10 text-dark-green/80 border-dark-green/20',
};

const FALLBACK_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='400' viewBox='0 0 640 400'%3E%3Crect width='640' height='400' fill='%23E9F5EC'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%23176B45' font-family='sans-serif' font-size='20' font-weight='600'%3EFood Listing Preview%3C/text%3E%3C/svg%3E";

export default function FoodCard({ item, onSelect }) {
  const [imgSrc, setImgSrc] = useState(item.image || FALLBACK_IMAGE);

  return (
    <Card hover padding="p-0" className="overflow-hidden flex flex-col h-full">
      <div className="relative h-48 w-full overflow-hidden bg-light-green">
        <img
          src={imgSrc}
          alt={item.name}
          onError={() => setImgSrc(FALLBACK_IMAGE)}
          className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
          loading="lazy"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-medium text-dark-green shadow-sm">
            <Tag className="h-3 w-3 text-primary" />
            {item.category}
          </span>
        </div>
        <div className="absolute top-3 right-3">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold shadow-sm bg-white/95 ${
              statusStyles[item.status] || statusStyles.Available
            }`}
          >
            {item.status}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-heading text-lg font-semibold text-dark-green leading-snug">
            {item.name}
          </h3>
        </div>
        {item.provider && (
          <p className="mt-1 text-xs font-medium text-primary">{item.provider}</p>
        )}

        <dl className="mt-4 space-y-2 text-xs sm:text-sm text-dark-green/80">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 shrink-0 text-primary" />
            <span>
              <strong className="font-medium text-dark-green">Quantity:</strong> {item.quantity}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-primary" />
            <span>
              <strong className="font-medium text-dark-green">Prepared:</strong> {item.preparedAt}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 shrink-0 text-accent-dark" />
            <span>
              <strong className="font-medium text-dark-green">Use By:</strong> {item.useBy}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Thermometer className="h-4 w-4 shrink-0 text-primary" />
            <span>
              <strong className="font-medium text-dark-green">Storage:</strong> {item.storage}
            </span>
          </div>
          <div className="flex items-start gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-primary mt-0.5" />
            <span>
              <strong className="font-medium text-dark-green">Pickup:</strong> {item.pickupLocation}
            </span>
          </div>
        </dl>

        {onSelect && (
          <div className="mt-5 pt-4 border-t border-dark-green/10">
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={() => onSelect(item)}
            >
              View Listing Details
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
