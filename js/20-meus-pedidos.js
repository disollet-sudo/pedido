/* =============================================
   Di Solle — 20. MEUS PEDIDOS
   Painel > "Meus pedidos": tela de carregamento e depois a lista dos
   pedidos enviados (PDFs da pasta Pedidos no Drive), com representante,
   cliente e data. Representante vê os seus; gestor, a equipe; admin, todos.
   Carregar DEPOIS do 19-login.js.
   Depende de: 19-login.js (window.Sessao.get / .api / .sair)
   ============================================= */
(function () {
  'use strict';

  var dadosAtuais = [];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  // ---------- estilos ----------
  function injetarEstilos() {
    if (document.getElementById('mp-style')) return;
    var st = document.createElement('style');
    st.id = 'mp-style';
    st.textContent =
      '#mp-overlay{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:100000;display:flex;align-items:flex-end;justify-content:center;font-family:Arial,sans-serif}' +
      '#mp-box{background:#fff;width:100%;max-width:640px;max-height:92vh;border-radius:16px 16px 0 0;display:flex;flex-direction:column;overflow:hidden}' +
      '@media(min-width:600px){#mp-overlay{align-items:center}#mp-box{border-radius:16px}}' +
      '.mp-head{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid #e5e5e5;font-weight:bold;font-size:17px;color:#0f6e56}' +
      '.mp-x{border:none;background:none;font-size:26px;line-height:1;cursor:pointer;color:#666;padding:2px 8px}' +
      '.mp-body{overflow-y:auto;padding:12px 16px 20px;-webkit-overflow-scrolling:touch}' +
      '.mp-busca{width:100%;padding:10px;margin-bottom:8px;border:1px solid #ccc;border-radius:8px;font-size:15px;box-sizing:border-box}' +
      '.mp-load{text-align:center;padding:44px 10px;color:#555;font-size:15px}' +
      '.mp-spin{width:44px;height:44px;margin:0 auto 14px;border:4px solid #E1F5EE;border-top-color:#1D9E75;border-radius:50%;animation:mpspin .8s linear infinite}' +
      '@keyframes mpspin{to{transform:rotate(360deg)}}' +
      '.mp-sum{font-size:13px;color:#555;margin:2px 0 10px}' +
      '.mp-item{border:1px solid #e1e1e1;border-radius:10px;padding:11px 12px;margin-bottom:9px;background:#fafafa}' +
      '.mp-cli{font-weight:bold;font-size:15px;color:#222;margin-bottom:3px}' +
      '.mp-rep{font-size:13px;color:#666}' +
      '.mp-row{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:8px}' +
      '.mp-data{font-size:13px;color:#0f6e56;font-weight:bold}' +
      '.mp-ok{display:inline-block;margin-left:6px;font-size:11px;background:#E1F5EE;color:#0f6e56;border-radius:20px;padding:1px 8px}' +
      '.mp-pdf{background:#1D9E75;color:#fff;text-decoration:none;font-weight:bold;font-size:13px;padding:7px 14px;border-radius:8px;white-space:nowrap}' +
      '.mp-acoes{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}' +
      '.mp-repetir{background:#fff;color:#0f6e56;border:1px solid #1D9E75;font-weight:bold;font-size:13px;padding:6px 12px;border-radius:8px;white-space:nowrap;cursor:pointer;font-family:inherit}' +
      '.mp-repetir:disabled{opacity:.6;cursor:wait}' +
      '.mp-msg{font-size:12px;color:#b91c1c;margin-top:6px}' +
      '.mp-vazio,.mp-erro{text-align:center;padding:30px 10px;color:#555;font-size:15px}' +
      '.mp-erro button{margin-top:12px;background:#1D9E75;color:#fff;border:none;border-radius:8px;padding:9px 20px;font-size:14px;font-weight:bold;cursor:pointer}' +
      // filtros
      '.mp-filtros{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:8px}' +
      '@media(min-width:560px){.mp-filtros{grid-template-columns:repeat(3,minmax(0,1fr))}}' +
      '.mp-filtros label{font-size:11px;color:#666;display:flex;flex-direction:column;gap:3px}' +
      '.mp-filtros label[hidden]{display:none}' +
      '.mp-filtros select,.mp-filtros input{padding:8px;border:1px solid #ccc;border-radius:8px;font-size:14px;background:#fff;font-family:inherit;min-width:0;width:100%;box-sizing:border-box}' +
      '.mp-filtros .mp-ativo{border-color:#1D9E75;background:#f4fbf8}' +
      '.mp-mais{background:none;border:0;color:#0f6e56;font-size:13px;font-weight:bold;cursor:pointer;padding:0;font-family:inherit}' +
      '.mp-barra{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 0 8px;flex-wrap:wrap}' +
      '.mp-limpar{background:none;border:0;color:#c0392b;font-size:13px;cursor:pointer;text-decoration:underline;padding:0;font-family:inherit}' +
      '.mp-tot{display:flex;gap:8px;flex-wrap:wrap;margin:2px 0 10px}' +
      '.mp-chip{background:#f1f5f3;border-radius:20px;padding:4px 10px;font-size:12px;color:#444}' +
      '.mp-chip b{color:#0f6e56}' +
      '.mp-valor{font-size:14px;font-weight:bold;color:#222;white-space:nowrap}' +
      '.mp-aguarda{display:inline-block;margin-left:6px;font-size:11px;background:#fff4e5;color:#8a5a00;border-radius:20px;padding:1px 8px}' +
      '.mp-cab{display:flex;justify-content:space-between;gap:8px;align-items:baseline}';
    document.head.appendChild(st);
  }

  // ---------- modal ----------
  function fechar() {
    var o = document.getElementById('mp-overlay');
    if (o) o.remove();
  }

  function abrirModal() {
    fechar();
    injetarEstilos();
    var o = document.createElement('div');
    o.id = 'mp-overlay';
    o.innerHTML =
      '<div id="mp-box">' +
        '<div class="mp-head"><span>📦 Meus pedidos</span><button class="mp-x" id="mp-fechar" aria-label="Fechar">×</button></div>' +
        '<div class="mp-body" id="mp-body"></div>' +
      '</div>';
    o.addEventListener('click', function (e) { if (e.target === o) fechar(); });
    document.body.appendChild(o);
    document.getElementById('mp-fechar').onclick = fechar;
  }

  function corpo(html) {
    var b = document.getElementById('mp-body');
    if (b) b.innerHTML = html;
  }

  function mostrarCarregando() {
    corpo('<div class="mp-load"><div class="mp-spin"></div>Carregando seus pedidos...</div>');
  }

  function mostrarErro(msg, expirou) {
    corpo('<div class="mp-erro">' + (expirou ? 'Sua sessão expirou.' : 'Não consegui carregar os pedidos.') +
          '<br><small>' + esc(msg) + '</small><br>' +
          '<button id="mp-retry">' + (expirou ? 'Entrar de novo' : 'Tentar de novo') + '</button></div>');
    var r = document.getElementById('mp-retry');
    if (r) r.onclick = function () {
      if (expirou && window.Sessao) { window.Sessao.sair(); } else { carregar(); }
    };
  }

  // ---------- lista ----------
  function itensHtml(lista) {
    if (!lista.length) return '<div class="mp-vazio">Nenhum pedido encontrado.</div>';
    return lista.map(function (p, i) {
      return '<div class="mp-item" data-i="' + i + '">' +
               '<div class="mp-cab"><div class="mp-cli">' + esc(p.cliente) + '</div>' +
                 (p.valor != null ? '<span class="mp-valor">' + esc(brl(p.valor)) + '</span>' : '') + '</div>' +
               '<div class="mp-rep">Representante: ' + esc(p.rep) + '</div>' +
               '<div class="mp-row">' +
                 '<span class="mp-data">' + esc(p.data) + (p.hora ? ' às ' + esc(p.hora) : '') +
                   (p.ok ? '<span class="mp-ok">✓ ok</span>' : '<span class="mp-aguarda">aguardando</span>') + '</span>' +
                 '<span class="mp-acoes">' +
                   '<button type="button" class="mp-repetir">🔁 Repetir pedido</button>' +
                   '<a class="mp-pdf" href="' + esc(p.url) + '" target="_blank" rel="noopener">Abrir PDF</a>' +
                 '</span>' +
               '</div>' +
               '<div class="mp-msg" hidden></div>' +
             '</div>';
    }).join('');
  }

  // ---------- filtros ----------
  var MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  var filtros = { q: '', mes: '', rep: '', sit: '', de: '', ate: '', ordem: 'recentes', mais: false };  // fica guardado enquanto a página estiver aberta

  function brl(v) { return (v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }

  // "25/11/2026" -> "2026-11-25"
  function isoData(p) {
    var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(p.data || '');
    return m ? m[3] + '-' + m[2] + '-' + m[1] : '';
  }

  function opcoesMes(lista) {
    var vistos = {};
    lista.forEach(function (p) { var d = isoData(p); if (d) vistos[d.substr(0, 7)] = true; });
    return Object.keys(vistos).sort().reverse().map(function (k) {
      return { v: k, t: MESES[parseInt(k.substr(5, 2), 10) - 1] + '/' + k.substr(0, 4) };
    });
  }

  function aplicarFiltros(lista) {
    var q = norm(filtros.q.trim());
    var f = lista.filter(function (p) {
      var d = isoData(p);
      if (q && norm(p.cliente + ' ' + p.rep + ' ' + p.codigo).indexOf(q) < 0) return false;
      if (filtros.mes && d.substr(0, 7) !== filtros.mes) return false;
      if (filtros.rep && p.codigo !== filtros.rep) return false;
      if (filtros.sit === 'ok' && !p.ok) return false;
      if (filtros.sit === 'aguardando' && p.ok) return false;
      if (filtros.sit === 'semvalor' && p.valor != null) return false;
      if (filtros.de && d < filtros.de) return false;
      if (filtros.ate && d > filtros.ate) return false;
      return true;
    });
    var ord = {
      recentes: function (a, b) { return (isoData(b).localeCompare(isoData(a))) || (b.ts - a.ts); },
      antigos: function (a, b) { return (isoData(a).localeCompare(isoData(b))) || (a.ts - b.ts); },
      maior: function (a, b) { return (b.valor || 0) - (a.valor || 0); },
      menor: function (a, b) { return (a.valor || 0) - (b.valor || 0); },
      cliente: function (a, b) { return String(a.cliente).localeCompare(String(b.cliente)); },
      rep: function (a, b) { return String(a.rep).localeCompare(String(b.rep)) || (b.ts - a.ts); }
    }[filtros.ordem] || null;
    if (ord) f.sort(ord);
    return f;
  }

  function filtrosAtivos() {
    return !!(filtros.q || filtros.mes || filtros.rep || filtros.sit || filtros.de || filtros.ate || filtros.ordem !== 'recentes');
  }

  function mostrarLista(lista) {
    dadosAtuais = lista;
    if (!lista.length) {
      corpo('<div class="mp-vazio">Você ainda não tem pedidos enviados.</div>');
      return;
    }
    var meses = opcoesMes(lista);
    if (filtros.mes && !meses.some(function (m) { return m.v === filtros.mes; })) filtros.mes = '';
    var reps = {};
    lista.forEach(function (p) { reps[p.codigo] = p.rep; });
    var codigos = Object.keys(reps).sort(function (a, b) { return String(reps[a]).localeCompare(String(reps[b])); });
    if (filtros.rep && !reps[filtros.rep]) filtros.rep = '';
    var temValor = lista.some(function (p) { return p.valor != null; });

    function sel(id, rotulo, opcoes, valor) {
      return '<label>' + rotulo + '<select id="' + id + '">' + opcoes.map(function (o) {
        return '<option value="' + esc(o.v) + '"' + (o.v === valor ? ' selected' : '') + '>' + esc(o.t) + '</option>';
      }).join('') + '</select></label>';
    }

    corpo(
      '<input class="mp-busca" id="mp-busca" placeholder="Buscar por cliente, representante ou código" autocomplete="off" value="' + esc(filtros.q) + '">' +
      '<div class="mp-filtros">' +
        sel('mp-f-mes', 'Mês', [{ v: '', t: 'Todos os meses' }].concat(meses), filtros.mes) +
        (codigos.length > 1 ? sel('mp-f-rep', 'Representante', [{ v: '', t: 'Todos' }].concat(codigos.map(function (c) { return { v: c, t: reps[c] + ' (' + c + ')' }; })), filtros.rep) : '') +
        sel('mp-f-sit', 'Situação', [
          { v: '', t: 'Todas' }, { v: 'ok', t: '✓ Importado (ok)' }, { v: 'aguardando', t: 'Aguardando importação' }
        ].concat(temValor ? [{ v: 'semvalor', t: 'Sem valor registrado' }] : []), filtros.sit) +
        sel('mp-f-ordem', 'Ordenar por', [
          { v: 'recentes', t: 'Mais recentes' }, { v: 'antigos', t: 'Mais antigos' }
        ].concat(temValor ? [{ v: 'maior', t: 'Maior valor' }, { v: 'menor', t: 'Menor valor' }] : [])
         .concat([{ v: 'cliente', t: 'Cliente (A–Z)' }])
         .concat(codigos.length > 1 ? [{ v: 'rep', t: 'Representante (A–Z)' }] : []), filtros.ordem) +
        '<label id="mp-l-de"' + (filtros.mais ? '' : ' hidden') + '>De<input type="date" id="mp-f-de" value="' + esc(filtros.de) + '"></label>' +
        '<label id="mp-l-ate"' + (filtros.mais ? '' : ' hidden') + '>Até<input type="date" id="mp-f-ate" value="' + esc(filtros.ate) + '"></label>' +
      '</div>' +
      '<div class="mp-barra"><button type="button" class="mp-mais" id="mp-mais">' + (filtros.mais ? '− Menos filtros' : '＋ Filtrar por período') + '</button>' +
        '<button type="button" class="mp-limpar" id="mp-limpar" hidden>Limpar filtros</button></div>' +
      '<div class="mp-tot" id="mp-sum"></div><div id="mp-itens"></div>'
    );

    function marcarAtivos() {
      [['mp-f-mes', filtros.mes], ['mp-f-rep', filtros.rep], ['mp-f-sit', filtros.sit], ['mp-f-de', filtros.de], ['mp-f-ate', filtros.ate],
       ['mp-f-ordem', filtros.ordem !== 'recentes']].forEach(function (x) {
        var el = document.getElementById(x[0]);
        if (el) el.classList.toggle('mp-ativo', !!x[1]);
      });
      document.getElementById('mp-limpar').hidden = !filtrosAtivos();
    }

    function desenhar() {
      var f = aplicarFiltros(dadosAtuais);
      var total = 0, comValor = 0, ok = 0;
      f.forEach(function (p) { if (p.valor != null) { total += p.valor; comValor++; } if (p.ok) ok++; });
      var chips = '<span class="mp-chip"><b>' + f.length + '</b> ' + (f.length === 1 ? 'pedido' : 'pedidos') + '</span>';
      if (temValor && comValor) chips += '<span class="mp-chip">Total <b>' + esc(brl(total)) + '</b>' + (comValor < f.length ? ' (' + comValor + ' de ' + f.length + ' com valor)' : '') + '</span>';
      if (f.length) chips += '<span class="mp-chip">✓ <b>' + ok + '</b> importados · <b>' + (f.length - ok) + '</b> aguardando</span>';
      document.getElementById('mp-sum').innerHTML = chips;
      var box = document.getElementById('mp-itens');
      box.innerHTML = f.length ? itensHtml(f) : '<div class="mp-vazio">Nenhum pedido com esses filtros.</div>';
      box.querySelectorAll('.mp-item').forEach(function (d) {
        var p = f[+d.getAttribute('data-i')];
        d.querySelector('.mp-repetir').onclick = function () { repetir(p, this, d.querySelector('.mp-msg')); };
      });
      marcarAtivos();
    }

    document.getElementById('mp-busca').oninput = function () { filtros.q = this.value; desenhar(); };
    [['mp-f-mes', 'mes'], ['mp-f-rep', 'rep'], ['mp-f-sit', 'sit'], ['mp-f-ordem', 'ordem'], ['mp-f-de', 'de'], ['mp-f-ate', 'ate']].forEach(function (x) {
      var el = document.getElementById(x[0]);
      if (el) el.onchange = function () {
        filtros[x[1]] = this.value;
        if (x[1] === 'mes' && this.value) {                 // mês escolhido: zera o período
          filtros.de = filtros.ate = '';
          document.getElementById('mp-f-de').value = document.getElementById('mp-f-ate').value = '';
        } else if ((x[1] === 'de' || x[1] === 'ate') && this.value && filtros.mes) {   // período escolhido: zera o mês
          filtros.mes = '';
          document.getElementById('mp-f-mes').value = '';
        }
        desenhar();
      };
    });
    document.getElementById('mp-mais').onclick = function () {
      filtros.mais = !filtros.mais;
      document.getElementById('mp-l-de').hidden = document.getElementById('mp-l-ate').hidden = !filtros.mais;
      this.textContent = filtros.mais ? '− Menos filtros' : '＋ Filtrar por período';
    };
    document.getElementById('mp-limpar').onclick = function () {
      var mais = filtros.mais;
      filtros = { q: '', mes: '', rep: '', sit: '', de: '', ate: '', ordem: 'recentes', mais: mais };
      mostrarLista(dadosAtuais);
    };
    desenhar();
  }

  // ---------- repetir pedido ----------
  // Busca os itens do pedido no Apps Script e entrega para o 19-login.js
  // (window.repetirPedido), que monta o carrinho e abre a escolha do cliente.
  function idDoArquivo(p) {
    if (p.id) return p.id;
    var m = /\/d\/([A-Za-z0-9_-]+)/.exec(p.url || '') || /[?&]id=([A-Za-z0-9_-]+)/.exec(p.url || '');
    return m ? m[1] : '';
  }

  function repetir(p, btn, msg) {
    var S = window.Sessao, sess = S && S.get && S.get(), api = S && S.api && S.api();
    msg.hidden = true;
    if (!sess) { msg.textContent = 'Faça login novamente.'; msg.hidden = false; return; }
    if (!window.repetirPedido) { msg.textContent = 'Recurso indisponível. Atualize a página.'; msg.hidden = false; return; }
    var txt = btn.textContent;
    btn.disabled = true; btn.textContent = 'Buscando itens...';
    fetch(api, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ acao: 'itens_pedido', token: sess.token, fileId: idDoArquivo(p) })
    })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res || res.status !== 'success') throw new Error((res && res.message) || 'Resposta inválida do servidor.');
        window.repetirPedido({ itens: res.itens, codigo: res.codigo || p.codigo, razao: res.razao || p.cliente, cnpj: res.cnpj || '' });
      })
      .catch(function (e) {
        msg.textContent = (e && e.message) || 'Não foi possível buscar os itens deste pedido.';
        msg.hidden = false;
      })
      .then(function () { btn.disabled = false; btn.textContent = txt; });
  }

  // ---------- busca no Apps Script ----------
  function carregar() {
    mostrarCarregando();
    var S = window.Sessao;
    var sess = S && S.get && S.get();
    var api = S && S.api && S.api();

    if (!sess) { mostrarErro('Faça login novamente.', true); return; }
    if (!api) { mostrarErro('URL do Apps Script não encontrada.'); return; }

    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 40000);

    fetch(api, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ acao: 'listar_pedidos', token: sess.token }),
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        clearTimeout(timer);
        if (!res || res.status !== 'success') {
          var e = new Error((res && res.message) || 'Resposta inválida do servidor.');
          e.expirou = !!(res && res.expirou);
          throw e;
        }
        mostrarLista(res.pedidos || []);
      })
      .catch(function (e) {
        clearTimeout(timer);
        var msg = e && e.name === 'AbortError' ? 'Demorou demais para responder.' : (e && e.message) || String(e);
        mostrarErro(msg, !!(e && e.expirou));
      });
  }

  window.abrirMeusPedidos = function () {
    abrirModal();
    carregar();
  };
})();
