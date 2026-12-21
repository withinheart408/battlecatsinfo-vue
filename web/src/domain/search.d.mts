// Hand-written type declarations for the synced template/js/search.mjs.

export interface SearchItem {
  [key: string]: any
}

export interface TextSearcherOptions {
  fields?: string[]
  withDetails?: boolean
  hansCrossSearch?: boolean
}

export class TextSearcher {
  constructor(query: string, options?: TextSearcherOptions)
  search(item: SearchItem): boolean
  highlight(text: string, tag?: string): DocumentFragment
}

export function stagePageHref(
  item: { id?: number },
  isMap: boolean,
  categoryId?: number,
  mapId?: number,
  stageId?: number,
): URL