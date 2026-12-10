/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Bricolage Grotesque Variable', 'sans-serif'],
        body: ['Instrument Sans Variable', 'sans-serif'],
        mono: ['DM Mono', 'monospace'],
      },
      colors: {
        mat: '#0A5C4B',
        'mat-deep': '#074537',
        'dot-minor': '#2F8B75',
        'dot-major': '#7CCDB5',
        vermilion: '#FF4A1C',
        paper: '#FFF8E8',
        ink: '#10231E',
        'ink-soft': '#4A5C55',
        marigold: '#FFC21F',
        bubblegum: '#FF9CC7',
        sky: '#86D2FF',
        rule: '#DADBE5',
      },
      boxShadow: {
        paper: '0 1px 1px rgba(16,35,30,.35), 0 6px 12px rgba(16,35,30,.28), 0 18px 32px rgba(16,35,30,.18)',
        lift: '0 4px 6px rgba(16,35,30,.3), 0 18px 32px rgba(16,35,30,.35), 0 44px 70px rgba(16,35,30,.35)',
      },
    },
  },
  plugins: [],
}
