/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#14110D',
        inkraise: '#1F1B15',
        paper: '#F2ECDD',
        paperdim: '#E7DFC9',
        safelight: '#C43D2E',
        safelightbright: '#E14D3A',
        brass: '#B8935A',
        fog: '#8A8577',
      },
      fontFamily: {
        display: ['"Fraunces"', 'serif'],
        sans: ['"Manrope"', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
      boxShadow: {
        frame: '0 0 0 1px rgba(184,147,90,0.25), 0 20px 40px -20px rgba(0,0,0,0.6)',
      },
    },
  },
  plugins: [],
};
