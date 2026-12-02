import { Link } from 'react-router-dom';

const variantClasses = {
  primary:
    'bg-primary text-white hover:bg-primary-dark focus-visible:ring-primary shadow-sm',
  secondary:
    'bg-light-green text-primary hover:bg-[#d8eedf] focus-visible:ring-primary',
  accent:
    'bg-accent text-dark-green font-semibold hover:bg-accent-dark hover:text-white focus-visible:ring-accent shadow-sm',
  outline:
    'border border-primary/30 bg-white text-primary hover:bg-light-green hover:border-primary focus-visible:ring-primary',
  ghost:
    'bg-transparent text-dark-green hover:bg-light-green/70 hover:text-primary focus-visible:ring-primary',
};

const sizeClasses = {
  sm: 'px-3.5 py-2 text-sm rounded-lg',
  md: 'px-5 py-2.5 text-sm sm:text-base rounded-xl',
  lg: 'px-6 py-3.5 text-base rounded-xl',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  to,
  href,
  className = '',
  type = 'button',
  ...props
}) {
  const baseClasses =
    'inline-flex items-center justify-center gap-2 font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';

  const classes = `${baseClasses} ${variantClasses[variant] || variantClasses.primary} ${
    sizeClasses[size] || sizeClasses.md
  } ${className}`;

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  if (href) {
    return (
      <a href={href} className={classes} {...props}>
        {children}
      </a>
    );
  }

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  );
}
