export default function Card({
  children,
  className = '',
  hover = false,
  padding = 'p-6',
  ...props
}) {
  return (
    <div
      className={`bg-white rounded-2xl border border-dark-green/10 shadow-soft ${
        hover ? 'transition-all duration-200 hover:-translate-y-1 hover:shadow-card' : ''
      } ${padding} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
