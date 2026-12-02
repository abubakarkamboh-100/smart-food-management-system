import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import { howItWorksSteps, roleOverview } from '../data/platformData';
import { ArrowRight } from 'lucide-react';

export default function HowItWorks() {
  return (
    <div>
      <PageHeader
        eyebrow="Step-By-Step Process"
        title="How It Works"
        subtitle="From logging daily inventory to confirming safe community delivery, our six-step workflow keeps every stakeholder aligned."
      />

      {/* 6 Steps */}
      <section className="py-14 sm:py-18 bg-cream">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {howItWorksSteps.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.step} hover className="p-7 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
                        <Icon className="h-6 w-6" />
                      </div>
                      <span className="rounded-full bg-light-green px-3 py-1 font-heading text-xs font-bold text-primary">
                        Step {item.step} of 6
                      </span>
                    </div>
                    <h2 className="mt-5 font-heading text-xl font-bold text-dark-green">
                      {item.step}. {item.title}
                    </h2>
                    <p className="mt-3 text-sm text-dark-green/80 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Stakeholder Roles */}
      <section className="bg-white py-16 border-t border-dark-green/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              Ecosystem Roles
            </span>
            <h2 className="mt-2 font-heading text-3xl font-bold text-dark-green">
              Who Uses the Platform?
            </h2>
            <p className="mt-3 text-base text-dark-green/75">
              Three dedicated account types collaborate seamlessly to keep surplus food moving safely.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {roleOverview.map((role) => {
              const Icon = role.icon;
              return (
                <Card key={role.title} hover className="bg-cream/40 p-7">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-light-green text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-heading text-xl font-bold text-dark-green">
                    {role.title}
                  </h3>
                  <p className="mt-2 text-sm text-dark-green/75 leading-relaxed">
                    {role.description}
                  </p>
                </Card>
              );
            })}
          </div>

          <div className="mt-12 text-center">
            <Button variant="primary" size="lg" to="/register">
              Register Your Account
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
