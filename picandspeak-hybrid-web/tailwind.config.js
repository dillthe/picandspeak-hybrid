/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        cream: {
          50: '#fdfcfb',
          100: '#faf8f5',
          200: '#f5f3ef',
          300: '#ebe8e2',
        },
        primary: {
          50: '#faf5ff',
          100: '#f5ebff',
          200: '#ede0fe',
          300: '#e9d5ff',
          400: '#d8b4fe',
          500: '#c084fc',
          600: '#6d28d9',
          700: '#5b21b6',
          800: '#4c1d95',
          900: '#3b0764',
        },
        accent: {
          pink: '#f9a8d4',
          'pink-light': '#fbcfe8',
          'pink-soft': '#fdf2f8',
        },
      },
    },
  },
  plugins: [],
}
