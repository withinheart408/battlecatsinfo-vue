(function () {
  'use strict'

  var MOBILE_QUERY = '(max-width: 699px)'
  var PINYIN_STORAGE_KEY = 'bc-pinyin-search'
  var PINYIN_OUT_OF_ORDER_KEY = 'bc-pinyin-out-of-order'
  var PINYIN_DATA_URL = '/assets/pinyin-data.f214840da3.json'
  var LEGACY_PAGES = {
    'schedule.html': 1,
    'enemy_stage_search.html': 1,
    'medal.html': 1,
    'rank.html': 1,
    'imgcut.html': 1,
    'compare.html': 1,
    'cat_guide.html': 1,
    'other.html': 1,
    'combo_effect.html': 1,
    'help.html': 1,
    'anim.html': 1,
    'metal_killer.html': 1,
  }
  var lastRoute = null
  var routeCollapseTried = false
  var centeredNavEl = null
  var scheduled = false

  var comboState = {
    query: '',
    openId: null,
    lastHash: null,
  }

  var pinyinState = {
    enabled: true,
    outOfOrder: false,
    data: null,
    loading: null,
    failed: false,
    cache: typeof Map !== 'undefined' ? new Map() : null,
  }

  try {
    if (localStorage.getItem(PINYIN_STORAGE_KEY) === '0') pinyinState.enabled = false
    if (localStorage.getItem(PINYIN_OUT_OF_ORDER_KEY) === '1') pinyinState.outOfOrder = true
  } catch (e) {}

  function isMobile() {
    try {
      return window.matchMedia(MOBILE_QUERY).matches
    } catch (e) {
      return window.innerWidth <= 699
    }
  }

  /* ------------------------------------------------------------------ *
   * Optional pinyin search matcher (injected into the shared matcher)
   * ------------------------------------------------------------------ */

  function normalizePinyinQuery(raw) {
    var s = String(raw == null ? '' : raw).toLowerCase().trim()
    if (!s) return ''
    if (/[^a-z0-9\s'’·.,_-]/.test(s)) return ''
    var letters = s.replace(/[^a-z]/g, '')
    if (!letters) return ''
    return letters
  }

  function getPinyinTokens(text) {
    var cache = pinyinState.cache
    if (cache && cache.has(text)) return cache.get(text)
    var tokens = []
    var s = String(text)
    for (var i = 0; i < s.length; ) {
      var ch = s.charAt(i)
      if (/[\u3400-\u9fff]/.test(ch)) {
        var raw = pinyinState.data && pinyinState.data[ch]
        if (typeof raw === 'string' && raw) {
          var readings = raw.indexOf('|') >= 0 ? raw.split('|') : [raw]
          var initials = []
          for (var r = 0; r < readings.length; r++) {
            var first = readings[r].charAt(0)
            if (first && initials.indexOf(first) < 0) initials.push(first)
          }
          tokens.push({ t: 'c', r: readings, i: initials })
        } else {
          tokens.push({ t: 'x', s: ch })
        }
        i += 1
      } else if (/[a-z0-9]/i.test(ch)) {
        var start = i
        while (i < s.length && /[a-z0-9]/i.test(s.charAt(i))) i += 1
        tokens.push({ t: 'l', s: s.slice(start, i).toLowerCase() })
      } else {
        // Ignore spaces, punctuation and symbols (・, ＆, ~, etc.).
        i += 1
      }
    }
    if (cache) {
      if (cache.size > 20000) cache.clear()
      cache.set(text, tokens)
    }
    return tokens
  }

  function matchPinyinInitials(tokens, q) {
    var qn = q.length
    for (var start = 0; start < tokens.length; start++) {
      var qi = 0
      var ok = true
      for (var j = start; j < tokens.length && qi < qn; j++) {
        var tok = tokens[j]
        if (tok.t === 'l') {
          var lit = tok.s
          var rest = q.slice(qi)
          if (lit.indexOf(rest) === 0) {
            qi = qn
            break
          }
          if (rest.indexOf(lit) === 0) {
            qi += lit.length
            continue
          }
          ok = false
          break
        }
        if (tok.t === 'c') {
          if (tok.i.indexOf(q.charAt(qi)) >= 0) {
            qi += 1
            continue
          }
          ok = false
          break
        }
        ok = false
        break
      }
      if (ok && qi >= qn) return true
    }
    return false
  }

  function matchPinyinFrom(tokens, ti, qi, q, seen) {
    if (qi >= q.length) return true
    if (ti >= tokens.length) return false
    var key = ti + ':' + qi
    if (seen[key]) return false
    seen[key] = 1
    var tok = tokens[ti]
    if (tok.t === 'l') {
      var lit = tok.s
      var rest = q.slice(qi)
      if (lit.indexOf(rest) === 0) return true
      if (rest.indexOf(lit) === 0) return matchPinyinFrom(tokens, ti + 1, qi + lit.length, q, seen)
      return false
    }
    if (tok.t === 'c') {
      var restQ = q.slice(qi)
      for (var r = 0; r < tok.r.length; r++) {
        var reading = tok.r[r]
        if (reading.indexOf(restQ) === 0) return true
        if (restQ.indexOf(reading) === 0) {
          if (matchPinyinFrom(tokens, ti + 1, qi + reading.length, q, seen)) return true
        }
      }
    }
    return false
  }

  function matchPinyinFull(tokens, q) {
    for (var start = 0; start < tokens.length; start++) {
      if (matchPinyinFrom(tokens, start, 0, q, {})) return true
    }
    return false
  }

  function getPinyinSignature(tokens) {
    if (tokens.__bcSig !== undefined) return tokens.__bcSig
    var MAX = 96
    var groups = []
    var total = 1
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i]
      var opts = null
      if (tok.t === 'l') opts = [tok.s]
      else if (tok.t === 'c') {
        opts = []
        for (var j = 0; j < tok.r.length; j++) {
          var r = tok.r[j]
          if (r && opts.indexOf(r) < 0) opts.push(r)
        }
        if (!opts.length) { tokens.__bcSig = null; return null }
      } else {
        tokens.__bcSig = null
        return null
      }
      total *= opts.length
      if (total > MAX) { tokens.__bcSig = null; return null }
      groups.push(opts)
    }
    var fullSet = ['']
    var initialSet = ['']
    for (var g = 0; g < tokens.length; g++) {
      var tok2 = tokens[g]
      var nextFull = []
      var nextInitials = []
      var fullOpts = tok2.t === 'l' ? [tok2.s] : tok2.r
      var initOpts = tok2.t === 'l' ? [tok2.s] : tok2.i
      if (!initOpts || !initOpts.length) { tokens.__bcSig = null; return null }
      for (var a = 0; a < fullSet.length; a++) {
        for (var b = 0; b < fullOpts.length; b++) {
          var val = fullOpts[b]
          if (val) nextFull.push(fullSet[a] + val)
        }
      }
      for (var a2 = 0; a2 < initialSet.length; a2++) {
        for (var b2 = 0; b2 < initOpts.length; b2++) {
          var iv = initOpts[b2]
          if (iv) nextInitials.push(initialSet[a2] + iv)
        }
      }
      if (!nextFull.length || !nextInitials.length) { tokens.__bcSig = null; return null }
      fullSet = nextFull
      initialSet = nextInitials
    }
    tokens.__bcSig = { i: '|' + initialSet.join('|') + '|', f: '|' + fullSet.join('|') + '|' }
    return tokens.__bcSig
  }
  function countLetters(s) {
    var counts = {}
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i)
      counts[ch] = (counts[ch] || 0) + 1
    }
    return counts
  }

  function getPinyinOutOfOrderInfo(tokens) {
    if (tokens.__bcOoo !== undefined) return tokens.__bcOoo
    var initCounts = {}
    var fullCounts = {}
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i]
      if (tok.t === 'l') {
        for (var k = 0; k < tok.s.length; k++) {
          var lc = tok.s.charAt(k)
          if (!/[a-z]/.test(lc)) continue
          initCounts[lc] = (initCounts[lc] || 0) + 1
          fullCounts[lc] = (fullCounts[lc] || 0) + 1
        }
      } else if (tok.t === 'c') {
        var seenInit = {}
        for (var j = 0; j < tok.i.length; j++) {
          var ic = tok.i[j]
          if (!ic || seenInit[ic] || !/[a-z]/.test(ic)) continue
          seenInit[ic] = 1
          initCounts[ic] = (initCounts[ic] || 0) + 1
        }
        var maxPerLetter = {}
        for (var r = 0; r < tok.r.length; r++) {
          var rc = countLetters(String(tok.r[r] || '').toLowerCase())
          for (var letter in rc) {
            if (!maxPerLetter[letter] || rc[letter] > maxPerLetter[letter]) {
              maxPerLetter[letter] = rc[letter]
            }
          }
        }
        for (var ltr in maxPerLetter) fullCounts[ltr] = (fullCounts[ltr] || 0) + maxPerLetter[ltr]
      } else {
        tokens.__bcOoo = null
        return null
      }
    }
    tokens.__bcOoo = { i: initCounts, f: fullCounts }
    return tokens.__bcOoo
  }

  function countsWithin(queryCounts, available) {
    for (var ch in queryCounts) {
      if (!available[ch] || queryCounts[ch] > available[ch]) return false
    }
    return true
  }

  function assignInitialsWindow(units, start, qlen, q) {
    var compat = []
    for (var qi = 0; qi < qlen; qi++) {
      var letter = q.charAt(qi)
      var list = []
      for (var pos = 0; pos < qlen; pos++) {
        if (units[start + pos].indexOf(letter) >= 0) list.push(pos)
      }
      if (!list.length) return false
      compat.push(list)
    }
    compat.sort(function (a, b) { return a.length - b.length })
    var failed = {}
    function assign(idx, used) {
      if (idx >= compat.length) return true
      var key = idx + ':' + used
      if (failed[key]) return false
      var list = compat[idx]
      for (var t = 0; t < list.length; t++) {
        var bit = 1 << list[t]
        if (used & bit) continue
        if (assign(idx + 1, used | bit)) return true
      }
      failed[key] = 1
      return false
    }
    return assign(0, 0)
  }

  function matchPinyinOutOfOrderInitials(tokens, q, info) {
    var qc = countLetters(q)
    if (!countsWithin(qc, info.i)) return false
    var qlen = q.length
    if (qlen > 30) return false
    var units = []
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i]
      if (tok.t === 'l') {
        for (var k = 0; k < tok.s.length; k++) {
          var lc = tok.s.charAt(k)
          if (/[a-z]/.test(lc)) units.push([lc])
        }
      } else if (tok.t === 'c') {
        var arr = []
        for (var j = 0; j < tok.i.length; j++) {
          var ic = tok.i[j]
          if (ic && /[a-z]/.test(ic) && arr.indexOf(ic) < 0) arr.push(ic)
        }
        if (!arr.length) return false
        units.push(arr)
      } else {
        return false
      }
    }
    if (qlen > units.length) return false
    for (var start = 0; start + qlen <= units.length; start++) {
      // Every query letter must be supplied by a different token inside one
      // contiguous window; this keeps out-of-order hits tight enough for phones.
      var avail = {}
      for (var u = start; u < start + qlen; u++) {
        var opts = units[u]
        for (var o = 0; o < opts.length; o++) avail[opts[o]] = (avail[opts[o]] || 0) + 1
      }
      if (!countsWithin(qc, avail)) continue
      if (assignInitialsWindow(units, start, qlen, q)) return true
    }
    return false
  }

  function fullWindowMatches(readings, q) {
    var len = readings.length
    var fullMask = (1 << len) - 1
    var failed = {}
    function matchFrom(qi, used) {
      if (qi >= q.length) return used === fullMask
      var key = qi + ':' + used
      if (failed[key]) return false
      var rest = q.slice(qi)
      for (var u = 0; u < len; u++) {
        var bit = 1 << u
        if (used & bit) continue
        var opts = readings[u]
        for (var r = 0; r < opts.length; r++) {
          var reading = opts[r]
          if (reading.indexOf(rest) === 0) {
            if ((used | bit) === fullMask) return true
          } else if (rest.indexOf(reading) === 0 && reading.length) {
            if (matchFrom(qi + reading.length, used | bit)) return true
          }
        }
      }
      failed[key] = 1
      return false
    }
    return matchFrom(0, 0)
  }

  function matchPinyinOutOfOrderFull(tokens, q, info) {
    var qc = countLetters(q)
    if (!countsWithin(qc, info.f)) return false
    var units = []
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i]
      if (tok.t === 'l') {
        for (var k = 0; k < tok.s.length; k++) {
          var lc = tok.s.charAt(k)
          if (/[a-z0-9]/.test(lc)) units.push([lc])
        }
      } else if (tok.t === 'c') {
        var arr = []
        for (var j = 0; j < tok.r.length; j++) {
          var reading = String(tok.r[j] || '').toLowerCase()
          if (reading && arr.indexOf(reading) < 0) arr.push(reading)
        }
        if (!arr.length) return false
        units.push(arr)
      } else {
        return false
      }
    }
    if (!units.length) return false
    var maxLen = Math.min(units.length, q.length, 24)
    for (var len = 1; len <= maxLen; len++) {
      for (var start = 0; start + len <= units.length; start++) {
        var avail = {}
        for (var u = start; u < start + len; u++) {
          var perLetter = {}
          var opts = units[u]
          for (var r = 0; r < opts.length; r++) {
            var rc = countLetters(opts[r])
            for (var ltr in rc) {
              if (!perLetter[ltr] || rc[ltr] > perLetter[ltr]) perLetter[ltr] = rc[ltr]
            }
          }
          for (var ch in perLetter) avail[ch] = (avail[ch] || 0) + perLetter[ch]
        }
        if (!countsWithin(qc, avail)) continue
        if (fullWindowMatches(units.slice(start, start + len), q)) return true
      }
    }
    return false
  }

  function matchPinyinOutOfOrder(tokens, q) {
    var info = getPinyinOutOfOrderInfo(tokens)
    if (!info) return false
    if (matchPinyinOutOfOrderInitials(tokens, q, info)) return true
    return matchPinyinOutOfOrderFull(tokens, q, info)
  }

  function pinyinMatchesText(text, q) {
    if (!text || !pinyinState.data) return false
    if (!/[\u3400-\u9fff]/.test(text)) return false
    var tokens = getPinyinTokens(text)
    if (!tokens.length) return false
    var sig = getPinyinSignature(tokens)
    if (!sig || sig.i.indexOf(q) >= 0 || sig.f.indexOf(q) >= 0) {
      if (matchPinyinInitials(tokens, q) || matchPinyinFull(tokens, q)) return true
    }
    if (pinyinState.outOfOrder && q.length >= 2) return matchPinyinOutOfOrder(tokens, q)
    return false
  }

  // Called by the patched shared search matcher. Returns a truthy result when
  // pinyin matches, or false to let the original regex matcher run.
  window.__bcPinyinSearch = function (matcher, item) {
    if (!pinyinState.enabled || !pinyinState.data || !matcher || !item) return false
    var fields = matcher.fields
    if (!fields || fields.indexOf('name') < 0) return false
    if (matcher.__bcRaw !== matcher.query) {
      matcher.__bcRaw = matcher.query
      matcher.__bcQ = normalizePinyinQuery(matcher.query)
    }
    var q = matcher.__bcQ
    if (!q) return false
    var text = item.name
    if (typeof text !== 'string' || !text) return false
    if (!pinyinMatchesText(text, q)) return false
    if (matcher.withDetails) return { value: text, key: text }
    return true
  }

  var pinyinWarmQueue = []
  var pinyinWarmScheduled = false
  function schedulePinyinWarm() {
    if (pinyinWarmScheduled || !pinyinWarmQueue.length) return
    if (!pinyinState.enabled || !pinyinState.data) return
    pinyinWarmScheduled = true
    var run = function () {
      pinyinWarmScheduled = false
      if (!pinyinState.enabled || !pinyinState.data || !pinyinWarmQueue.length) return
      var batch = pinyinWarmQueue.splice(0, 250)
      for (var i = 0; i < batch.length; i++) {
        var text = batch[i]
        if (!text || !/[\u3400-\u9fff]/.test(text)) continue
        var tokens = getPinyinTokens(text)
        if (tokens.length) {
          getPinyinSignature(tokens)
          if (pinyinState.outOfOrder) getPinyinOutOfOrderInfo(tokens)
        }
      }
      if (pinyinWarmQueue.length) schedulePinyinWarm()
    }
    if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 500 })
    else window.setTimeout(run, 30)
  }
  function warmPinyinTexts(texts) {
    if (!pinyinState.enabled || !texts || !texts.length) return
    for (var i = 0; i < texts.length; i++) {
      var t = texts[i]
      if (typeof t === 'string' && t && pinyinWarmQueue.length < 12000) pinyinWarmQueue.push(t)
    }
    schedulePinyinWarm()
  }
  window.__bcPinyinWarm = warmPinyinTexts

  function loadPinyinData() {
    if (pinyinState.data) return Promise.resolve(pinyinState.data)
    if (pinyinState.loading) return pinyinState.loading
    if (!pinyinState.enabled) return Promise.resolve(null)
    pinyinState.loading = fetch(PINYIN_DATA_URL, { credentials: 'same-origin' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status)
        return res.json()
      })
      .then(function (data) {
        pinyinState.data = data
        pinyinState.loading = null
        pinyinState.failed = false
        updatePinyinButtons()
        schedulePinyinWarm()
        if (pinyinState.enabled) refreshVueSearch()
        renderHomeSearchResults()
        return data
      })
      .catch(function () {
        pinyinState.loading = null
        pinyinState.failed = true
        updatePinyinButtons()
        return null
      })
    updatePinyinButtons()
    return pinyinState.loading
  }

  function isSearchInput(el) {
    if (!el || !el.matches || !el.matches('input')) return false
    if (el.closest('.cat-search-input')) return true
    if (el.closest('.search-page .search-row')) return true
    if (el.closest('.ls-modal')) return true
    var dialog = el.closest('[role="dialog"], .n-modal, .n-drawer')
    if (dialog) {
      var ph = el.getAttribute('placeholder') || ''
      if (ph.indexOf('搜尋') >= 0) return true
    }
    return false
  }

  // Vue's search state is closed over inside <script setup>; nudging the input
  // value and dispatching input makes its computed list re-evaluate once the
  // dictionary has arrived or the toggle changed.
  function refreshVueSearch() {
    var inputs = document.querySelectorAll('.cat-search-input input, .search-page .search-row input, .ls-modal input')
    var proto = window.HTMLInputElement && HTMLInputElement.prototype
    var desc = proto && Object.getOwnPropertyDescriptor(proto, 'value')
    for (var i = 0; i < inputs.length; i++) {
      var input = inputs[i]
      if (!input.value || !input.value.trim()) continue
      var value = input.value
      var setValue = function (v) {
        if (desc && desc.set) desc.set.call(input, v)
        else input.value = v
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }
      setValue(value + ' ')
      setValue(value)
      if (document.activeElement === input) {
        try {
          input.setSelectionRange(value.length, value.length)
        } catch (e) {}
      }
    }
  }

  function updatePinyinButtons() {
    var buttons = document.querySelectorAll('.bc-pinyin-switch:not(.bc-pinyin-ooo-switch)')
    var state = pinyinState.loading
      ? 'loading'
      : pinyinState.failed
        ? 'error'
        : pinyinState.enabled
          ? 'on'
          : 'off'
    var noteText = ''
    if (pinyinState.enabled && pinyinState.loading) noteText = '正在載入拼音字典…'
    else if (pinyinState.enabled && pinyinState.failed) noteText = '拼音字典載入失敗，目前使用一般搜尋'
    else if (pinyinState.enabled) noteText = '已啟用：在貓咪與敵人搜尋支援全拼與首字母'
    else noteText = '已關閉：搜尋使用一般名稱比對'
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i]
      var on = pinyinState.enabled ? 'true' : 'false'
      btn.setAttribute('aria-checked', on)
      btn.setAttribute('aria-pressed', on)
      btn.dataset.state = state
      btn.title = pinyinState.failed && pinyinState.enabled
        ? '拼音字典載入失敗，已回退為一般搜尋'
        : '拼音搜尋：' + (pinyinState.enabled ? '開' : '關') + '（全拼與首字母，例如 sdm → 神燈貓）'
      var card = btn.closest ? btn.closest('.bc-pinyin-card') : null
      var note = card ? card.querySelector('.bc-pinyin-note') : null
      if (note) {
        note.textContent = noteText
        note.dataset.state = state
      }
    }
    updatePinyinOrderControls()
  }

  function updatePinyinOrderControls() {
    var buttons = document.querySelectorAll('.bc-pinyin-ooo-switch')
    var on = pinyinState.outOfOrder ? 'true' : 'false'
    var state = !pinyinState.enabled ? 'disabled' : pinyinState.outOfOrder ? 'on' : 'off'
    var noteText = ''
    if (!pinyinState.enabled) noteText = '需先開啟上方「拼音搜尋」才能生效'
    else if (pinyinState.outOfOrder) noteText = '已啟用：相鄰字詞的首字母或完整音節可重排匹配（例如 mjh 與 hjm 等效）'
    else noteText = '已關閉：拼音按輸入順序匹配'
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i]
      btn.setAttribute('aria-checked', on)
      btn.setAttribute('aria-pressed', on)
      btn.dataset.state = state
      btn.title = '拼音亂序搜尋：' + (pinyinState.outOfOrder ? '開' : '關') + '（需同時開啟拼音搜尋）'
      var card = btn.closest ? btn.closest('.bc-pinyin-ooo-card') : null
      var note = card ? card.querySelector('.bc-pinyin-ooo-note') : null
      if (note) {
        note.textContent = noteText
        note.dataset.state = state
      }
    }
  }

  function setPinyinOutOfOrderEnabled(next) {
    pinyinState.outOfOrder = !!next
    try {
      localStorage.setItem(PINYIN_OUT_OF_ORDER_KEY, pinyinState.outOfOrder ? '1' : '0')
    } catch (e) {}
    updatePinyinOrderControls()
    refreshVueSearch()
  }

  function setPinyinEnabled(next) {
    pinyinState.enabled = !!next
    try {
      localStorage.setItem(PINYIN_STORAGE_KEY, pinyinState.enabled ? '1' : '0')
    } catch (e) {}
    updatePinyinButtons()
    if (pinyinState.enabled) {
      if (pinyinState.data) refreshVueSearch()
      else loadPinyinData()
    } else {
      refreshVueSearch()
    }
  }

  // Naive UI's Input ignores input events while an IME composition is active.
  // On Android keyboards that can leave the live-search dialog sitting on the
  // hint text until the word is committed, so nudge the component to treat the
  // current composition value as committed while keeping the native IME alive.
  function bypassLiveSearchComposition(input) {
    if (!input || input.dataset.bcImeBypassed === '1') return
    input.dataset.bcImeBypassed = '1'
    var ev
    try {
      ev = new CompositionEvent('compositionend', {
        bubbles: true,
        cancelable: false,
        data: input.value,
        view: window,
      })
    } catch (err) {
      try {
        ev = document.createEvent('CompositionEvent')
        ev.initCompositionEvent('compositionend', true, false, window, input.value, '', '', '', '')
      } catch (err2) {
        return
      }
    }
    try {
      ev.__bcSyntheticCompositionEnd = true
      input.dispatchEvent(ev)
    } catch (err3) {}
  }

  function enhanceLiveSearchInput() {
    var input = document.querySelector('.ls-modal input')
    if (!input) return
    if (input.dataset.bcLiveEnhanced !== '1') {
      input.dataset.bcLiveEnhanced = '1'
      input.setAttribute('inputmode', 'search')
      input.setAttribute('enterkeyhint', 'search')
      input.setAttribute('autocomplete', 'off')
      input.setAttribute('autocorrect', 'off')
      input.setAttribute('autocapitalize', 'off')
      input.setAttribute('spellcheck', 'false')
    }
    if (input.closest('.ls-body') && isMobile()) {
      input.classList.add('bc-ls-input')
    }
  }

  var liveSearchLastQuery = null
  var liveSearchPreviewCount = 3

  function updateLiveSearchSection(section, expanded) {
    var list = section.querySelector('.ls-list')
    if (!list) return
    var total = list.children.length
    var toggle = section.querySelector(':scope > .bc-ls-toggle')
    if (total <= liveSearchPreviewCount) {
      section.classList.remove('bc-ls-collapsible', 'bc-ls-collapsed')
      if (toggle) toggle.remove()
      return
    }
    section.classList.add('bc-ls-collapsible')
    if (expanded) section.classList.remove('bc-ls-collapsed')
    else section.classList.add('bc-ls-collapsed')
    if (!toggle) {
      toggle = document.createElement('button')
      toggle.type = 'button'
      toggle.className = 'bc-ls-toggle'
      toggle.addEventListener('click', function (e) {
        e.preventDefault()
        e.stopPropagation()
        var sec = toggle.closest ? toggle.closest('.ls-section') : null
        if (!sec) return
        var nextExpanded = sec.dataset.bcExpanded !== '1'
        sec.dataset.bcExpanded = nextExpanded ? '1' : '0'
        updateLiveSearchSection(sec, nextExpanded)
      })
      section.appendChild(toggle)
    }
    var label = expanded ? '收起清單 ▴' : '展開其餘 ' + (total - liveSearchPreviewCount) + ' 筆 ▾'
    if (toggle.textContent !== label) toggle.textContent = label
    toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false')
  }

  function enhanceLiveSearchSections() {
    var modal = document.querySelector('.ls-modal')
    if (!modal) {
      liveSearchLastQuery = null
      return
    }
    var sections = modal.querySelector('.ls-sections')
    if (!sections) return
    if (!isMobile()) {
      var fullLinks = modal.querySelectorAll('.ls-more[data-bc-full-label]')
      for (var f = 0; f < fullLinks.length; f++) {
        fullLinks[f].textContent = fullLinks[f].dataset.bcFullLabel
        delete fullLinks[f].dataset.bcFullLabel
      }
      return
    }
    var input = modal.querySelector('input')
    var q = input ? input.value : ''
    if (q !== liveSearchLastQuery) {
      liveSearchLastQuery = q
      var allSections = sections.querySelectorAll('.ls-section')
      for (var r = 0; r < allSections.length; r++) allSections[r].dataset.bcExpanded = '0'
    }
    var items = sections.querySelectorAll('.ls-section')
    for (var i = 0; i < items.length; i++) {
      var section = items[i]
      var more = section.querySelector('.ls-more')
      if (more) {
        var compactLabel = '查看全部 →'
        if (!more.dataset.bcFullLabel) more.dataset.bcFullLabel = more.textContent || compactLabel
        if (more.textContent !== compactLabel) more.textContent = compactLabel
      }
      updateLiveSearchSection(section, section.dataset.bcExpanded === '1')
    }
  }

  function enhancePinyinSetting() {
    var page = document.querySelector('.settings-page')
    if (!page) return
    var group = page.querySelector('.settings-group[aria-labelledby="general"]') || page.querySelector('.settings-group')
    if (!group) return
    var card = group.querySelector('.bc-pinyin-card:not(.bc-pinyin-ooo-card)')
    if (!card) {
      card = document.createElement('div')
      card.className = 'setting-card panel bc-pinyin-card'
      card.innerHTML =
        '<div class="bc-pinyin-row">' +
          '<div class="bc-pinyin-copy">' +
            '<h3>拼音搜尋</h3>' +
            '<p class="bc-pinyin-desc">在貓咪與敵人搜尋框支援漢語拼音全拼與首字母，例如輸入 sdm 可找到「神燈貓」。</p>' +
          '</div>' +
          '<button type="button" class="bc-pinyin-switch" role="switch" aria-checked="false" aria-label="拼音搜尋">' +
            '<span class="bc-pinyin-switch-thumb" aria-hidden="true"></span>' +
          '</button>' +
        '</div>' +
        '<p class="bc-pinyin-note" role="status"></p>'
      card.querySelector('.bc-pinyin-switch').addEventListener('click', function (e) {
        e.preventDefault()
        e.stopPropagation()
        setPinyinEnabled(!pinyinState.enabled)
      })
      var title = group.querySelector('.group-title')
      var firstCard = title ? title.nextElementSibling : group.firstElementChild
      if (firstCard) group.insertBefore(card, firstCard)
      else group.appendChild(card)
    }
    var orderCard = group.querySelector('.bc-pinyin-ooo-card')
    if (!orderCard) {
      orderCard = document.createElement('div')
      orderCard.className = 'setting-card panel bc-pinyin-card bc-pinyin-ooo-card'
      orderCard.innerHTML =
        '<div class="bc-pinyin-row">' +
          '<div class="bc-pinyin-copy">' +
            '<h3>拼音亂序搜尋</h3>' +
            '<p class="bc-pinyin-desc">允許把相鄰字詞的拼音首字母或完整音節重排後匹配（例如 mjh 與 hjm 等效）。可能增加誤命中，預設關閉。</p>' +
          '</div>' +
          '<button type="button" class="bc-pinyin-switch bc-pinyin-ooo-switch" role="switch" aria-checked="false" aria-label="拼音亂序搜尋">' +
            '<span class="bc-pinyin-switch-thumb" aria-hidden="true"></span>' +
          '</button>' +
        '</div>' +
        '<p class="bc-pinyin-note bc-pinyin-ooo-note" role="status"></p>'
      orderCard.querySelector('.bc-pinyin-ooo-switch').addEventListener('click', function (e) {
        e.preventDefault()
        e.stopPropagation()
        setPinyinOutOfOrderEnabled(!pinyinState.outOfOrder)
      })
      if (card.parentNode) card.parentNode.insertBefore(orderCard, card.nextSibling)
      else group.appendChild(orderCard)
    }
    updatePinyinButtons()
  }

  /* ------------------------------------------------------------------ *
   * Cat detail links + mobile layout enhancements
   * ------------------------------------------------------------------ */

  function rewriteCatLinks(root) {
    var scope = root && root.querySelectorAll ? root : document
    var links = []
    if (scope.matches && scope.matches('a[href*="unit.html?id="]')) links.push(scope)
    if (scope.querySelectorAll) {
      var found = scope.querySelectorAll('a[href*="unit.html?id="]')
      for (var i = 0; i < found.length; i++) links.push(found[i])
    }
    for (var j = 0; j < links.length; j++) {
      var a = links[j]
      var href = a.getAttribute('href') || ''
      var m = href.match(/\/unit\.html\?id=(\d+)/)
      if (!m) continue
      var next = '/cat/?id=' + m[1]
      if (href !== next) a.setAttribute('href', next)
      if (a.hasAttribute('target')) a.removeAttribute('target')
    }
  }

  function rewriteEnemyLinks(root) {
    var scope = root && root.querySelectorAll ? root : document
    var links = []
    if (scope.matches && scope.matches('a[href*="enemy.html?id="]')) links.push(scope)
    if (scope.querySelectorAll) {
      var found = scope.querySelectorAll('a[href*="enemy.html?id="]')
      for (var i = 0; i < found.length; i++) links.push(found[i])
    }
    for (var j = 0; j < links.length; j++) {
      var a = links[j]
      var href = a.getAttribute('href') || ''
      var m = href.match(/\/enemy\.html\?([^#]*)/)
      if (!m) continue
      var hash = ''
      var hashAt = href.indexOf('#')
      if (hashAt >= 0) hash = href.slice(hashAt)
      var next = '/enemy/?' + m[1] + hash
      if (href !== next) a.setAttribute('href', next)
      if (a.hasAttribute('target')) a.removeAttribute('target')
      if (a.hasAttribute('rel')) a.removeAttribute('rel')
    }
  }

  function legacyPageOf(href) {
    if (!href) return ''
    var u
    try {
      u = new URL(href, location.href)
    } catch (e) {
      return ''
    }
    var path = (u.pathname || '').replace(/^\/+/, '')
    if (!path || path === 'index.html') return ''
    if (LEGACY_PAGES[path]) return path
    if (/:11080$/.test(u.host) && path) return path
    return ''
  }

  // The only legacy entry that stays visible is the explicit "舊版網站" link
  // (index.html). All other old-site jumps are removed from the Vue UI.
  function hideLegacyLinks(root) {
    var scope = root && root.querySelectorAll ? root : document
    var links = []
    if (scope.matches && scope.matches('a[href]')) links.push(scope)
    if (scope.querySelectorAll) {
      var found = scope.querySelectorAll('a[href]')
      for (var i = 0; i < found.length; i++) links.push(found[i])
    }
    for (var j = 0; j < links.length; j++) {
      var a = links[j]
      var legacy = legacyPageOf(a.getAttribute('href') || '')
      if (!legacy) continue
      if (!a.classList.contains('bc-legacy-hidden')) a.classList.add('bc-legacy-hidden')
      if (!a.hidden) a.hidden = true
      if (a.getAttribute('aria-hidden') !== 'true') a.setAttribute('aria-hidden', 'true')
      if (a.tabIndex !== -1) a.tabIndex = -1
    }
  }

  function markBrokenCardImage(img) {
    if (!img || !img.parentElement) return
    var wrap = img.parentElement
    if (!wrap || !wrap.matches || !wrap.matches('.gacha-thumb, .collab-thumb')) return
    if (img.complete && img.naturalWidth === 0) {
      if (!wrap.classList.contains('bc-img-failed')) {
        var card = wrap.closest('.gacha-card, .collab-card')
        var nameEl = card && card.querySelector('.gacha-name, .collab-body strong')
        var ch = String((nameEl && nameEl.textContent) || img.alt || '?').trim().charAt(0) || '?'
        wrap.setAttribute('data-bc-initial', ch)
        wrap.classList.add('bc-img-failed')
      }
    } else if (img.complete && img.naturalWidth > 0 && wrap.classList.contains('bc-img-failed')) {
      wrap.classList.remove('bc-img-failed')
      wrap.removeAttribute('data-bc-initial')
    }
  }

  function markEnemyIcon(img) {
    if (!img || img.tagName !== 'IMG' || !img.classList.contains('enemy-icon')) return
    var td = img.closest ? img.closest('td') : null
    if (!td) return
    if (!img.complete) return
    if (img.naturalWidth > 2) {
      td.classList.remove('bc-icon-failed')
      td.removeAttribute('data-bc-initial')
      return
    }
    var text = (img.getAttribute('alt') || img.getAttribute('title') || '?').trim()
    td.setAttribute('data-bc-initial', text.charAt(0) || '?')
    td.classList.add('bc-icon-failed')
  }

  function markEnemyIcons(root) {
    var scope = root && root.querySelectorAll ? root : document
    var imgs = []
    if (scope.matches && scope.matches('img.enemy-icon')) imgs.push(scope)
    if (scope.querySelectorAll) {
      var found = scope.querySelectorAll('img.enemy-icon')
      for (var i = 0; i < found.length; i++) imgs.push(found[i])
    }
    for (var j = 0; j < imgs.length; j++) markEnemyIcon(imgs[j])
  }

  function markBrokenCardImages(root) {
    var scope = root && root.querySelectorAll ? root : document
    var imgs = []
    if (scope.matches && scope.matches('.gacha-thumb img, .collab-thumb img')) imgs.push(scope)
    if (scope.querySelectorAll) {
      var found = scope.querySelectorAll('.gacha-thumb img, .collab-thumb img')
      for (var i = 0; i < found.length; i++) imgs.push(found[i])
    }
    for (var j = 0; j < imgs.length; j++) markBrokenCardImage(imgs[j])
  }

  function syncHeaderHeight() {
    var header = document.querySelector('.topnav')
    if (!header) return
    var h = header.offsetHeight
    if (h > 0) document.documentElement.style.setProperty('--bc-header-h', h + 'px')
  }

  function centerActiveNav() {
    if (!isMobile()) return
    var nav = document.querySelector('.topnav-links')
    if (!nav) return
    var active = nav.querySelector('.topnav-link.active')
    if (!active) return
    if (active === centeredNavEl) return
    centeredNavEl = active
    if (nav.scrollWidth <= nav.clientWidth + 2) return
    var target = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2
    var max = nav.scrollWidth - nav.clientWidth
    nav.scrollLeft = Math.max(0, Math.min(max, target))
  }

  function comboScrollOffset() {
    var header = document.querySelector('.topnav')
    var nav = document.querySelector('.combos-page .combo-nav')
    return (header ? header.offsetHeight : 0) + (nav ? nav.offsetHeight : 0) + 14
  }

  /* ------------------------------------------------------------------ *
   * Combos page mobile accordion + local search
   * ------------------------------------------------------------------ */

  function comboRowSearchText(row) {
    if (!row.dataset.bcSearchText) {
      var text = row.textContent || ''
      var titled = row.querySelectorAll('[title]')
      for (var i = 0; i < titled.length; i++) {
        text += ' ' + (titled[i].getAttribute('title') || '')
      }
      var section = row.closest ? row.closest('.combo-section') : null
      var title = section ? section.querySelector('.combo-title') : null
      if (title) text += ' ' + (title.textContent || '')
      row.dataset.bcSearchText = text.toLowerCase()
    }
    return row.dataset.bcSearchText
  }

  function comboTitleId(section) {
    var h = section.querySelector('.combo-title')
    return h ? h.id : ''
  }

  function setComboOpen(page, sectionId) {
    comboState.openId = sectionId || null
    var sections = page.querySelectorAll('.combo-section')
    for (var i = 0; i < sections.length; i++) {
      var id = comboTitleId(sections[i])
      var open = !!sectionId && id === sectionId
      if (open) sections[i].classList.add('bc-open')
      else sections[i].classList.remove('bc-open')
    }
  }

  function applyComboFilters(page) {
    var q = comboState.query.trim().toLowerCase()
    var sections = page.querySelectorAll('.combo-section')
    var status = page.querySelector('.bc-combo-status')
    var total = 0
    var matched = 0
    for (var i = 0; i < sections.length; i++) {
      var section = sections[i]
      var rows = section.querySelectorAll('.combo-row')
      var secMatch = 0
      for (var j = 0; j < rows.length; j++) {
        var row = rows[j]
        total += 1
        var hit = !q || comboRowSearchText(row).indexOf(q) >= 0
        if (hit) {
          matched += 1
          secMatch += 1
          row.classList.remove('bc-filter-hidden')
        } else {
          row.classList.add('bc-filter-hidden')
        }
      }
      if (q) {
        if (secMatch) {
          section.classList.remove('bc-filter-hidden')
          section.classList.add('bc-search-expand')
        } else {
          section.classList.add('bc-filter-hidden')
          section.classList.remove('bc-search-expand')
        }
      } else {
        section.classList.remove('bc-filter-hidden')
        section.classList.remove('bc-search-expand')
      }
    }
    if (status) {
      if (!q) status.textContent = ''
      else if (matched) status.textContent = '找到 ' + matched + ' 組聯組（共 ' + total + ' 組）'
      else status.textContent = '找不到符合的聯組'
    }
  }

  function ensureComboTools(page) {
    if (page.querySelector('.bc-combo-tools')) return
    var head = page.querySelector('.page-head')
    var wrap = document.createElement('div')
    wrap.className = 'bc-combo-tool-wrap'
    var tools = document.createElement('div')
    tools.className = 'bc-combo-tools'
    var input = document.createElement('input')
    input.type = 'search'
    input.className = 'bc-combo-search'
    input.placeholder = '搜尋聯組、效果或貓咪…'
    input.setAttribute('aria-label', '搜尋聯組')
    input.setAttribute('autocomplete', 'off')
    input.value = comboState.query
    input.addEventListener('input', function () {
      comboState.query = input.value
      applyComboFilters(page)
    })
    tools.appendChild(input)
    var status = document.createElement('div')
    status.className = 'bc-combo-status'
    status.setAttribute('role', 'status')
    wrap.appendChild(tools)
    wrap.appendChild(status)
    if (head && head.parentNode) head.parentNode.insertBefore(wrap, head.nextSibling)
    else page.insertBefore(wrap, page.firstChild)
  }

  function findComboSection(page, sectionId) {
    var sections = page.querySelectorAll('.combo-section')
    for (var i = 0; i < sections.length; i++) {
      if (comboTitleId(sections[i]) === sectionId) return sections[i]
    }
    return null
  }

  function openComboSection(page, sectionId, scrollTarget) {
    var section = findComboSection(page, sectionId)
    if (!section) return false
    setComboOpen(page, sectionId)
    comboState.lastHash = sectionId
    try {
      history.replaceState(history.state, '', '#' + sectionId)
    } catch (e) {}
    if (scrollTarget) {
      var el = scrollTarget === true ? section.querySelector('.combo-title') : scrollTarget
      if (el) {
        var y = el.getBoundingClientRect().top + window.scrollY - comboScrollOffset()
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' })
      }
    }
    return true
  }

  function revealComboHash(page) {
    var raw = (location.hash || '').replace(/^#/, '')
    if (!raw) {
      comboState.lastHash = null
      return
    }
    var hash
    try {
      hash = decodeURIComponent(raw)
    } catch (e) {
      hash = raw
    }
    if (comboState.lastHash === hash) return
    comboState.lastHash = hash
    if (hash.indexOf('combo-type-') === 0) {
      if (comboState.query) {
        comboState.query = ''
        var input = page.querySelector('.bc-combo-search')
        if (input) input.value = ''
        applyComboFilters(page)
      }
      openComboSection(page, hash, true)
      return
    }
    var rows = page.querySelectorAll('.combo-row')
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].id === hash) {
        var section = rows[i].closest('.combo-section')
        var sid = section ? comboTitleId(section) : ''
        if (sid) {
          if (comboState.query) {
            comboState.query = ''
            var input2 = page.querySelector('.bc-combo-search')
            if (input2) input2.value = ''
            applyComboFilters(page)
          }
          setComboOpen(page, sid)
          var y = rows[i].getBoundingClientRect().top + window.scrollY - comboScrollOffset()
          window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' })
        }
        break
      }
    }
  }

  function enhanceCombos() {
    var page = document.querySelector('.combos-page')
    if (!page) return
    ensureComboTools(page)
    if (!page.dataset.bcComboInit) {
      var sections = page.querySelectorAll('.combo-section')
      if (!sections.length) return
      page.dataset.bcComboInit = '1'
      if (!comboState.openId && !location.hash) {
        comboState.openId = comboTitleId(sections[0]) || null
      }
      setComboOpen(page, comboState.openId)
    }
    applyComboFilters(page)
    revealComboHash(page)
  }

  /* ------------------------------------------------------------------ *
   * Horizontal scroll hints for wide tables on phones
   * ------------------------------------------------------------------ */

  function markScrollHints() {
    var wraps = document.querySelectorAll('main .table-wrap')
    for (var i = 0; i < wraps.length; i++) {
      var el = wraps[i]
      if (el.closest('.search-page')) continue
      var overflow = el.scrollWidth > el.clientWidth + 4
      var prev = el.previousElementSibling
      var hint = prev && prev.classList && prev.classList.contains('bc-scroll-hint') ? prev : null
      if (overflow) {
        if (!hint) {
          hint = document.createElement('div')
          hint.className = 'bc-scroll-hint'
          hint.textContent = '左右滑動查看全部欄位 →'
          el.parentNode.insertBefore(hint, el)
        }
        hint.classList.remove('bc-scroll-hint-off')
      } else if (hint) {
        hint.classList.add('bc-scroll-hint-off')
      }
    }
  }

  function findCollapseButton(page) {
    var buttons = page.querySelectorAll('.controls button')
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i]
      if (/收合篩選|展開篩選/.test(b.textContent || '')) return b
    }
    return null
  }

  function addAdvancedToggle(page, codePanel) {
    if (page.querySelector(':scope > .bc-adv-bar')) return
    var bar = document.createElement('div')
    bar.className = 'bc-adv-bar'
    var btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'bc-adv-toggle'
    btn.setAttribute('aria-expanded', 'false')
    btn.innerHTML =
      '<span class="bc-adv-label">進階篩選式</span><span class="bc-adv-arrow" aria-hidden="true">▾</span>'
    btn.addEventListener('click', function () {
      var open = page.dataset.bcShowCode === '1'
      if (open) {
        delete page.dataset.bcShowCode
      } else {
        page.dataset.bcShowCode = '1'
      }
      btn.setAttribute('aria-expanded', open ? 'false' : 'true')
      var arrow = btn.querySelector('.bc-adv-arrow')
      if (arrow) arrow.textContent = open ? '▾' : '▴'
    })
    bar.appendChild(btn)
    codePanel.parentNode.insertBefore(bar, codePanel)
  }


  /* ------------------------------------------------------------------ *
   * Home hero search: inline instant search
   * ------------------------------------------------------------------ */

  var homeSearchState = {
    open: false,
    loading: null,
    done: false,
    hadError: false,
    pending: 0,
    data: null,
    expanded: {},
    lastQuery: null,
    searchMod: null,
    searchModLoading: null,
    searchError: false,
  }

  function escapeHomeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      if (ch === '&') return '&amp;'
      if (ch === '<') return '&lt;'
      if (ch === '>') return '&gt;'
      if (ch === '"') return '&quot;'
      return '&#39;'
    })
  }

  function fetchHomeJson(url) {
    return fetch(url, { credentials: 'same-origin' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status)
      return res.json()
    })
  }

  function loadHomeSearchModule() {
    if (homeSearchState.searchMod) return Promise.resolve(homeSearchState.searchMod)
    if (window.__bcSearchModule) {
      homeSearchState.searchMod = window.__bcSearchModule
      return Promise.resolve(window.__bcSearchModule)
    }
    if (homeSearchState.searchModLoading) return homeSearchState.searchModLoading
    homeSearchState.searchError = true
    return Promise.reject(new Error('search module unavailable'))
  }

  function hasHomeSearchData() {
    var d = homeSearchState.data
    if (!d) return false
    return !!(
      d.cats ||
      d.enemies ||
      d.maps ||
      d.stages ||
      d.gachas ||
      d.collabs
    )
  }

  function ensureHomeSearchData() {
    var st = homeSearchState
    if (st.done) return Promise.resolve(st.data)
    if (st.loading) return st.loading
    st.data = {
      cats: null,
      catTranslations: null,
      enemies: null,
      enemyTranslations: null,
      maps: null,
      stages: null,
      stageTranslations: null,
      gachas: null,
      collabs: null,
    }
    st.pending = 5
    st.done = false
    st.hadError = false

    var catsTask = Promise.all([
      fetchHomeJson('/data/cat.json'),
      fetchHomeJson('/data/tcat.json'),
    ]).then(function (res) {
      var cats = res[0] || []
      var tcat = res[1] || []
      st.data.cats = cats
      st.data.catTranslations = new Map(
        tcat.map(function (x) {
          return [x.i, x]
        })
      )
      var texts = []
      for (var i = 0; i < cats.length; i++) {
        var forms = cats[i].forms || []
        for (var j = 0; j < forms.length; j++) {
          if (forms[j] && forms[j].name) texts.push(forms[j].name)
        }
      }
      if (window.__bcPinyinWarm) window.__bcPinyinWarm(texts)
    })

    var enemiesTask = Promise.all([
      fetchHomeJson('/data/enemy.json'),
      fetchHomeJson('/data/tenemy.json'),
    ]).then(function (res) {
      var enemies = res[0] || []
      st.data.enemies = enemies
      st.data.enemyTranslations = res[1] || []
      var texts = []
      for (var i = 0; i < enemies.length; i++) {
        if (enemies[i].name) texts.push(enemies[i].name)
      }
      if (window.__bcPinyinWarm) window.__bcPinyinWarm(texts)
    })

    var stagesTask = Promise.all([
      fetchHomeJson('/data/tstage.json'),
      fetchHomeJson('/data/map.json'),
      fetchHomeJson('/data/stage.json'),
    ]).then(function (res) {
      var mapsObj = res[1] || {}
      var stagesObj = res[2] || {}
      var maps = Object.keys(mapsObj)
        .map(function (k) {
          return mapsObj[k]
        })
        .sort(function (a, b) {
          return a.id - b.id
        })
      var stages = Object.keys(stagesObj)
        .map(function (k) {
          return stagesObj[k]
        })
        .sort(function (a, b) {
          return a.id - b.id
        })
      st.data.stageTranslations = res[0] || []
      st.data.maps = maps
      st.data.stages = stages
      var texts = []
      for (var i = 0; i < stages.length; i++) if (stages[i].name) texts.push(stages[i].name)
      for (var m = 0; m < maps.length; m++) if (maps[m].name) texts.push(maps[m].name)
      if (window.__bcPinyinWarm) window.__bcPinyinWarm(texts)
    })

    var gachasTask = fetchHomeJson('/data/gachas.json').then(function (res) {
      st.data.gachas = Array.isArray(res) ? res : (res && res.gachas) || []
      var texts = []
      for (var i = 0; i < st.data.gachas.length; i++) {
        var g = st.data.gachas[i]
        if (g && g.name) texts.push(g.name)
      }
      if (window.__bcPinyinWarm) window.__bcPinyinWarm(texts)
    })

    var collabsTask = fetchHomeJson('/data/collabs.json').then(function (res) {
      st.data.collabs = (res && res.nav) || []
      var texts = []
      for (var i = 0; i < st.data.collabs.length; i++) {
        var c = st.data.collabs[i]
        if (c && c.name) texts.push(c.name)
      }
      if (window.__bcPinyinWarm) window.__bcPinyinWarm(texts)
    })

    var tasks = [catsTask, enemiesTask, stagesTask, gachasTask, collabsTask]
    st.loading = Promise.all(
      tasks.map(function (task) {
        return task
          .then(
            function () {},
            function (err) {
              st.hadError = true
              if (window.console && console.error) console.error(err)
            }
          )
          .then(function () {
            st.pending -= 1
            if (st.pending === 0) {
              st.done = true
              st.loading = null
            }
            renderHomeSearchResults()
          })
      })
    ).then(function () {
      st.done = true
      st.pending = 0
      st.loading = null
      renderHomeSearchResults()
      return st.data
    })
    return st.loading
  }

  function ensureHomeSearchStarted() {
    var st = homeSearchState
    if (pinyinState.enabled && !pinyinState.data && !pinyinState.loading) loadPinyinData()
    if (!st.searchMod && !st.searchModLoading && !st.searchError) {
      loadHomeSearchModule().then(
        function () {
          renderHomeSearchResults()
        },
        function () {}
      )
    }
    if (!st.data && !st.loading) ensureHomeSearchData()
  }

  function getHomeSearchElements() {
    var form = document.querySelector('.hero-search.bc-home-search')
    if (!form) return null
    return {
      form: form,
      input: form.querySelector('input'),
      panel: form.querySelector('.bc-home-results'),
    }
  }

  function enhanceHomeSearch() {
    var form = document.querySelector('.hero-search')
    if (!form) return
    if (!form.classList.contains('bc-home-search')) {
      form.classList.add('bc-home-search')
      var input = form.querySelector('input')
      if (input) {
        input.dataset.bcHomeSearch = '1'
        input.setAttribute('placeholder', '搜尋貓咪、敵人、關卡、轉蛋、合作…')
        input.setAttribute('aria-label', '即時搜尋')
        input.setAttribute('inputmode', 'search')
        input.setAttribute('enterkeyhint', 'search')
        input.setAttribute('autocomplete', 'off')
        input.setAttribute('autocorrect', 'off')
        input.setAttribute('autocapitalize', 'off')
        input.setAttribute('spellcheck', 'false')
      }
      var submit = form.querySelector('button[type="submit"]')
      if (submit) {
        submit.setAttribute('aria-hidden', 'true')
        submit.setAttribute('tabindex', '-1')
      }
    }
  }

  function homeSearchStatusText(q, total, sectionsCount) {
    var st = homeSearchState
    if (st.searchError) return '搜尋功能載入失敗，請重新整理頁面'
    if (!st.done && !hasHomeSearchData()) return '正在載入搜尋資料……'
    if (st.done && !hasHomeSearchData()) return '搜尋資料載入失敗，請稍後再試'
    if (st.done && total === 0) {
      if (pinyinState.enabled && !pinyinState.data && pinyinState.loading) {
        return '正在載入拼音搜尋資料……'
      }
      return '「' + q + '」沒有找到符合的結果'
    }
    if (total === 0) {
      if (pinyinState.enabled && !pinyinState.data && pinyinState.loading) {
        return '正在載入拼音搜尋資料……'
      }
      return '正在載入搜尋資料……'
    }
    var text = '「' + q + '」共找到 ' + total + ' 筆結果'
    if (!st.done) text += '（其他分類載入中…）'
    else if (st.hadError) text += '（部分分類載入失敗）'
    return text
  }

  function renderHomeSearchResults() {
    var els = getHomeSearchElements()
    if (!els || !els.input) return
    var input = els.input
    var form = els.form
    var panel = els.panel
    var q = String(input.value || '').trim()

    if (!homeSearchState.open || !q) {
      if (panel) {
        panel.hidden = true
        panel.innerHTML = ''
      }
      homeSearchState.lastQuery = q
      return
    }

    if (!panel) {
      panel = document.createElement('div')
      panel.className = 'bc-home-results'
      panel.setAttribute('role', 'region')
      panel.setAttribute('aria-label', '即時搜尋結果')
      panel.addEventListener('click', onHomeResultsClick)
      form.appendChild(panel)
    }
    panel.hidden = false

    if (q !== homeSearchState.lastQuery) {
      homeSearchState.lastQuery = q
      homeSearchState.expanded = {}
      panel.scrollTop = 0
    }

    var st = homeSearchState
    var mod = st.searchMod
    if (!mod) {
      panel.innerHTML =
        '<p class="bc-home-status">' +
        escapeHomeHtml(
          st.searchError ? '搜尋功能載入失敗，請重新整理頁面' : '正在載入搜尋資料……'
        ) +
        '</p>'
      return
    }
    if (!hasHomeSearchData() && !st.done) {
      panel.innerHTML = '<p class="bc-home-status">正在載入搜尋資料……</p>'
      return
    }

    var SearchCtor = mod.t
    var stageRoute = mod.n
    var data = st.data || {}
    var sections = []
    var total = 0

    try {
      if (data.cats) {
        var catM = new SearchCtor(q, { fields: ['name', 'jpName', 'nameJp', 'en', 'kr'] })
        var catTrM = new SearchCtor(q, { fields: ['tw', 'jp', 'en', 'kr'] })
        var catItems = []
        for (var ci = 0; ci < data.cats.length; ci++) {
          var cat = data.cats[ci]
          var tr = data.catTranslations && data.catTranslations.get(cat.i)
          var hit = !!(tr && catTrM.search(tr))
          var forms = cat.forms || []
          if (!hit) {
            for (var fi = 0; fi < forms.length; fi++) {
              if (catM.search(forms[fi])) {
                hit = true
                break
              }
            }
          }
          if (!hit) continue
          var f0 = forms[0] || {}
          catItems.push({
            href: '/cat/?id=' + cat.i,
            main: f0.name || f0.jpName || '#' + cat.i,
            sub: f0.jpName || '',
          })
        }
        if (catItems.length) {
          sections.push({
            title: '貓咪',
            items: catItems,
            more: '/cats?q=' + encodeURIComponent(q),
          })
          total += catItems.length
        }
      }

      if (data.enemies) {
        var enemyM = new SearchCtor(q, { fields: ['name', 'jpName'] })
        var enemyTrM = new SearchCtor(q, { fields: ['tw', 'jp', 'en', 'kr'] })
        var enemyTrSet = new Set()
        var etrs = data.enemyTranslations || []
        for (var ei = 0; ei < etrs.length; ei++) {
          if (enemyTrM.search(etrs[ei])) {
            if (etrs[ei].tw) enemyTrSet.add(etrs[ei].tw)
            if (etrs[ei].jp) enemyTrSet.add(etrs[ei].jp)
          }
        }
        var enemyItems = []
        for (var ej = 0; ej < data.enemies.length; ej++) {
          var en = data.enemies[ej]
          if (!(enemyM.search(en) || enemyTrSet.has(en.name) || enemyTrSet.has(en.jpName))) {
            continue
          }
          enemyItems.push({
            href: '/enemy/?id=' + en.i,
            main: en.name || en.jpName || '#' + en.i,
            sub: en.jpName || '',
          })
        }
        if (enemyItems.length) {
          sections.push({
            title: '敵人',
            items: enemyItems,
            more: '/enemies?q=' + encodeURIComponent(q),
          })
          total += enemyItems.length
        }
      }

      if (data.stages && data.maps) {
        var stageM = new SearchCtor(q, { fields: ['name', 'nameJp'] })
        var stageTrM = new SearchCtor(q, { fields: ['tw', 'jp', 'en', 'kr'] })
        var stageTrSet = new Set()
        var strs = data.stageTranslations || []
        for (var si = 0; si < strs.length; si++) {
          if (stageTrM.search(strs[si])) {
            if (strs[si].tw) stageTrSet.add(strs[si].tw)
            if (strs[si].jp) stageTrSet.add(strs[si].jp)
          }
        }
        var stageItems = []
        var stageHits = []
        for (var sk = 0; sk < data.stages.length; sk++) {
          var sItem = data.stages[sk]
          if (stageM.search(sItem) || stageTrSet.has(sItem.name) || stageTrSet.has(sItem.nameJp)) {
            stageHits.push({ item: sItem, isMap: false })
          }
        }
        var mapHits = []
        for (var mk = 0; mk < data.maps.length; mk++) {
          var mItem = data.maps[mk]
          if (stageM.search(mItem) || stageTrSet.has(mItem.name) || stageTrSet.has(mItem.nameJp)) {
            mapHits.push({ item: mItem, isMap: true })
          }
        }
        stageHits = stageHits.concat(mapHits)
        for (var sh = 0; sh < stageHits.length; sh++) {
          var hitItem = stageHits[sh]
          var routeUrl = stageRoute(hitItem.item, hitItem.isMap)
          stageItems.push({
            href: '/stage' + routeUrl.search,
            main: hitItem.item.name || hitItem.item.nameJp || '#' + hitItem.item.id,
            sub: hitItem.item.nameJp || '',
          })
        }
        if (stageItems.length) {
          sections.push({
            title: '關卡',
            items: stageItems,
            more: '/stage?q=' + encodeURIComponent(q),
          })
          total += stageItems.length
        }
      }

      if (data.gachas) {
        var gachaM = new SearchCtor(q, {
          fields: ['name', 'tw_name', 'jp_name', 'en_name'],
        })
        var gachaItems = []
        for (var gi = 0; gi < data.gachas.length; gi++) {
          var gacha = data.gachas[gi]
          if (!gachaM.search(gacha)) continue
          gachaItems.push({
            href: '/gachas/' + encodeURIComponent(gacha.slug),
            main: gacha.name || gacha.tw_name || gacha.jp_name || gacha.en_name || gacha.slug,
            sub: gacha.en_name || gacha.jp_name || '',
          })
        }
        if (gachaItems.length) {
          sections.push({ title: '轉蛋', items: gachaItems, more: '/gachas' })
          total += gachaItems.length
        }
      }

      if (data.collabs) {
        var collabM = new SearchCtor(q, {
          fields: ['name', 'tw_name', 'jp_name', 'en_name'],
        })
        var collabItems = []
        for (var cli = 0; cli < data.collabs.length; cli++) {
          var collab = data.collabs[cli]
          if (!collabM.search(collab)) continue
          collabItems.push({
            href: '/collabs/' + encodeURIComponent(collab.slug),
            main:
              collab.name ||
              collab.tw_name ||
              collab.jp_name ||
              collab.en_name ||
              collab.slug,
            sub: collab.en_name || collab.jp_name || '',
          })
        }
        if (collabItems.length) {
          sections.push({ title: '合作', items: collabItems, more: '/collabs' })
          total += collabItems.length
        }
      }
    } catch (err) {
      if (window.console && console.error) console.error(err)
    }

    var preview = isMobile() ? 3 : 5
    var sectionsHtml = ''
    for (var sIdx = 0; sIdx < sections.length; sIdx++) {
      var sec = sections[sIdx]
      var expanded = !!homeSearchState.expanded[sec.title]
      var canCollapse = sec.items.length > preview
      var visibleItems = expanded ? sec.items : sec.items.slice(0, preview)
      var itemsHtml = ''
      for (var v = 0; v < visibleItems.length; v++) {
        var it = visibleItems[v]
        itemsHtml +=
          '<li><a href="' +
          escapeHomeHtml(it.href) +
          '"><span class="bc-home-main">' +
          escapeHomeHtml(it.main) +
          '</span>' +
          (it.sub ? '<span class="bc-home-sub">' + escapeHomeHtml(it.sub) + '</span>' : '') +
          '</a></li>'
      }
      var toggleHtml = ''
      if (canCollapse) {
        var remain = sec.items.length - visibleItems.length
        toggleHtml =
          '<button type="button" class="bc-home-toggle" data-bc-home-section="' +
          escapeHomeHtml(sec.title) +
          '" aria-expanded="' +
          (expanded ? 'true' : 'false') +
          '">' +
          (expanded ? '收起清單 ▴' : '展開其餘 ' + remain + ' 筆 ▾') +
          '</button>'
      }
      sectionsHtml +=
        '<section class="bc-home-section"><h4><span>' +
        escapeHomeHtml(sec.title) +
        ' (' +
        sec.items.length +
        ')</span><a class="bc-home-more" href="' +
        escapeHomeHtml(sec.more) +
        '">查看全部 →</a></h4><ul class="bc-home-list">' +
        itemsHtml +
        '</ul>' +
        toggleHtml +
        '</section>'
    }

    var status = homeSearchStatusText(q, total, sections.length)
    panel.innerHTML =
      '<p class="bc-home-status">' +
      escapeHomeHtml(status) +
      '</p>' +
      (sectionsHtml ? '<div class="bc-home-sections">' + sectionsHtml + '</div>' : '')
  }

  function onHomeResultsClick(e) {
    var target = e.target
    var btn = target && target.closest ? target.closest('.bc-home-toggle') : null
    if (!btn) return
    e.preventDefault()
    e.stopPropagation()
    var title = btn.getAttribute('data-bc-home-section') || ''
    homeSearchState.expanded[title] = !homeSearchState.expanded[title]
    var panel = btn.closest('.bc-home-results')
    var top = panel ? panel.scrollTop : 0
    renderHomeSearchResults()
    var els = getHomeSearchElements()
    if (els && els.panel) els.panel.scrollTop = top
  }

  function handleHomeSearchInput(input) {
    homeSearchState.open = true
    var q = String(input.value || '').trim()
    if (!q) {
      renderHomeSearchResults()
      return
    }
    ensureHomeSearchStarted()
    renderHomeSearchResults()
  }

  function enhance() {
    scheduled = false
    rewriteCatLinks(document)
    rewriteEnemyLinks(document)
    hideLegacyLinks(document)
    markBrokenCardImages(document)
    markEnemyIcons(document)
    enhancePinyinSetting()
    enhanceLiveSearchInput()
    enhanceLiveSearchSections()
    enhanceHomeSearch()

    var path = location.pathname
    if (path !== lastRoute) {
      lastRoute = path
      routeCollapseTried = false
      centeredNavEl = null
      comboState.query = ''
      comboState.openId = null
      comboState.lastHash = null
      homeSearchState.open = false
      homeSearchState.lastQuery = null
      homeSearchState.expanded = {}
    }

    if (!isMobile()) return
    syncHeaderHeight()
    centerActiveNav()
    enhanceCombos()
    markScrollHints()

    var page = document.querySelector('.search-page')
    if (!page) return

    page.dataset.bcEnhanced = '1'

    if (!routeCollapseTried) {
      var collapseBtn = findCollapseButton(page)
      if (collapseBtn) {
        routeCollapseTried = true
        if (/收合篩選/.test(collapseBtn.textContent || '')) {
          collapseBtn.click()
        }
      }
    }

    var codePanel = page.querySelector(':scope > .code-panel')
    if (codePanel) addAdvancedToggle(page, codePanel)

    // Keep the advanced toggle label in sync if Vue re-rendered the page.
    var toggle = page.querySelector(':scope > .bc-adv-bar .bc-adv-toggle')
    if (toggle) {
      var open = page.dataset.bcShowCode === '1'
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false')
      var arrow = toggle.querySelector('.bc-adv-arrow')
      if (arrow) arrow.textContent = open ? '▴' : '▾'
    }
  }

  function schedule() {
    if (scheduled) return
    scheduled = true
    if (window.requestAnimationFrame) {
      window.requestAnimationFrame(function () {
        window.setTimeout(enhance, 0)
      })
    } else {
      window.setTimeout(enhance, 16)
    }
  }

  // Capture-phase fallback in case Vue patches a legacy href back right before
  // a tap, plus mobile accordion interactions on the combos page.
  document.addEventListener(
    'click',
    function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      var target = e.target
      var a = target && target.closest ? target.closest('a[href]') : null
      if (!a) return
      var href = a.getAttribute('href') || ''
      var unitMatch = href.match(/\/unit\.html\?id=(\d+)/)
      if (unitMatch) {
        e.preventDefault()
        e.stopPropagation()
        location.href = '/cat/?id=' + unitMatch[1]
        return
      }
      var enemyMatch = href.match(/\/enemy\.html\?([^#]*)/)
      if (enemyMatch) {
        e.preventDefault()
        e.stopPropagation()
        var hash = ''
        var hashAt = href.indexOf('#')
        if (hashAt >= 0) hash = href.slice(hashAt)
        location.href = '/enemy/?' + enemyMatch[1] + hash
        return
      }
      var comboPage = a.closest ? a.closest('.combos-page') : null
      if (comboPage && isMobile()) {
        if (a.classList.contains('combo-nav-item') && href.charAt(0) === '#') {
          e.preventDefault()
          e.stopPropagation()
          var id = href.slice(1)
          if (comboState.query) {
            comboState.query = ''
            var input = comboPage.querySelector('.bc-combo-search')
            if (input) input.value = ''
            applyComboFilters(comboPage)
          }
          openComboSection(comboPage, id, true)
          return
        }
        var title = a.closest('.combo-title')
        if (title && title.id) {
          e.preventDefault()
          e.stopPropagation()
          if (comboState.query) {
            comboState.query = ''
            var input2 = comboPage.querySelector('.bc-combo-search')
            if (input2) input2.value = ''
            applyComboFilters(comboPage)
          }
          var next = comboState.openId === title.id ? null : title.id
          setComboOpen(comboPage, next)
          comboState.lastHash = next || null
          try {
            history.replaceState(
              history.state,
              '',
              next ? '#' + next : location.pathname + location.search
            )
          } catch (err) {}
        }
      }
    },
    true
  )

  document.addEventListener(
    'compositionstart',
    function (e) {
      var t = e.target
      if (!t || !t.closest || !t.closest('.ls-modal input')) return
      t.dataset.bcImeComposing = '1'
      delete t.dataset.bcImeBypassed
    },
    true
  )
  document.addEventListener(
    'compositionend',
    function (e) {
      var t = e.target
      if (!t || !t.closest || !t.closest('.ls-modal input')) return
      if (e.__bcSyntheticCompositionEnd) return
      delete t.dataset.bcImeComposing
      delete t.dataset.bcImeBypassed
    },
    true
  )
  document.addEventListener(
    'pointerdown',
    function (e) {
      if (!homeSearchState.open) return
      var target = e.target
      var hero =
        target && target.closest ? target.closest('.hero-search.bc-home-search') : null
      if (!hero) {
        homeSearchState.open = false
        renderHomeSearchResults()
      }
    },
    true
  )
  document.addEventListener(
    'error',
    function (e) {
      var img = e.target
      if (img && img.tagName === 'IMG') {
        markBrokenCardImage(img)
        markEnemyIcon(img)
      }
    },
    true
  )
  document.addEventListener(
    'load',
    function (e) {
      var img = e.target
      if (img && img.tagName === 'IMG') {
        markBrokenCardImage(img)
        markEnemyIcon(img)
      }
    },
    true
  )

  // Lazy-load the small pinyin dictionary only when a search page is used.
  document.addEventListener(
    'focusin',
    function (e) {
      var target = e.target
      if (target && target.closest && target.closest('.ls-modal')) enhanceLiveSearchInput()
      var homeInput =
        target && target.closest ? target.closest('.hero-search.bc-home-search input') : null
      if (homeInput) {
        homeSearchState.open = true
        if (homeInput.value && homeInput.value.trim()) {
          ensureHomeSearchStarted()
          renderHomeSearchResults()
        }
      }
      if (!pinyinState.enabled || pinyinState.data || pinyinState.loading) return
      if (!isSearchInput(target) && !homeInput) return
      loadPinyinData()
    },
    true
  )
  document.addEventListener(
    'keydown',
    function (e) {
      var t = e.target
      if (e.key === 'Escape' && t && t.closest && t.closest('.hero-search.bc-home-search')) {
        homeSearchState.open = false
        renderHomeSearchResults()
        return
      }
      if (e.key !== 'Enter') return
      if (!t || !t.matches || !t.matches('.ls-modal input')) return
      e.preventDefault()
      if (isMobile() && t.blur) t.blur()
    },
    true
  )
  document.addEventListener(
    'input',
    function (e) {
      var t = e.target
      if (t && t.closest && t.closest('.hero-search.bc-home-search input')) {
        handleHomeSearchInput(t)
        return
      }
      if (t && t.closest && t.closest('.ls-modal input')) {
        if (e.isComposing || t.dataset.bcImeComposing === '1') {
          bypassLiveSearchComposition(t)
        } else {
          delete t.dataset.bcImeBypassed
        }
      }
      if (!pinyinState.enabled || pinyinState.data || pinyinState.loading) return
      if (!isSearchInput(t)) return
      loadPinyinData()
    },
    true
  )

  window.addEventListener('popstate', schedule)
  window.addEventListener('hashchange', schedule)
  window.addEventListener('resize', function () {
    centeredNavEl = null
    schedule()
  })
  document.addEventListener('DOMContentLoaded', schedule)

  var startObserver = function () {
    var root = document.body || document.documentElement
    if (!root || typeof MutationObserver === 'undefined') return
    new MutationObserver(schedule).observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['href'],
    })
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startObserver)
  } else {
    startObserver()
  }
  schedule()
})()