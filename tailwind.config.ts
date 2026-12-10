import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Light mode - 1ª Equipación 26/27
        light: {
          background: '#F8F9FA',
          'background-pattern': 'rgba(20, 22, 25, 0.03)',
          surface: '#FFFFFF',
          'surface-border': '#E5E7EB',
          primary: '#D70F21',
          'primary-hover': '#B50C1B',
          accent: '#C79100',
          text: '#141619',
          'text-secondary': '#525866',
          success: '#15803D',
          'success-bg': '#DCFCE7',
          error: '#B91C1C',
          'error-bg': '#FEF2F2',
        },
        // Dark mode - 3ª Equipación 26/27
        dark: {
          background: '#121316',
          'background-pattern': 'rgba(255, 255, 255, 0.02)',
          surface: '#1B1D22',
          'surface-border': '#2A2E37',
          primary: '#E11D2E',
          'primary-hover': '#F43F4E',
          sunset: '#F47264',
          accent: '#D9A31E',
          text: '#F3F4F6',
          'text-secondary': '#9CA3AF',
          success: '#22C55E',
          'success-bg': '#14532D',
          error: '#EF4444',
          'error-bg': '#7F1D1D',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        display: ['var(--font-plus-jakarta)', 'system-ui', 'sans-serif'],
      },
      backgroundImage: {
        'vertical-lines': "url(\"data:image/svg+xml,%3Csvg width='6' height='6' viewBox='0 0 6 6' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M5 0L5 6' stroke='rgba(20,22,25,0.03)' stroke-width='1'/%3E%3C/svg%3E\")",
        'vertical-lines-dark': "url(\"data:image/svg+xml,%3Csvg width='6' height='6' viewBox='0 0 6 6' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M5 0L5 6' stroke='rgba(255,255,255,0.02)' stroke-width='1'/%3E%3C/svg%3E\")",
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-down': 'slideDown 0.3s ease-out',
        'pulse-soft': 'pulseSoft 2s infinite',
        'shimmer': 'shimmer 1.5s infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        slideDown: {
          '0%': { transform: 'translateY(-10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.7' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
    },
  },
  plugins: [],
}
export default config