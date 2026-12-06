/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        night: '#080B1C',
        space: '#10152D',
        cosmos: '#211044',
        electric: '#397BFF',
        neon: '#8B5CF6',
        vibrant: '#FF8A00',
        cyan: '#20D9FF',
        softwhite: '#DCE3F5',
        mutedgrey: '#929BB5',
        royal: { DEFAULT: '#1d3fa8', 700: '#17318a', 800: '#12266b' },
        grape: { DEFAULT: '#5b2a9e', 400: '#8a5bd0' },
        flame: { DEFAULT: '#FF8A00', 600: '#E07400' },
        sky: { DEFAULT: '#20D9FF' },
        lime: { DEFAULT: '#e6f04c' },
        paper: '#f4f5fb',
      },
      fontFamily: {
        sans: ['Inter', 'Outfit', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', 'Outfit', 'system-ui', 'sans-serif'],
        highlight: ['Outfit', '"Space Grotesk"', 'system-ui', 'sans-serif'],
        mono: ['"Space Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        ticket: '0 30px 70px -20px rgba(0, 0, 0, 0.75)',
        glass: '0 20px 60px -15px rgba(4, 6, 20, 0.7)',
        neon: '0 0 28px rgba(32, 217, 255, 0.25)',
        flame: '0 0 28px rgba(255, 138, 0, 0.35)',
      },
    },
  },
  plugins: [],
};
