interface JourLogoMarkProps {
  size?: number;
  className?: string;
}

export function JourLogoMark({ size = 28, className = '' }: JourLogoMarkProps) {
  return (
    <picture className={`inline-flex shrink-0 ${className}`}>
      <source srcSet="/jour-icon.webp" type="image/webp" />
      <img
        src="/jour-icon.png"
        alt="JOUR icon"
        width={size}
        height={size}
        className="rounded-lg object-contain"
        style={{ width: size, height: size }}
      />
    </picture>
  );
}
