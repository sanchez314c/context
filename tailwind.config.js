/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/**/*.{js,ts,jsx,tsx,html}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ctx: {
          bg: '#0a0a0f',
          surface: '#12121a',
          card: '#1a1a26',
          border: '#2a2a3a',
          hover: '#22223a',
          text: '#e4e4ef',
          muted: '#8888a0',
          accent: '#6366f1',
          'accent-hover': '#818cf8',
          imessage: '#34d399',
          whatsapp: '#25d366',
          telegram: '#2aabee',
          signal: '#3a76f0',
          messenger: '#0084ff'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace']
      }
    }
  },
  plugins: []
}
