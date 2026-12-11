import type { HTMLAttributes, ReactNode } from 'react';

interface JourCardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'cream' | 'dark' | 'accent';
  accentColor?: string;
  children: ReactNode;
}

export function JourCard({
  variant = 'cream',
  accentColor,
  className = '',
  style,
  children,
  ...rest
}: JourCardProps) {
  const base =
    variant === 'dark'
      ? 'rounded-3xl border border-[#242424] bg-[#141414] text-[#FFF3D9]'
      : variant === 'accent'
        ? 'rounded-3xl text-[#080808] shadow-md'
        : 'rounded-3xl bg-[#FFF3D9] text-[#080808] shadow-md';

  return (
    <div
      className={`${base} ${className}`}
      style={variant === 'accent' && accentColor ? { backgroundColor: accentColor, ...style } : style}
      {...rest}
    >
      {children}
    </div>
  );
}
