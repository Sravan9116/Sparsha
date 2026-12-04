import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#FAF7F2',
        mocha: '#E8DCC6',
        burgundy: '#722F37',
        taupe: '#8B7765',
        rose: '#D9A5A5',
        sage: '#A8B5A0',
        espresso: '#302A29',
        latte: '#B7A89A',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Telugu"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glass: '0 12px 32px rgba(48, 42, 41, 0.08)',
        orb: '0 16px 48px rgba(217, 165, 165, 0.45), inset 0 2px 16px rgba(255, 255, 255, 0.85)',
      },
    },
  },
  plugins: [],
} satisfies Config;
