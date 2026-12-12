/*!
 * DAINEDU 공통 AI 도우미 (chat.js)
 * guard.js가 모든 사이트에 자동으로 불러와요. 사이트마다 따로 넣을 필요가 없어요.
 *
 * - 사이트별 끄기: 가드 줄에 data-chat="off"
 * - 전체 끄기: 아래 CHAT.enabled = false  (또는 Worker 변수 CHAT_OFF=1)
 * - 일부 사이트에서만 켜기(시범 운영): CHAT.only = ['confusing_spanish', ...]
 * - 화면에서 보고 있는 내용 + 선택한 문장을 함께 보내서, 그 페이지에 맞춰 답해요.
 */
(function () {
  'use strict';

  var CHAT = {
    enabled: true,
    endpoint: 'https://dainedu-chat.buyeon-hwang.workers.dev',  // Cloudflare Worker 주소 (예: https://dainedu-chat.계정.workers.dev) — 비어 있으면 챗봇이 나타나지 않아요
    only: [],                // 비우면 전체 사이트, 저장소 이름을 넣으면 그 사이트에서만
    langOnly: true,          // true면 어학(언어) 사이트에서만 — 전체 사이트로 넓히려면 false
    off: ['site_main_control', 'spanish_verb', 'dainedu_budget', 'dainedu_fee', 'dainedu_cost', 'ceo_dainedu', 'my_site', 'publish_basic_grammar', 'japan_travel'],
    daily: 60                // 한 기기에서 하루에 보낼 수 있는 질문 수
  };

  if (window.__DAIN_CHAT__) return;
  window.__DAIN_CHAT__ = true;
  try { if (window.top !== window) return; } catch (e) { return; }

  var me = document.currentScript;
  var attr = function (k) { return me ? me.getAttribute(k) : null; };
  var BASE = (me && me.src) ? me.src.replace(/chat\.js.*$/, '') : 'https://yalli2.github.io/site_main_control/';
  var rawSite = attr('data-site') || decodeURIComponent(location.pathname.split('/')[1] || 'root');
  var SITE = String(rawSite).toLowerCase();
  var ENDPOINT = (attr('data-endpoint') || CHAT.endpoint || '').trim();

  if (!CHAT.enabled || !ENDPOINT || attr('data-chat') === 'off') return;
  if (CHAT.off.indexOf(SITE) >= 0) return;
  if (CHAT.only.length && CHAT.only.indexOf(SITE) < 0) return;
  try { var pc = JSON.parse(localStorage.getItem('smc:site:' + SITE) || 'null'); if (pc && pc.chat === false) return; } catch (e) {}

  /* ---------------- 언어 ---------------- */
  var NL = (navigator.language || 'ko').toLowerCase();
  /* 사이트별 챗봇 화면 언어 고정 (방문자 브라우저 언어와 관계없이) — 가드 줄의 data-chat-ui="es"로도 지정 가능 */
  var SITE_UI = { coreano_basico: 'es', coreano: 'es', hablemoscoreano: 'es' };
  var UI = attr('data-chat-ui') || SITE_UI[SITE] || (/^ko/.test(NL) ? 'ko' : /^es/.test(NL) ? 'es' : 'en');
  if (!/^(ko|es|en)$/.test(UI)) UI = 'en';
  var TX = {
    ko: { title: 'AI 도우미', sub: '이 페이지 내용으로 답해요', ph: '궁금한 것을 물어보세요…', send: '보내기', clear: '새 대화', close: '닫기',
      hello: '안녕하세요! 이 페이지를 공부하다가 궁금한 점을 물어보세요. 화면에서 문장을 **드래그해서 선택**하고 물어보면 그 부분을 설명해 줘요.',
      sel: '선택한 부분', thinking: '생각하는 중…', err: '연결이 잘 안 돼요. 잠시 후 다시 시도해 주세요.', limit: '오늘 질문을 모두 사용했어요. 내일 다시 만나요!',
      copy: '복사', copied: '복사했어요', note: 'AI 답변은 틀릴 수 있어요. 중요한 내용은 선생님께 확인하세요.',
      chips: { lang: ['이 페이지 핵심만 정리해 줘', '예문 3개 더 보여 줘', '이 내용으로 퀴즈 내 줘'], other: ['이 페이지 핵심만 정리해 줘', '쉬운 예시로 설명해 줘', '처음부터 뭘 하면 돼?'] } },
    en: { title: 'AI Helper', sub: 'Answers based on this page', ph: 'Ask anything…', send: 'Send', clear: 'New chat', close: 'Close',
      hello: 'Hi! Ask me anything about this page. **Select a sentence** on the page and ask — I will explain that part.',
      sel: 'Selected', thinking: 'Thinking…', err: 'Connection problem. Please try again in a moment.', limit: 'You have used today’s questions. See you tomorrow!',
      copy: 'Copy', copied: 'Copied', note: 'AI answers can be wrong. Check important points with your teacher.',
      chips: { lang: ['Summarize this page', 'Show me 3 more examples', 'Quiz me on this page'], other: ['Summarize this page', 'Explain with an easy example', 'Where should I start?'] } },
    es: { title: 'Asistente IA', sub: 'Responde según esta página', ph: 'Pregunta lo que quieras…', send: 'Enviar', clear: 'Nueva charla', close: 'Cerrar',
      hello: '¡Hola! Pregúntame lo que quieras sobre esta página. **Selecciona una frase** y pregunta: te explico esa parte.',
      sel: 'Seleccionado', thinking: 'Pensando…', err: 'Problema de conexión. Inténtalo de nuevo en un momento.', limit: 'Ya usaste las preguntas de hoy. ¡Hasta mañana!',
      copy: 'Copiar', copied: 'Copiado', note: 'La IA puede equivocarse. Consulta lo importante con tu profesor.',
      chips: { lang: ['Resume esta página', 'Dame 3 ejemplos más', 'Hazme un quiz de esta página'], other: ['Resume esta página', 'Explícalo con un ejemplo fácil', '¿Por dónde empiezo?'] } }
  };
  var T = TX[UI];

  /* 사이트 언어·분류 (speak.js·catalog.js와 같은 기준) */
  function guessLang(s) {
    if (/hsk|chinese|mandarin/.test(s)) return 'zh';
    if (/jlpt|^jap_|japanese|japan_/.test(s) && !/travel/.test(s)) return 'ja';
    if (/delf|french|francais/.test(s)) return 'fr';
    if (/toeic|english|^eng_|efe|makegethave/.test(s)) return 'en';
    if (/spanish|^spa_|^dele|^gdu|^aula|espanol|español|^1500_|^flex|^snult|^eco_a1|^metodo|^activas|^igcse|fayston|hoyeon|jiyu|^dis_|^mira_|^vivos_|bfhs|inventos|^kcis_spanish/.test(s)) return 'es';
    if (/russian/.test(s)) return 'ru'; if (/latin/.test(s)) return 'la'; if (/italian/.test(s)) return 'it';
    if (/arabic/.test(s)) return 'ar'; if (/catalan/.test(s)) return 'ca'; if (/portug|^por_/.test(s)) return 'pt';
    if (/coreano|hablemos/.test(s)) return 'ko';
    if (/^travel_(\w+)/.test(s)) return ({ portuguese: 'pt', french: 'fr', italian: 'it', czech: 'cs', russian: 'ru', thai: 'th', vietnamese: 'vi', chinese: 'zh', japanese: 'ja', german: 'de', turkish: 'tr', spanish: 'es' })[RegExp.$1] || null;
    return null;
  }
  function siteInfo() {
    var cat = '', name = '';
    try {
      var C = window.SMC_CATALOG || {};
      var k = Object.keys(C).filter(function (x) { return x.toLowerCase() === SITE; })[0];
      if (k) { name = C[k][0]; cat = C[k][1]; }
    } catch (e) {}
    var lang = attr('data-chat-lang') || attr('data-speak-lang') || (['es', 'en', 'zh', 'ja', 'fr'].indexOf(cat) >= 0 ? cat : guessLang(SITE));
    if (!lang && (!cat || cat === 'etc')) { // 이름으로 모르면 페이지 제목으로 한 번 더
      var tt = (document.title || '').toLowerCase(), TL = { es: /스페인어|spanish|español/, en: /영어|english/, zh: /중국어|chinese|中文|汉语/, ja: /일본어|japanese|日本語/, fr: /프랑스어|french|français/, ko: /coreano|korean/ };
      for (var k2 in TL) if (TL[k2].test(tt)) { lang = k2; break; }
    }
    if (!cat) cat = lang ? 'lang' : 'etc';
    return { cat: cat, lang: lang || '', name: name || document.title || SITE };
  }

  /* ---------------- 저장 ---------------- */
  var HKEY = 'dchat:h:' + SITE, DKEY = 'dchat:day';
  var ss = { get: function (k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (e) { return null; } },
             set: function (k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  function dayCount(add) {
    var d = new Date().toISOString().slice(0, 10), o = { d: d, n: 0 };
    try { var x = JSON.parse(localStorage.getItem(DKEY) || 'null'); if (x && x.d === d) o = x; } catch (e) {}
    if (add) { o.n++; try { localStorage.setItem(DKEY, JSON.stringify(o)); } catch (e) {} }
    return o.n;
  }
  var history = ss.get(HKEY) || [];

  /* ---------------- 화면 내용 읽기 ---------------- */
  var HOST;
  function visibleText(limit) {
    var root = document.querySelector('main') || document.body, out = [], len = 0;
    var vh = window.innerHeight, top = -vh * 0.3, bot = vh * 1.3;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentElement;
        if (!p || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|SVG|BUTTON|OPTION)$/i.test(p.tagName)) return NodeFilter.FILTER_REJECT;
        if (HOST && HOST.contains(p)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var n, lastP = null;
    while ((n = w.nextNode()) && len < limit) {
      var p = n.parentElement, r = p.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom < top || r.top > bot) continue;
      var t = n.nodeValue.replace(/\s+/g, ' ').trim();
      if (!t) continue;
      if (p !== lastP && /^(P|LI|H\d|TR|TD|TH|DIV|DT|DD|BLOCKQUOTE)$/i.test(p.tagName)) t = '\n' + t;
      out.push(t); len += t.length + 1; lastP = p;
    }
    var s = out.join(' ').replace(/ \n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (s.length < 300) s = (root.innerText || '').replace(/\n{3,}/g, '\n\n').trim();
    var h = document.querySelector('h1');
    var head = h && s.indexOf(h.innerText.trim()) < 0 ? '[제목] ' + h.innerText.trim() + '\n' : '';
    return (head + s).slice(0, limit);
  }
  var lastSel = '';
  document.addEventListener('selectionchange', function () {
    try {
      var s = window.getSelection(); if (!s || s.isCollapsed) return;
      var node = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
      if (HOST && node && HOST.contains(node)) return;
      var t = String(s).replace(/\s+/g, ' ').trim();
      if (t.length >= 2 && t.length <= 800) { lastSel = t; if (open) renderSel(); }
    } catch (e) {}
  });

  /* ---------------- 간단한 마크다운 ---------------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function md(s) {
    var lines = esc(s).split('\n'), html = '', list = '';
    var inline = function (x) { return x.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/(^|[\s(])\*(?!\s)([^*]+?)\*(?=[\s).,!?]|$)/g, '$1<i>$2</i>'); };
    var close = function () { if (list) { html += '</' + list + '>'; list = ''; } };
    lines.forEach(function (l) {
      var m;
      if ((m = l.match(/^\s*[-•*]\s+(.*)/))) { if (list !== 'ul') { close(); html += '<ul>'; list = 'ul'; } html += '<li>' + inline(m[1]) + '</li>'; }
      else if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { if (list !== 'ol') { close(); html += '<ol>'; list = 'ol'; } html += '<li>' + inline(m[1]) + '</li>'; }
      else if ((m = l.match(/^#{1,4}\s+(.*)/))) { close(); html += '<p class="h">' + inline(m[1]) + '</p>'; }
      else if (!l.trim()) { close(); }
      else { close(); html += '<p>' + inline(l) + '</p>'; }
    });
    close();
    return html;
  }

  /* ---------------- 화면 ---------------- */
  var CSS =
    ':host{all:initial}*{box-sizing:border-box}' +
    '.fab{position:fixed;right:18px;bottom:18px;z-index:2147482990;width:58px;height:58px;border-radius:50%;border:0;cursor:pointer;background:linear-gradient(145deg,#2f6bff,#7b4dff);color:#fff;box-shadow:0 10px 26px rgba(47,107,255,.38);display:flex;align-items:center;justify-content:center;transition:transform .2s}' +
    '.fab:hover{transform:scale(1.07)}.fab svg{width:28px;height:28px}.fab .ai{position:absolute;top:-3px;right:-3px;background:#ff8a00;color:#fff;font:800 10px/1 system-ui,sans-serif;padding:4px 5px;border-radius:9px;border:2px solid #fff}' +
    '.pn{position:fixed;right:18px;bottom:88px;z-index:2147482995;width:390px;max-width:calc(100vw - 24px);height:min(620px,calc(100vh - 110px));background:#fff;color:#1d2433;border-radius:20px;box-shadow:0 24px 70px rgba(20,24,40,.3);display:flex;flex-direction:column;overflow:hidden;font:14px/1.55 "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;opacity:0;transform:translateY(14px) scale(.98);pointer-events:none;transition:.22s cubic-bezier(.2,.8,.2,1)}' +
    '.pn.on{opacity:1;transform:none;pointer-events:auto}' +
    '@media (max-width:520px){.pn{right:0;bottom:0;width:100vw;max-width:100vw;height:100dvh;border-radius:0}.fab.hide{display:none}}' +
    '.hd{display:flex;align-items:center;gap:10px;padding:13px 14px;background:linear-gradient(145deg,#2f6bff,#7b4dff);color:#fff}' +
    '.hd .av{width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center;font-size:18px}' +
    '.hd .tt{flex:1;min-width:0}.hd b{display:block;font-size:15px}.hd small{display:block;opacity:.85;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.ib{border:0;background:rgba(255,255,255,.16);color:#fff;border-radius:9px;padding:6px 9px;font:700 12px inherit;cursor:pointer;font-family:inherit}.ib:hover{background:rgba(255,255,255,.3)}' +
    '.bd{flex:1;overflow-y:auto;padding:14px 12px;background:#f6f7fb;display:flex;flex-direction:column;gap:10px}' +
    '.m{max-width:88%;padding:9px 12px;border-radius:16px;word-break:break-word;white-space:normal}' +
    '.m p{margin:0 0 6px}.m p:last-child{margin:0}.m ul,.m ol{margin:4px 0 6px;padding-left:20px}.m li{margin:2px 0}.m code{background:#eef1f8;border-radius:5px;padding:1px 5px;font-size:12.5px}.m .h{font-weight:800}' +
    '.m.u{align-self:flex-end;background:#2f6bff;color:#fff;border-bottom-right-radius:5px}' +
    '.m.a{align-self:flex-start;background:#fff;border:1px solid #e6e9f2;border-bottom-left-radius:5px}' +
    '.m.e{align-self:center;background:#fff3f0;color:#b3261e;font-size:13px}' +
    '.m .q{display:block;font-size:12px;opacity:.85;border-left:3px solid rgba(255,255,255,.6);padding-left:7px;margin-bottom:5px}' +
    '.tools{display:flex;gap:6px;margin-top:6px}.tools button{border:0;background:#eef1f8;color:#4a5370;border-radius:7px;padding:3px 8px;font:600 11.5px inherit;cursor:pointer;font-family:inherit}' +
    '.dots{display:inline-flex;gap:4px}.dots i{width:7px;height:7px;border-radius:50%;background:#9aa3bd;animation:bl 1s infinite}.dots i:nth-child(2){animation-delay:.15s}.dots i:nth-child(3){animation-delay:.3s}@keyframes bl{0%,80%,100%{opacity:.3}40%{opacity:1}}' +
    '.chips{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 8px;background:#f6f7fb}.chips button{border:1px solid #d9def0;background:#fff;color:#2f4bb8;border-radius:999px;padding:6px 11px;font:600 12.5px inherit;cursor:pointer;font-family:inherit}.chips button:hover{background:#eef2ff}' +
    '.sel{display:none;align-items:center;gap:8px;margin:0 12px 8px;padding:7px 10px;background:#fff8e6;border:1px solid #ffe2a6;border-radius:10px;font-size:12.5px;color:#6b4e00}.sel.on{display:flex}.sel span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sel button{border:0;background:none;cursor:pointer;font-size:14px;color:#6b4e00}' +
    '.ft{border-top:1px solid #e6e9f2;padding:10px;background:#fff}' +
    '.row{display:flex;gap:8px;align-items:flex-end}textarea{flex:1;resize:none;border:1px solid #d9def0;border-radius:12px;padding:9px 11px;font:14px/1.45 inherit;font-family:inherit;max-height:120px;min-height:42px;outline:none;color:#1d2433;background:#fff}textarea:focus{border-color:#2f6bff;box-shadow:0 0 0 3px rgba(47,107,255,.15)}' +
    '.go{border:0;border-radius:12px;background:#2f6bff;color:#fff;font:800 13px inherit;font-family:inherit;padding:0 14px;height:42px;cursor:pointer}.go:disabled{opacity:.5;cursor:default}' +
    '.nt{font-size:10.5px;color:#8a92a8;margin-top:6px;text-align:center}';

  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/></svg>';

  var R, fab, pn, bd, ta, go, selBox, chipsBox, info, open = false, busy = false;

  function build() {
    // 자체 챗봇(Profe Búho·후안샘 봇·구동사 도우미 등)이 있는 사이트는 그 챗봇만 남겨요
    if (window.SV_CONFIG || window.DAIN_CHAT || window.BA_CONFIG || document.querySelector('.cb-fab, .chatfab, [data-own-chat]')) return;
    info = siteInfo();
    var isLang = !!info.lang || ['es', 'en', 'zh', 'ja', 'fr', 'lang'].indexOf(info.cat) >= 0;
    if (CHAT.langOnly && !isLang) return;
    HOST = document.createElement('div');
    HOST.id = 'dain-chat';
    document.body.appendChild(HOST);
    R = HOST.attachShadow ? HOST.attachShadow({ mode: 'open' }) : HOST;
    R.innerHTML = '<style>' + CSS + '</style>' +
      '<button class="fab" aria-label="' + T.title + '">' + ICON + '<span class="ai">AI</span></button>' +
      '<section class="pn" role="dialog" aria-label="' + T.title + '">' +
        '<div class="hd"><div class="av">🦉</div><div class="tt"><b>' + T.title + '</b><small>' + esc(info.name) + ' · ' + T.sub + '</small></div>' +
        '<button class="ib" data-a="clear">' + T.clear + '</button><button class="ib" data-a="close" aria-label="' + T.close + '">✕</button></div>' +
        '<div class="bd"></div>' +
        '<div class="chips"></div>' +
        '<div class="sel"><span></span><button data-a="unsel" aria-label="x">✕</button></div>' +
        '<div class="ft"><div class="row"><textarea rows="1" placeholder="' + T.ph + '"></textarea><button class="go">' + T.send + '</button></div><div class="nt">' + T.note + '</div></div>' +
      '</section>';
    fab = R.querySelector('.fab'); pn = R.querySelector('.pn'); bd = R.querySelector('.bd');
    ta = R.querySelector('textarea'); go = R.querySelector('.go'); selBox = R.querySelector('.sel'); chipsBox = R.querySelector('.chips');

    fab.addEventListener('click', function () { toggle(!open); });
    go.addEventListener('click', function () { send(ta.value); });
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(ta.value); }
      if (e.key === 'Escape') toggle(false);
    });
    ta.addEventListener('input', function () { ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; });
    R.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-a]') : null; if (!b) return;
      var a = b.getAttribute('data-a');
      if (a === 'close') toggle(false);
      else if (a === 'clear') { history = []; ss.set(HKEY, history); renderAll(); }
      else if (a === 'unsel') { lastSel = ''; renderSel(); }
      else if (a === 'chip') send(b.textContent);
      else if (a === 'copy') {
        var t = history[+b.getAttribute('data-i')]; if (!t) return;
        (navigator.clipboard ? navigator.clipboard.writeText(t.content) : Promise.reject()).then(function () { b.textContent = T.copied; }, function () {});
      }
    });
    renderAll();
    setTimeout(function () { if (document.querySelector('.cb-fab, .chatfab, [data-own-chat]') && HOST) HOST.remove(); }, 2500); // 늦게 뜨는 자체 챗봇 대비
  }

  function toggle(v) {
    open = v; pn.classList.toggle('on', v); fab.classList.toggle('hide', v);
    if (v) { renderSel(); setTimeout(function () { ta.focus(); bd.scrollTop = bd.scrollHeight; }, 60); }
  }
  function renderSel() {
    selBox.classList.toggle('on', !!lastSel);
    selBox.querySelector('span').textContent = lastSel ? '📌 ' + T.sel + ': “' + lastSel + '”' : '';
  }
  function bubble(m, i) {
    if (m.role === 'user') return '<div class="m u">' + (m.sel ? '<span class="q">“' + esc(m.sel.slice(0, 120)) + (m.sel.length > 120 ? '…' : '') + '”</span>' : '') + esc(m.content) + '</div>';
    return '<div class="m a">' + md(m.content) + (i != null ? '<div class="tools"><button data-a="copy" data-i="' + i + '">' + T.copy + '</button></div>' : '') + '</div>';
  }
  function renderAll() {
    var h = bubble({ role: 'assistant', content: T.hello });
    history.forEach(function (m, i) { h += bubble(m, m.role === 'assistant' ? i : null); });
    bd.innerHTML = h;
    var list = T.chips[(info.cat === 'lang' || ['es', 'en', 'zh', 'ja', 'fr'].indexOf(info.cat) >= 0 || info.lang) ? 'lang' : 'other'];
    chipsBox.innerHTML = history.length ? '' : list.map(function (c) { return '<button data-a="chip">' + esc(c) + '</button>'; }).join('');
    bd.scrollTop = bd.scrollHeight;
  }

  function send(text) {
    text = String(text || '').trim();
    if (!text || busy) return;
    if (dayCount() >= CHAT.daily) { bd.insertAdjacentHTML('beforeend', '<div class="m e">' + esc(T.limit) + '</div>'); bd.scrollTop = bd.scrollHeight; return; }
    var sel = lastSel; lastSel = ''; renderSel();
    history.push({ role: 'user', content: text, sel: sel || undefined });
    ss.set(HKEY, history);
    ta.value = ''; ta.style.height = 'auto';
    renderAll();
    bd.insertAdjacentHTML('beforeend', '<div class="m a" data-wait><span class="dots"><i></i><i></i><i></i></span> ' + T.thinking + '</div>');
    bd.scrollTop = bd.scrollHeight;
    busy = true; go.disabled = true;

    var msgs = history.map(function (m) {
      return { role: m.role, content: m.sel ? '[' + T.sel + ': "' + m.sel + '"]\n' + m.content : m.content };
    });
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        site: SITE, name: info.name, cat: info.cat, lang: info.lang, uiLang: UI,
        title: document.title, page: visibleText(4500), selection: sel, messages: msgs
      })
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        if (!x.ok && !x.j.reply) throw new Error('bad');
        if (x.ok) dayCount(true);
        if (x.ok) { history.push({ role: 'assistant', content: x.j.reply }); ss.set(HKEY, history); renderAll(); }
        else { history.pop(); ss.set(HKEY, history); renderAll(); bd.insertAdjacentHTML('beforeend', '<div class="m e">' + esc(x.j.reply) + '</div>'); }
      })
      .catch(function () {
        history.pop(); ss.set(HKEY, history); renderAll(); ta.value = text;
        bd.insertAdjacentHTML('beforeend', '<div class="m e">' + esc(T.err) + '</div>');
      })
      .then(function () { busy = false; go.disabled = false; bd.scrollTop = bd.scrollHeight; });
  }

  /* 사이트 이름·분류를 알기 위해 catalog.js를 먼저 읽어요(없어도 작동) */
  function ready(fn) { if (document.readyState === 'complete') fn(); else window.addEventListener('load', fn); } // 사이트 자체 챗봇이 먼저 그려진 뒤 판단
  function start() {
    if (window.SMC_CATALOG) return ready(build);
    var s = document.createElement('script');
    s.src = BASE + 'catalog.js?v=' + Math.floor(Date.now() / 3600000);
    s.onload = s.onerror = function () { ready(build); };
    (document.head || document.documentElement).appendChild(s);
  }
  start();
})();
