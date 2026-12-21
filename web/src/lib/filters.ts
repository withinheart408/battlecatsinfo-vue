/** Filter button definitions shared by the cat & enemy search views. */
export interface FilterItem {
  expr: string
  label: string
  icon?: string
  /** Optional sub heading shown before this item */
  section?: string
}

export const RARITY_ITEMS: FilterItem[] = [
  { expr: 'rarity==0', label: '基本' },
  { expr: 'rarity==1', label: 'EX' },
  { expr: 'rarity==2', label: '稀有' },
  { expr: 'rarity==3', label: '激稀有' },
  { expr: 'rarity==4', label: '超激稀有' },
  { expr: 'rarity==5', label: '傳說稀有' },
]

export const ATK_ITEMS: FilterItem[] = [
  { expr: 'atktype&ATK_SINGLE', label: '單體攻擊', icon: '/img/i/o/1.png' },
  { expr: 'atktype&ATK_RANGE', label: '範圍攻擊', icon: '/img/i/o/0.png' },
  { expr: 'atktype&ATK_LD', label: '遠距攻擊', icon: '/img/i/o/2.png' },
  { expr: 'atktype&ATK_OMNI', label: '全方位攻擊', icon: '/img/i/o/3.png' },
  { expr: 'atktype&ATK_KB_REVENGE', label: '擊退反擊', icon: '/img/i/o/4.png' },
  { expr: 'pre1', label: '連續攻擊', icon: '/img/i/o/5.png' },
]

export const CAT_TRAIT_ITEMS: FilterItem[] = [
  { expr: 'trait&RED', label: '紅色敵人', icon: '/img/i/e/0.png' },
  { expr: 'trait&FLOAT', label: '飄浮敵人', icon: '/img/i/e/1.png' },
  { expr: 'trait&BLACK', label: '黑色敵人', icon: '/img/i/e/2.png' },
  { expr: 'trait&METAL', label: '鋼鐵敵人', icon: '/img/i/e/3.png' },
  { expr: 'trait&ANGEL', label: '天使敵人', icon: '/img/i/e/4.png' },
  { expr: 'trait&ALIEN', label: '異星戰士', icon: '/img/i/e/5.png' },
  { expr: 'trait&ZOMBIE', label: '不死生物', icon: '/img/i/e/6.png' },
  { expr: 'trait&WHITE', label: '無屬性敵人', icon: '/img/i/e/8.png' },
  { expr: 'trait&RELIC', label: '古代種', icon: '/img/i/e/7.png' },
  { expr: 'trait&DEMON', label: '惡魔', icon: '/img/i/e/11.png' },
]

export const ENEMY_TRAIT_ITEMS: FilterItem[] = [
  ...CAT_TRAIT_ITEMS,
  { expr: 'trait&BARON', label: '超生命體', icon: '/img/i/e/14.png' },
  { expr: 'trait&BEAST', label: '超獸', icon: '/img/i/e/13.png' },
  { expr: 'trait&EVA', label: '使徒', icon: '/img/i/e/9.png' },
  { expr: 'trait&WITCH', label: '魔女', icon: '/img/i/e/10.png' },
  { expr: 'trait&SAGE', label: '超賢者', icon: '/img/i/e/15.png' },
  { expr: 'trait&KAIJIN', label: '怪人', icon: '/img/i/e/16.png' },
  { expr: 'speed == 0 && trait == 0', label: '動畫塔', icon: '/img/i/e/animated.png' },
  { expr: 'trait&INFN', label: '道場塔', icon: '/img/i/e/12.png' },
]

const ab = (name: string, icon: number, label: string, section?: string): FilterItem => ({
  expr: `hasab(${name})`,
  label,
  icon: `/img/i/a/${icon}.png`,
  ...(section ? { section } : {}),
})

const imu = (name: string, icon: number, label: string, section?: string): FilterItem => ({
  expr: `imu&${name}`,
  label,
  icon: `/img/i/m/${icon}.png`,
  ...(section ? { section } : {}),
})

const res = (name: string, icon: number, label: string, section?: string): FilterItem => ({
  expr: `hasres(${name})`,
  label,
  icon: `/img/i/r/${icon}.png`,
  ...(section ? { section } : {}),
})

export const CAT_ABILITY_ITEMS: FilterItem[] = [
  ab('AB_STRENGTHEN', 1, '攻擊力上升', '能力'),
  ab('AB_SURVIVE', 2, '死前存活'),
  ab('AB_ATKBASE', 3, '善於攻城'),
  ab('AB_CRIT', 4, '會心一擊'),
  ab('AB_MK', 44, '鋼鐵殺手'),
  ab('AB_ZKILL', 5, '終結不死'),
  ab('AB_CKILL', 6, '靈魂攻擊'),
  ab('AB_BREAK', 7, '破壞護盾'),
  ab('AB_SHIELDBREAK', 8, '破壞惡魔盾'),
  ab('AB_SAVAGE', 9, '渾身一擊'),
  ab('AB_BOUNTY', 10, '得到很多金錢'),
  ab('AB_METALIC', 11, '鋼鐵'),
  ab('AB_MINIWAVE', 12, '小波動'),
  ab('AB_WAVE', 13, '波動'),
  ab('AB_MINISURGE', 14, '小烈波'),
  ab('AB_SURGE', 15, '烈波攻擊'),
  ab('AB_COUNTER', 40, '烈波反擊'),
  ab('AB_EXPLOSION', 45, '爆波攻擊'),
  ab('AB_WAVES', 16, '波動滅止'),
  ab('AB_SUMMON', 43, '召喚'),
  ab('AB_WKILL', 19, '終結魔女'),
  ab('AB_EKILL', 20, '終結使徒'),
  ab('AB_BAIL', 17, '超生命體特效'),
  ab('AB_BSTHUNT', 18, '超獸特效'),
  ab('AB_SAGE', 42, '超賢者特效'),
  ab('AB_KAIJIN', 46, '怪人特效'),
  ab('AB_SUICIDE', 37, '一次攻擊'),
  ab('AB_SHORTENED_CD', 48, '縮短生產時間'),
  ab('AB_CAT_COMBO', 49, '新增貓咪聯組'),
  ab('AB_DEBUF_UP', 50, '妨害效果增強'),
  ab('AB_WEAK', 21, '攻擊力下降', '效果'),
  ab('AB_STOP', 22, '使動作停止'),
  ab('AB_SLOW', 23, '使動作變慢'),
  ab('AB_ONLY', 24, '只能攻擊'),
  ab('AB_GOOD', 25, '善於攻擊'),
  ab('AB_RESIST', 26, '很耐打'),
  ab('AB_RESISTS', 27, '超耐打'),
  ab('AB_MASSIVE', 28, '超大傷害'),
  ab('AB_MASSIVES', 29, '極度傷害'),
  ab('AB_KB', 30, '打飛敵人'),
  ab('AB_CURSE', 33, '詛咒'),
  ab('AB_IMUATK', 32, '攻擊無效'),
  imu('IMU_WEAK', 5, '攻擊力下降無效', '抗性'),
  imu('IMU_STOP', 1, '動作停止無效'),
  imu('IMU_SLOW', 2, '動作變慢無效'),
  imu('IMU_KB', 3, '打飛敵人無效'),
  imu('IMU_WAVE', 0, '波動傷害無效'),
  imu('IMU_SURGE', 4, '烈波傷害無效'),
  imu('IMU_EXPLOSION', 10, '爆波傷害無效'),
  imu('IMU_WARP', 6, '傳送無效'),
  imu('IMU_CURSE', 7, '古代詛咒無效'),
  imu('IMU_TOXIC', 8, '毒擊傷害無效'),
  imu('IMU_BOSSWAVE', 9, '魔王震波無效'),
  imu('IMU_DRAIN', 11, '延遲無效'),
  res('RES_WEAK', 0, '抗擊耐性', '耐性'),
  res('RES_STOP', 1, '動止耐性'),
  res('RES_SLOW', 2, '動慢耐性'),
  res('RES_KB', 3, '抗飛耐性'),
  res('RES_WAVE', 4, '抗波耐性'),
  res('RES_SURGE', 5, '抗烈波耐性'),
  res('RES_WARP', 8, '抗傳耐性'),
  res('RES_CURSE', 6, '抗古代詛咒耐性'),
  res('RES_TOXIC', 7, '抗毒擊耐性'),
]

export const ENEMY_ABILITY_ITEMS: FilterItem[] = [
  ab('AB_STRENGTHEN', 1, '攻擊力上升', '能力'),
  ab('AB_SURVIVE', 2, '死前存活'),
  ab('AB_ATKBASE', 3, '善於攻城'),
  ab('AB_CRIT', 4, '會心一擊'),
  ab('AB_SAVAGE', 9, '渾身一擊'),
  ab('AB_MINIWAVE', 12, '小波動'),
  ab('AB_WAVE', 13, '波動'),
  ab('AB_MINISURGE', 14, '小烈波'),
  ab('AB_SURGE', 15, '烈波攻擊'),
  ab('AB_DEATHSURGE', 41, '遺留烈波'),
  ab('AB_COUNTER', 40, '烈波反擊'),
  ab('AB_EXPLOSION', 45, '爆波攻擊'),
  ab('AB_BURROW', 34, '鑽地'),
  ab('AB_REVIVE', 35, '復活'),
  ab('AB_BARRIER', 38, '護盾'),
  ab('AB_DSHIELD', 39, '惡魔盾'),
  ab('AB_SUICIDE', 37, '一次攻擊'),
  ab('AB_WEAK', 21, '攻擊力下降', '效果'),
  ab('AB_STOP', 22, '使動作停止'),
  ab('AB_SLOW', 23, '使動作變慢'),
  ab('AB_KB', 30, '打飛敵人'),
  ab('AB_WARP', 31, '傳送'),
  ab('AB_CURSE', 33, '詛咒'),
  ab('AB_IMUATK', 32, '攻擊無效'),
  ab('AB_POIATK', 36, '毒擊'),
  ab('AB_DRAIN', 47, '延遲'),
  imu('IMU_WEAK', 5, '攻擊力下降無效', '抗性'),
  imu('IMU_STOP', 1, '動作停止無效'),
  imu('IMU_SLOW', 2, '動作變慢無效'),
  imu('IMU_KB', 3, '打飛敵人無效'),
  imu('IMU_WAVE', 0, '波動傷害無效'),
  imu('IMU_SURGE', 4, '烈波傷害無效'),
  imu('IMU_EXPLOSION', 10, '爆波傷害無效'),
  imu('IMU_WARP', 6, '傳送無效'),
  imu('IMU_CURSE', 7, '詛咒無效'),
  imu('IMU_TOXIC', 8, '毒擊傷害無效'),
]