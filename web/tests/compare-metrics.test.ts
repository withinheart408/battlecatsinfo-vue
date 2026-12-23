import { describe, expect, it } from 'vitest'
import { AB_GOOD, AB_MASSIVE, AB_RESIST, loadAllCats } from '@/domain/generated/unit.mjs'
import {
  abilityBoostOf,
  buildValueRows,
  computeAbilityBoost,
  computeStatMap,
  formatAtkType,
  formatPre,
  formatRange,
  type ResolvedEntry,
} from '@/lib/compareMetrics'

function entry(key: string, form: Record<string, unknown>): ResolvedEntry {
  return { key, form } as unknown as ResolvedEntry
}

function names(items: Array<{ name: string }>): string[] {
  return items.map(item => item.name)
}

describe('compare metrics', () => {
  it('formats attack pre-delay and multi-stage range', () => {
    expect(formatPre({ pre: 30 } as never, 'F')).toBe('1 F')
    const multi = formatPre({ pre: 30, pre1: 60, pre2: 90 } as never, 's')
    expect(multi).toContain('①')
    expect(multi).toContain('③')
    expect(formatRange({ range: 250 } as never)).toBe('250')
    expect(formatRange({ range: 250, lds: [100, 200], ldr: [50, 100] } as never)).toContain('①')
    expect(formatAtkType({ atkType: 1 } as never)).toContain('單體攻擊')
  })

  it('marks best values, gaps and ties for numeric rows', () => {
    const rows = buildValueRows('F')
    const hp = rows.find(row => row.label === 'HP')!
    const entries = [entry('a', { hp: 2000 }), entry('b', { hp: 1000 }), entry('c', { hp: 0 })]
    const cells = computeStatMap(entries, [hp]).get('基本數值|HP')!
    expect(cells.get('a')?.best).toBe(true)
    expect(cells.get('a')?.note).toBe('最高')
    expect(cells.get('b')?.best).toBe(false)
    expect(cells.get('b')?.note).toBe('少 1,000')
    expect(cells.get('b')?.width).toBe(50)
    expect(cells.get('c')?.width).toBe(0)
  })

  it('treats identical values as ties and skips single-entry comparisons', () => {
    const rows = buildValueRows('F')
    const dps = rows.find(row => row.label === 'DPS')!
    const tied = [entry('a', { dps: 100 }), entry('b', { dps: 100 })]
    const cells = computeStatMap(tied, [dps]).get('基本數值|DPS')!
    expect(cells.get('a')).toMatchObject({ best: false, same: true, width: 100, note: '相同' })
    expect(computeStatMap([tied[0]], [dps]).size).toBe(0)
  })

  it('computes ability-boosted HP, attack and DPS including trait effects', async () => {
    const cats = await loadAllCats()
    const dark = cats[2].forms[2].clone()
    dark.level = 60
    const boost = computeAbilityBoost(dark)
    expect(names(boost.hpAbilities)).toEqual(['善攻'])
    expect(names(boost.atkAbilities)).toEqual(['善攻'])
    expect(boost).toMatchObject({ hp: 32000, atk: 2880, dps: 3200 })
    expect(boost.hp).toBe(Math.floor(dark.getthp()))
    expect(boost.atk).toBe(Math.floor(dark.gettatks().reduce((a: number, b: number) => a + b, 0)))

    const tank = cats[283].forms[0].clone()
    tank.level = 60
    const tankBoost = computeAbilityBoost(tank)
    expect(names(tankBoost.hpAbilities)).toEqual(['耐打'])
    expect(names(tankBoost.atkAbilities)).toEqual(['大傷'])
    expect(tankBoost).toMatchObject({ hp: 448000, atk: 384000, dps: 36340 })

    const plain = cats[0].forms[0].clone()
    plain.level = 60
    expect(computeAbilityBoost(plain)).toMatchObject({
      hp: plain.hp,
      atk: plain.atkm,
      dps: Math.floor(plain.dps),
      hpAbilities: [],
      atkAbilities: [],
    })
  })

  it('includes critical hits, wave, surge, explosion, savage and strengthen', async () => {
    const cats = await loadAllCats()
    const level = (id: number, formIndex: number) => {
      const form = cats[id].forms[formIndex].clone()
      form.level = 60
      return form
    }

    // 島貓：善攻 + 暴擊（2%）；暴擊 max ×2，DPS 按期望值。
    const island = computeAbilityBoost(level(6, 2))
    expect(names(island.hpAbilities)).toEqual(['善攻'])
    expect(names(island.atkAbilities)).toEqual(['暴擊', '善攻'])
    expect(island).toMatchObject({ hp: 112000, atk: 41472, dps: 11971 })
    expect(island.atkBreakdown.map(line => `${line.label}:${line.text}`)).toEqual([
      '暴擊:23,040',
      '善攻:20,736',
      '暴擊・善攻:41,472',
    ])
    expect(island.dpsBreakdown.map(line => `${line.label}:${line.text}`)).toEqual([
      '暴擊:6,650',
      '善攻:11,737',
      '暴擊・善攻:11,971',
    ])

    // 超級偶像萌貓：無目標屬性，只有暴擊 + 小波動。
    const idol = computeAbilityBoost(level(16, 2))
    expect(names(idol.hpAbilities)).toEqual([])
    expect(names(idol.atkAbilities)).toEqual(['暴擊', '小波動'])
    expect(idol).toMatchObject({ atk: 25920, dps: 3673 })
    expect(idol.hp).toBe(level(16, 2).hp)

    // 狂亂噁心貓：只有波動。
    const waveOnly = computeAbilityBoost(level(94, 0))
    expect(names(waveOnly.hpAbilities)).toEqual([])
    expect(names(waveOnly.atkAbilities)).toEqual(['波動'])
    expect(waveOnly).toMatchObject({ atk: 14040, dps: 3369 })

    // 火舞貓：善攻 + 增攻（50% 血以下 ×2）。
    const dancer = computeAbilityBoost(level(70, 2))
    expect(names(dancer.hpAbilities)).toEqual(['善攻'])
    expect(names(dancer.atkAbilities)).toEqual(['增攻', '善攻'])
    expect(dancer).toMatchObject({ hp: 81000, atk: 31104, dps: 8406 })
    expect(dancer.atkBreakdown.map(line => `${line.label}:${line.text}`)).toEqual([
      '增攻:17,280',
      '善攻:15,552',
      '增攻・善攻:31,104',
    ])

    // 煉獄無雙・成田甲斐：超賢者 + 爆波 + 渾身；超賢者不依賴 form.trait 的位元。
    const sage = computeAbilityBoost(level(496, 3))
    expect(names(sage.hpAbilities)).toEqual(['超賢者'])
    expect(names(sage.atkAbilities)).toEqual(['渾身', '超賢者', '爆波'])
    expect(sage).toMatchObject({ hp: 460800, atk: 345600, dps: 26083 })
    expect(sage.atkBreakdown.map(line => `${line.label}:${line.text}`)).toContain('渾身・爆波:288,000')

    // 小小真嗣：沒有一般目標屬性，但終結使徒仍對使徒敵人生效。
    const eva = computeAbilityBoost(level(402, 0))
    expect(names(eva.hpAbilities)).toEqual(['使徒'])
    expect(names(eva.atkAbilities)).toEqual(['使徒'])
    expect(eva.hp).toBeGreaterThan(level(402, 0).hp)
    expect(eva.atk).toBeGreaterThan(level(402, 0).atkm)
  })

  it('matches the legacy site combination values and floors DPS like formatDPS', async () => {
    const cats = await loadAllCats()
    const form = cats[718].forms[1].clone()
    form.level = 50
    const boost = computeAbilityBoost(form)
    expect(names(boost.hpAbilities)).toEqual(['超生命體', '耐打'])
    expect(names(boost.atkAbilities)).toEqual(['超生命體'])
    // 老站 Lv50：HP 基本 29,700、超生命體 42,428、耐打 118,800、超生命體・耐打 169,714；
    // 攻擊力 超生命體 3,888×3 段 = 11,664；DPS 超生命體 4,068（floor）。
    expect(boost).toMatchObject({ hp: 169714, atk: 11664, dps: 4068 })
    expect(boost.hpBreakdown.map(line => `${line.label}:${line.text}`)).toEqual([
      '超生命體:42,428',
      '耐打:118,800',
      '超生命體・耐打:169,714',
    ])
    expect(boost.atkBreakdown.map(line => `${line.label}:${line.text}`)).toEqual(['超生命體:11,664'])
    expect(boost.dpsBreakdown.map(line => `${line.label}:${line.text}`)).toEqual(['超生命體:4,068'])
    const rows = buildValueRows('F')
    const dps = rows.find(row => row.label === 'DPS')!
    const entry718 = { form, abilityBoost: boost } as unknown as ResolvedEntry
    expect(dps.value(entry718)).toBe('4068')
    expect(dps.sub?.(entry718)).toBe('基本 2,543')
    expect(dps.breakdown?.(entry718).map(line => `${line.label}:${line.text}`)).toEqual(['超生命體:4,068'])
    const hp = rows.find(row => row.label === 'HP')!
    expect(hp.breakdown?.(entry718).map(line => `${line.label}:${line.text}`)).toEqual([
      '超生命體:42,428',
      '耐打:118,800',
      '超生命體・耐打:169,714',
    ])
    const atk = rows.find(row => row.label === '攻擊力')!
    expect(atk.breakdown?.(entry718).map(line => `${line.label}:${line.text}`)).toEqual(['超生命體:11,664'])
  })

  it('includes dodge and weaken in effective HP', async () => {
    const cats = await loadAllCats()
    const dodge = cats[495].forms[0].clone()
    dodge.level = 60
    const dodgeBoost = computeAbilityBoost(dodge)
    expect(names(dodgeBoost.hpAbilities)).toEqual(['攻擊無效'])
    expect(names(dodgeBoost.atkAbilities)).toEqual([])
    expect(dodgeBoost.hp).toBe(30857)
    expect(dodgeBoost.atk).toBe(dodge.atkm)

    const weaken = cats[5].forms[2].clone()
    weaken.level = 60
    const weakenBoost = computeAbilityBoost(weaken)
    expect(names(weakenBoost.hpAbilities)).toEqual(['降攻'])
    expect(weakenBoost.hp).toBe(23608)
  })

  it('exposes ability-boosted rows with tags and explanations', async () => {
    const cats = await loadAllCats()
    const dark = cats[2].forms[2].clone()
    dark.level = 60
    const tank = cats[283].forms[0].clone()
    tank.level = 60
    const plain = cats[0].forms[0].clone()
    plain.level = 60
    const entries = [
      { key: 'a', form: dark, abilityBoost: computeAbilityBoost(dark) },
      { key: 'b', form: tank, abilityBoost: computeAbilityBoost(tank) },
      { key: 'c', form: plain, abilityBoost: computeAbilityBoost(plain) },
    ] as unknown as ResolvedEntry[]
    const rows = buildValueRows('S')
    const hp = rows.find(row => row.label === 'HP')!
    const atk = rows.find(row => row.label === '攻擊力')!
    expect(rows.filter(row => row.group === '能力加成')).toHaveLength(0)
    expect(
      rows
        .filter(row => row.group === '基本數值' && ['HP', '攻擊力', 'DPS'].includes(row.label))
        .map(row => row.label),
    ).toEqual(['HP', '攻擊力', 'DPS'])
    const hpAbilities = hp.tagAbilities ?? (() => [])
    const atkAbilities = atk.tagAbilities ?? (() => [])
    expect(hpAbilities(entries[0])).toEqual([{ abNo: AB_GOOD, name: '善攻' }])
    expect(hpAbilities(entries[1])).toEqual([{ abNo: AB_RESIST, name: '耐打' }])
    expect(hpAbilities(entries[2])).toEqual([])
    expect(atkAbilities(entries[1])).toEqual([{ abNo: AB_MASSIVE, name: '大傷' }])
    expect(hp.sub?.(entries[0])).toBe('基本 12,800')
    expect(hp.sub?.(entries[2])).toBe('')
    expect(atk.sub?.(entries[1])).toBe('基本 96,000')
    expect(hp.describe?.(entries[1])).toContain('耐打')
    expect(hp.describe?.(entries[1])).toContain('基本')
    expect(hp.describe?.(entries[2])).toBe('無能力加成，同基本值')
    expect(abilityBoostOf(entries[0])).toBe(entries[0].abilityBoost)
    const cells = computeStatMap(entries, [hp]).get('基本數值|HP')!
    expect(cells.get('a')?.best || cells.get('b')?.best).toBe(true)
    expect(cells.get('a')?.title).toContain('善攻')
  })
})
