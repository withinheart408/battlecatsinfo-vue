/**
 * Display and calculation helpers for the enemy detail page, ported from the
 * legacy `enemy.js` / `enemy_stat_table.mjs` DOM writer into typed data.
 */
import {
  config,
  displayRange,
  displaySpeed,
  numStr,
  numStrT,
} from '@/domain/generated/common.mjs'
import {
  AB_ATKBASE,
  AB_DSHIELD,
  ATK_KB_REVENGE,
  ATK_LD,
  ATK_OMNI,
  ATK_RANGE,
  MULTI_AB,
  TB_ALIEN,
  TB_LAST,
  TB_SAGE,
  units_scheme,
  type Enemy,
} from '@/domain/generated/unit.mjs'
import type { MapData } from '@/lib/stage'

export type AbilityKind = 'static' | 'interactive' | 'shield' | 'imu' | 'sage'

export interface EnemyAbilityItem {
  kind: AbilityKind
  key: string
  abNo?: number
  text: string
  icons: string[]
  selected?: boolean
}

export interface EnemyStatsView {
  id: number
  name: string
  jpName: string
  title: string
  icon: string
  traits: string
  hp: string
  atk: string
  dps: string
  speed: string
  kb: number
  range: string
  earn: string
  tba: string
  attackF: string
  backswing: string
  pre: string
  descLines: string[]
  attackTypeText: string
  attackTypeIcons: string[]
  consecutiveAttack: string | null
  abilities: EnemyAbilityItem[]
  multiplierLabels: {
    mult: string
    atk: string
    crown: string
  }
}

export interface EnemyMultipliers {
  stageMult: number
  stageAtkMult: number
  stageCrownMult: number
}

export interface EnemyAppearanceStage {
  id: number
  name: string
  href: string
}

export interface EnemyAppearanceMap {
  mapId: number
  name: string
  stages: EnemyAppearanceStage[]
}

export interface EnemyAppearanceGroup {
  groupName: string
  rows: EnemyAppearanceMap[]
}

function parseNum(value: string | null): number | null {
  const n = parseInt(value ?? '', 10)
  return Number.isNaN(n) ? null : n
}

/** Mirrors the legacy `mult` / `mag` / `atkMag` / `stageMag` rules. */
export function parseEnemyQuery(query: Record<string, unknown>): EnemyMultipliers {
  const read = (key: string): string | null => {
    const value = query[key]
    if (Array.isArray(value)) return value[0] != null ? String(value[0]) : null
    return value != null ? String(value) : null
  }
  const multRaw = read('mult') || read('mag')
  let stageMult = 100
  if (multRaw) stageMult = parseNum(multRaw) ?? 100
  const atkRaw = read('atkMag')
  let stageAtkMult = stageMult
  if (atkRaw) stageAtkMult = parseNum(atkRaw) ?? stageMult
  const crownRaw = read('stageMag')
  let stageCrownMult = 100
  if (crownRaw) stageCrownMult = parseNum(crownRaw) ?? 100
  return { stageMult, stageAtkMult, stageCrownMult }
}

function enemyTraits(enemy: Enemy): string {
  const traits: string[] = []
  for (let x = 1, i = 0; x <= TB_LAST; x <<= 1, i++) {
    if (!((enemy.trait as number) & x)) continue
    if (x === TB_ALIEN && enemy.star === 1) traits.push(units_scheme.traits.stared_alien)
    else traits.push(units_scheme.traits.names[i])
  }
  return traits.join('・')
}

function formatPre(enemy: Enemy): string {
  const values = [enemy.pre, enemy.pre1, enemy.pre2].filter(x => x) as number[]
  if (config.unit === 'F') {
    return `${values.map(numStr).join('/')} F`
  }
  return `${values.map(x => numStr(x / 30)).join('/')} 秒`
}

function buildEnemyAttackType(enemy: Enemy): { text: string; icons: string[]; rangeText: string } {
  const atkType = enemy.atkType as number
  let text = ''
  const icons: string[] = []
  if (atkType & ATK_RANGE) icons.push('/img/i/o/0.png')
  else icons.push('/img/i/o/1.png')
  if (atkType & ATK_LD) icons.push('/img/i/o/2.png')
  if (atkType & ATK_OMNI) icons.push('/img/i/o/3.png')
  if (atkType & ATK_KB_REVENGE) icons.push('/img/i/o/4.png')

  if (atkType & ATK_OMNI) text += '全方位'
  else if (atkType & ATK_LD) text += '遠方'
  text += (atkType & ATK_RANGE) ? '範圍攻擊' : '單體攻擊'
  if (atkType & ATK_KB_REVENGE) text += '・擊退反擊'

  let rangeText = ''
  const lds = enemy.lds as number[] | undefined
  if (lds) {
    const nums = '①②③'
    let s = ''
    for (let i = 0; i < lds.length; ++i) {
      const x = lds[i]
      const y = x + (enemy.ldr as number[])[i]
      if (x <= y) s += `${nums[i]}${displayRange(x)}～${displayRange(y)}`
      else s += `${nums[i]}${displayRange(y)}～${displayRange(x)}`
    }
    rangeText = `・範圍 ${s}`
  }
  return { text, icons, rangeText }
}

function buildEnemyAbilities(
  enemy: Enemy,
  selected: Set<number>,
  mults: EnemyMultipliers,
): EnemyAbilityItem[] {
  const items: EnemyAbilityItem[] = []

  const imu = enemy.imu as number
  if (imu) {
    const icons: string[] = []
    const names: string[] = []
    for (let x = 1, i = 0; x <= 2048; x <<= 1, ++i) {
      if (!(imu & x)) continue
      icons.push(`/img/i/m/${i}.png`)
      names.push(units_scheme.immunes[i])
    }
    const text = names.length === 1 ? `${names.join('')}無效` : `無效（${names.join('、')}）`
    items.push({ kind: 'imu', key: 'imu', text, icons })
  }

  if ((enemy.trait as number) & TB_SAGE) {
    items.push({
      kind: 'sage',
      key: 'sage',
      text: '超賢者：減輕 70% 受到的妨害效果 ',
      icons: ['/img/i/e/15.png'],
    })
  }

  for (const obj of enemy.abilityDescriptions(1)) {
    const abNo = obj.abNo as number
    if (abNo === AB_DSHIELD) {
      const v = enemy.ab[AB_DSHIELD] as [number, number]
      const shieldHp = numStr(
        ~~(Math.round(v[0] * (mults.stageMult / 100)) * (mults.stageCrownMult / 100)),
      )
      items.push({
        kind: 'shield',
        key: `ab-${abNo}`,
        abNo,
        selected: selected.has(abNo),
        icons: ['/img/i/a/39.png'],
        text: `惡魔盾 ${shieldHp} HP，KB時惡魔盾恢復 ${v[1]} %`,
      })
    } else if (MULTI_AB.has(abNo)) {
      items.push({
        kind: 'interactive',
        key: `ab-${abNo}`,
        abNo,
        selected: selected.has(abNo),
        icons: [`/img/i/a/${abNo}.png`],
        text: String(obj.text),
      })
    } else {
      items.push({
        kind: 'static',
        key: `ab-${abNo}`,
        abNo,
        icons: [`/img/i/a/${abNo}.png`],
        text: String(obj.text),
      })
    }
  }
  return items
}

export function buildEnemyStats(
  enemy: Enemy,
  mults: EnemyMultipliers,
  selected: Set<number> = new Set(),
): EnemyStatsView {
  // Keep the same live multiplier fields the legacy unit instance exposes.
  enemy.hpM = mults.stageMult / 100
  enemy.atkM = mults.stageAtkMult / 100
  enemy.stageM = mults.stageCrownMult / 100

  const filter = Array.from(selected)
  const isBase = selected.has(AB_ATKBASE)
  const tatks = enemy.gettatks({ filter, mode: 'max', isBase }) as number[]
  const expected = enemy.gettatks({ filter, mode: 'expected', isBase }) as number[]
  const dps = (30 * expected.reduce((rv, x) => rv + x, 0)) / (enemy.attackF as number)
  const hp = enemy.getthp({ filter }) as number
  const attackType = buildEnemyAttackType(enemy)

  let consecutiveAttack: string | null = null
  const info = enemy.info as Record<string, number>
  if (info.atk1 || info.atk2) {
    const atkNum = info.atk2 ? 3 : 2
    const total = info.atk + info.atk1 + info.atk2
    const percents = [info.atk, info.atk1, info.atk2]
      .slice(0, atkNum)
      .map(x => `${numStr((x / total) * 100)} %`)
    consecutiveAttack = `${atkNum}回連續攻擊（傷害 ${percents.join(' / ')}）${enemy.getAbiString()}`
  }

  const name = enemy.name || '?'
  const jpName = enemy.jpName || ''
  return {
    id: enemy.id as number,
    name,
    jpName,
    title: [enemy.name, enemy.jpName].filter(Boolean).join('/') || '?',
    icon: enemy.icon as string,
    traits: enemyTraits(enemy),
    hp: numStr(hp),
    atk: tatks.map(numStr).join('/'),
    dps: numStr(dps),
    speed: displaySpeed(enemy.speed as number),
    kb: enemy.kb as number,
    range: displayRange(enemy.range as number),
    earn: String(enemy.earn),
    tba: numStrT(enemy.tba as number),
    attackF: numStrT(enemy.attackF as number),
    backswing: numStrT(enemy.backswing as number),
    pre: formatPre(enemy),
    descLines: String(enemy.desc ?? '').split('|'),
    attackTypeText: `${attackType.text}${attackType.rangeText}`,
    attackTypeIcons: attackType.icons,
    consecutiveAttack,
    abilities: buildEnemyAbilities(enemy, selected, mults),
    multiplierLabels: {
      mult: `倍率:${mults.stageMult}%`,
      atk: `攻擊倍率:${mults.stageAtkMult}%`,
      crown: `★倍率:${mults.stageCrownMult}%`,
    },
  }
}

/** Find all stages containing the enemy, preserving legacy span-grouped order. */
export function findEnemyAppearances(
  enemyId: number,
  stages: { id: number; name?: string; nameJp?: string; enemyLines: string }[],
  mapById: Map<number, MapData>,
  groupNames: string[],
): EnemyAppearanceGroup[] {
  const target = enemyId.toString(36)
  const groups: EnemyAppearanceGroup[] = []
  let currentGroup: EnemyAppearanceGroup | null = null
  let currentMap: EnemyAppearanceMap | null = null
  let previousMc: number | null = null
  let previousSm: number | null = null

  for (const stage of stages) {
    for (const group of (stage.enemyLines || '').split('|')) {
      const comma = group.indexOf(',')
      if (comma < 0) continue
      if (group.slice(0, comma) !== target) continue
      const mc = ~~(stage.id / 1000000)
      const sm = ~~((stage.id - mc * 1000000) / 1000)
      const mapId = ~~(stage.id / 1000)
      if (previousMc !== mc || !currentGroup) {
        currentGroup = {
          groupName: groupNames[mc] ?? `#${mc}`,
          rows: [],
        }
        groups.push(currentGroup)
        previousMc = mc
        previousSm = null
        currentMap = null
      }
      if (previousSm !== sm || !currentMap) {
        const map = mapById.get(mapId)
        currentMap = {
          mapId,
          name: map?.name || map?.nameJp || '？？？',
          stages: [],
        }
        currentGroup.rows.push(currentMap)
        previousSm = sm
      }
      currentMap.stages.push({
        id: stage.id,
        name: stage.name || stage.nameJp || '?',
        href: `/stage?s=${mc}-${sm}-${stage.id % 1000}`,
      })
      break
    }
  }
  return groups
}