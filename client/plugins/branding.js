export const DEFAULT_PAGE_BG_IMAGE =
  'linear-gradient(to right bottom, #2e2e2e, #303030, #313131, #333333, #353535, #343434, #323232, #313131, #2c2c2c, #282828, #232323, #1f1f1f)'

export const DEFAULT_BRANDING = {
  title: 'Audiobookshelf Plus',
  subtitle: null,
  logoUrl: null,
  colorScheme: 'default',
  customColors: null,
  allowUserColorOverride: true,
  allowUserHomeShelves: true
}

export const BRANDING_PRESETS = [
  {
    id: 'default',
    name: 'Audiobookshelf Plus Default',
    description: 'Classic warm charcoal with emerald accent',
    colors: {
      bg: '#373838',
      primary: '#232323',
      secondary: '#2e2e2e',
      fg: '#2e2e2e',
      accent: '#1ad691',
      black50: '#bbbbbb',
      black100: '#666666',
      black200: '#555555',
      black300: '#444444',
      black400: '#333333',
      black500: '#222222',
      black600: '#111111',
      black700: '#101010',
      scrollbar: '#855620',
      scrollbarHover: '#704922',
      pageBgImage: DEFAULT_PAGE_BG_IMAGE
    }
  },
  {
    id: 'midnight-slate',
    name: 'Midnight Slate',
    description: 'Deep ocean slate with crisp sky blue',
    colors: {
      bg: '#1e293b',
      primary: '#0f172a',
      secondary: '#172133',
      fg: '#172133',
      accent: '#38bdf8',
      black50: '#b8c4d4',
      black100: '#475569',
      black200: '#3b4a61',
      black300: '#334155',
      black400: '#273549',
      black500: '#141e33',
      black600: '#0b1120',
      black700: '#080d1a',
      scrollbar: '#2b5f82',
      scrollbarHover: '#35749e',
      pageBgImage: 'linear-gradient(to right bottom, #172133, #1e293b, #0b1120)'
    }
  },
  {
    id: 'warm-espresso',
    name: 'Warm Espresso',
    description: 'Library leather and dark roast with antique brass',
    colors: {
      bg: '#2c221e',
      primary: '#1c1512',
      secondary: '#241b18',
      fg: '#241b18',
      accent: '#e0a458',
      black50: '#c7b8b0',
      black100: '#5d4a42',
      black200: '#4e3e37',
      black300: '#42342e',
      black400: '#362a25',
      black500: '#201815',
      black600: '#120d0b',
      black700: '#0f0b09',
      scrollbar: '#8a5d2e',
      scrollbarHover: '#744d25',
      pageBgImage: 'linear-gradient(to right bottom, #261d19, #2e2420, #16100e)'
    }
  },
  {
    id: 'forest-sage',
    name: 'Forest Moss',
    description: 'Deep woodland pine with soft sage mint',
    colors: {
      bg: '#1e2b24',
      primary: '#131c17',
      secondary: '#18241d',
      fg: '#18241d',
      accent: '#6ee7b7',
      black50: '#b6c9be',
      black100: '#415c4e',
      black200: '#364d41',
      black300: '#2d4036',
      black400: '#24352c',
      black500: '#15201a',
      black600: '#0c130f',
      black700: '#090f0c',
      scrollbar: '#366950',
      scrollbarHover: '#427f61',
      pageBgImage: 'linear-gradient(to right bottom, #19251f, #202e27, #101813)'
    }
  },
  {
    id: 'nordic-graphite',
    name: 'Nordic Graphite',
    description: 'Clean Nordic charcoal with warm amber',
    colors: {
      bg: '#272a30',
      primary: '#181a1f',
      secondary: '#202228',
      fg: '#202228',
      accent: '#f59e0b',
      black50: '#bcc1cb',
      black100: '#4c525e',
      black200: '#414652',
      black300: '#373c46',
      black400: '#2e323b',
      black500: '#1c1e24',
      black600: '#101216',
      black700: '#0d0f12',
      scrollbar: '#9c6b19',
      scrollbarHover: '#b37b1d',
      pageBgImage: 'linear-gradient(to right bottom, #22252b, #292c33, #15171c)'
    }
  },
  {
    id: 'deep-indigo',
    name: 'Deep Indigo',
    description: 'Twilight indigo with soft Nord periwinkle',
    colors: {
      bg: '#222436',
      primary: '#161826',
      secondary: '#1c1e2e',
      fg: '#1c1e2e',
      accent: '#919cf9',
      black50: '#babed4',
      black100: '#494e6e',
      black200: '#3e425e',
      black300: '#343850',
      black400: '#2a2d42',
      black500: '#191b2b',
      black600: '#0e101b',
      black700: '#0b0c16',
      scrollbar: '#4e558c',
      scrollbarHover: '#5e66a6',
      pageBgImage: 'linear-gradient(to right bottom, #1d1f30, #24273b, #121320)'
    }
  },
  {
    id: 'oled-obsidian',
    name: 'OLED Obsidian',
    description: 'Pure black OLED canvas with crisp electric cyan',
    colors: {
      bg: '#0c0c0e',
      primary: '#000000',
      secondary: '#141418',
      fg: '#141418',
      accent: '#22d3ee',
      black50: '#b8bcc4',
      black100: '#3c3c44',
      black200: '#2e2e36',
      black300: '#23232a',
      black400: '#19191f',
      black500: '#0a0a0d',
      black600: '#050507',
      black700: '#000000',
      scrollbar: '#166a78',
      scrollbarHover: '#1d899b',
      pageBgImage: 'linear-gradient(to right bottom, #0a0a0d, #111116, #000000)'
    }
  },
  {
    id: 'crimson-velvet',
    name: 'Crimson Velvet',
    description: 'Deep burgundy velvet with warm rose coral',
    colors: {
      bg: '#28181c',
      primary: '#180d10',
      secondary: '#201216',
      fg: '#201216',
      accent: '#fb7185',
      black50: '#d1b8be',
      black100: '#5e3b44',
      black200: '#4e3038',
      black300: '#40262d',
      black400: '#321d23',
      black500: '#1c0f13',
      black600: '#10080a',
      black700: '#0a0506',
      scrollbar: '#8c3444',
      scrollbarHover: '#a63f52',
      pageBgImage: 'linear-gradient(to right bottom, #221317, #2b181d, #13090c)'
    }
  },
  {
    id: 'amber-library',
    name: 'Amber Library',
    description: 'Warm mahogany study with golden candlelight',
    colors: {
      bg: '#261f16',
      primary: '#17120c',
      secondary: '#1f1810',
      fg: '#1f1810',
      accent: '#fbbf24',
      black50: '#cfc4b4',
      black100: '#5c4e3b',
      black200: '#4d4130',
      black300: '#3f3526',
      black400: '#32291d',
      black500: '#1b150e',
      black600: '#0f0c07',
      black700: '#0a0805',
      scrollbar: '#8f6b19',
      scrollbarHover: '#a87e1e',
      pageBgImage: 'linear-gradient(to right bottom, #211a11, #2a2116, #120e09)'
    }
  },
  {
    id: 'ocean-abyss',
    name: 'Ocean Abyss',
    description: 'Deep marine teal with luminous turquoise',
    colors: {
      bg: '#13262e',
      primary: '#0a181e',
      secondary: '#0f2027',
      fg: '#0f2027',
      accent: '#2dd4bf',
      black50: '#b2cbd4',
      black100: '#315766',
      black200: '#274957',
      black300: '#1f3c48',
      black400: '#18303a',
      black500: '#0c1c23',
      black600: '#071014',
      black700: '#050b0e',
      scrollbar: '#1f736b',
      scrollbarHover: '#278c82',
      pageBgImage: 'linear-gradient(to right bottom, #0f2129, #152b34, #081318)'
    }
  },
  {
    id: 'royal-plum',
    name: 'Royal Plum',
    description: 'Rich aubergine velvet with soft lavender lilac',
    colors: {
      bg: '#251b2e',
      primary: '#17101f',
      secondary: '#1e1526',
      fg: '#1e1526',
      accent: '#c084fc',
      black50: '#c8bdd4',
      black100: '#533f66',
      black200: '#453457',
      black300: '#382a47',
      black400: '#2d2139',
      black500: '#1a1222',
      black600: '#0f0a14',
      black700: '#0a060e',
      scrollbar: '#6b4591',
      scrollbarHover: '#8054ad',
      pageBgImage: 'linear-gradient(to right bottom, #201629, #281d33, #120c18)'
    }
  },
  {
    id: 'solarized-dark',
    name: 'Solarized Dark',
    description: 'Classic Solarized precision slate with cyan accent',
    colors: {
      bg: '#073642',
      primary: '#002b36',
      secondary: '#04313d',
      fg: '#04313d',
      accent: '#2aa198',
      black50: '#93a1a1',
      black100: '#38606b',
      black200: '#29525e',
      black300: '#1c4552',
      black400: '#103c48',
      black500: '#00242e',
      black600: '#001b22',
      black700: '#00141a',
      scrollbar: '#1c6b66',
      scrollbarHover: '#23857e',
      pageBgImage: 'linear-gradient(to right bottom, #04313d, #073642, #001f27)'
    }
  }
]

const STORAGE_KEY = 'abs_branding'
const HEX_RE = /^#[0-9a-fA-F]{6}$/

export function getPresetById(id) {
  return BRANDING_PRESETS.find((p) => p.id === id) || BRANDING_PRESETS[0]
}

function hexToRgb(hex) {
  if (!HEX_RE.test(hex || '')) return { r: 0, g: 0, b: 0 }
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16)
  }
}

function rgbToHex(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)))
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  )
}

export function mixHex(hexA, hexB, weightB = 0.5) {
  const a = hexToRgb(hexA)
  const b = hexToRgb(hexB)
  const w = Math.max(0, Math.min(1, weightB))
  return rgbToHex(a.r * (1 - w) + b.r * w, a.g * (1 - w) + b.g * w, a.b * (1 - w) + b.b * w)
}

function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex)
  const toLinear = (v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
}

export function getContrastRatio(hexA, hexB) {
  if (!HEX_RE.test(hexA || '') || !HEX_RE.test(hexB || '')) return 0
  const l1 = relativeLuminance(hexA)
  const l2 = relativeLuminance(hexB)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2))
}

export function deriveCustomPalette(customColors = {}) {
  const base = BRANDING_PRESETS[0].colors
  const bg = HEX_RE.test(customColors?.bg) ? customColors.bg : base.bg
  const primary = HEX_RE.test(customColors?.primary) ? customColors.primary : base.primary
  const secondary = HEX_RE.test(customColors?.secondary) ? customColors.secondary : mixHex(bg, primary, 0.45)
  const accent = HEX_RE.test(customColors?.accent) ? customColors.accent : base.accent

  return {
    bg,
    primary,
    secondary,
    fg: secondary,
    accent,
    black50: mixHex(bg, '#ffffff', 0.65),
    black100: mixHex(bg, '#ffffff', 0.2),
    black200: mixHex(bg, '#ffffff', 0.14),
    black300: mixHex(bg, '#ffffff', 0.08),
    black400: mixHex(bg, primary, 0.25),
    black500: mixHex(primary, '#000000', 0.12),
    black600: mixHex(primary, '#000000', 0.35),
    black700: mixHex(primary, '#000000', 0.45),
    scrollbar: mixHex(accent, bg, 0.52),
    scrollbarHover: mixHex(accent, bg, 0.38),
    pageBgImage: `linear-gradient(to right bottom, ${secondary}, ${bg}, ${mixHex(primary, '#000000', 0.2)})`
  }
}

export function resolvePalette(branding) {
  const scheme = branding?.colorScheme || 'default'
  if (scheme === 'custom') {
    return deriveCustomPalette(branding?.customColors || {})
  }
  return getPresetById(scheme).colors
}

export function resolveBrandingLogoUrl(logoUrl, routerBasePath = '') {
  if (!logoUrl || typeof logoUrl !== 'string') return null
  const trimmed = logoUrl.trim()
  if (!trimmed) return null
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.startsWith('/\\')) {
    const base = routerBasePath && routerBasePath !== '/' ? routerBasePath.replace(/\/+$/, '') : ''
    if (base && !trimmed.startsWith(`${base}/`)) {
      return `${base}${trimmed}`
    }
    return trimmed
  }
  return null
}

export function extractBrandingFromServerSettings(settings) {
  if (!settings) return { ...DEFAULT_BRANDING }
  return {
    title: settings.brandingTitle || DEFAULT_BRANDING.title,
    subtitle: settings.brandingSubtitle || null,
    logoUrl: settings.brandingLogoUrl || null,
    colorScheme: settings.brandingColorScheme || 'default',
    customColors: settings.brandingCustomColors || null,
    allowUserColorOverride: settings.brandingAllowUserColorOverride !== false,
    allowUserHomeShelves: settings.allowUserHomeShelves !== false
  }
}

export function resolveEffectiveBranding(serverBranding, user) {
  const base = {
    ...DEFAULT_BRANDING,
    ...(serverBranding || {})
  }
  const isAdmin = user?.type === 'root' || user?.type === 'admin'
  const canOverride = base.allowUserColorOverride !== false || isAdmin
  if (canOverride && user?.brandingColorScheme) {
    return {
      ...base,
      colorScheme: user.brandingColorScheme,
      customColors: user.brandingColorScheme === 'custom' ? user.brandingCustomColors || null : null
    }
  }
  return base
}

export function loadCachedBranding() {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function applyBranding(branding, routerBasePath = '', { persist = true, updateFavicon = true } = {}) {
  if (typeof document === 'undefined') return

  const merged = {
    ...DEFAULT_BRANDING,
    ...(branding || {})
  }
  const palette = resolvePalette(merged)
  const root = document.documentElement

  root.style.setProperty('--color-bg', palette.bg)
  root.style.setProperty('--color-primary', palette.primary)
  root.style.setProperty('--color-secondary', palette.secondary)
  root.style.setProperty('--color-fg', palette.fg)
  root.style.setProperty('--color-accent', palette.accent)
  root.style.setProperty('--color-black-50', palette.black50)
  root.style.setProperty('--color-black-100', palette.black100)
  root.style.setProperty('--color-black-200', palette.black200)
  root.style.setProperty('--color-black-300', palette.black300)
  root.style.setProperty('--color-black-400', palette.black400)
  root.style.setProperty('--color-black-500', palette.black500)
  root.style.setProperty('--color-black-600', palette.black600)
  root.style.setProperty('--color-black-700', palette.black700)
  root.style.setProperty('--color-scrollbar', palette.scrollbar)
  root.style.setProperty('--color-scrollbar-hover', palette.scrollbarHover)
  root.style.setProperty('--page-bg-image', palette.pageBgImage)

  // Update browser document title
  if (merged.title) {
    document.title = merged.title
  }

  // Update theme-color meta tag
  let themeMeta = document.querySelector('meta[name="theme-color"]')
  if (!themeMeta) {
    themeMeta = document.createElement('meta')
    themeMeta.setAttribute('name', 'theme-color')
    document.head.appendChild(themeMeta)
  }
  themeMeta.setAttribute('content', palette.primary)

  // Update favicon if custom logo URL is provided (else restore default)
  if (updateFavicon) {
    const resolvedLogo = resolveBrandingLogoUrl(merged.logoUrl, routerBasePath)
    const base = routerBasePath && routerBasePath !== '/' ? routerBasePath.replace(/\/+$/, '') : ''
    const faviconHref = resolvedLogo || `${base}/favicon.ico`
    const faviconLink = document.querySelector('link[rel="icon"]')
    if (faviconLink && faviconLink.getAttribute('href') !== faviconHref) {
      faviconLink.setAttribute('href', faviconHref)
    }
  }

  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged))
    } catch {}
  }
}
