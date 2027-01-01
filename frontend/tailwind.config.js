/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Text and lines. A green black, so it belongs to the lagoon colour
        ink: { 950: '#06201f', 900: '#0b2b2a', 800: '#143c3a', 700: '#24504d', 600: '#3b6662', 500: '#4a736f', 400: '#628680', 300: '#a3bdb9', 200: '#cbdbd8', 100: '#e2ecea', 50: '#f1f6f5' },
        // Structure: header, footer, links, selected things
        lagoon: { 50: '#e6f4f2', 100: '#c6e6e2', 200: '#95d0ca', 300: '#5db4ad', 400: '#2e9690', 500: '#167a76', 600: '#0e6360', 700: '#0b4f4d', 800: '#0a3f3e', 900: '#082f2f' },
        // The sky of the posters, and highlights
        marigold: { 50: '#fff7e3', 100: '#ffebb8', 200: '#ffdb80', 300: '#ffc845', 400: '#ffb61c', 500: '#f29f05', 600: '#b86e00', 700: '#8a5200', 800: '#673d00' },
        // Only for the main action of a page
        flame: { 50: '#fff0ec', 100: '#ffdcd3', 400: '#f5805f', 500: '#ee5a36', 600: '#d2401d', 700: '#b03214', 800: '#8a260e' },
        success: { 50: '#ebf7ee', 100: '#cfecd6', 500: '#2f9e50', 600: '#1f7a3b', 700: '#175f2e' },
        danger: { 50: '#fdeef2', 100: '#f9d3dd', 200: '#efa6b8', 500: '#cf2455', 600: '#a8123f', 700: '#850d32', 800: '#640925' },
      },
      fontFamily: {
        sans: ['Barlow', 'system-ui', 'sans-serif'],
        // Airport codes, times and headings, like the lettering on airport signs
        display: ['"Barlow Condensed"', 'Barlow', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        ticket: '0 1px 2px rgb(6 32 31 / .08), 0 12px 32px -12px rgb(6 32 31 / .25)',
      },
      animation: {
        'fade-in': 'fadeIn .35s ease-out both',
        'fade-up': 'fadeUp .45s cubic-bezier(.2,.7,.2,1) both',
        'fade-down': 'fadeDown .3s ease-out both',
        'scale-in': 'scaleIn .2s ease-out both',
        shimmer: 'shimmer 1.6s linear infinite',
        'take-off': 'takeOff 1.6s cubic-bezier(.16,.8,.3,1) both',
        flap: 'flap .45s cubic-bezier(.4,0,.2,1) both',
        print: 'print .9s cubic-bezier(.2,.8,.2,1) both',
      },
      keyframes: {
        fadeIn: { from: { opacity: '0' } },
        fadeUp: { from: { opacity: '0', transform: 'translateY(12px)' } },
        fadeDown: { from: { opacity: '0', transform: 'translateY(-8px)' } },
        scaleIn: { from: { opacity: '0', transform: 'scale(.97)' } },
        shimmer: { from: { backgroundPosition: '-600px 0' }, to: { backgroundPosition: '600px 0' } },
        takeOff: { from: { transform: 'translate(-22%, 26%) rotate(6deg)' } },
        flap: { '0%': { transform: 'rotateX(-88deg)', opacity: '.2' }, '60%': { transform: 'rotateX(14deg)' } },
        print: { from: { clipPath: 'inset(0 0 100% 0)', transform: 'translateY(-24px)' }, to: { clipPath: 'inset(0 0 0 0)' } },
      },
    },
  },
  plugins: [],
};
