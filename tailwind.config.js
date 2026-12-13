/** @type {import('tailwindcss').Config} */
const c = (v) => `rgb(var(--${v}) / <alpha-value>)`;
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: { sans: ['"Inter Variable"', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'] },
      colors: {
        // Theme tokens — values live in src/styles/themes.css (one block per theme).
        bg: c('bg'), sidebar: c('sidebar'), surface: c('surface'), sunken: c('sunken'), elevated: c('elevated'),
        ink: c('ink'), muted: c('muted'), faint: c('faint'),
        primary: c('primary'), 'primary-fg': c('primary-fg'), 'primary-hover': c('primary-hover'), accent: c('accent'), soft: c('soft'),
        line: c('line'), divider: c('divider'), 'hover-surface': c('hover-surface'), nav: c('nav'),
        field: c('field'), 'field-line': c('field-line'), focus: c('focus'),
        success: c('success'), warn: c('warn'), danger: c('danger'), info: c('info'),
        modal: c('modal'), tip: c('tip'), 'tip-fg': c('tip-fg'),
        'chart-1': c('chart-1'), 'chart-2': c('chart-2'), 'chart-3': c('chart-3'), 'chart-4': c('chart-4'), 'chart-5': c('chart-5'), 'chart-6': c('chart-6'),
      },
      // Corner style (Settings → Appearance) scales every radius through --r-scale.
      borderRadius: {
        sm: 'calc(4px * var(--r-scale))', DEFAULT: 'calc(6px * var(--r-scale))', md: 'calc(8px * var(--r-scale))',
        lg: 'calc(10px * var(--r-scale))', xl: 'calc(12px * var(--r-scale))', '2xl': 'calc(16px * var(--r-scale))',
      },
      boxShadow: {
        // Theme-tinted shadows; "Reduced effects" sets --shadow-k to 0.
        card: '0 1px 1px rgb(var(--shadow) / calc(0.04 * var(--shadow-k)))',
        btn: '0 1px 1px rgb(var(--shadow) / calc(0.05 * var(--shadow-k)))',
        pop: '0 12px 32px -8px rgb(var(--shadow) / calc(0.22 * var(--shadow-k))), 0 2px 6px -1px rgb(var(--shadow) / calc(0.08 * var(--shadow-k)))',
        frame: '0 24px 60px -24px rgb(var(--shadow) / calc(0.3 * var(--shadow-k))), 0 2px 8px -2px rgb(var(--shadow) / calc(0.1 * var(--shadow-k)))',
      },
      fontSize: { '2xs': ['11px', '16px'] },
      /* Motion tokens — see src/index.css (--dur-*, --ease-*) */
      transitionDuration: {
        micro: 'var(--dur-micro)', btn: 'var(--dur-btn)', menu: 'var(--dur-menu)',
        modal: 'var(--dur-modal)', page: 'var(--dur-page)', reveal: 'var(--dur-reveal)',
      },
      transitionTimingFunction: { out: 'var(--ease-out)', in: 'var(--ease-in)', 'in-out': 'var(--ease-in-out)' },
      keyframes: {
        'fade-in': { from: { opacity: 0 }, to: { opacity: 1 } },
        rise: { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
        'pop-in': { from: { opacity: 0, transform: 'translateY(4px) scale(.985)' }, to: { opacity: 1, transform: 'none' } },
        'slide-from-left': { from: { opacity: 0, transform: 'translateX(-10px)' }, to: { opacity: 1, transform: 'none' } },
        'slide-from-right': { from: { opacity: 0, transform: 'translateX(10px)' }, to: { opacity: 1, transform: 'none' } },
        check: { '0%': { transform: 'scale(.4)', opacity: 0 }, '60%': { transform: 'scale(1.12)', opacity: 1 }, '100%': { transform: 'scale(1)' } },
        ripple: { from: { transform: 'scale(1)', opacity: .45 }, to: { transform: 'scale(1.08)', opacity: 0 } },
        shimmer: { from: { transform: 'translateX(-100%)' }, to: { transform: 'translateX(100%)' } },
        spin: { to: { transform: 'rotate(360deg)' } },
      },
      animation: {
        'fade-in': 'fade-in var(--dur-menu) var(--ease-out) both',
        rise: 'rise var(--dur-reveal) var(--ease-out) both',
        'pop-in': 'pop-in var(--dur-modal) var(--ease-out) both',
        'page-in': 'rise var(--dur-page) var(--ease-out) both',
        'slide-left': 'slide-from-right var(--dur-page) var(--ease-out) both',
        'slide-right': 'slide-from-left var(--dur-page) var(--ease-out) both',
        check: 'check 260ms var(--ease-out) both',
        ripple: 'ripple 900ms var(--ease-out) both',
        spin: 'spin .7s linear infinite',
      },
    },
  },
  plugins: [],
};
