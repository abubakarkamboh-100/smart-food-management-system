import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import StatCard from '../components/common/StatCard';
import FoodCard from '../components/food/FoodCard';
import { demoFoodListings } from '../data/foodListings';
import {
  howItWorksSteps,
  mainFeatures,
  ngoBenefits,
  platformStats,
  providerBenefits,
} from '../data/platformData';

export default function Home() {
  const latestListings = demoFoodListings.slice(0, 3);
  const videoRef = useRef(null);
  const [videoError, setVideoError] = useState(false);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || videoError) return;
    videoEl.muted = true;
    const playPromise = videoEl.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {});
    }
  }, [videoError]);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#12291E] pt-12 pb-16 sm:pt-16 sm:pb-24">
        {/* Static fallback background (shown only if video playback fails) */}
        {videoError && (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[#12291E] bg-cover bg-center"
            style={{ backgroundImage: "url('/videos/hero-forest-fallback.svg')" }}
          />
        )}

        {/* Live Looping Video Wallpaper */}
        {!videoError && (
          <video
            ref={videoRef}
            src="/videos/hero-nature-wallpaper.mp4"
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            aria-hidden="true"
            onError={() => setVideoError(true)}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        )}

        {/* Dark Emerald Gradient Overlay for Text Readability */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0C1F16]/75 via-[#112A1E]/55 to-[#0C1F16]/40"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0C1F16]/45 via-transparent to-[#0C1F16]/25"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Hero Copy */}
            <div className="lg:col-span-6 animate-fade-in-up">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-100 border border-white/25 backdrop-blur-sm">
                <Sparkles className="h-3.5 w-3.5 text-accent" />
                Manage Smartly. Distribute Efficiently.
              </span>

              <h1 className="mt-5 font-heading text-4xl font-bold tracking-tight text-white drop-shadow-sm sm:text-5xl lg:text-[3.25rem] lg:leading-[1.15]">
                Manage Your Food Resources Smarter.
              </h1>

              <p className="mt-5 text-base text-emerald-50/90 sm:text-lg leading-relaxed">
                A unified platform for real-time food inventory management, proactive expiry
                tracking, surplus food identification, and efficient distribution to verified NGOs
                and communities.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Button variant="primary" size="lg" to="/register" className="ring-1 ring-white/20 shadow-lg">
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="lg" to="/how-it-works" className="bg-white/95 hover:bg-white shadow-lg">
                  Explore Platform
                </Button>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-emerald-50/90">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-accent" />
                  Expiry Monitoring
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-accent" />
                  Surplus Matching
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-accent" />
                  Verified Handoffs
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Statistics */}
      <section className="bg-white py-14 border-y border-dark-green/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {platformStats.map((stat) => (
              <StatCard
                key={stat.label}
                icon={stat.icon}
                value={stat.value}
                label={stat.label}
                sublabel={stat.sublabel}
                accentColor={stat.accentColor}
              />
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="bg-cream py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                Workflow Overview
              </span>
              <h2 className="mt-2 font-heading text-3xl font-bold text-dark-green sm:text-4xl">
                How It Works
              </h2>
              <p className="mt-3 text-base text-dark-green/75">
                Six structured steps take food from inventory tracking to verified community
                delivery.
              </p>
            </div>
            <Button variant="outline" to="/how-it-works">
              View Full Workflow
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {howItWorksSteps.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.step} hover className="relative">
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-light-green text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-heading text-sm font-bold text-primary/70">
                      Step 0{item.step}
                    </span>
                  </div>
                  <h3 className="mt-5 font-heading text-lg font-semibold text-dark-green">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm text-dark-green/75 leading-relaxed">
                    {item.description}
                  </p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Features */}
      <section className="bg-white py-16 sm:py-20 border-y border-dark-green/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              Core Capabilities
            </span>
            <h2 className="mt-2 font-heading text-3xl font-bold text-dark-green sm:text-4xl">
              Built for Efficiency & Food Safety
            </h2>
            <p className="mt-3 text-base text-dark-green/75">
              Every module is designed to minimize spoilage, simplify coordination, and ensure safe
              surplus redistribution.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {mainFeatures.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card key={feature.title} hover className="bg-cream/40">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-heading text-lg font-semibold text-dark-green">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm text-dark-green/75 leading-relaxed">
                    {feature.description}
                  </p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Latest Available Food Listings */}
      <section className="bg-cream py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                Demonstration Listings
              </span>
              <h2 className="mt-2 font-heading text-3xl font-bold text-dark-green sm:text-4xl">
                Latest Available Food
              </h2>
              <p className="mt-3 text-base text-dark-green/75">
                Explore sample surplus food batches with storage requirements, preparation times,
                and pickup locations.
              </p>
            </div>
            <Button variant="primary" to="/available-food">
              Browse All Listings
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {latestListings.map((item) => (
              <FoodCard key={item.id} item={item} />
            ))}
          </div>
        </div>
      </section>

      {/* Benefits for Food Providers & NGOs */}
      <section className="bg-light-green/60 py-16 sm:py-20 border-t border-primary/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              Shared Value
            </span>
            <h2 className="mt-2 font-heading text-3xl font-bold text-dark-green sm:text-4xl">
              Benefits for Providers & NGOs
            </h2>
          </div>

          <div className="mt-12 grid gap-8 lg:grid-cols-2">
            <Card className="p-8">
              <div className="inline-flex items-center gap-2 rounded-full bg-light-green px-3.5 py-1 text-xs font-semibold text-primary">
                <ShieldCheck className="h-4 w-4" />
                For Food Providers
              </div>
              <h3 className="mt-4 font-heading text-2xl font-bold text-dark-green">
                Turn Potential Waste into Measurable Impact
              </h3>
              <ul className="mt-6 space-y-3.5">
                {providerBenefits.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-3 text-sm text-dark-green/80">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-primary mt-0.5" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="p-8">
              <div className="inline-flex items-center gap-2 rounded-full bg-accent/15 px-3.5 py-1 text-xs font-semibold text-[#9A5B0B]">
                <Sparkles className="h-4 w-4" />
                For NGOs & Charities
              </div>
              <h3 className="mt-4 font-heading text-2xl font-bold text-dark-green">
                Access Safe, Reliable Surplus Food Faster
              </h3>
              <ul className="mt-6 space-y-3.5">
                {ngoBenefits.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-3 text-sm text-dark-green/80">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-accent-dark mt-0.5" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="bg-primary py-16 sm:py-20 text-white">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="font-heading text-3xl font-bold text-white sm:text-4xl">
            Ready to Manage Food Resources Smarter?
          </h2>
          <p className="mt-4 text-base text-white/85 sm:text-lg">
            Join as a Food Provider, NGO, or Volunteer to help build an efficient, zero-waste food
            distribution network.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Button variant="accent" size="lg" to="/register">
              Create Free Account
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="lg"
              to="/contact"
              className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:border-white"
            >
              Contact Our Team
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
