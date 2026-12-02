const badgeStyles = {
  // Food & Inventory
  Available: 'bg-light-green text-primary border-primary/20',
  Fresh: 'bg-light-green text-primary border-primary/20',
  'Expiring Soon': 'bg-accent/15 text-[#9A5B0B] border-accent/30',
  Expired: 'bg-red-50 text-red-700 border-red-200',
  Surplus: 'bg-primary/10 text-primary border-primary/25',
  Reserved: 'bg-dark-green/10 text-dark-green border-dark-green/20',
  Ready: 'bg-light-green text-primary border-primary/20',
  Draft: 'bg-gray-100 text-gray-700 border-gray-200',

  // Requests, Donations & Tasks
  Pending: 'bg-accent/15 text-[#9A5B0B] border-accent/30',
  Approved: 'bg-light-green text-primary border-primary/20',
  Accepted: 'bg-light-green text-primary border-primary/20',
  Assigned: 'bg-blue-50 text-blue-700 border-blue-200',
  'Picked Up': 'bg-amber-50 text-amber-800 border-amber-200',
  'In Transit': 'bg-blue-50 text-blue-700 border-blue-200',
  Delivered: 'bg-light-green text-primary border-primary/20',
  Completed: 'bg-light-green text-primary border-primary/20',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
  Cancelled: 'bg-gray-100 text-gray-600 border-gray-200',
  Scheduled: 'bg-blue-50 text-blue-700 border-blue-200',

  // Users, Verifications & Complaints
  Active: 'bg-light-green text-primary border-primary/20',
  Inactive: 'bg-gray-100 text-gray-600 border-gray-200',
  Verified: 'bg-light-green text-primary border-primary/20',
  Open: 'bg-red-50 text-red-700 border-red-200',
  'In Review': 'bg-accent/15 text-[#9A5B0B] border-accent/30',
  Resolved: 'bg-light-green text-primary border-primary/20',
};

export default function StatusBadge({ status, className = '' }) {
  const style = badgeStyles[status] || 'bg-dark-green/10 text-dark-green border-dark-green/15';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${style} ${className}`}
    >
      {status}
    </span>
  );
}
