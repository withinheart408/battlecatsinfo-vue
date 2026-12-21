// Single import surface for Naive UI. Every view imports from here so only the
// components actually referenced end up in the (tree-shaken, per-route) bundles.
export {
  NAlert,
  NButton,
  NCard,
  NCheckbox,
  NConfigProvider,
  NDropdown,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NPopconfirm,
  NProgress,
  NRadio,
  NRadioButton,
  NRadioGroup,
  NResult,
  NSelect,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  darkTheme,
  zhTW,
} from 'naive-ui'

export type { DropdownOption, InputInst, SelectOption } from 'naive-ui'