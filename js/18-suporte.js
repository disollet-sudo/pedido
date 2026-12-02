/* js/18-suporte.js
 * Suporte remoto, sem botão na tela.
 * - Presença: todo app aberto se anuncia em suporte/meta/<sid> (nome, perfil, código,
 *   aparelho) e renova a cada 15 s. A página suporte.html lista quem está online.
 * - Ao clicar em "Ver e controlar" no suporte.html, o painel grava suporte/cmd/<sid>/ver.
 *   Só então o app começa a transmitir a tela (rrweb) e mostra o aviso
 *   "Suporte conectado" para o usuário. Quando o suporte sai, a transmissão para.
 * - Só o app é transmitido (estrutura da página), não o aparelho. Senhas não são enviadas.
 * Transporte: Firebase Realtime Database por REST + EventSource (sem SDK dentro do app).
 * As regras do banco continuam as mesmas: o app escreve em meta/<sid> e ev/<sid> e lê cmd/<sid>.
 */
(function () {
  'use strict';

  // ===== CONFIGURAR =====
  var DB_URL = 'https://disolle-suporte-default-rtdb.firebaseio.com';
  // ======================

  var RRWEB = 'https://cdn.jsdelivr.net/npm/rrweb@1.1.3/dist/rrweb.min.js';
  var BATIDA_MS = 15000;      // renova a presença
  var CONSULTA_MS = 5000;     // procura pedido do suporte (enquanto não transmite)
  var SEM_SUPORTE_MS = 35000; // sem sinal do painel por esse tempo = suporte saiu

  var S = {
    sid: null, transmitindo: false, stop: null, es: null, buf: [], novo: true, env: false,
    visto: {}, tm: [], verEm: null, verMudouEm: 0, verVelho: null
  };
  var ui = {};

  var CSS = [
    '.dsp-ui{font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;box-sizing:border-box}',
    '.dsp-aviso{position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:2147483000;display:flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;background:#0f766e;color:#fff;font-weight:600;font-size:13px;box-shadow:0 2px 10px rgba(0,0,0,.25);pointer-events:none;white-space:nowrap}',
    '.dsp-aviso i{width:8px;height:8px;border-radius:50%;background:#7CFFB2;animation:dsp-p 1.2s ease-in-out infinite}',
    '@keyframes dsp-p{50%{opacity:.3}}',
    '.dsp-ptr{position:fixed;left:0;top:0;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;border:3px solid #e11d74;background:rgba(225,29,116,.18);z-index:2147483002;pointer-events:none;display:none}',
    '.dsp-anel{position:fixed;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;border:4px solid #e11d74;z-index:2147483002;pointer-events:none;animation:dsp-a 1.6s ease-out forwards}',
    '@keyframes dsp-a{from{transform:scale(.6);opacity:1}to{transform:scale(3.2);opacity:0}}',
    '@media (prefers-reduced-motion:reduce){.dsp-anel,.dsp-aviso i{animation:none}}'
  ].join('\n');

  // ---------- utilidades ----------
  function rid() {
    var a = new Uint8Array(12); crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  function http(m, p, b, keep) {
    return fetch(DB_URL + '/suporte/' + p + '.json', {
      method: m, keepalive: !!keep, body: b === undefined ? undefined : JSON.stringify(b)
    }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r; });
  }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
  function carregarRrweb() {
    return new Promise(function (ok, erro) {
      if (window.rrweb && window.rrweb.record) return ok();
      var s = document.createElement('script');
      s.src = RRWEB; s.onload = ok; s.onerror = function () { erro(new Error('rrweb')); };
      document.head.appendChild(s);
    });
  }

  // Um identificador por aba (sobrevive ao recarregar a página)
  function idDaAba() {
    var sid = null;
    try { sid = sessionStorage.getItem('dsp_sid'); } catch (e) {}
    if (!sid || sid.length < 16) {
      sid = rid();
      try { sessionStorage.setItem('dsp_sid', sid); } catch (e) {}
    }
    return sid;
  }

  // Quem está usando o app (vem do login, 19-login.js)
  function quem() {
    var s = null;
    try { s = window.Sessao && window.Sessao.get && window.Sessao.get(); } catch (e) {}
    var u = s && s.usuario;
    var repre = '';
    try { repre = (typeof CODIGO_REPRE !== 'undefined' && CODIGO_REPRE) || ''; } catch (e) {}
    return {
      nome: u ? (u.nome || u.usuario || '') : '',
      usuario: u ? String(u.usuario || '') : '',
      perfil: u ? (u.perfil || '') : '',
      codigo: u ? (u.codigoRepre || repre || '') : repre,
      logado: !!u
    };
  }

  function aparelho() {
    var ua = navigator.userAgent || '';
    if (/iPhone|Android.+Mobile|Mobile/i.test(ua)) return 'celular';
    if (/iPad|Tablet|Android/i.test(ua)) return 'tablet';
    return 'computador';
  }

  // ---------- presença ----------
  function batida() {
    if (!S.sid) return;
    var q = quem();
    http('PATCH', 'meta/' + S.sid, {
      nome: q.nome, usuario: q.usuario, perfil: q.perfil, codigo: q.codigo, logado: q.logado,
      aparelho: aparelho(), tela: innerWidth + 'x' + innerHeight, ua: navigator.userAgent.slice(0, 120),
      transmitindo: S.transmitindo, controle: true, vistoEm: { '.sv': 'timestamp' }
    }).catch(function () {});
  }

  function sair() {
    if (!S.sid) return;
    http('DELETE', 'meta/' + S.sid, undefined, true).catch(function () {});
    if (S.transmitindo) http('DELETE', 'ev/' + S.sid, undefined, true).catch(function () {});
  }

  // ---------- pedido do suporte ----------
  // Enquanto não transmite, consulta cmd/<sid>/ver de tempos em tempos (requisição curta,
  // sem conexão aberta). Ao transmitir, usa EventSource para os comandos chegarem na hora.
  function consultar() {
    if (!S.sid || S.transmitindo) return;
    fetch(DB_URL + '/suporte/cmd/' + S.sid + '/ver.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (v) {
        if (!v || S.transmitindo) return;
        if (JSON.stringify(v) === S.verVelho) return; // pedido antigo que já expirou (painel fechado sem encerrar)
        notarVer(v); iniciar();
      })
      .catch(function () {});
  }

  function notarVer(v) {
    var marca = JSON.stringify(v);
    if (marca !== S.verEm) { S.verEm = marca; S.verMudouEm = Date.now(); }
  }

  // O painel renova cmd/<sid>/ver a cada 10 s; se parar de renovar, o suporte saiu.
  function vigiar() {
    if (!S.transmitindo) return;
    if (Date.now() - S.verMudouEm > SEM_SUPORTE_MS) { S.verVelho = S.verEm; parar(); }
  }

  // ---------- transmissão ----------
  function iniciar() {
    if (S.transmitindo) return;
    S.transmitindo = true; S.novo = true; S.buf = []; S.visto = {};
    if (!S.verMudouEm) S.verMudouEm = Date.now();
    carregarRrweb().then(function () {
      if (!S.transmitindo) return;
      S.stop = rrweb.record({
        emit: emitir,
        checkoutEveryNms: 600000,
        maskInputOptions: { password: true },
        sampling: { mousemove: false, scroll: 150, input: 'last' }
      });
      S.tmT = [setInterval(enviar, 300), setInterval(vigiar, 5000)];
      mostrarAviso(true);
      escutar();
      batida();
    }).catch(function () { S.transmitindo = false; });
  }

  function parar() {
    if (!S.transmitindo) return;
    S.transmitindo = false;
    try { if (S.stop) S.stop(); } catch (e) {}
    S.stop = null;
    (S.tmT || []).forEach(clearInterval); S.tmT = [];
    if (S.es) { S.es.close(); S.es = null; }
    S.buf = []; S.env = false; S.verEm = null; S.verMudouEm = 0;
    http('DELETE', 'ev/' + S.sid).catch(function () {});
    mostrarAviso(false);
    if (ui.ptr) ui.ptr.style.display = 'none';
    batida();
  }

  function mostrarAviso(on) {
    if (on && !ui.aviso) {
      ui.aviso = el('div', 'dsp-ui dsp-aviso', '<i></i>Suporte conectado');
      document.body.appendChild(ui.aviso);
    } else if (!on && ui.aviso) {
      ui.aviso.remove(); ui.aviso = null;
    }
  }

  function emitir(ev, checkout) {
    if (checkout && ev.type === 4) { S.buf = []; S.novo = true; } // novo ponto de partida: descarta o que ficou para trás
    S.buf.push(ev);
  }

  // Comprime o lote (gzip nativo do navegador): o catálogo grande fica ~10x menor e chega bem mais rápido
  function comprimir(txt) {
    if (!window.CompressionStream) return Promise.resolve({ e: txt });
    var cs = new CompressionStream('gzip'), w = cs.writable.getWriter();
    w.write(new TextEncoder().encode(txt)); w.close();
    return new Response(cs.readable).arrayBuffer().then(function (buf) {
      var b = new Uint8Array(buf), s = '', n = 0x8000;
      for (var i = 0; i < b.length; i += n) s += String.fromCharCode.apply(null, b.subarray(i, i + n));
      return { e: btoa(s), z: 1 };
    });
  }

  function enviar() {
    if (S.env || !S.buf.length || !S.sid || !S.transmitindo) return;
    S.env = true;
    var lote = S.buf; S.buf = [];
    var apagar = S.novo; S.novo = false;
    var passo = apagar ? http('DELETE', 'ev/' + S.sid) : Promise.resolve();
    passo.then(function () { return comprimir(JSON.stringify(lote)); })
      .then(function (p) { return http('POST', 'ev/' + S.sid, p); })
      .catch(function () {
        // Falhou: devolve o lote para a fila (antes ele era descartado quando trazia a
        // tela completa, e o painel congelava sem mostrar mais nada, nem os pop-ups).
        if (S.novo) return; // já veio uma tela completa mais nova; este lote não serve mais
        S.buf = lote.concat(S.buf);
        if (apagar) S.novo = true;
      })
      .then(function () { S.env = false; });
  }

  // ---------- comandos do suporte ----------
  function escutar() {
    if (S.es) S.es.close();
    var es = new EventSource(DB_URL + '/suporte/cmd/' + S.sid + '.json'); S.es = es;
    function ler(m) {
      var d; try { d = JSON.parse(m.data); } catch (e) { return; }
      if (d) tratar(d.path, d.data);
    }
    es.addEventListener('put', ler); es.addEventListener('patch', ler);
  }

  function tratar(path, data) {
    if (path === '/') { // estado inicial ou reconexão
      if (!data || !data.ver) { parar(); return; }
      notarVer(data.ver);
      if (data.acoes) Object.keys(data.acoes).forEach(function (k) { S.visto[k] = 1; });
      return;
    }
    var p = path.split('/').filter(Boolean);
    if (p[0] === 'ver') { if (data) notarVer(data); else parar(); return; }
    if (p[0] === 'ptr') return apontar(data);
    if (p[0] === 'acoes') {
      if (p.length === 1) { if (data) Object.keys(data).forEach(function (k) { executar(k, data[k]); }); }
      else executar(p[1], data);
    }
  }

  function executar(id, a) { if (!a || S.visto[id]) return; S.visto[id] = 1; acao(a); }

  function apontar(d) {
    if (!d || d.x < 0) { ui.ptr.style.display = 'none'; return; }
    ui.ptr.style.display = 'block'; ui.ptr.style.left = d.x + 'px'; ui.ptr.style.top = d.y + 'px';
  }

  function anel(x, y) {
    var a = el('div', 'dsp-ui dsp-anel'); a.style.left = x + 'px'; a.style.top = y + 'px';
    document.body.appendChild(a); setTimeout(function () { a.remove(); }, 1700);
  }

  function acao(a) {
    if (a.tipo === 'anel') return anel(a.x, a.y);
    if (a.tipo === 'resync') return resync();
    if (a.tipo === 'clique') return clicar(a.x, a.y);
    if (a.tipo === 'rolar') return rolar(a.x, a.y, a.dx || 0, a.dy || 0);
    if (a.tipo === 'tecla') return digitar(a.k);
  }

  // Manda uma foto nova e completa da tela (só quando o suporte pede, em "Atualizar tela").
  // Não é mais chamado depois de cada clique: a tela completa do catálogo é pesada e, no
  // celular, atrasava o painel e escondia os pop-ups recém-abertos.
  var ultimoRs = 0;
  function resync() {
    var t = Date.now();
    if (!S.transmitindo || t - ultimoRs < 1500) return;
    ultimoRs = t;
    try { rrweb.record.takeFullSnapshot(true); } catch (e) {}
  }

  function elEm(x, y) { var e = document.elementFromPoint(x, y); return e && !e.closest('.dsp-ui') ? e : null; }

  function clicar(x, y) {
    var e = elEm(x, y); if (!e) return;
    anel(x, y);
    try { if (e.focus) e.focus({ preventScroll: true }); } catch (er) {}
    if (e.tagName === 'SELECT' || e.tagName === 'OPTION') return; // lista: o suporte escolhe pelo campo de texto
    e.click();
  }

  function rolavel(e) {
    while (e && e !== document.body && e !== document.documentElement) {
      var o = getComputedStyle(e).overflowY;
      if ((o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight) return e;
      e = e.parentElement;
    }
    return null;
  }

  function rolar(x, y, dx, dy) {
    var c = rolavel(elEm(x, y));
    if (c) c.scrollBy(dx, dy); else window.scrollBy(dx, dy);
  }

  function digitar(k) {
    var e = document.activeElement;
    if (!e || typeof k !== 'string' || !k) return;
    if (e.tagName === 'SELECT') { // lista: escolhe a opção que começa com o texto digitado (ex.: "RS", "28")
      var agora = Date.now();
      S.tb = ((S.tbT && agora - S.tbT < 1500) ? S.tb : '') + k; S.tbT = agora;
      var q = S.tb.toLowerCase();
      for (var i = 0; i < e.options.length; i++) {
        if (e.options[i].text.toLowerCase().indexOf(q) === 0 || e.options[i].value.toLowerCase() === q) {
          e.selectedIndex = i; e.dispatchEvent(new Event('change', { bubbles: true })); break;
        }
      }
      return;
    }
    if (!/^(INPUT|TEXTAREA)$/.test(e.tagName)) return;
    if (k === 'Enter') { // Enter: envia o formulário do campo, como no teclado
      e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      if (e.form && e.form.requestSubmit) e.form.requestSubmit();
      return;
    }
    var v = e.value, nv = k === 'Backspace' ? v.slice(0, -1) : v + k;
    var proto = e.tagName === 'INPUT' ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(e, nv);
    e.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // ---------- início ----------
  function montar() {
    var st = el('style'); st.textContent = CSS; document.head.appendChild(st);
    ui.ptr = el('div', 'dsp-ui dsp-ptr');
    document.body.appendChild(ui.ptr);
    try { sessionStorage.removeItem('dsp_nome'); sessionStorage.removeItem('dsp_perm'); } catch (e) {} // restos da versão com botão
    S.sid = idDaAba();
    batida();
    consultar();
    S.tm.push(setInterval(batida, BATIDA_MS), setInterval(consultar, CONSULTA_MS));
    window.addEventListener('pagehide', sair);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') { batida(); consultar(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
})();
