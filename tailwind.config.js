/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        dread: {
          midnight: '#080809',
          charcoal: '#151518',
          crimson: '#A11220',
          darkCrimson: '#650810',
          gold: '#B89B65',
          bone: '#E5DFD3',
          ash: '#77777D',
        },
        palace: {
          obsidian: '#080809',
          shadow: '#151518',
          sandstone: '#8b6a47',
          gold: '#B89B65',
          ember: '#e07a2f',
          crimson: '#A11220',
          blood: '#650810',
          ivory: '#E5DFD3',
        },
      },
      fontFamily: {
        display: ['"Cinzel"', '"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
