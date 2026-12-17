export default function BrandLogo({
  variant = 'full',
  className = '',
  alt = 'Smart Food Management System',
}) {
  const src = variant === 'icon' ? '/smart-food-icon.svg' : '/smart-food-logo.svg';

  return (
    <img
      src={src}
      alt={alt}
      className={`object-contain select-none ${className}`}
      draggable={false}
    />
  );
}
