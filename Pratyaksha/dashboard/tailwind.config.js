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
  			// Four colours: paper and ink (neutrals and every grey), green (actions, positive), clay (negative).
  			// Every Tailwind colour family the app uses is a ramp of green, clay or ink.
  			teal: { 50: '#F2F8F6', 100: '#E1EFEA', 200: '#C2E0D5', 300: '#76DBB7', 400: '#32BD8C', 500: '#258D68', 600: '#1F7556', 700: '#1A6147', 800: '#144D39', 900: '#0F382A', 950: '#0A241B' },
  			emerald: { 50: '#F2F8F6', 100: '#E1EFEA', 200: '#C2E0D5', 300: '#76DBB7', 400: '#32BD8C', 500: '#258D68', 600: '#1F7556', 700: '#1A6147', 800: '#144D39', 900: '#0F382A', 950: '#0A241B' },
  			green: { 50: '#F2F8F6', 100: '#E1EFEA', 200: '#C2E0D5', 300: '#76DBB7', 400: '#32BD8C', 500: '#258D68', 600: '#1F7556', 700: '#1A6147', 800: '#144D39', 900: '#0F382A', 950: '#0A241B' },
  			cyan: { 50: '#F2F8F6', 100: '#E1EFEA', 200: '#C2E0D5', 300: '#76DBB7', 400: '#32BD8C', 500: '#258D68', 600: '#1F7556', 700: '#1A6147', 800: '#144D39', 900: '#0F382A', 950: '#0A241B' },
  			lime: { 50: '#F2F8F6', 100: '#E1EFEA', 200: '#C2E0D5', 300: '#76DBB7', 400: '#32BD8C', 500: '#258D68', 600: '#1F7556', 700: '#1A6147', 800: '#144D39', 900: '#0F382A', 950: '#0A241B' },
  			violet: { 50: '#F2F8F6', 100: '#E1EFEA', 200: '#C2E0D5', 300: '#76DBB7', 400: '#32BD8C', 500: '#258D68', 600: '#1F7556', 700: '#1A6147', 800: '#144D39', 900: '#0F382A', 950: '#0A241B' },
  			purple: { 50: '#F2F8F6', 100: '#E1EFEA', 200: '#C2E0D5', 300: '#76DBB7', 400: '#32BD8C', 500: '#258D68', 600: '#1F7556', 700: '#1A6147', 800: '#144D39', 900: '#0F382A', 950: '#0A241B' },
  			indigo: { 50: '#F2F8F6', 100: '#E1EFEA', 200: '#C2E0D5', 300: '#76DBB7', 400: '#32BD8C', 500: '#258D68', 600: '#1F7556', 700: '#1A6147', 800: '#144D39', 900: '#0F382A', 950: '#0A241B' },
  			fuchsia: { 50: '#F2F8F6', 100: '#E1EFEA', 200: '#C2E0D5', 300: '#76DBB7', 400: '#32BD8C', 500: '#258D68', 600: '#1F7556', 700: '#1A6147', 800: '#144D39', 900: '#0F382A', 950: '#0A241B' },
  			rose: { 50: '#F8F2F2', 100: '#EFE2E1', 200: '#E0C5C2', 300: '#DB7D76', 400: '#BD3D32', 500: '#8D2D25', 600: '#75251F', 700: '#611F1A', 800: '#4D1814', 900: '#38120F', 950: '#240C0A' },
  			red: { 50: '#F8F2F2', 100: '#EFE2E1', 200: '#E0C5C2', 300: '#DB7D76', 400: '#BD3D32', 500: '#8D2D25', 600: '#75251F', 700: '#611F1A', 800: '#4D1814', 900: '#38120F', 950: '#240C0A' },
  			pink: { 50: '#F8F2F2', 100: '#EFE2E1', 200: '#E0C5C2', 300: '#DB7D76', 400: '#BD3D32', 500: '#8D2D25', 600: '#75251F', 700: '#611F1A', 800: '#4D1814', 900: '#38120F', 950: '#240C0A' },
  			amber: { 50: '#F5F5F4', 100: '#E9E9E7', 200: '#D4D3CF', 300: '#B1AEA0', 400: '#847F6C', 500: '#625F50', 600: '#514E43', 700: '#434137', 800: '#35332C', 900: '#272620', 950: '#191815' },
  			yellow: { 50: '#F5F5F4', 100: '#E9E9E7', 200: '#D4D3CF', 300: '#B1AEA0', 400: '#847F6C', 500: '#625F50', 600: '#514E43', 700: '#434137', 800: '#35332C', 900: '#272620', 950: '#191815' },
  			orange: { 50: '#F5F5F4', 100: '#E9E9E7', 200: '#D4D3CF', 300: '#B1AEA0', 400: '#847F6C', 500: '#625F50', 600: '#514E43', 700: '#434137', 800: '#35332C', 900: '#272620', 950: '#191815' },
  			blue: { 50: '#F5F5F4', 100: '#E9E9E7', 200: '#D4D3CF', 300: '#B1AEA0', 400: '#847F6C', 500: '#625F50', 600: '#514E43', 700: '#434137', 800: '#35332C', 900: '#272620', 950: '#191815' },
  			sky: { 50: '#F5F5F4', 100: '#E9E9E7', 200: '#D4D3CF', 300: '#B1AEA0', 400: '#847F6C', 500: '#625F50', 600: '#514E43', 700: '#434137', 800: '#35332C', 900: '#272620', 950: '#191815' },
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
