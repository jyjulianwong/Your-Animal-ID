/** Claymorphism, warm and playful; see src/index.css for the matching component classes. */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // `ink` is the text, `cream` the page, `peach` the borders. `primary` is for fills
      // (dark text on it); `primary-deep` is the same hue dark enough to be text on cream.
      colors: {
        cream: "#FFF7ED",
        ink: "#7C2D12",
        "ink-soft": "#9A3412",
        peach: "#FED7AA",
        primary: { DEFAULT: "#F97316", deep: "#C2410C", shade: "#EA580C" },
        accent: { DEFAULT: "#2563EB", shade: "#1D4ED8" },
        sun: "#FDE68A",
        mint: "#A7F3D0",
        sky: "#BAE6FD",
        blush: "#FBCFE8",
      },
      fontFamily: {
        display: ['"Fredoka Variable"', "system-ui", "sans-serif"],
        sans: ['"Nunito Variable"', "system-ui", "sans-serif"],
        hand: ['"Caveat Variable"', "cursive"],
      },
      keyframes: {
        pop: {
          "0%": { opacity: "0", transform: "scale(0.92) translateY(8px)" },
          "100%": { opacity: "1", transform: "none" },
        },
        bob: {
          "0%,100%": { transform: "translateY(0) rotate(-3deg)" },
          "50%": { transform: "translateY(-8px) rotate(3deg)" },
        },
        shimmer: { "100%": { transform: "translateX(100%)" } },
      },
      animation: {
        pop: "pop 0.35s ease-out both",
        bob: "bob 2.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
