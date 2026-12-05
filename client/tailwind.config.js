/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        night: '#0c1241',
        royal: { DEFAULT: '#1d3fa8', 700: '#17318a', 800: '#12266b' },
        grape: { DEFAULT: '#5b2a9e', 400: '#8a5bd0' },
        flame: { DEFAULT: '#f7931e', 600: '#e07f0a' },
        sky: { DEFAULT: '#35c3f3' },
        lime: { DEFAULT: '#e6f04c' },
        paper: '#f4f5fb',
      },
      fontFamily: {
        sans: ['Outfit', 'system-ui', 'sans-serif'],
        mono: ['"Space Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: { ticket: '0 30px 60px -20px rgba(6,10,50,.6)' },
    },
  },
  plugins: [],
};
