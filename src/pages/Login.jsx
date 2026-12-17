import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertCircle, CheckCircle, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import BrandLogo from '../components/common/BrandLogo';
import FormInput from '../components/common/FormInput';
import Button from '../components/common/Button';
import { useAuth } from '../contexts/AuthContext';

export default function Login() {
  const { login } = useAuth();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const videoRef = useRef(null);
  const [videoError, setVideoError] = useState(false);

  // Show message if redirected from register
  const fromRegister = location.state?.registered;

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || videoError) return;
    videoEl.muted = true;
    const playPromise = videoEl.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {});
    }
  }, [videoError]);

  const validate = () => {
    const nextErrors = {};
    if (!email.trim()) {
      nextErrors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      nextErrors.password = 'Password is required.';
    }
    return nextErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setSubmitError('');
      return;
    }
    setErrors({});
    setSubmitError('');
    setLoading(true);
    try {
      await login(email.trim(), password);
      // login() navigates away on success, so nothing more to do here
    } catch (err) {
      setSubmitError(err.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center overflow-hidden bg-[#040B08] py-12 sm:py-16">
      {/* Static fallback background (shown only if video playback fails) */}
      {videoError && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#040B08] bg-cover bg-center"
          style={{ backgroundImage: "url('/videos/signin-earth-fallback.svg')" }}
        />
      )}

      {/* Full-Screen Animated Background Video */}
      {!videoError && (
        <video
          ref={videoRef}
          src="/videos/signin-earth-background.mp4"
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

      {/* Subtle Dark Emerald / Black Overlay */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#040B08]/75 via-[#071811]/60 to-[#040B08]/80"
      />

      <div className="relative z-10 w-full max-w-md px-4 sm:px-6">
        <div className="rounded-2xl border border-white/30 bg-white/85 backdrop-blur-xl p-7 sm:p-9 shadow-2xl">
          <div className="text-center">
            <BrandLogo variant="full" className="mx-auto h-10 sm:h-11 w-auto" />
            <h1 className="mt-4 font-heading text-2xl font-bold text-dark-green">
              Welcome Back
            </h1>
            <p className="mt-1.5 text-sm text-dark-green/70">
              Sign in to your Smart Food Management System account
            </p>
          </div>

          {/* Success message after registration */}
          {fromRegister && (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-primary/20 bg-light-green p-3.5 text-xs text-dark-green">
              <CheckCircle className="h-4 w-4 shrink-0 text-primary mt-0.5" />
              <span>Account created successfully! Please sign in to continue.</span>
            </div>
          )}

          {/* API error */}
          {submitError && (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
            <FormInput
              label="Email Address"
              name="email"
              type="email"
              icon={Mail}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                if (submitError) setSubmitError('');
              }}
              placeholder="you@organization.org"
              error={errors.email}
              required
            />

            <FormInput
              label="Password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              icon={Lock}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
                if (submitError) setSubmitError('');
              }}
              placeholder="Enter your password"
              error={errors.password}
              required
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="text-dark-green/50 hover:text-primary focus:outline-none"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />

            <div className="flex items-center justify-between text-sm">
              <label className="inline-flex items-center gap-2 cursor-pointer text-dark-green/80">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-dark-green/25 text-primary focus:ring-primary"
                />
                <span>Remember me</span>
              </label>

              <span className="font-medium text-dark-green/50 cursor-not-allowed text-xs">
                Forgot password? (coming soon)
              </span>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              disabled={loading}
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Signing In…
                </span>
              ) : (
                'Sign In'
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-dark-green/75">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="font-semibold text-primary hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
