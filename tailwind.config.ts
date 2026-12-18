import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./client/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./scenes/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        space: "#070b14",
        panel: "#101827",
        neon: "#48f6be",
        plasma: "#9277ff"
      }
    }
  },
  plugins: []
};

export default config;
