/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Calm teal-blue accent — used sparingly for primary actions, active states, focus rings.
        accent: {
          50: "#EEF6F7",
          100: "#D7EBEE",
          200: "#AFD7DD",
          300: "#7FBEC7",
          400: "#4FA3AF",
          500: "#2B8393",
          600: "#1F6B78",
          700: "#175560",
          800: "#123F48",
          900: "#0C2A30",
        },
        surface: {
          DEFAULT: "#FFFFFF",
          subtle: "#FAF7F4",
        },
      },
      fontFamily: {
        display: ['"Fraunces"', "ui-serif", "Georgia", "serif"],
        sans: ['"Inter"', "ui-sans-serif", "system-ui", "sans-serif"],
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.25rem",
      },
      boxShadow: {
        soft: "0 2px 8px -2px rgba(12,42,48,0.08), 0 1px 2px -1px rgba(12,42,48,0.06)",
        softLg: "0 12px 32px -8px rgba(12,42,48,0.16), 0 4px 12px -4px rgba(12,42,48,0.08)",
      },
    },
  },
  plugins: [],
}
