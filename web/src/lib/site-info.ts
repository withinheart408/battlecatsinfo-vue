import options from '@/generated/options.json'

export const siteVersions: { taiwan: string; japan: string } = (options as { versions?: { taiwan: string; japan: string } }).versions ?? {
  taiwan: '',
  japan: '',
}