import { Link } from 'react-router-dom';
import { Leaf, Mail, MapPin, Phone, User } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-dark-green/10 bg-dark-green text-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div className="lg:col-span-1">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white">
                <Leaf className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <span className="block font-heading text-base font-bold text-white">
                  Smart Food
                </span>
                <span className="block text-[11px] font-medium text-light-green">
                  Management System
                </span>
              </div>
            </Link>
            <p className="mt-4 text-sm font-medium text-accent">
              Manage Smartly. Distribute Efficiently.
            </p>
            <p className="mt-2 text-sm text-white/70 leading-relaxed">
              A smart platform connecting food providers, NGOs, and volunteers to reduce food waste
              and streamline surplus redistribution.
            </p>
          </div>

          {/* Platform Links */}
          <div>
            <h3 className="font-heading text-sm font-semibold uppercase tracking-wider text-white">
              Platform
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-white/75">
              <li>
                <Link to="/" className="hover:text-accent transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-accent transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="hover:text-accent transition-colors">
                  How It Works
                </Link>
              </li>
              <li>
                <Link to="/available-food" className="hover:text-accent transition-colors">
                  Available Food
                </Link>
              </li>
            </ul>
          </div>

          {/* Account & Support */}
          <div>
            <h3 className="font-heading text-sm font-semibold uppercase tracking-wider text-white">
              Get Started
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-white/75">
              <li>
                <Link to="/register" className="hover:text-accent transition-colors">
                  Create Account
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-accent transition-colors">
                  Sign In
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-accent transition-colors">
                  Contact Us
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h3 className="font-heading text-sm font-semibold uppercase tracking-wider text-white">
              Contact Info
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-white/75">
              <li className="flex items-start gap-2.5">
                <User className="h-4 w-4 shrink-0 text-accent mt-0.5" />
                <span className="font-medium text-white">Muhammad Abubakar Kamboh</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-accent mt-0.5" />
                <a
                  href="mailto:smartfoodsystem.contact@gmail.com"
                  className="hover:text-accent transition-colors break-all"
                >
                  smartfoodsystem.contact@gmail.com
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-accent mt-0.5" />
                <a
                  href="tel:+923174987606"
                  className="hover:text-accent transition-colors"
                >
                  +92 317 4987606
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 shrink-0 text-accent mt-0.5" />
                <span>Lahore, Punjab, Pakistan</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-white/60 sm:flex-row">
          <p>
            © {new Date().getFullYear()} Smart Food Management System. Final Year Project (Part 1).
          </p>
          <p>Built with React, Tailwind CSS, and React Router.</p>
        </div>
      </div>
    </footer>
  );
}
