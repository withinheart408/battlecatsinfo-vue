// Local-only gacha schedule supplements. Keep current-season periods whose dates
// have not landed in upstream data/pools.json history yet. Remove entries once
// upstream history includes the same period.
export interface GachaScheduleOverride {
  /** ISO 8601 timestamp, preferably with explicit +08:00 offset. */
  start: string
  /** ISO 8601 timestamp, preferably with explicit +08:00 offset. */
  end: string
  /** Why this override exists (shown only in source/docs, not UI). */
  note?: string
}

export const GACHA_SCHEDULE_OVERRIDES: Record<string, GachaScheduleOverride[]> = {
  Xmas_Gals: [
    {
      start: '2026-12-14T11:00:00+08:00',
      end: '2026-12-28T10:59:59+08:00',
      note: '2026 聖誕美少女檔期（上游 history 尚未收錄 2026 檔）',
    },
  ],
}