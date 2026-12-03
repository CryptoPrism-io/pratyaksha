/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./node_modules/@tremor/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
  	extend: {
  		colors: {
  			// Folio: every brand and signal colour family is a calm ramp of one Folio colour
  			teal: { 50: '#F1F9F7', 100: '#DFF1EE', 200: '#BFE3DD', 300: '#6CE5D1', 400: '#24CCB0', 500: '#1B9883', 600: '#167E6D', 700: '#12685A', 800: '#0F5247', 900: '#0B3D34', 950: '#072722' },
  			emerald: { 50: '#F1F9F7', 100: '#DFF1EE', 200: '#BFE3DD', 300: '#6CE5D1', 400: '#24CCB0', 500: '#1B9883', 600: '#167E6D', 700: '#12685A', 800: '#0F5247', 900: '#0B3D34', 950: '#072722' },
  			green: { 50: '#F1F9F7', 100: '#DFF1EE', 200: '#BFE3DD', 300: '#6CE5D1', 400: '#24CCB0', 500: '#1B9883', 600: '#167E6D', 700: '#12685A', 800: '#0F5247', 900: '#0B3D34', 950: '#072722' },
  			cyan: { 50: '#F1F9F7', 100: '#DFF1EE', 200: '#BFE3DD', 300: '#6CE5D1', 400: '#24CCB0', 500: '#1B9883', 600: '#167E6D', 700: '#12685A', 800: '#0F5247', 900: '#0B3D34', 950: '#072722' },
  			lime: { 50: '#F1F9F7', 100: '#DFF1EE', 200: '#BFE3DD', 300: '#6CE5D1', 400: '#24CCB0', 500: '#1B9883', 600: '#167E6D', 700: '#12685A', 800: '#0F5247', 900: '#0B3D34', 950: '#072722' },
  			rose: { 50: '#F8F2F1', 100: '#F0E2E0', 200: '#E1C6C1', 300: '#DE8273', 400: '#C2432E', 500: '#913222', 600: '#78291C', 700: '#632217', 800: '#4E1B12', 900: '#3A140E', 950: '#250D09' },
  			red: { 50: '#F8F2F1', 100: '#F0E2E0', 200: '#E1C6C1', 300: '#DE8273', 400: '#C2432E', 500: '#913222', 600: '#78291C', 700: '#632217', 800: '#4E1B12', 900: '#3A140E', 950: '#250D09' },
  			pink: { 50: '#F8F2F1', 100: '#F0E2E0', 200: '#E1C6C1', 300: '#DE8273', 400: '#C2432E', 500: '#913222', 600: '#78291C', 700: '#632217', 800: '#4E1B12', 900: '#3A140E', 950: '#250D09' },
  			amber: { 50: '#F9F6F1', 100: '#F1EBDF', 200: '#E2D8C0', 300: '#E3BF6D', 400: '#C99726', 500: '#96701D', 600: '#7C5D18', 700: '#674D14', 800: '#513D10', 900: '#3C2D0B', 950: '#271D07' },
  			yellow: { 50: '#F9F6F1', 100: '#F1EBDF', 200: '#E2D8C0', 300: '#E3BF6D', 400: '#C99726', 500: '#96701D', 600: '#7C5D18', 700: '#674D14', 800: '#513D10', 900: '#3C2D0B', 950: '#271D07' },
  			orange: { 50: '#F9F6F1', 100: '#F1EBDF', 200: '#E2D8C0', 300: '#E3BF6D', 400: '#C99726', 500: '#96701D', 600: '#7C5D18', 700: '#674D14', 800: '#513D10', 900: '#3C2D0B', 950: '#271D07' },
  			violet: { 50: '#F2F8F6', 100: '#E1EFEA', 200: '#C2E0D5', 300: '#76DBB7', 400: '#32BD8C', 500: '#258D68', 600: '#1F7556', 700: '#1A6147', 800: '#144D39', 900: '#0F382A', 950: '#0A241B' },
  			purple: { 50: '#F2F8F6', 100: '#E1EFEA', 200: '#C2E0D5', 300: '#76DBB7', 400: '#32BD8C', 500: '#258D68', 600: '#1F7556', 700: '#1A6147', 800: '#144D39', 900: '#0F382A', 950: '#0A241B' },
  			indigo: { 50: '#F2F8F6', 100: '#E1EFEA', 200: '#C2E0D5', 300: '#76DBB7', 400: '#32BD8C', 500: '#258D68', 600: '#1F7556', 700: '#1A6147', 800: '#144D39', 900: '#0F382A', 950: '#0A241B' },
  			fuchsia: { 50: '#F2F8F6', 100: '#E1EFEA', 200: '#C2E0D5', 300: '#76DBB7', 400: '#32BD8C', 500: '#258D68', 600: '#1F7556', 700: '#1A6147', 800: '#144D39', 900: '#0F382A', 950: '#0A241B' },
  			blue: { 50: '#F2F4F8', 100: '#E1E6EF', 200: '#C2CEE0', 300: '#769CDB', 400: '#3267BD', 500: '#254D8D', 600: '#1F4075', 700: '#1A3561', 800: '#142A4D', 900: '#0F1F38', 950: '#0A1424' },
  			sky: { 50: '#F2F4F8', 100: '#E1E6EF', 200: '#C2CEE0', 300: '#769CDB', 400: '#3267BD', 500: '#254D8D', 600: '#1F4075', 700: '#1A3561', 800: '#142A4D', 900: '#0F1F38', 950: '#0A1424' },
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			// Brand colors - Teal, Rose, Amber
  			positive: 'hsl(var(--positive))',
  			negative: 'hsl(var(--negative))',
  			neutral: 'hsl(var(--neutral))',
  			brand: {
  				teal: {
  					50: '#f0fdfa',
  					100: '#ccfbf1',
  					200: '#99f6e4',
  					300: '#5eead4',
  					400: '#2dd4bf',
  					500: '#14b8a6',
  					600: '#0d9488',
  					700: '#0f766e',
  				},
  				rose: {
  					50: '#fff1f2',
  					100: '#ffe4e6',
  					200: '#fecdd3',
  					300: '#fda4af',
  					400: '#fb7185',
  					500: '#f43f5e',
  					600: '#e11d48',
  					700: '#be123c',
  				},
  				amber: {
  					50: '#fffbeb',
  					100: '#fef3c7',
  					200: '#fde68a',
  					300: '#fcd34d',
  					400: '#fbbf24',
  					500: '#f59e0b',
  					600: '#d97706',
  					700: '#b45309',
  				},
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			}
  		},
  		fontFamily: {
  			sans: ['Inter', 'system-ui', 'sans-serif'],
  			serif: ['Newsreader', 'Georgia', 'serif'],
  			mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace']
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		padding: {
  			'safe': 'env(safe-area-inset-bottom)'
  		},
  		keyframes: {
  			'glow-teal': {
  				'0%, 100%': {
  					opacity: '0.2',
  					transform: 'scale(1) translate(0, 0)',
  				},
  				'50%': {
  					opacity: '0.35',
  					transform: 'scale(1.1) translate(10px, -10px)',
  				},
  			},
  			'glow-rose': {
  				'0%, 100%': {
  					opacity: '0.2',
  					transform: 'scale(1) translate(0, 0)',
  				},
  				'50%': {
  					opacity: '0.3',
  					transform: 'scale(1.15) translate(-10px, 10px)',
  				},
  			},
  			'pulse-slow': {
  				'0%, 100%': {
  					opacity: '0.3',
  					transform: 'translate(-50%, -50%) scale(1)',
  				},
  				'50%': {
  					opacity: '0.5',
  					transform: 'translate(-50%, -50%) scale(1.05)',
  				},
  			},
  			'float': {
  				'0%, 100%': {
  					transform: 'translateY(0)',
  				},
  				'50%': {
  					transform: 'translateY(-20px)',
  				},
  			},
  			'gradient': {
  				'0%, 100%': {
  					'background-position': '0% 50%',
  				},
  				'50%': {
  					'background-position': '100% 50%',
  				},
  			},
  		},
  		animation: {
  			'glow-teal': 'glow-teal 8s ease-in-out infinite',
  			'glow-rose': 'glow-rose 10s ease-in-out infinite',
  			'pulse-slow': 'pulse-slow 12s ease-in-out infinite',
  			'float': 'float 6s ease-in-out infinite',
  			'gradient': 'gradient 15s ease infinite',
  		},
  	}
  },
  plugins: [
    require("tailwindcss-animate"),
    require("@tailwindcss/typography"),
  ],
}
