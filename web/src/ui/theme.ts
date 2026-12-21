import type { GlobalThemeOverrides } from 'naive-ui'

// Palette mirrors the CSS custom properties in styles/main.css so Naive UI
// components blend with the hand-written layout (light + dark).
const FONT_FAMILY =
  "'Noto Sans TC', 'Microsoft JhengHei', 'PingFang TC', 'Hiragino Sans CNS', system-ui, -apple-system, 'Segoe UI', sans-serif"

const shared: GlobalThemeOverrides = {
  common: {
    fontFamily: FONT_FAMILY,
    fontSize: '15px',
    fontSizeMedium: '15px',
    borderRadius: '10px',
    borderRadiusSmall: '8px',
    heightSmall: '30px',
    heightMedium: '34px',
    heightLarge: '40px',
  },
  Button: {
    fontWeight: '600',
  },
  Card: {
    borderRadius: '14px',
  },
  Tag: {
    borderRadius: '999px',
  },
  Pagination: {
    itemBorderRadius: '8px',
  },
  Dialog: {
    borderRadius: '14px',
  },
  Modal: {
    borderRadius: '14px',
  },
  Popover: {
    borderRadius: '10px',
  },
}

export const lightOverrides: GlobalThemeOverrides = {
  ...shared,
  common: {
    ...shared.common,
    primaryColor: '#0d8c87',
    primaryColorHover: '#0a6e6a',
    primaryColorPressed: '#085c59',
    primaryColorSuppl: '#0a6e6a',
    successColor: '#0d8c87',
    infoColor: '#2b6cb0',
    warningColor: '#b17a00',
    errorColor: '#cf4040',
    bodyColor: '#f4f6f9',
    cardColor: '#ffffff',
    modalColor: '#ffffff',
    popoverColor: '#ffffff',
    tableColor: '#ffffff',
    tableHeaderColor: '#f5f7fa',
    inputColor: '#ffffff',
    actionColor: '#f5f7fa',
    hoverColor: 'rgba(13, 140, 135, 0.08)',
    borderColor: '#dde2ea',
    dividerColor: '#dde2ea',
    textColor1: '#1c2230',
    textColor2: '#2a3344',
    textColor3: '#5d6676',
    placeholderColor: '#8a94a6',
  },
}

export const darkOverrides: GlobalThemeOverrides = {
  ...shared,
  common: {
    ...shared.common,
    primaryColor: '#3cc8c0',
    primaryColorHover: '#5fe0d8',
    primaryColorPressed: '#2aa7a0',
    primaryColorSuppl: '#5fe0d8',
    successColor: '#3cc8c0',
    infoColor: '#6aa8e8',
    warningColor: '#e0a83a',
    errorColor: '#ff7575',
    bodyColor: '#141822',
    cardColor: '#1e2432',
    modalColor: '#1e2432',
    popoverColor: '#252c3d',
    tableColor: '#1e2432',
    tableHeaderColor: '#252c3d',
    inputColor: '#1a1f2c',
    actionColor: '#252c3d',
    hoverColor: 'rgba(60, 200, 192, 0.12)',
    borderColor: '#303a4e',
    dividerColor: '#303a4e',
    textColor1: '#e7eaf1',
    textColor2: '#cfd6e4',
    textColor3: '#9ba5b9',
    placeholderColor: '#6b768c',
  },
}