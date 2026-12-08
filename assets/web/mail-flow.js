/* "Send the booklet by e-mail" for a project calculator, as a self-contained module (2026-10-03).
   The Harbour calculator has the same flow baked in (scripts/edit-harbour-mail-send.mjs, with its
   extra apartment booklets); this is that flow without the apartment chooser, for the North
   Quarter and any later project:

     export -> "send by e-mail?" -> (once per PC: the shell's app-password card) -> one person or
     several, and for one a man or a woman -> names, customer addresses, extra addresses ->
     preview (subject, attachments, the editable letter, the signature card) -> send from
     info@maoz-group.com -> success, or a failure card with retry / set up again.
   Any cancel offers to save the booklet instead.

   The document talks to the shell by postMessage (maoz-mail-status / -setup / -send), the shell to
   main (electron/mail.cjs). Where there is no shell bridge (the browser edition) probe() says so and
   the caller simply saves the file as before. The letter HTML and the signature constants come from
   window.MAOZ_MAIL_TEMPLATE (harbour-mail-template.js); the letter text from opts.compose.

   window.MaozMailFlow.probe(cb)            -> cb(available)
   window.MaozMailFlow.run(opts)            -> Promise, resolves when the flow is over
     opts = { bytes: ArrayBuffer, fileName, label (what the booklet is, for the dialogs),
              compose({names, number, gender, lang, deck}) -> {subject, text},
              deck: false | 'north' | 'harbour', saveAs: function (book) }

   2026-12-08 (his ask, the North Quarter): the whole send in English, and the deck by choice - done the way
   the Harbour's flow does it (his pointer the same day: "look how it is there").
     opts.lang    'he' | 'en' - the page's language, which is the booklet's. The send follows it, as in the
                  Harbour: English = the letter (compose({lang:'en'})), the signature card and, to begin with,
                  the deck, all in English; the man / woman / several step is Hebrew's alone.
     opts.decks   [{ id, lang, name, bytes }] - the decks on offer (name = the attachment's file name, as
                  electron/mail.cjs gives it). With it a step before the preview asks which to attach, with the
                  Harbour's ticks: one or both - and, his ask for this flow, none (compose then gets deck:false
                  and says nothing of a deck). The preview's "change presentations" link comes back to it.
   Without those two the flow is what it was. saveAs gets the booklet ({bytes, fileName}).
   Plain ES5. */
(function () {
  'use strict';
  if (window.MaozMailFlow) return;

  var CSS = [
    '.mf-overlay{position:fixed;inset:0;z-index:100000;background:rgba(6,16,12,.75);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;opacity:0;visibility:hidden;transition:opacity .25s;direction:rtl}',
    '.mf-overlay.open{opacity:1;visibility:visible}',
    '.mf-card{background:linear-gradient(165deg,rgba(17,38,60,.18),rgba(10,24,40,.24));-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);border:1px solid rgba(216,180,106,.4);border-radius:20px;padding:26px 28px;max-width:520px;width:92vw;max-height:92vh;overflow:auto;text-align:right;box-shadow:0 40px 80px -20px rgba(0,0,0,.7);color:#e8eef2;font-family:"Heebo","Assistant",sans-serif}',
    '.mf-card.mf-wide{max-width:640px}',
    '.mf-card h3{font-family:"Cormorant Garamond","Frank Ruhl Libre",serif;font-style:italic;font-weight:600;font-size:22px;color:#f0e9d8;margin:0 0 10px}',
    '.mf-card p{font-size:14.5px;line-height:1.55;color:#cfd9e2;margin:0 0 14px}',
    '.mf-btns{display:flex;gap:12px;justify-content:center;margin-top:14px;flex-wrap:wrap}',
    '.mf-btn{font-family:"Heebo","Assistant",sans-serif;font-size:15px;font-weight:600;padding:9px 26px;border-radius:12px;cursor:pointer}',
    '.mf-yes{background:#d8b46a;color:#0b1d2e;border:1px solid #d8b46a}',
    '.mf-yes:disabled{opacity:.5;cursor:default}',
    '.mf-no{background:rgba(255,255,255,.06);color:#e8eef2;border:1px solid rgba(216,180,106,.45)}',
    '.mf-pills{display:flex;gap:10px;justify-content:center;margin:10px 0}',
    '.mf-opt{font-family:"Heebo","Assistant",sans-serif;font-size:15px;font-weight:600;color:#e7d3a6;background:rgba(255,255,255,.06);border:1px solid rgba(216,180,106,.35);border-radius:30px;padding:10px 18px;cursor:pointer}',
    '.mf-opt.on{background:#d8b46a;color:#0b1d2e;border-color:#d8b46a}',
    '.mf-hidden{display:none}',
    '.mf-sample{min-height:20px;text-align:center;font-size:14px;color:#e7d3a6}',
    '.mf-lbl{display:block;margin:10px 0 4px;font-size:13px;color:#e7d3a6}',
    '.mf-input{width:100%;box-sizing:border-box;padding:9px 12px;border-radius:10px;border:1px solid rgba(216,180,106,.5);background:rgba(255,255,255,.07);color:#fff;font:15px "Heebo","Assistant",sans-serif;outline:none}',
    '.mf-input:focus{border-color:#d8b46a}',
    '.mf-input[dir="ltr"]{text-align:left}',
    '.mf-err{min-height:18px;color:#e07b7b;font-size:13px;margin:8px 0 0}',
    '.mf-meta{font-size:13px;color:#cfd9e2;margin:0 0 6px}',
    '.mf-att{font-size:13px;color:#cfd9e2;margin:0 0 10px;line-height:1.6}',
    '.mf-body{width:100%;box-sizing:border-box;min-height:260px;padding:10px 12px;border-radius:10px;border:1px solid rgba(216,180,106,.5);background:rgba(255,255,255,.07);color:#fff;font:14px/1.55 "Heebo","Assistant",sans-serif;direction:rtl;text-align:right;resize:vertical;outline:none}',
    '.mf-body:focus{border-color:#d8b46a}',
    '.mf-body.mf-ltr{direction:ltr;text-align:left}',
    // the deck ticks: the Harbour's (.mail-decks / .mail-deck / .mail-tick in scripts/edit-harbour-mail-send.mjs)
    '.mf-decks{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin:14px 0 4px}',
    '.mf-deck{display:inline-flex;align-items:center;gap:10px;min-width:150px;padding:11px 16px;border-radius:12px;border:1px solid rgba(216,180,106,.45);background:rgba(255,255,255,.06);color:#e8eef2;font:600 15px "Heebo","Assistant",sans-serif;cursor:pointer;text-align:start}',
    '.mf-deck.on{border-color:#d8b46a;background:rgba(216,180,106,.16)}',
    '.mf-deck:focus-visible{outline:2px solid #d8b46a;outline-offset:2px}',
    '.mf-tick{flex:none;width:18px;height:18px;border-radius:5px;border:1.5px solid rgba(216,180,106,.7);display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box}',
    '.mf-deck.on .mf-tick{background:#d8b46a;border-color:#d8b46a}',
    '.mf-deck.on .mf-tick::after{content:"";width:5px;height:9px;border:solid #0b1d2e;border-width:0 2px 2px 0;transform:translateY(-1px) rotate(45deg)}',
    '.mf-deck-mb{font-weight:400;font-size:12px;color:rgba(207,217,226,.7)}',
    '.mf-sig{margin:2px 0 4px}',
    '.mf-sig img{display:block;width:260px;max-width:100%;height:auto;border-radius:6px;border:1px solid rgba(216,180,106,.35)}',
    '.mf-link{background:none;border:0;color:rgba(240,233,216,.6);font-size:13px;text-decoration:underline;cursor:pointer;font-family:"Heebo","Assistant",sans-serif;padding:0}',
    '#mfVeil{position:fixed;inset:0;z-index:100001;display:none;align-items:center;justify-content:center;background:rgba(6,16,12,.82);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#f0e9d8;font:600 18px "Heebo","Assistant",sans-serif;text-align:center;padding:20px;outline:none;direction:rtl}',
    '#mfVeil.open{display:flex}',
    '@media (max-width:600px){.mf-card{width:94vw;max-width:94vw;padding:20px 16px}}',
    // his report from the phone (2026-10-25): the card's 92vh did not count its 26px padding (content-box), so a
    // long card - the preview - was 92vh + 54px tall, more than the whole frame on a phone held sideways (388px in
    // 365px: its top and bottom were cut, and the send button sat under the bottom). Counted in, the card is never
    // taller than 92vh and scrolls inside. That can only go wrong under about 675px of height, so only there is it
    // counted in; a taller screen, the laptop's included, keeps the card exactly as it was.
    '@media (max-height:680px){.mf-card{box-sizing:border-box}}',
    // English runs left to right (2026-10-14): the dialogs' frame, headings, labels and buttons follow the
    // page; the letter itself is Hebrew and keeps its own right-to-left fields (subject, names, body carry
    // dir="rtl"), and every line of text takes the direction of its own first letter, so a Hebrew sentence
    // left in a dialog still reads right to left, aligned right
    'html[dir=ltr] .mf-overlay,html[dir=ltr] #mfVeil{direction:ltr}',
    'html[dir=ltr] .mf-card{text-align:left}',
    'html[dir=ltr] .mf-card h3,html[dir=ltr] .mf-card p,html[dir=ltr] .mf-card .mf-lbl{unicode-bidi:plaintext;text-align:start}',
    'html[dir=ltr] .mf-card .mf-sample{text-align:center}',
    'html.mini-cursor-on .mf-btn,html.mini-cursor-on .mf-opt,html.mini-cursor-on .mf-deck,html.mini-cursor-on .mf-link{cursor:pointer!important}'
  ].join('');
  function css() { if (!document.getElementById('mfCss')) { var s = document.createElement('style'); s.id = 'mfCss'; s.textContent = CSS; document.head.appendChild(s); } }

  /* ---- talking to the shell ---- */
  function relay(type, payload, onResult, onNoAck) {
    if (!(window.parent && window.parent !== window)) { onNoAck(); return; }
    var reqId = type + '-' + Math.random().toString(36).slice(2) + String(+new Date()), gotAck = false;
    var ackTimer = setTimeout(function () { if (!gotAck) { window.removeEventListener('message', onMsg); onNoAck(); } }, 500);
    function onMsg(ev) {
      var d = ev && ev.data;
      if (!d || d.reqId !== reqId) return;
      if (d.type === type + '-ack') { gotAck = true; clearTimeout(ackTimer); }
      else if (d.type === type + '-result') { window.removeEventListener('message', onMsg); clearTimeout(ackTimer); onResult(d); }
    }
    window.addEventListener('message', onMsg);
    var msg = { type: type, reqId: reqId };
    for (var k in payload) if (Object.prototype.hasOwnProperty.call(payload, k)) msg[k] = payload[k];
    window.parent.postMessage(msg, '*');
  }
  var avail = null, probed = false;
  function probe(cb) {
    if (probed) { cb(avail); return; }
    relay('maoz-mail-status', {}, function (d) { probed = true; avail = (d && d.ok && d.result) ? d.result : null; cb(avail); },
      function () { probed = true; avail = null; cb(null); });
  }
  // a long watchdog: a big mail on a slow line takes minutes, and a second send must never start
  function mailRelay(type, payload, ms) {
    return new Promise(function (res) {
      var done = false, t = setTimeout(function () { if (!done) { done = true; res({ ok: false, error: 'timeout' }); } }, ms || 600000);
      relay(type, { payload: payload }, function (d) { if (!done) { done = true; clearTimeout(t); res(d); } },
        function () { if (!done) { done = true; clearTimeout(t); res({ ok: false, error: 'no bridge' }); } });
    });
  }

  /* ---- the dialogs: one overlay, its card rebuilt per step ---- */
  function dialog(html, wire, wide) {
    css();
    return new Promise(function (resolve) {
      var ov = document.getElementById('mfOverlay');
      if (!ov) { ov = document.createElement('div'); ov.id = 'mfOverlay'; ov.className = 'mf-overlay'; document.body.appendChild(ov); }
      ov.innerHTML = '<div class="mf-card' + (wide ? ' mf-wide' : '') + '" role="dialog" aria-modal="true">' + html + '</div>';
      var card = ov.firstChild, closed = false;
      function close(v) { if (closed) return; closed = true; ov.classList.remove('open'); document.removeEventListener('keydown', onKey, true); ov.onclick = null; resolve(v); }
      function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(null); } }
      document.addEventListener('keydown', onKey, true);
      ov.onclick = function (e) { if (e.target === ov) close(null); };
      Array.prototype.forEach.call(card.querySelectorAll('[data-cancel]'), function (b) { b.addEventListener('click', function () { close(null); }); });
      wire(card, close);
      ov.classList.add('open');
      var f = card.querySelector('input,textarea'); if (f) setTimeout(function () { try { f.focus(); } catch (e) { /* gone */ } }, 80);
    });
  }
  function veil(text) {
    css();
    var v = document.getElementById('mfVeil');
    if (!v) { v = document.createElement('div'); v.id = 'mfVeil'; v.tabIndex = -1; v.addEventListener('keydown', function (e) { e.preventDefault(); }); document.body.appendChild(v); }
    if (text === null) { v.classList.remove('open'); return; }
    v.textContent = text; v.classList.add('open'); try { v.focus(); } catch (e) { /* gone */ }
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;'; }); }
  function ltr(s) { return '<span dir="ltr" style="unicode-bidi:isolate">' + esc(s) + '</span>'; }
  function mb(n) { return (n / 1048576).toFixed(1) + ' MB'; }
  function card(html, buttons) {
    return dialog(html + '<div class="mf-btns">' + buttons.map(function (b, i) { return '<button type="button" class="mf-btn ' + (i === 0 ? 'mf-yes' : 'mf-no') + '" data-i="' + i + '">' + b.label + '</button>'; }).join('') + '</div>',
      function (c, close) { Array.prototype.forEach.call(c.querySelectorAll('[data-i]'), function (b) { b.onclick = function () { close(buttons[+b.getAttribute('data-i')].value); }; }); });
  }

  function askSend(o) {
    return dialog('<h3>לשלוח את החוברת במייל?</h3><p>' + esc(o.label) + ' מוכנה. אפשר לשלוח אותה ללקוח ישירות מהתיבה ' + ltr('info@maoz-group.com') + ((o.deck || o.decks) ? ', יחד עם מצגת המשקיעים' : '') + '.</p>' +
      '<div class="mf-btns"><button type="button" class="mf-btn mf-yes" data-v="yes">כן, לשלוח במייל</button><button type="button" class="mf-btn mf-no" data-v="no">לא, רק לשמור</button></div>',
      function (c, close) { c.querySelector('[data-v="yes"]').onclick = function () { close('yes'); }; c.querySelector('[data-v="no"]').onclick = function () { close('no'); }; });
  }
  function askWho() {
    return dialog('<h3>למי מופנה המייל?</h3>' +
      '<div class="mf-pills"><button type="button" class="mf-opt" data-num="s">לשון יחיד</button><button type="button" class="mf-opt" data-num="p">לשון רבים</button></div>' +
      '<div class="mf-pills mf-hidden" id="mfGen"><button type="button" class="mf-opt" data-gen="m">זכר</button><button type="button" class="mf-opt" data-gen="f">נקבה</button></div>' +
      '<p class="mf-sample" id="mfSample"></p>' +
      '<div class="mf-btns"><button type="button" class="mf-btn mf-yes" id="mfWhoGo" disabled>המשך</button><button type="button" class="mf-btn mf-no" data-cancel>ביטול</button></div>',
      function (c, close) {
        var num = null, gen = null, go = c.querySelector('#mfWhoGo'), sample = c.querySelector('#mfSample');
        function paint() {
          Array.prototype.forEach.call(c.querySelectorAll('[data-num]'), function (b) { b.classList.toggle('on', b.getAttribute('data-num') === num); });
          Array.prototype.forEach.call(c.querySelectorAll('[data-gen]'), function (b) { b.classList.toggle('on', b.getAttribute('data-gen') === gen); });
          c.querySelector('#mfGen').classList.toggle('mf-hidden', num !== 's');
          var ready = num === 'p' || (num === 's' && !!gen);
          go.disabled = !ready;
          sample.textContent = ready ? ('הפתיחה תהיה: היי … ' + (num === 'p' ? 'היקרים' : (gen === 'f' ? 'היקרה' : 'היקר')) + ',') : '';
        }
        Array.prototype.forEach.call(c.querySelectorAll('[data-num]'), function (b) { b.onclick = function () { num = b.getAttribute('data-num'); if (num === 'p') gen = null; paint(); }; });
        Array.prototype.forEach.call(c.querySelectorAll('[data-gen]'), function (b) { b.onclick = function () { gen = b.getAttribute('data-gen'); paint(); }; });
        go.onclick = function () { if (!go.disabled) close({ number: num, gender: gen || 'm' }); };
        paint();
      });
  }
  // which investor decks go with the mail (2026-12-08): the Harbour's step - a tick per language, one or both -
  // and, his ask for this flow, none: with both ticks off the button says so and the mail goes without a deck.
  // picked = the ids ticked to begin with (at first the deck in the page's language). Resolves {ids} or null.
  function askDecks(decks, picked) {
    function tick(d) {
      var t = picked.indexOf(d.id) !== -1;
      return '<button type="button" class="mf-deck' + (t ? ' on' : '') + '" data-deck="' + esc(d.id) + '" aria-pressed="' + t + '"><span class="mf-tick"></span><span>' + (d.lang === 'en' ? 'English' : 'עברית') + '</span><span class="mf-deck-mb">' + ltr(mb(d.bytes)) + '</span></button>';
    }
    return dialog('<h3>באיזו שפה לצרף את מצגת המשקיעים?</h3><p>המצגת מצורפת למייל אוטומטית. אפשר לסמן אחת או את שתיהן. בלי סימון - המייל יישלח בלי מצגת.</p>' +
      '<div class="mf-decks">' + decks.map(tick).join('') + '</div>' +
      '<div class="mf-btns"><button type="button" class="mf-btn mf-yes" id="mfDeckGo">המשך</button><button type="button" class="mf-btn mf-no" data-cancel>ביטול</button></div>',
      function (c, close) {
        var go = c.querySelector('#mfDeckGo'), ticks = c.querySelectorAll('.mf-deck');
        function ids() { return Array.prototype.filter.call(ticks, function (b) { return b.classList.contains('on'); }).map(function (b) { return b.getAttribute('data-deck'); }); }
        function paint() { var t = ids().length ? 'המשך' : 'המשך בלי מצגת'; if (go.textContent !== t) go.textContent = t; }
        Array.prototype.forEach.call(ticks, function (b) { b.onclick = function () { var t = !b.classList.contains('on'); b.classList.toggle('on', t); b.setAttribute('aria-pressed', String(t)); paint(); }; });
        go.onclick = function () { close({ ids: ids() }); };
        paint();
      });
  }
  function parseAddrs(s) { return String(s || '').split(/[\s,;]+/).map(function (a) { return a.trim(); }).filter(Boolean); }
  var ADDR = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  function askRecipients(who, prev) {
    var plural = who.number === 'p', female = who.gender === 'f', en = !!who.en;
    return dialog('<h3>פרטי הנמענים</h3>' +
      (en ? '<label class="mf-lbl">השם באנגלית, כפי שיופיע בפתיחה</label><input class="mf-input" id="mfNames" dir="ltr" autocomplete="off" placeholder="John" value="' + esc(prev && prev.names || '') + '">'
        : '<label class="mf-lbl">' + (plural ? 'שמות הנמענים כפי שיופיעו בפתיחה' : 'שם הנמען כפי שיופיע בפתיחה') + '</label><input class="mf-input" id="mfNames" dir="rtl" autocomplete="off" placeholder="' + (plural ? 'יחיאל ורחל' : (female ? 'יהל' : 'יחיאל')) + '" value="' + esc(prev && prev.names || '') + '">') +
      '<label class="mf-lbl">' + (plural ? 'כתובות המייל של הלקוחות' : (female ? 'כתובת המייל של הלקוחה' : 'כתובת המייל של הלקוח')) + '</label><input class="mf-input" id="mfTo" dir="ltr" type="text" autocomplete="off" inputmode="email" placeholder="name@example.com" value="' + esc(prev && prev.to ? prev.to.join(', ') : '') + '">' +
      '<label class="mf-lbl">מיילים נוספים (עותק)</label><input class="mf-input" id="mfCc" dir="ltr" type="text" autocomplete="off" inputmode="email" placeholder="lawyer@example.com, partner@example.com" value="' + esc(prev && prev.cc ? prev.cc.join(', ') : '') + '">' +
      '<p class="mf-err" id="mfErr"></p>' +
      '<div class="mf-btns"><button type="button" class="mf-btn mf-yes" id="mfRecGo">המשך</button><button type="button" class="mf-btn mf-no" data-cancel>ביטול</button></div>',
      function (c, close) {
        var err = c.querySelector('#mfErr');
        function go() {
          var names = c.querySelector('#mfNames').value.replace(/\s+/g, ' ').replace(/[\s,.]+$/, '').trim();
          var to = parseAddrs(c.querySelector('#mfTo').value), cc = parseAddrs(c.querySelector('#mfCc').value);
          if (!names) { err.textContent = 'יש להזין שם'; return; }
          if (!to.length) { err.textContent = 'יש להזין כתובת מייל של הלקוח'; return; }
          var bad = to.concat(cc).filter(function (a) { return !ADDR.test(a); })[0];
          if (bad) { err.textContent = 'כתובת לא תקינה: ' + bad; return; }
          close({ names: names, to: to, cc: cc });
        }
        c.querySelector('#mfRecGo').onclick = go;
        Array.prototype.forEach.call(c.querySelectorAll('input'), function (i) { i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } }); });
      });
  }
  var DECK_MB = { harbour: 5331159, north: 3236146, 'north-en': 3305753 };
  // the decks that go with this send, as the main process wants them, and their weight
  function deckIds(ctx) { return ctx.opts.decks ? (ctx.decks || []) : (ctx.opts.deck ? [ctx.opts.deck] : []); }
  function deckBytes(ctx) { return deckIds(ctx).reduce(function (n, id) { return n + (DECK_MB[id] || 0); }, 0); }
  function askPreview(ctx, letter) {
    var en = ctx.lang === 'en', D = en ? 'ltr' : 'rtl';
    // a Hebrew file name keeps its own direction (inside a left-to-right span its ".pdf" jumped)
    function name(s) { return '<span dir="auto" style="unicode-bidi:isolate">' + esc(s) + '</span>'; }
    var att = [name(ctx.book.fileName) + ' · ' + ltr(mb(ctx.book.bytes.byteLength))];
    if (ctx.opts.decks) {
      var chosen = ctx.opts.decks.filter(function (d) { return (ctx.decks || []).indexOf(d.id) !== -1; });
      // the decks under the names the main process gives them (electron/mail.cjs DECKS), as the Harbour's preview does
      att.push((chosen.length ? chosen.map(function (d) { return name(d.name) + ' · ' + ltr(mb(d.bytes)) + ' <span>(מצורפת אוטומטית)</span>'; }).join('<br>') : '<span>ללא מצגת</span>') + ' &nbsp; <button type="button" class="mf-link" id="mfDecks">שינוי המצגות</button>');
    } else if (ctx.opts.deck) att.push('מצגת משקיעים (מצורפת אוטומטית)');
    return dialog('<h3>לפני השליחה</h3>' +
      '<p class="mf-meta">אל: ' + ltr(ctx.rec.to.join(', ')) + (ctx.rec.cc.length ? '<br>עותק: ' + ltr(ctx.rec.cc.join(', ')) : '') + '<br>מאת: ' + ltr('MAOZ GROUP <info@maoz-group.com>') + ' &nbsp; <button type="button" class="mf-link" id="mfEdit">עריכת הנמענים</button></p>' +
      '<label class="mf-lbl">נושא</label><input class="mf-input" id="mfSubject" dir="' + D + '" value="' + esc(letter.subject) + '">' +
      '<label class="mf-lbl">קבצים מצורפים</label><p class="mf-att">' + att.join('<br>') + '</p>' +
      '<label class="mf-lbl">תוכן המייל</label><textarea class="mf-body' + (en ? ' mf-ltr' : '') + '" id="mfBody" dir="' + D + '" rows="16"></textarea>' +
      '<label class="mf-lbl">החתימה שתצורף בסוף המייל</label><div class="mf-sig"><img src="../mail/' + (en ? 'signature-en.png' : 'signature.png') + '" alt="MAOZ GROUP"></div>' +
      '<p class="mf-err" id="mfErr"></p>' +
      '<div class="mf-btns"><button type="button" class="mf-btn mf-yes" id="mfSendGo">שליחה</button><button type="button" class="mf-btn mf-no" data-cancel>ביטול</button></div>',
      function (c, close) {
        c.querySelector('#mfBody').value = letter.text;   // value, never innerHTML: the page's translator must not touch the letter
        // what he has typed so far goes back with him, so a look at the recipients or the decks loses nothing
        function typed() { return { subject: c.querySelector('#mfSubject').value, text: c.querySelector('#mfBody').value }; }
        c.querySelector('#mfEdit').onclick = function () { close({ edit: true, typed: typed() }); };
        var dk = c.querySelector('#mfDecks'); if (dk) dk.onclick = function () { close({ decks: true, typed: typed() }); };
        c.querySelector('#mfSendGo').onclick = function () {
          var subject = c.querySelector('#mfSubject').value.trim(), text = c.querySelector('#mfBody').value;
          if (!subject) { c.querySelector('#mfErr').textContent = 'יש להזין נושא'; return; }
          if (!text.trim()) { c.querySelector('#mfErr').textContent = 'תוכן המייל ריק'; return; }
          close({ subject: subject, text: text });
        };
      }, true);
  }

  function ensureSetup() {
    if (avail && avail.configured) return Promise.resolve(true);
    return mailRelay('maoz-mail-setup', {}, 900000).then(function (d) { var ok = !!(d && d.ok && d.result && d.result.ok); if (ok && avail) avail.configured = true; return ok; });
  }
  function saveInstead(ctx) {
    return card('<h3>המייל לא נשלח</h3><p>לשמור את ' + esc(ctx.opts.label) + ' במחשב?</p>', [{ label: 'שמירה', value: 'save' }, { label: 'סגירה', value: null }])
      .then(function (v) { if (v === 'save') ctx.opts.saveAs(ctx.book); });
  }
  function send(ctx, letter) {
    var T = window.MAOZ_MAIL_TEMPLATE, en = ctx.lang === 'en', ids = deckIds(ctx);
    // the letter ends on "בברכה,"; the signature is the card (an inline image) in the HTML part and its text in the plain part
    var sig = T ? (en ? T.SIGNATURE_TEXT_EN : T.SIGNATURE_TEXT) : '';
    var text = String(letter.text).replace(/\s+$/, '') + (sig ? String.fromCharCode(10) + sig : '');
    return mailRelay('maoz-mail-send', {
      to: ctx.rec.to, cc: ctx.rec.cc, subject: letter.subject, text: text,
      html: T ? T.textToHtml(letter.text, en ? { signatureCid: T.SIGNATURE_CID, dir: 'ltr' } : { signatureCid: T.SIGNATURE_CID }) : undefined,
      attachments: [{ name: ctx.book.fileName, bytes: ctx.book.bytes }],
      deck: ctx.opts.decks ? (ids.length ? ids : false) : (ctx.opts.deck || false), signature: en ? 'en' : true
    }, 600000);
  }
  function doSend(ctx, letter) {
    var nDecks = deckIds(ctx).length;
    veil('שולח את המייל… (' + mb(ctx.book.bytes.byteLength + deckBytes(ctx)) + ')');
    return send(ctx, letter).then(function (d) {
      veil(null);
      var r = d && d.ok ? d.result : null;
      if (r && r.ok) {
        return card('<h3>המייל נשלח בהצלחה</h3><p>נשלח אל ' + ltr(ctx.rec.to.join(', ')) + (ctx.rec.cc.length ? ' (ועותק ל-' + ltr(ctx.rec.cc.join(', ')) + ')' : '') + ' עם ' + esc(ctx.opts.label) + (nDecks > 1 ? ' ומצגות המשקיעים' : nDecks ? ' ומצגת המשקיעים' : '') + ' · ' + mb(r.bytes || ctx.book.bytes.byteLength) + '.<br>עותק נשמר בתיקייה "נשלחו" של ' + ltr('info@maoz-group.com') + '.</p>',
          [{ label: 'סגירה', value: null }, { label: 'שמירת עותק של החוברת', value: 'save' }]).then(function (v) { if (v === 'save') ctx.opts.saveAs(ctx.book); });
      }
      var msg = (r && r.error) || (d && d.error === 'timeout' ? 'השליחה נמשכת יותר מדי זמן. בדקו את החיבור ונסו שוב.' : (d && d.error === 'origin' ? 'המסמך הזה לא רשאי לשלוח דואר.' : 'השליחה נכשלה.'));
      if (r && (r.needsSetup || /גוגל דחה|חסם כניסה/.test(msg))) {
        if (avail) avail.configured = false;
        return card('<h3>השליחה נכשלה</h3><p>' + esc(msg) + '</p>', [{ label: 'הגדרת הדואר מחדש', value: 'setup' }, { label: 'ביטול', value: null }]).then(function (v) {
          if (v !== 'setup') return saveInstead(ctx);
          return ensureSetup().then(function (ok) { return ok ? doSend(ctx, letter) : saveInstead(ctx); });
        });
      }
      return card('<h3>השליחה נכשלה</h3><p>' + esc(msg) + '</p>', [{ label: 'ניסיון נוסף', value: 'retry' }, { label: 'ביטול', value: null }])
        .then(function (v) { return v === 'retry' ? doSend(ctx, letter) : saveInstead(ctx); });
    });
  }

  function run(opts) {
    var ctx = { opts: opts, lang: opts.lang === 'en' ? 'en' : 'he', book: { bytes: opts.bytes, fileName: opts.fileName }, decks: null };
    function fromDecks() {   // the deck step, where decks are on offer, then the preview
      if (!opts.decks) return preview();
      var picked = ctx.decks || opts.decks.filter(function (d) { return d.lang === ctx.lang; }).map(function (d) { return d.id; });
      return askDecks(opts.decks, picked).then(function (d) {
        if (!d) return saveInstead(ctx);
        // the letter names the deck: with or without one it is written afresh, otherwise what he typed stays
        if (ctx.typed && !!(ctx.decks && ctx.decks.length) !== !!d.ids.length) ctx.typed = null;
        ctx.decks = d.ids;
        return preview();
      });
    }
    function recipients(prev, back) {
      return askRecipients(ctx.who, prev).then(function (rec) { if (!rec) return saveInstead(ctx); ctx.rec = rec; return back ? preview() : fromDecks(); });
    }
    function preview() {
      var letter = opts.compose({ names: ctx.rec.names, number: ctx.who.number, gender: ctx.who.gender, lang: ctx.lang, deck: deckIds(ctx).length > 0 });
      // a name changed in "edit recipients" is in the greeting, so only an untouched letter is carried over as typed
      if (ctx.typed && ctx.typedFor === ctx.rec.names) letter = { subject: ctx.typed.subject, text: ctx.typed.text };
      return askPreview(ctx, letter).then(function (p) {
        if (!p) return saveInstead(ctx);
        if (p.edit || p.decks) { ctx.typed = p.typed; ctx.typedFor = ctx.rec.names; }
        if (p.edit) return recipients(ctx.rec, true);
        if (p.decks) return fromDecks();
        return doSend(ctx, p);
      });
    }
    function who() {   // English has no man / woman / several (the Harbour's flow skips the step the same way)
      if (ctx.lang === 'en') { ctx.who = { number: 's', gender: 'm', en: true }; return recipients(null); }
      return askWho().then(function (w) { if (!w) return saveInstead(ctx); ctx.who = w; return recipients(null); });
    }
    return askSend(opts).then(function (v) {
      if (v !== 'yes') { opts.saveAs(ctx.book); return; }
      return ensureSetup().then(function (ok) { return ok ? who() : saveInstead(ctx); });
    }).then(null, function (err) { veil(null); try { console.error('mail flow failed', err); } catch (e) { /* no console */ } });
  }

  window.MaozMailFlow = { probe: probe, run: run };
})();
