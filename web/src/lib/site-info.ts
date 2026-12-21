import options from '@/generated/options.json'

export const siteVersions: { taiwan: string; japan: string } = (options as any).versions ?? {
  taiwan: '',
  japan: '',
}