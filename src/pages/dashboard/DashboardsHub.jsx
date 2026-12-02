import { ArrowRight, Building2, HeartHandshake, ShieldCheck, Truck } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';

const roleCards = [
  {
    title: 'Food Provider Dashboard',
    description:
      'Manage food inventory, track expiry statuses, prepare surplus food listings, review NGO donation requests, and update your business profile.',
    to: '/dashboard/provider',
    icon: Building2,
    badge: 'Inventory & Surplus',
  },
  {
    title: 'NGO / Charity Dashboard',
    description:
      'Browse available surplus food, view smart recommendations with suitability scores, submit & manage requests, and confirm received deliveries.',
    to: '/dashboard/ngo',
    icon: HeartHandshake,
    badge: 'Discovery & Requests',
  },
  {
    title: 'Volunteer Dashboard',
    description:
      'Accept available pickup tasks, view authorized pickup & delivery addresses securely, update transit statuses, and track completed deliveries.',
    to: '/dashboard/volunteer',
    icon: Truck,
    badge: 'Pickup & Delivery',
  },
  {
    title: 'Admin Dashboard',
    description:
      'Manage users, verify Food Providers & NGOs, monitor food safety, explore Recharts analytics, and resolve platform complaints.',
    to: '/dashboard/admin',
    icon: ShieldCheck,
    badge: 'Governance & Analytics',
  },
];

export default function DashboardsHub() {
  return (
    <div>
      <PageHeader
        eyebrow="Part 2 Frontend Modules"
        title="Role-Based Dashboards (Demo)"
        subtitle="Explore all four role-specific dashboard interfaces. Changes update local session state only until backend integration in Part 3."
      />

      <section className="py-14 bg-cream">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2">
            {roleCards.map((role) => {
              const Icon = role.icon;
              return (
                <Card key={role.to} hover className="p-7 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-light-green text-primary">
                        <Icon className="h-6 w-6" />
                      </div>
                      <span className="rounded-full bg-cream px-3 py-1 text-xs font-semibold text-primary border border-primary/15">
                        {role.badge}
                      </span>
                    </div>
                    <h2 className="mt-5 font-heading text-xl font-bold text-dark-green">
                      {role.title}
                    </h2>
                    <p className="mt-2.5 text-sm text-dark-green/75 leading-relaxed">
                      {role.description}
                    </p>
                  </div>
                  <div className="mt-6">
                    <Button variant="primary" to={role.to} className="w-full sm:w-auto">
                      Open Dashboard
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
