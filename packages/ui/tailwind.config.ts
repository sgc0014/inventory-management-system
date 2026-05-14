import type { Config } from "tailwindcss";
import baseConfig from "@ims/config/tailwind";
import animatePlugin from "tailwindcss-animate";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/**/*.{ts,tsx}",
    "../../apps/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      // shadcn/ui CSS variable tokens — declared first so base spread below
      // can add brand tokens without clobbering these
      colors: {
        // Inherit brand palette, sidebar, status, alert colors from base config
        ...(baseConfig.theme?.extend?.colors as Record<string, unknown> | undefined),
        // shadcn/ui semantic tokens (always win over brand overrides)
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        // Inherit base radii then add shadcn variable-based ones
        ...(baseConfig.theme?.extend?.borderRadius as Record<string, string> | undefined),
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      // Remaining base tokens: fonts, spacing, shadows, animations, etc.
      fontFamily: baseConfig.theme?.extend?.fontFamily,
      fontSize: baseConfig.theme?.extend?.fontSize,
      spacing: baseConfig.theme?.extend?.spacing,
      maxWidth: baseConfig.theme?.extend?.maxWidth,
      boxShadow: baseConfig.theme?.extend?.boxShadow,
      animation: baseConfig.theme?.extend?.animation,
      keyframes: baseConfig.theme?.extend?.keyframes,
      transitionTimingFunction: baseConfig.theme?.extend?.transitionTimingFunction,
      screens: baseConfig.theme?.extend?.screens,
      zIndex: baseConfig.theme?.extend?.zIndex,
      gridTemplateColumns: baseConfig.theme?.extend?.gridTemplateColumns,
    },
  },
  plugins: [animatePlugin],
};

export default config;
