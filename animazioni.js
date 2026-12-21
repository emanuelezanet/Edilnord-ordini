/* Animazioni Ufficiali Emanuele (v1, 17/12/2026) per le app Magazzino e Inventario.
   Solo movimento: non cambia colori, caratteri, dati o salvataggi.
   Due curve: molla per quello che tocchi, morbida per quello che entra o scorre.
   Si spengono da sole se il telefono ha "Riduci movimento". */
(function () {
  'use strict';
  if (window.__animazioniEmanuele) return;
  window.__animazioniEmanuele = true;

  var MOLLA = 'cubic-bezier(.3,1.4,.5,1)';
  var MORBIDA = 'cubic-bezier(.2,.9,.3,1)';
  var riduci = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var pronto = false;   // niente animazioni durante il primo caricamento dei dati

  function spento() { return riduci.matches || !document.body || !document.body.animate; }

  function anima(el, fotogrammi, durata, curva, ritardo) {
    if (spento() || !el || !el.animate) return null;
    try {
      return el.animate(fotogrammi, { duration: durata, easing: curva, delay: ritardo || 0, fill: 'backwards' });
    } catch (e) { return null; }
  }

  function visibile(el) {
    if (!el || el.nodeType !== 1) return false;
    if (/^(SCRIPT|STYLE|LINK|TEMPLATE|INPUT|DATALIST|OPTION|BR)$/.test(el.tagName)) return false;
    var r = el.getBoundingClientRect();
    return r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  }

  /* 1. Le schede salgono una dopo l'altra (16 px, 0,05 s di distanza, max 0,25 s) */
  function entraInFila(elenco, durata) {
    var n = 0;
    for (var i = 0; i < elenco.length && n < 12; i++) {
      var el = elenco[i];
      if (!visibile(el)) continue;
      anima(el, [{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
            durata || 500, MORBIDA, Math.min(n, 5) * 50);
      n++;
    }
  }
  function apriPannello(p) {
    var figli = [];
    // scendo nei contenitori che fanno solo da impaginazione (un solo figlio grande)
    while (p.children.length === 1 && p.firstElementChild.children.length > 1) p = p.firstElementChild;
    Array.prototype.forEach.call(p.children, function (c) {
      if (/layout|col|griglia|grid/i.test(c.className || '') && c.children.length > 1) {
        figli = figli.concat(Array.prototype.slice.call(c.children)); return;
      }
      // dentro gli elenchi animo le righe, non il contenitore intero
      if (c.children.length > 1 && /list|elenco|righe|riep|tiles/i.test(c.className || '')) {
        figli = figli.concat(Array.prototype.slice.call(c.children));
      } else figli.push(c);
    });
    entraInFila(figli, 500);
  }

  /* 2. Tocco: il tasto si schiaccia e torna con la molla (risposta subito, entro 0,1 s) */
  var SEL_TOCCO = 'button, [role=button], .chip, .tab, .qty-btn, .prep-btn, .result-row, a[href], label.chip';
  document.addEventListener('pointerdown', function (e) {
    if (spento() || (e.button !== undefined && e.button !== 0)) return;
    var b = e.target.closest && e.target.closest(SEL_TOCCO);
    if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true') return;
    var r = b.getBoundingClientRect();
    var grande = r.width > 260 || r.height > 90;           // righe e schede: appena appena
    var icona = r.width <= 56 && r.height <= 56;            // icone piccole: 82%
    var s = grande ? 0.98 : icona ? 0.82 : 0.92;
    try {
      b.animate([{ transform: 'scale(' + s + ')', composite: 'add' }, { transform: 'scale(1)', composite: 'add' }],
                { duration: 300, easing: MOLLA });
    } catch (err) {
      anima(b, [{ transform: 'scale(' + s + ')' }, { transform: 'scale(1)' }], 300, MOLLA);
    }
    if (b.type === 'checkbox' || b.classList.contains('qty-btn')) { try { navigator.vibrate && navigator.vibrate(12); } catch (x) {} }
  }, { passive: true, capture: true });

  /* 3. Avvisi (toast) che salgono dal basso con la molla */
  function eAvviso(el) {
    var id = el.id || '', c = typeof el.className === 'string' ? el.className : '';
    return /toast|avviso|feedback|undo|annulla/i.test(id + ' ' + c);
  }
  function mostraAvviso(el) {
    if (!visibile(el)) return;
    anima(el, [{ transform: 'translateY(24px) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], 350, MOLLA);
  }


  /* 3b. Annulla per 5 secondi (regola 3 delle Animazioni Ufficiali).
     conAnnulla(testo, annulla, esegui):
     - annulla(): rimette com'era (obbligatorio);
     - esegui(): se c'è, è il salvataggio vero, fatto DOPO i 5 secondi (o subito se
       l'app va in secondo piano o se parte un altro Annulla). Se non c'è, la cosa è già salvata
       e annulla() la rimette a posto. */
  var inSospeso = null, timerAnnulla = null;
  function barra() {
    var b = document.getElementById('annullaBar');
    if (b) return b;
    b = document.createElement('div');
    b.id = 'annullaBar'; b.className = 'undo-bar hidden'; b.setAttribute('role', 'status');
    b.innerHTML = '<span></span><button type="button">Annulla</button>';
    document.body.appendChild(b);
    return b;
  }
  function chiudi(esegui) {
    clearTimeout(timerAnnulla);
    var p = inSospeso; inSospeso = null;
    var b = document.getElementById('annullaBar');
    if (b) b.classList.add('hidden');
    if (p && esegui && p.esegui) { try { p.esegui(); } catch (e) { console.error(e); } }
  }
  window.conAnnulla = function (testo, annulla, esegui) {
    chiudi(true);                       // un Annulla alla volta: il precedente diventa definitivo
    var b = barra();
    b.querySelector('span').textContent = '✓ ' + testo;
    inSospeso = { annulla: annulla, esegui: esegui };
    b.querySelector('button').onclick = function () {
      var p = inSospeso; inSospeso = null;
      clearTimeout(timerAnnulla);
      b.classList.add('hidden');
      if (p && p.annulla) { try { p.annulla(); } catch (e) { console.error(e); } }
    };
    b.classList.remove('hidden');
    timerAnnulla = setTimeout(function () { chiudi(true); }, 5000);
  };
  document.addEventListener('visibilitychange', function () { if (document.hidden) chiudi(true); });
  window.addEventListener('pagehide', function () { chiudi(true); });

  /* 4. Numeri che cambiano: contano fino al valore nuovo e fanno un piccolo pugno */
  var SEL_NUMERI = '.badge, .chip-count, .riep-tiles b, .riep-tiles strong, .inv-num, [data-conta]';
  function contaNumero(el, da, a) {
    if (spento()) return;
    var t0 = performance.now();
    el.__contando = true;
    function passo(t) {
      var k = Math.min(1, (t - t0) / 650);
      el.textContent = String(Math.round(da + (a - da) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(passo); else el.__contando = false;
    }
    requestAnimationFrame(passo);
    anima(el, [{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], 500, MOLLA);
  }

  /* 7. Icona della barra in basso: quella scelta sale con la molla */
  function attivaTab(t) {
    anima(t, [{ transform: 'translateY(0) scale(.82)' }, { transform: 'translateY(0) scale(1)' }], 300, MOLLA);
  }

  /* Osservo i cambi della pagina: pannelli che si aprono, righe nuove, avvisi, numeri */
  var nuoveRighe = [];
  var programmato = false;
  function svuotaRighe() {
    programmato = false;
    var lista = nuoveRighe; nuoveRighe = [];
    if (lista.length && lista.length <= 12) entraInFila(lista, 450);
  }
  var osservatore = new MutationObserver(function (cambi) {
    if (!pronto) return;
    cambi.forEach(function (m) {
      var el = m.target;
      if (m.type === 'attributes') {
        if (el.nodeType !== 1) return;
        var prima = m.oldValue || '';
        var ora = el.getAttribute(m.attributeName) || '';
        var eraNascosto = /\b(hidden|inv-hidden)\b/.test(prima) || /display:\s*none/.test(prima) || m.attributeName === 'hidden' && prima !== null && !el.hidden;
        var oraVisibile = !/\b(hidden|inv-hidden)\b/.test(ora) && !/display:\s*none/.test(ora) && !el.hidden;
        if (el.classList.contains('tab-panel') && /\bactive\b/.test(ora) && !/\bactive\b/.test(prima)) {
          apriPannello(el);
        } else if ((el.classList.contains('tab') || el.classList.contains('qa-tab')) && /\bactive\b/.test(ora) && !/\bactive\b/.test(prima)) {
          attivaTab(el);
        } else if (eraNascosto && oraVisibile) {
          if (eAvviso(el)) mostraAvviso(el);
          else entraInFila([el], 400);
        } else if (eAvviso(el) && m.attributeName === 'class' && oraVisibile && prima !== ora) {
          // stesso avviso mostrato di nuovo con un testo nuovo
        }
      } else if (m.type === 'childList') {
        // numeri
        if (el.nodeType === 1 && el.matches && el.matches(SEL_NUMERI) && !el.__contando) {
          var a = parseInt(el.textContent, 10), da = el.__ultimo;
          if (/^\s*\d+\s*$/.test(el.textContent) && typeof da === 'number' && da !== a && Math.abs(a - da) < 10000) {
            el.textContent = String(da); contaNumero(el, da, a);
          }
          if (!isNaN(a)) el.__ultimo = a;
          return;
        }
        if (eAvviso(el)) { mostraAvviso(el); return; }
        // righe nuove in un elenco già visibile (non quando si ridisegna tutto l'elenco)
        var aggiunti = Array.prototype.filter.call(m.addedNodes, function (n) { return n.nodeType === 1; });
        if (!aggiunti.length || aggiunti.length > 3 || m.removedNodes.length > 0) return;
        aggiunti.forEach(function (n) { if (!eAvviso(n)) nuoveRighe.push(n); });
        if (!programmato) { programmato = true; requestAnimationFrame(svuotaRighe); }
      }
    });
  });

  function ricordaNumeri() {
    document.querySelectorAll(SEL_NUMERI).forEach(function (el) {
      var a = parseInt(el.textContent, 10); if (!isNaN(a)) el.__ultimo = a;
    });
  }

  function avvia() {
    // regole CSS minime: curve per le transizioni già esistenti e rispetto di "Riduci movimento"
    var st = document.createElement('style');
    st.textContent =
      ':root{--molla:' + MOLLA + ';--morbida:' + MORBIDA + ';}' +
      '@media (prefers-reduced-motion: reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;}}';
    document.head.appendChild(st);
    osservatore.observe(document.body, {
      subtree: true, childList: true, attributes: true, attributeOldValue: true,
      attributeFilter: ['class', 'hidden', 'style']
    });
    var attivo = document.querySelector('.tab-panel.active') || document.querySelector('.inv-main');
    if (attivo) apriPannello(attivo);
    // i dati arrivano da Firebase nei primi istanti: da lì in poi anima solo i cambi veri
    setTimeout(function () { ricordaNumeri(); pronto = true; }, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia);
  else avvia();
})();
