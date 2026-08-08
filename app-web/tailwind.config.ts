// app-web/tailwind.config.ts
import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'theme-color': 'rgba(0, 62, 172, 1)',
        'theme-color-2': 'rgba(44, 184, 119, 1)',
        'theme-color-3': 'rgba(192, 35, 50, 1)',
        'theme-color-4': 'rgba(81, 159, 23, 1)',
        'theme-color-5': 'rgba(237, 142, 0, 1)',
        'theme-color-6': 'rgba(39, 189, 160, 1)',
        'theme-color-7': 'rgba(247, 97, 136, 1)',
        'theme-color-8': 'rgba(36, 83, 54, 1)',
        'theme-color-9': 'rgba(239, 202, 138, 1)',
        'theme-color-10': 'rgba(240, 98, 35, 1)',
        'secondary-color': 'rgba(17, 17, 17, 1)',
        'text-color': 'rgba(17, 17, 17, 1)',
        'title-color': 'rgba(17, 17, 17, 1)',
      },
      fontFamily: {
        'text-font': ['Roboto', 'sans-serif'],
        'title-font': ['"Rethink Sans"', 'sans-serif'],
        'title-font-two': ['Nunito', 'sans-serif'],
        'title-font-three': ['Outfit', 'sans-serif'],
        'title-font-four': ['"Baloo 2"', 'sans-serif'],
        'title-font-five': ['"Playfair Display"', 'serif'],
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-conic':
          'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
      },
    },
  },
  plugins: [],
}
export default config
