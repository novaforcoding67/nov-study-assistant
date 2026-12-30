/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#09090b',
        surface: '#111827',
        surfaceLight: '#161f31',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        'neon-cyan': '0 0 20px rgba(34, 211, 238, 0.24), inset 0 0 12px rgba(34, 211, 238, 0.08)',
        'neon-cyan-strong': '0 0 28px rgba(34, 211, 238, 0.42), 0 0 8px rgba(34, 211, 238, 0.35)',
        'neon-indigo': '0 0 20px rgba(99, 102, 241, 0.28), inset 0 0 12px rgba(99, 102, 241, 0.09)',
        'neon-indigo-strong': '0 0 28px rgba(99, 102, 241, 0.46), 0 0 8px rgba(99, 102, 241, 0.35)',
      },
      animation: {
        'fade-in': 'fadeIn 0.25s ease-out',
        'slide-up': 'slideUp 0.28s ease-out',
        shimmer: 'shimmer 1.8s infinite linear',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
    },
  },
  plugins: [],
};
