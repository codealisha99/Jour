import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface JourButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'cream' | 'gold' | 'ghost' | 'danger';
  children: ReactNode;
}

const VARIANT_CLASSES: Record<NonNullable<JourButtonProps['variant']>, string> = {
  primary: 'bg-[#080808] text-[#FFF3D9] hover:opacity-90',
  cream: 'bg-[#FFF3D9] text-[#080808] hover:bg-[#FFE9BE]',
  gold: 'bg-[#FFC928] text-[#080808] hover:opacity-90',
  ghost: 'border border-[#262626] bg-[#141414] text-[#FFF3D9] hover:border-[#FFF3D9]',
  danger: 'bg-[#F52D45] text-[#080808] hover:opacity-90',
};

export function JourButton({
  variant = 'cream',
  className = '',
  children,
  ...rest
}: JourButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 font-tile text-xs font-bold uppercase tracking-wider transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC928] disabled:opacity-50 cursor-pointer ${VARIANT_CLASSES[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
