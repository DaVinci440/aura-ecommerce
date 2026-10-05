import React from 'react';

interface BrandLogoProps {
  variant?: 'full' | 'mark' | 'horizontal' | 'badge';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  theme?: 'dark' | 'light' | 'indigo' | 'gold' | 'monochrome';
  className?: string;
  showTagline?: boolean;
}

/**
 * High-precision SVG Monogram Emblem for "Modest & Stylish by Ohemaaba"
 * Features the signature interlocking M & S heart-geometry monogram with center ampersand.
 */
export const BrandEmblem: React.FC<{ className?: string; color?: string }> = ({
  className = 'w-8 h-8',
  color = 'currentColor',
}) => {
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Modest and Stylish by Ohemaaba Emblem"
    >
      <g fill={color}>
        {/* Central S Top Terminal & Upper Neck */}
        <path
          d="M 98 22 C 108 22 116 26 116 34 L 102 34 C 102 31 99 29.5 95 29.5 C 91 29.5 88 31 88 34 C 88 38 92 41 101 45 C 114 50 124 57 124 70 C 124 81 115 89 101 91 L 101 83 C 110 81 116 76 116 69 C 116 63 110 59 101 55 C 87 50 78 44 78 34 C 78 26 86 22 98 22 Z"
        />

        {/* Outer M & Heart Geometry Monogram Path */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M 32 125 L 43 125 L 43 96 C 43 78 57 60 77 60 C 86 60 94 65 100 72 C 106 65 114 60 123 60 C 143 60 157 78 157 96 L 157 125 L 168 125 L 168 95 C 168 72 150 50 124 50 C 115 50 106 54 100 61 C 94 54 85 50 76 50 C 50 50 32 72 32 95 L 32 125 Z"
        />

        {/* Lower Heart-Shaped Loop Frame */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M 100 152 C 86 138 52 108 52 84 L 62 84 C 62 102 90 128 100 138 C 110 128 138 102 138 84 L 148 84 C 148 108 114 138 100 152 Z"
        />

        {/* Inner Stylized Ampersand (&) */}
        <path
          d="M 100 100 C 97 97 95 94 95 90 C 95 86 98 83 102 83 C 106 83 109 86 109 90 C 109 93 107 96 104 98 C 109 103 113 109 113 115 C 113 123 107 129 99 129 C 91 129 86 123 86 116 C 86 108 92 103 100 100 Z M 99 107 C 94 110 92 113 92 117 C 92 121 95 124 100 124 C 104 124 107 121 107 117 C 107 113 104 110 99 107 Z M 100 87 C 98 87 97 88 97 90 C 97 92 98 94 100 95 C 102 94 103 92 103 90 C 103 88 102 87 100 87 Z"
        />
        
        {/* Ampersand Accent Tail */}
        <path
          d="M 106 123 L 115 130 L 112 132 L 104 125 Z"
        />
      </g>
    </svg>
  );
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'horizontal',
  size = 'md',
  theme = 'dark',
  className = '',
  showTagline = true,
}) => {
  // Size mapping
  const sizeMap = {
    xs: { mark: 'w-6 h-6', title: 'text-sm', sub: 'text-[8px]', gap: 'space-x-1.5' },
    sm: { mark: 'w-8 h-8', title: 'text-base', sub: 'text-[9px]', gap: 'space-x-2' },
    md: { mark: 'w-10 h-10', title: 'text-lg sm:text-xl', sub: 'text-[10px]', gap: 'space-x-2.5' },
    lg: { mark: 'w-14 h-14', title: 'text-2xl', sub: 'text-xs', gap: 'space-x-3.5' },
    xl: { mark: 'w-20 h-20', title: 'text-3xl', sub: 'text-sm', gap: 'space-x-4' },
  };

  const currentSize = sizeMap[size];

  // Theme color styling
  const themeClasses = {
    dark: {
      markColor: '#0F172A',
      titleColor: 'text-slate-900',
      subColor: 'text-indigo-600',
      badgeBg: 'bg-slate-100 border-slate-200',
    },
    light: {
      markColor: '#FFFFFF',
      titleColor: 'text-white',
      subColor: 'text-indigo-300',
      badgeBg: 'bg-slate-800/80 border-slate-700',
    },
    indigo: {
      markColor: '#4F46E5',
      titleColor: 'text-indigo-950',
      subColor: 'text-indigo-600',
      badgeBg: 'bg-indigo-50 border-indigo-200',
    },
    gold: {
      markColor: '#D97706',
      titleColor: 'text-amber-950',
      subColor: 'text-amber-700',
      badgeBg: 'bg-amber-50 border-amber-200',
    },
    monochrome: {
      markColor: 'currentColor',
      titleColor: 'text-current',
      subColor: 'text-current opacity-80',
      badgeBg: 'bg-current/10 border-current/20',
    },
  };

  const currentTheme = themeClasses[theme];

  // Variant 1: Standalone Monogram Mark
  if (variant === 'mark') {
    return (
      <div className={`inline-flex items-center justify-center ${className}`}>
        <BrandEmblem className={currentSize.mark} color={currentTheme.markColor} />
      </div>
    );
  }

  // Variant 2: Badge / Seal (Framed Monogram)
  if (variant === 'badge') {
    return (
      <div className={`inline-flex flex-col items-center justify-center p-3 rounded-2xl border ${currentTheme.badgeBg} ${className}`}>
        <BrandEmblem className={currentSize.mark} color={currentTheme.markColor} />
        {showTagline && (
          <div className="mt-2 text-center">
            <span className={`block font-serif font-bold tracking-tight ${currentSize.title} ${currentTheme.titleColor}`}>
              By Ohemaaba
            </span>
            <span className={`block uppercase font-sans tracking-[0.25em] font-semibold ${currentSize.sub} ${currentTheme.subColor}`}>
              Modest &amp; Stylish
            </span>
          </div>
        )}
      </div>
    );
  }

  // Variant 3: Vertical Full Lockup (Centered Emblem + Text)
  if (variant === 'full') {
    return (
      <div className={`inline-flex flex-col items-center text-center ${className}`}>
        <div className="p-2 rounded-2xl">
          <BrandEmblem className={currentSize.mark} color={currentTheme.markColor} />
        </div>
        <div className="mt-1.5 space-y-0.5">
          <span className={`block font-serif font-bold tracking-normal ${currentSize.title} ${currentTheme.titleColor}`}>
            BY OHEMAABA
          </span>
          {showTagline && (
            <span className={`block uppercase font-sans tracking-[0.28em] font-semibold ${currentSize.sub} ${currentTheme.subColor}`}>
              Modest &amp; Stylish
            </span>
          )}
        </div>
      </div>
    );
  }

  // Variant 4: Horizontal (Default Navbar Lockup)
  return (
    <div className={`inline-flex items-center ${currentSize.gap} ${className}`}>
      <div className="shrink-0 transition-transform duration-300 group-hover:scale-105">
        <BrandEmblem className={currentSize.mark} color={currentTheme.markColor} />
      </div>
      <div className="flex flex-col text-left leading-tight">
        <span className={`font-serif font-bold tracking-tight ${currentSize.title} ${currentTheme.titleColor} transition-colors`}>
          Modest &amp; Stylish
        </span>
        {showTagline && (
          <span className={`uppercase font-sans tracking-[0.24em] font-semibold ${currentSize.sub} ${currentTheme.subColor}`}>
            by Ohemaaba
          </span>
        )}
      </div>
    </div>
  );
};

export default BrandLogo;
