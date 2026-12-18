import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
    "./stores/**/*.{ts,tsx}",
  ],

  theme: {
    extend: {
      colors: {
        obsidian: "#05060A",

        surface: {
          1: "#0A0C13",
          2: "#10131D",
          3: "#171B28",
        },

        orbit: {
          cyan: "#55E8FF",
          indigo: "#818CF8",
          violet: "#AC8AFF",
          emerald: "#46F2AD",
          scarlet: "#FF526D",
          gold: "#FFD28A",
        },
      },

      fontFamily: {
        sans: ["var(--font-geist-sans)", "sans-serif"],
        mono: ["var(--font-geist-mono)", "monospace"],
      },

      borderRadius: {
        spatial: "24px",
        panel: "20px",
      },

      boxShadow: {
        glass:
          "inset 0 1px 0 rgba(255,255,255,0.12), " +
          "0 24px 80px rgba(0,0,0,0.28)",

        cyan:
          "0 0 32px rgba(85,232,255,0.16)",

        emerald:
          "0 0 32px rgba(70,242,173,0.16)",
      },
    },
  },

  plugins: [],
};

export default config;
