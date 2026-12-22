// Fetch-based replacement for template/js/common.mjs used by the Vue app.
//
// The legacy module is tied to IndexedDB and build-time template substitution
// ({{{lookup ...}}}). This version keeps the same public surface — config,
// loadScheme, AutoIdb, number formatting helpers, ... — so that the unchanged
// template/js/unit.mjs and template/js/search.mjs can be imported as-is.
// scripts/build-data.mjs copies this file next to the synced legacy modules.

const translatorStores = ['tstage', 'tcat', 'tenemy', 'tterm', 'tcombo', 'titem', 'tmedal'];

const BASE = (import.meta.env?.BASE_URL ?? '/').replace(/\/$/, '');
const DATA_BASE = `${BASE}/data`;

/** @type {Map<string, Promise<any>>} */
const jsonCache = new Map();

function toDataUrl(src) {
  // Legacy store src is like '/cat.json' -> '/data/cat.json'
  return `${DATA_BASE}${src.startsWith('/') ? '' : '/'}${src}`;
}

async function fetchJson(url) {
  let pending = jsonCache.get(url);
  if (!pending) {
    pending = fetch(url).then(response => {
      if (!response.ok) {
        throw new Error(`Failed to fetch "${url}": ${response.status} ${response.statusText}`);
      }
      return response.json();
    });
    pending.catch(() => jsonCache.delete(url));
    jsonCache.set(url, pending);
  }
  // Return a fresh copy each call: legacy loaders mutate the fetched records
  // in place (e.g. Cat turns info.talents into an Int16Array), so sharing one
  // cached object would make a second load fail.
  const data = await pending;
  return typeof structuredClone === 'function'
    ? structuredClone(data)
    : JSON.parse(JSON.stringify(data));
}

function resolveProtoObject(data) {
  if (data && typeof data === 'object' && Object.hasOwn(data, '__proto')) {
    return new globalThis[data.__proto](...(data.__args ?? []));
  }
  return data;
}

/**
 * Minimal in-memory stand-in for the legacy IndexedDB-backed AutoIdb.
 * `open()` fetches the JSON file into `db._data`; the legacy callers
 * (`db._data ? db._data[id] : ...`) then work unchanged.
 */
class AutoIdb {
  /** @type {string | undefined} */
  static storeName;
  /** @type {string | undefined} */
  static src;

  static async open() {
    const data = await fetchJson(toDataUrl(this.src ?? ''));
    return {
      _data: data,
      close() {},
    };
  }

  static async get(db, key) {
    return db._data?.[key];
  }

  static async getAll(db) {
    return db._data;
  }
}

async function loadScheme(domain, fields) {
  const data = await fetchJson(toDataUrl(`/${domain}_scheme.json`));
  for (const field in data) {
    data[field] = resolveProtoObject(data[field]);
  }
  if (fields) {
    return fields.reduce((rv, field) => {
      rv[field] = data[field];
      return rv;
    }, {});
  }
  return data;
}

async function loadTranslation(storeName) {
  const data = await fetchJson(toDataUrl(`/${storeName}.json`));
  return data;
}

// @TODO: centralize treasure data (mirrors template/js/common.mjs)
const treasures = [
  300, 300, 300, 300, 300, 300, 300, 300, 300, 300, 300, 30, 10, 30, 30, 30,
  30, 30, 30, 30, 100, 600, 1500, 300, 100, 30, 300, 300, 300, 300, 100,
];

class ConfigHandler {
  get unit() {
    return localStorage.getItem('unit') ?? 'S';
  }

  set unit(value) {
    if (value === null)
      localStorage.removeItem('unit');
    else
      localStorage.setItem('unit', value);
  }

  get range() {
    return localStorage.getItem('range') ?? 'n';
  }

  set range(value) {
    if (value === null)
      localStorage.removeItem('range');
    else
      localStorage.setItem('range', value);
  }

  get prec() {
    const value = localStorage.getItem('prec');
    return (value !== null) ? parseInt(value, 10) : 2;
  }

  set prec(value) {
    if (value === null)
      localStorage.removeItem('prec');
    else
      localStorage.setItem('prec', value);
  }

  get stagel() {
    const value = localStorage.getItem('stagel');
    return (value !== null) ? parseInt(value, 10) : 0;
  }

  set stagel(value) {
    if (value === null)
      localStorage.removeItem('stagel');
    else
      localStorage.setItem('stagel', value);
  }

  get stagef() {
    return localStorage.getItem('stagef') ?? 'f';
  }

  set stagef(value) {
    if (value === null)
      localStorage.removeItem('stagef');
    else
      localStorage.setItem('stagef', value);
  }

  get layout() {
    const value = localStorage.getItem('layout');
    return (value !== null) ? parseInt(value, 10) : 1;
  }

  set layout(value) {
    if (value === null)
      localStorage.removeItem('layout');
    else
      localStorage.setItem('layout', value);
  }

  get hansCrossSearch() {
    return localStorage.getItem('hansCrossSearch') === '1';
  }

  set hansCrossSearch(value) {
    if (value === '1' || value === true)
      localStorage.setItem('hansCrossSearch', '1');
    else
      localStorage.removeItem('hansCrossSearch');
  }

  get colorTheme() {
    return localStorage.getItem('theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }

  set colorTheme(value) {
    if (value === null)
      localStorage.removeItem('theme');
    else
      localStorage.setItem('theme', value);
  }

  get starCats() {
    const value = localStorage.getItem('star-cats');
    return (value !== null) ? JSON.parse(value) : [];
  }

  set starCats(list) {
    if (Array.isArray(list)) {
      localStorage.setItem('star-cats', JSON.stringify(list));
    } else if (list === null) {
      localStorage.removeItem('star-cats');
    } else {
      throw new Error(`Unexpected value of cats: ${JSON.stringify(list)}`);
    }
  }

  getTreasure(i) {
    const value = localStorage.getItem('t$' + i);
    return (value !== null) ? parseInt(value, 10) : treasures[i];
  }

  setTreasure(i, value) {
    if (value === null)
      localStorage.removeItem('t$' + i);
    else
      localStorage.setItem('t$' + i, value);
  }

  getTreasures() {
    return treasures.map((_, i) => this.getTreasure(i));
  }

  getDefaultTreasures() {
    return [...treasures];
  }

  exportData() {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: {
        unit: this.unit,
        range: this.range,
        prec: this.prec,
        theme: this.colorTheme,
        stagel: this.stagel,
        stagef: this.stagef,
        layout: this.layout,
        hansCrossSearch: this.hansCrossSearch,
        starCats: this.starCats,
        treasures: this.getTreasures(),
      },
    };
  }
}

const config = new ConfigHandler();

function toggleTheme(newValue) {
  if (!newValue) {
    newValue = (config.colorTheme === 'dark') ? 'light' : 'dark';
  }
  document.documentElement.classList[newValue === 'dark' ? 'add' : 'remove']('dark');
  config.colorTheme = newValue;
}

function resetTheme() {
  config.colorTheme = null;
  toggleTheme(config.colorTheme);
}

function getNumFormatter(prec = config.prec) {
  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: prec,
  });
}

// Legacy module caches the formatter at load time; re-create it lazily when
// the precision preference changes so settings apply without a page reload.
let cachedPrec = null;
let cachedFormatter = null;
function currentFormatter() {
  const prec = config.prec;
  if (prec !== cachedPrec) {
    cachedPrec = prec;
    cachedFormatter = getNumFormatter(prec);
  }
  return cachedFormatter;
}

function round(num, decimals = 0) {
  const mul = 10 ** decimals;
  return Math.round((num + Number.EPSILON) * mul) / mul;
}

function floor(x) {
  return ~~x;
}

async function fetchUrl(url, options) {
  const response = await fetch(url, options).catch(ex => {
    throw new Error(`Unable to fetch "${url}": ${ex.message}`);
  });
  if (!response.ok) {
    throw new Error(`Bad response when fetching "${url}": ${response.status} ${response.statusText}`, { cause: response });
  }
  return response;
}

function saveUrl(url, filename) {
  const a = document.createElement('a');
  a.href = url;
  if (filename) {
    a.download = filename;
  }
  a.click();
  a.remove();
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  saveUrl(url, filename);
  URL.revokeObjectURL(url);
}

function pagination({
  page = 1, min = 1, max,
  adjacentPages = 5,
  displayPages = 10,
  jump = true,
}) {
  adjacentPages = Math.max(adjacentPages, 1);
  displayPages = displayPages ?? adjacentPages * 2 + 1;
  const rv = [];
  let start = Math.max(page - adjacentPages, min);
  let end = Math.min(page + adjacentPages, max);
  if (end - start + 1 < displayPages) {
    if (page - adjacentPages < min) {
      end = Math.min(Math.max(min + displayPages - 1, end), max);
    } else if (page + adjacentPages > max) {
      start = Math.max(Math.min(max - displayPages + 1, start), min);
    }
  }
  for (let i = start; i <= end; i++) {
    rv.push(i);
  }
  if (jump) {
    rv[0] = min;
    rv[rv.length - 1] = max;
  }
  return rv;
}

const templateVarPattern = /{([0-9a-z]+)}/g;

function formatTemplate(template, params, extra = {}) {
  return template.replace(templateVarPattern, (_, path) => {
    const v = extra[path];
    if (typeof v !== 'undefined')
      return v;
    return params[parseInt(path, 10)];
  });
}

function numStr(num) {
  return currentFormatter().format(num);
}

function numStrX(num) {
  if (config.unit !== 'F')
    num /= 30;
  return currentFormatter().format(num);
}

function numStrT(num) {
  if (config.unit !== 'F')
    num /= 30;
  const numUnit = config.unit === 'F' ? 'F' : '秒';
  return `${currentFormatter().format(num)} ${numUnit}`;
}

function displayRange(num) {
  return config.range === 'u' ? `${4 * num}u` : currentFormatter().format(num);
}

function displaySpeed(num) {
  return config.range === 'u' ? `${num + num} u/F` : currentFormatter().format(num);
}

function getCombinations(arr) {
  if (!arr.length) return [];
  const combi = [];
  let temp;
  const slent = 2 << arr.length - 1;
  for (let i = 0; i < slent; i++) {
    temp = [];
    for (let j = 0; j < arr.length; j++)
      if (i & (j ? (2 << j - 1) : 1))
        temp.push(arr[j]);
    if (temp.length)
      combi.push(temp);
  }
  return combi;
}

export {
  translatorStores,
  AutoIdb,
  loadScheme,
  loadTranslation,
  fetchJson,
  resolveProtoObject,
  config,
  toggleTheme,
  resetTheme,
  fetchUrl as fetch,
  getNumFormatter,
  numStr,
  numStrT,
  numStrX,
  displayRange,
  displaySpeed,
  round,
  floor,
  pagination,
  formatTemplate,
  saveUrl,
  saveBlob,
  getCombinations,
  treasures,
};