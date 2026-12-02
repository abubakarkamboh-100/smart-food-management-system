import {
  ClipboardList,
  Clock,
  Sparkles,
  Handshake,
  Truck,
  CheckCircle2,
  ShieldCheck,
  BellRing,
  BarChart3,
  Layers,
  MapPinned,
  Users,
} from 'lucide-react';

export const platformStats = [
  {
    value: '18,450+',
    label: 'Meals Redistributed',
    sublabel: 'Demonstration impact target across partner kitchens',
    icon: Sparkles,
    accentColor: 'primary',
  },
  {
    value: '140+',
    label: 'Food Providers',
    sublabel: 'Restaurants, bakeries, supermarkets & caterers',
    icon: Layers,
    accentColor: 'accent',
  },
  {
    value: '65+',
    label: 'Verified NGOs',
    sublabel: 'Community shelters & charitable food banks',
    icon: Handshake,
    accentColor: 'primary',
  },
  {
    value: '94%',
    label: 'On-Time Pickup Rate',
    sublabel: 'Before expiry thresholds are reached',
    icon: Clock,
    accentColor: 'accent',
  },
];

export const howItWorksSteps = [
  {
    step: 1,
    title: 'Manage Food Inventory',
    description:
      'Food providers log stock items with quantities, categories, storage conditions, and preparation timestamps in one structured ledger.',
    icon: ClipboardList,
  },
  {
    step: 2,
    title: 'Monitor Expiry Dates',
    description:
      'Automated freshness tracking highlights items approaching their use-by deadlines so teams can prioritize action early.',
    icon: Clock,
  },
  {
    step: 3,
    title: 'Identify Surplus Food',
    description:
      'Excess stock and near-expiry batches are flagged as surplus listings with clear pickup windows and handling notes.',
    icon: Sparkles,
  },
  {
    step: 4,
    title: 'Match with Suitable NGOs',
    description:
      'Surplus listings are matched with nearby NGOs based on food category, quantity capacity, and cold-chain requirements.',
    icon: Handshake,
  },
  {
    step: 5,
    title: 'Schedule Pickup',
    description:
      'Providers and NGOs or volunteers coordinate a verified pickup time slot and route without phone tag or confusion.',
    icon: Truck,
  },
  {
    step: 6,
    title: 'Confirm Delivery',
    description:
      'Both parties confirm handoff and final delivery, updating inventory records and generating transparent impact metrics.',
    icon: CheckCircle2,
  },
];

export const mainFeatures = [
  {
    title: 'Smart Inventory Ledger',
    description:
      'Track food batches by category, weight, preparation time, and storage temperature in a clean, searchable interface.',
    icon: ClipboardList,
  },
  {
    title: 'Proactive Expiry Alerts',
    description:
      'Color-coded freshness indicators help kitchens and stores act before edible food crosses its safety window.',
    icon: BellRing,
  },
  {
    title: 'Intelligent NGO Matching',
    description:
      'Pair surplus food with verified local NGOs that have the right storage, capacity, and proximity.',
    icon: MapPinned,
  },
  {
    title: 'Coordinated Pickup Scheduling',
    description:
      'Assign volunteers or NGO drivers to clear pickup windows with complete location and handling instructions.',
    icon: Truck,
  },
  {
    title: 'Food Safety & Traceability',
    description:
      'Every listing records preparation time, use-by deadline, and storage guidelines to uphold hygiene standards.',
    icon: ShieldCheck,
  },
  {
    title: 'Impact & Waste Analytics',
    description:
      'Measure rescued food weight, meals served, and waste reduction trends across providers and communities.',
    icon: BarChart3,
  },
];

export const providerBenefits = [
  'Reduce daily food waste and disposal costs across kitchens and retail stores.',
  'Maintain clear visibility over expiring stock with structured inventory tracking.',
  'Publish surplus listings in under a minute with standardized safety metadata.',
  'Earn verifiable CSR and sustainability impact reports for donated food.',
];

export const ngoBenefits = [
  'Discover safe, verified surplus food listings filtered by category and location.',
  'Receive timely alerts for urgent near-expiry batches that match your capacity.',
  'Coordinate reliable pickups with food providers and community volunteers.',
  'Track received donations and distribution outcomes transparently.',
];

export const roleOverview = [
  {
    title: 'Food Providers',
    description:
      'Hotels, restaurants, bakeries, supermarkets, and catering services managing daily inventory and listing surplus.',
    icon: Layers,
  },
  {
    title: 'NGOs & Shelters',
    description:
      'Charitable organizations and community kitchens claiming safe surplus food for communities in need.',
    icon: Handshake,
  },
  {
    title: 'Volunteers',
    description:
      'Verified community couriers assisting with timely last-mile pickup and delivery confirmation.',
    icon: Users,
  },
];
