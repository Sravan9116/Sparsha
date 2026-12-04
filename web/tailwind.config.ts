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
        sans: ['"Poppins"', '"Inter"', '"Noto Sans Telugu"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 2px 12px rgba(48, 42, 41, 0.05)',
        glass: '0 6px 24px rgba(48, 42, 41, 0.06)',
        orb: '0 14px 36px rgba(217, 165, 165, 0.4), inset 0 2px 14px rgba(255, 255, 255, 0.85)',
      },
    },
  },
  plugins: [],
} satisfies Config;
