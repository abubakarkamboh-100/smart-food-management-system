import {
  AlertTriangle,
  Compass,
  Eye,
  Lightbulb,
  Target,
  CheckCircle2,
} from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';

const objectives = [
  'Provide a centralized digital inventory system for tracking food batches, quantities, and storage conditions.',
  'Monitor expiry dates proactively to reduce preventable spoilage across kitchens, bakeries, and supermarkets.',
  'Enable rapid identification and publishing of safe surplus food for redistribution.',
  'Match surplus food listings with verified NGOs based on category, volume, and pickup proximity.',
  'Coordinate transparent pickup scheduling and delivery confirmation between providers, NGOs, and volunteers.',
];

export default function About() {
  return (
    <div>
      <PageHeader
        eyebrow="About The Project"
        title="Smart Food Management System"
        subtitle="Manage Smartly. Distribute Efficiently. An academic Final Year Project designed to bridge the gap between food surplus and community food security."
      />

      {/* Project Introduction */}
      <section className="py-14 sm:py-18 bg-cream">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Card className="p-8 sm:p-10">
            <div className="max-w-3xl">
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                Project Introduction
              </span>
              <h2 className="mt-2 font-heading text-2xl font-bold text-dark-green sm:text-3xl">
                A Structured Approach to Surplus Food & Inventory Intelligence
              </h2>
              <p className="mt-4 text-base text-dark-green/80 leading-relaxed">
                Every day, significant quantities of edible food go to waste in restaurants,
                bakeries, grocery stores, and catering operations due to manual inventory tracking,
                missed expiry windows, and the lack of a coordinated redistribution channel. At the
                same time, charitable organizations and shelters struggle to source consistent,
                hygienic food supplies.
              </p>
              <p className="mt-4 text-base text-dark-green/80 leading-relaxed">
                The <strong>Smart Food Management System</strong> addresses both challenges in one
                unified web application—combining inventory & expiry management with intelligent
                surplus food matching and verified NGO pickup coordination.
              </p>
            </div>
          </Card>

          {/* Mission & Vision */}
          <div className="mt-8 grid gap-8 md:grid-cols-2">
            <Card hover className="p-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-light-green text-primary">
                <Compass className="h-6 w-6" />
              </div>
              <h2 className="mt-5 font-heading text-2xl font-bold text-dark-green">Our Mission</h2>
              <p className="mt-3 text-sm sm:text-base text-dark-green/80 leading-relaxed">
                To empower food providers with smart inventory and expiry-tracking tools while
                creating a fast, transparent, and food-safe bridge to NGOs and communities in need.
              </p>
            </Card>

            <Card hover className="p-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/15 text-accent-dark">
                <Eye className="h-6 w-6" />
              </div>
              <h2 className="mt-5 font-heading text-2xl font-bold text-dark-green">Our Vision</h2>
              <p className="mt-3 text-sm sm:text-base text-dark-green/80 leading-relaxed">
                A sustainable community ecosystem where no safe, edible food is wasted due to lack
                of visibility or coordination, and every surplus meal reaches people efficiently.
              </p>
            </Card>
          </div>

          {/* Problem Statement & Proposed Solution */}
          <div className="mt-8 grid gap-8 lg:grid-cols-2">
            <Card className="p-8 border-l-4 border-l-accent">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-accent-dark">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <h2 className="font-heading text-2xl font-bold text-dark-green">
                  Problem Statement
                </h2>
              </div>
              <p className="mt-4 text-sm sm:text-base text-dark-green/80 leading-relaxed">
                Food businesses often rely on disconnected spreadsheets or manual checks to monitor
                stock expiry, causing late detection of surplus items. Even when surplus food is
                identified, coordinating timely pickups with NGOs via ad-hoc calls leads to delays,
                safety concerns, and unrecorded distribution outcomes.
              </p>
            </Card>

            <Card className="p-8 border-l-4 border-l-primary">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-light-green text-primary">
                  <Lightbulb className="h-5 w-5" />
                </div>
                <h2 className="font-heading text-2xl font-bold text-dark-green">
                  Proposed Solution
                </h2>
              </div>
              <p className="mt-4 text-sm sm:text-base text-dark-green/80 leading-relaxed">
                Our proposed web platform digitizes the full food lifecycle: logging inventory with
                storage metadata, flagging near-expiry batches automatically, publishing verified
                surplus listings, matching them with suitable NGOs, and tracking pickup through
                final delivery confirmation.
              </p>
            </Card>
          </div>

          {/* Objectives */}
          <Card className="mt-8 p-8 sm:p-10">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white">
                <Target className="h-5 w-5" />
              </div>
              <h2 className="font-heading text-2xl font-bold text-dark-green">
                Key Project Objectives
              </h2>
            </div>

            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {objectives.map((obj) => (
                <li
                  key={obj}
                  className="flex items-start gap-3 rounded-xl bg-cream/70 p-4 text-sm text-dark-green/85"
                >
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-primary mt-0.5" />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap gap-4">
              <Button variant="primary" to="/how-it-works">
                See How It Works
              </Button>
              <Button variant="outline" to="/available-food">
                Explore Available Listings
              </Button>
            </div>
          </Card>
        </div>
      </section>
    </div>
  );
}
