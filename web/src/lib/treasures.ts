// Extracted from template/html/settings.html (寶物設定 section).
export interface TreasureInfo {
  id: number
  name: string
  jp: string
  min: number
  max: number
  maxLabel: string
  desc: string
}

export interface TreasureCategory {
  key: string
  label: string
  items: TreasureInfo[]
}

export const TREASURE_CATEGORIES: TreasureCategory[] = [
  {
    key: "b-hp",
    label: "體力",
    items: [
      { id: 1, name: "傳說的貓之盾", jp: "甲信越の雪景色", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "角色的體力超大幅提高中！" },
    ],
  },
  {
    key: "b-atk",
    label: "攻擊力",
    items: [
      { id: 0, name: "傳說的貓咪神劍", jp: "関東のカリスマ", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "角色的攻擊力超大幅增強中！" },
    ],
  },
  {
    key: "b-xp",
    label: "經驗值",
    items: [
      { id: 19, name: "學習力", jp: "勉強力", min: 1, max: 30, maxLabel: "最大：Lv20 + 10", desc: "可以提高過關時所獲得的經驗值" },
      { id: 9, name: "賢者之石", jp: "関西のノリ", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "過關時的經驗值增加中！" },
      { id: 10, name: "微中子", jp: "ニュートリノ", min: 0, max: 300, maxLabel: "最大：300%（宇宙篇 一/二/三章）", desc: "過關時的經驗值增加中！" },
    ],
  },
  {
    key: "b-cd",
    label: "研究力",
    items: [
      { id: 17, name: "研究力", jp: "", min: 1, max: 30, maxLabel: "最大：Lv20 + 10", desc: "可以加快角色的生產速度" },
      { id: 2, name: "時間縮短鐘", jp: "中国の伝統", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "戰鬥中角色的生產速度加快中！" },
    ],
  },
  {
    key: "b-alien",
    label: "異星戰士",
    items: [
      { id: 21, name: "藍/紅 水晶", jp: "ブルー/レッド クリスタル", min: 0, max: 600, maxLabel: "最大：600%（未來篇 一/二/三章）", desc: "對異星戰士屬性的敵人發動大幅力量中！" },
      { id: 22, name: "綠/黃/橙/青/紫 水晶", jp: "グリーン/イエロー/オレンジ/ライトブルー/パープル クリスタル", min: 0, max: 1500, maxLabel: "最大：1500%（宇宙篇 一/二/三章）", desc: "對異星戰士（有星星）發動大幅力量中！" },
    ],
  },
  {
    key: "b-trait",
    label: "特殊能力",
    items: [
      { id: 23, name: "特殊能力寶物", jp: "", min: 0, max: 300, maxLabel: "設定所有特殊能力寶物（最大：300%）", desc: "對特定屬性敵人的特殊能力效果" },
    ],
  },
  {
    key: "b-cannon",
    label: "貓咪砲",
    items: [
      { id: 11, name: "貓咪砲攻擊力", jp: "にゃんこ砲攻撃力", min: 1, max: 30, maxLabel: "最大：Lv20 + 10", desc: "加強攻擊力，但充電時間會稍微延長" },
      { id: 7, name: "新能源核心", jp: "東北の魂", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "貓咪砲的攻擊力加強中！" },
      { id: 13, name: "貓咪砲充電", jp: "にゃんこ砲チャージ", min: 1, max: 30, maxLabel: "最大：Lv30", desc: "加快充電至貓咪砲能發射的時間" },
      { id: 6, name: "超強渦輪機", jp: "北海道のデカさ", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "貓咪砲的充電速度加快中！" },
      { id: 29, name: "未知的力量", jp: "未知なる力", min: 0, max: 300, maxLabel: "最大：300%（未來篇 一/二/三章）", desc: "貓咪砲的充電速度加快中！" },
      { id: 12, name: "貓咪砲射程", jp: "にゃんこ砲射程", min: 1, max: 10, maxLabel: "最大：Lv10", desc: "加長射程距離" },
    ],
  },
  {
    key: "b-energy",
    label: "統率力",
    items: [
      { id: 25, name: "統率力", jp: "", min: 1, max: 30, maxLabel: "最大：Lv20 + 10", desc: "可以提高闖關時所需的統率力" },
      { id: 26, name: "經營聖經", jp: "南国の風", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "統率力的最大值提高中！" },
      { id: 27, name: "未來科技", jp: "未来テクノロジー", min: 0, max: 300, maxLabel: "最大：300%（未來篇 一/二/三章）", desc: "統率力最大值發動中！" },
      { id: 28, name: "黑暗物質", jp: "ダークマター", min: 0, max: 300, maxLabel: "最大：300%（宇宙篇 一/二/三章）", desc: "統率力最大值提升中！" },
    ],
  },
  {
    key: "b-other",
    label: "其他",
    items: [
      { id: 18, name: "會計能力", jp: "会計力", min: 1, max: 30, maxLabel: "最大：Lv20 + 10", desc: "可以提高每次打倒敵人時所獲得的金錢" },
      { id: 3, name: "無敵收銀機", jp: "東海のがめつさ", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "每次打倒敵人時能得到的金錢正在增加中！" },
      { id: 14, name: "工作狂貓的工作效率", jp: "働きネコ仕事効率", min: 1, max: 30, maxLabel: "最大：Lv20 + 10", desc: "提高工作狂貓的工作效率，金錢增加的速度變快" },
      { id: 4, name: "提神飲料", jp: "九州の男らしさ", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "戰鬥中工作狂貓的金錢生產量大幅提高中！" },
      { id: 15, name: "工作狂貓錢包", jp: "働きネコお財布", min: 1, max: 30, maxLabel: "最大：Lv20 + 10", desc: "加大工作狂貓錢包的大小，增加戰鬥中可持有的金錢" },
      { id: 5, name: "巨大金庫", jp: "四国のうまいもん", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "戰鬥中工作狂貓的錢包容量大幅提高中！" },
      { id: 16, name: "城堡體力", jp: "お城体力", min: 1, max: 30, maxLabel: "最大：Lv20 + 10", desc: "加強我方城堡的體力" },
      { id: 8, name: "古代石版", jp: "古代の石板", min: 0, max: 300, maxLabel: "最大：300%（未來篇 一/二/三章）", desc: "城堡的體力大幅提高中！" },
      { id: 20, name: "神秘面具", jp: "謎のお面", min: 0, max: 100, maxLabel: "最大：100%（宇宙篇第一章）", desc: "在宇宙篇第1章最後一關發揮效果的神秘面具" },
      { id: 24, name: "神秘面具", jp: "謎のお面", min: 0, max: 100, maxLabel: "最大：100%（宇宙篇第二章）", desc: "在宇宙篇第2章最後一關發揮效果的神秘面具" },
      { id: 30, name: "神秘面具", jp: "謎のお面", min: 0, max: 100, maxLabel: "最大：100%（宇宙篇第三章）", desc: "在宇宙篇第3章最後一關發揮效果的神秘面具" },
    ],
  },
]

/** Lookup table indexed by treasure id (t$0..t$30). */
export const TREASURES: TreasureInfo[] = [
  { id: 0, name: "傳說的貓咪神劍", jp: "関東のカリスマ", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "角色的攻擊力超大幅增強中！" },
  { id: 1, name: "傳說的貓之盾", jp: "甲信越の雪景色", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "角色的體力超大幅提高中！" },
  { id: 2, name: "時間縮短鐘", jp: "中国の伝統", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "戰鬥中角色的生產速度加快中！" },
  { id: 3, name: "無敵收銀機", jp: "東海のがめつさ", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "每次打倒敵人時能得到的金錢正在增加中！" },
  { id: 4, name: "提神飲料", jp: "九州の男らしさ", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "戰鬥中工作狂貓的金錢生產量大幅提高中！" },
  { id: 5, name: "巨大金庫", jp: "四国のうまいもん", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "戰鬥中工作狂貓的錢包容量大幅提高中！" },
  { id: 6, name: "超強渦輪機", jp: "北海道のデカさ", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "貓咪砲的充電速度加快中！" },
  { id: 7, name: "新能源核心", jp: "東北の魂", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "貓咪砲的攻擊力加強中！" },
  { id: 8, name: "古代石版", jp: "古代の石板", min: 0, max: 300, maxLabel: "最大：300%（未來篇 一/二/三章）", desc: "城堡的體力大幅提高中！" },
  { id: 9, name: "賢者之石", jp: "関西のノリ", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "過關時的經驗值增加中！" },
  { id: 10, name: "微中子", jp: "ニュートリノ", min: 0, max: 300, maxLabel: "最大：300%（宇宙篇 一/二/三章）", desc: "過關時的經驗值增加中！" },
  { id: 11, name: "貓咪砲攻擊力", jp: "にゃんこ砲攻撃力", min: 1, max: 30, maxLabel: "最大：Lv20 + 10", desc: "加強攻擊力，但充電時間會稍微延長" },
  { id: 12, name: "貓咪砲射程", jp: "にゃんこ砲射程", min: 1, max: 10, maxLabel: "最大：Lv10", desc: "加長射程距離" },
  { id: 13, name: "貓咪砲充電", jp: "にゃんこ砲チャージ", min: 1, max: 30, maxLabel: "最大：Lv30", desc: "加快充電至貓咪砲能發射的時間" },
  { id: 14, name: "工作狂貓的工作效率", jp: "働きネコ仕事効率", min: 1, max: 30, maxLabel: "最大：Lv20 + 10", desc: "提高工作狂貓的工作效率，金錢增加的速度變快" },
  { id: 15, name: "工作狂貓錢包", jp: "働きネコお財布", min: 1, max: 30, maxLabel: "最大：Lv20 + 10", desc: "加大工作狂貓錢包的大小，增加戰鬥中可持有的金錢" },
  { id: 16, name: "城堡體力", jp: "お城体力", min: 1, max: 30, maxLabel: "最大：Lv20 + 10", desc: "加強我方城堡的體力" },
  { id: 17, name: "研究力", jp: "", min: 1, max: 30, maxLabel: "最大：Lv20 + 10", desc: "可以加快角色的生產速度" },
  { id: 18, name: "會計能力", jp: "会計力", min: 1, max: 30, maxLabel: "最大：Lv20 + 10", desc: "可以提高每次打倒敵人時所獲得的金錢" },
  { id: 19, name: "學習力", jp: "勉強力", min: 1, max: 30, maxLabel: "最大：Lv20 + 10", desc: "可以提高過關時所獲得的經驗值" },
  { id: 20, name: "神秘面具", jp: "謎のお面", min: 0, max: 100, maxLabel: "最大：100%（宇宙篇第一章）", desc: "在宇宙篇第1章最後一關發揮效果的神秘面具" },
  { id: 21, name: "藍/紅 水晶", jp: "ブルー/レッド クリスタル", min: 0, max: 600, maxLabel: "最大：600%（未來篇 一/二/三章）", desc: "對異星戰士屬性的敵人發動大幅力量中！" },
  { id: 22, name: "綠/黃/橙/青/紫 水晶", jp: "グリーン/イエロー/オレンジ/ライトブルー/パープル クリスタル", min: 0, max: 1500, maxLabel: "最大：1500%（宇宙篇 一/二/三章）", desc: "對異星戰士（有星星）發動大幅力量中！" },
  { id: 23, name: "特殊能力寶物", jp: "", min: 0, max: 300, maxLabel: "設定所有特殊能力寶物（最大：300%）", desc: "對特定屬性敵人的特殊能力效果" },
  { id: 24, name: "神秘面具", jp: "謎のお面", min: 0, max: 100, maxLabel: "最大：100%（宇宙篇第二章）", desc: "在宇宙篇第2章最後一關發揮效果的神秘面具" },
  { id: 25, name: "統率力", jp: "", min: 1, max: 30, maxLabel: "最大：Lv20 + 10", desc: "可以提高闖關時所需的統率力" },
  { id: 26, name: "經營聖經", jp: "南国の風", min: 0, max: 300, maxLabel: "最大：300%（世界篇 一/二/三章）", desc: "統率力的最大值提高中！" },
  { id: 27, name: "未來科技", jp: "未来テクノロジー", min: 0, max: 300, maxLabel: "最大：300%（未來篇 一/二/三章）", desc: "統率力最大值發動中！" },
  { id: 28, name: "黑暗物質", jp: "ダークマター", min: 0, max: 300, maxLabel: "最大：300%（宇宙篇 一/二/三章）", desc: "統率力最大值提升中！" },
  { id: 29, name: "未知的力量", jp: "未知なる力", min: 0, max: 300, maxLabel: "最大：300%（未來篇 一/二/三章）", desc: "貓咪砲的充電速度加快中！" },
  { id: 30, name: "神秘面具", jp: "謎のお面", min: 0, max: 100, maxLabel: "最大：100%（宇宙篇第三章）", desc: "在宇宙篇第3章最後一關發揮效果的神秘面具" },
]
