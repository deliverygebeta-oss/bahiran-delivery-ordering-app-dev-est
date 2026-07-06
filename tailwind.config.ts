import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: "#fdf9f4",
        "cream-2": "#f7f3ee",
        "cream-3": "#ebe8e3",
        coffee: "#5c3d2e",
        "coffee-dark": "#3b2a21",
        "coffee-soft": "#7d562d",
        gold: "#d4a373",
        ink: "#1c1c19",
        muted: "#82746e",
        line: "#d4c3bc"
      },
      fontFamily: {
        display: ["Plus Jakarta Sans", "sans-serif"],
        body: ["Work Sans", "sans-serif"]
      },
      boxShadow: {
        ambient: "0 18px 44px -22px rgba(92, 61, 46, 0.36)",
        soft: "0 10px 30px -18px rgba(92, 61, 46, 0.28)"
      },
      keyframes: {
        pulseBadge: {
          "0%, 100%": { transform: "scale(1)" },
          "50%": { transform: "scale(1.18)" }
        }
      },
      animation: {
        pulseBadge: "pulseBadge 260ms ease-out"
      }
    }
  },
  plugins: []
} satisfies Config;
