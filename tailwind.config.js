/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#176B45',
        'primary-dark': '#125436',
        'light-green': '#E9F5EC',
        cream: '#F7F4E9',
        accent: '#F29D38',
        'accent-dark': '#D98624',
        'dark-green': '#24332C',
      },
      fontFamily: {
        heading: ['Poppins', 'sans-serif'],
        sans: ['Inter', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 4px 20px -2px rgba(36, 51, 44, 0.06)',
        card: '0 10px 30px -5px rgba(36, 51, 44, 0.08)',
      },
    },
  },
  plugins: [],
};
