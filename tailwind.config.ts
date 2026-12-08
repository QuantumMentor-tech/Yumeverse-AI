import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--color-bg)",
        surface: "var(--color-surface)",
        "surface-2": "var(--color-surface-2)",
        border: "var(--color-border)",
        foreground: "var(--color-text)",
        muted: {
          DEFAULT: "var(--color-surface-2)",
          foreground: "var(--color-text-muted)",
        },
        primary: {
          DEFAULT: "var(--color-primary)",
          foreground: "var(--color-on-primary)",
        },
        accent: {
          DEFAULT: "var(--color-accent)",
          foreground: "var(--color-on-accent)",
        },
        success: "var(--color-success)",
        warning: "var(--color-warning)",
        danger: "var(--color-danger)",
        card: {
          DEFAULT: "var(--color-surface)",
          foreground: "var(--color-text)",
        },
        popover: {
          DEFAULT: "var(--color-surface-2)",
          foreground: "var(--color-text)",
        },
        input: "var(--color-border)",
        ring: "var(--color-primary)",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        heading: ["var(--font-sora)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "var(--radius-card)",
        chip: "var(--radius-chip)",
        lg: "var(--radius-card)",
        md: "calc(var(--radius-card) - 4px)",
        sm: "calc(var(--radius-card) - 8px)",
      },
      spacing: {
        1: "4px",
        2: "8px",
        3: "12px",
        4: "16px",
        6: "24px",
        8: "32px",
      },
      backgroundImage: {
        "brand-gradient": "var(--gradient-brand)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
