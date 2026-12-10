/* =============================================
   Di Solle — 22. MEUS ORÇAMENTOS
   Painel > "Meus orçamentos": lista os orçamentos salvos na pasta
   "Orçamento" do Drive (arquivos ORC_CODIGO_ddMMyyyy_CLIENTE.pdf), com
   representante, cliente e data. Representante vê os seus; gestor, a
   equipe; admin, todos.
   O botão "Continuar editando" abre a lista antiga (14-orcamentos.js),
   com os orçamentos guardados neste aparelho para voltar ao carrinho.
   Carregar DEPOIS do 19-login.js.
   Depende de: 19-login.js (window.Sessao.get / .api / .sair),
               14-orcamentos.js (abrirModalOrcamentos, carregarOrcamentosLocal)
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
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }

  function qtdLocal() {
    try { return typeof carregarOrcamentosLocal === 'function' ? carregarOrcamentosLocal().length : 0; }
    catch (e) { return 0; }
  }

  // ---------- estilos ----------
  function injetarEstilos() {
    if (document.getElementById('mo-style')) return;
    var st = document.createElement('style');
    st.id = 'mo-style';
    st.textContent =
      '#mo-overlay{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:100000;display:flex;align-items:flex-end;justify-content:center;font-family:Arial,sans-serif}' +
      '#mo-box{background:#fff;width:100%;max-width:640px;max-height:92vh;border-radius:16px 16px 0 0;display:flex;flex-direction:column;overflow:hidden}' +
      '@media(min-width:600px){#mo-overlay{align-items:center}#mo-box{border-radius:16px}}' +
      '.mo-head{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid #e5e5e5;font-weight:bold;font-size:17px;color:#0f6e56}' +
      '.mo-x{border:none;background:none;font-size:26px;line-height:1;cursor:pointer;color:#666;padding:2px 8px}' +
      '.mo-body{overflow-y:auto;padding:12px 16px 20px;-webkit-overflow-scrolling:touch}' +
      '.mo-local{display:block;width:100%;margin-bottom:10px;background:#E1F5EE;color:#0f6e56;border:1px solid #1D9E75;border-radius:8px;padding:10px;font-size:14px;font-weight:bold;cursor:pointer}' +
      '.mo-busca{width:100%;padding:10px;margin-bottom:8px;border:1px solid #ccc;border-radius:8px;font-size:15px;box-sizing:border-box}' +
      '.mo-load{text-align:center;padding:44px 10px;color:#555;font-size:15px}' +
      '.mo-spin{width:44px;height:44px;margin:0 auto 14px;border:4px solid #E1F5EE;border-top-color:#1D9E75;border-radius:50%;animation:mospin .8s linear infinite}' +
      '@keyframes mospin{to{transform:rotate(360deg)}}' +
      '.mo-sum{font-size:13px;color:#555;margin:2px 0 10px}' +
      '.mo-item{border:1px solid #e1e1e1;border-radius:10px;padding:11px 12px;margin-bottom:9px;background:#fafafa}' +
      '.mo-cli{font-weight:bold;font-size:15px;color:#222;margin-bottom:3px}' +
      '.mo-rep{font-size:13px;color:#666}' +
      '.mo-row{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:8px}' +
      '.mo-data{font-size:13px;color:#0f6e56;font-weight:bold}' +
      '.mo-pdf{background:#fff;color:#0f6e56;border:1px solid #1D9E75;text-decoration:none;font-weight:bold;font-size:13px;padding:7px 12px;border-radius:8px;white-space:nowrap}' +
      '.mo-bts{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}' +
      '.mo-abrir{background:#1D9E75;color:#fff;border:0;font-weight:bold;font-size:13px;padding:8px 12px;border-radius:8px;cursor:pointer;white-space:nowrap;font-family:inherit}' +
      '.mo-abrir:disabled{opacity:.6;cursor:wait}' +
      '.mo-msg{margin-top:8px;font-size:12px;color:#c0392b;background:#fdecea;border-radius:6px;padding:6px 8px}' +
      '.mo-vazio,.mo-erro{text-align:center;padding:30px 10px;color:#555;font-size:15px}' +
      '.mo-erro button{margin-top:12px;background:#1D9E75;color:#fff;border:none;border-radius:8px;padding:9px 20px;font-size:14px;font-weight:bold;cursor:pointer}' +
      // filtros (iguais aos de Meus pedidos)
      '.mo-filtros{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:8px}' +
      '@media(min-width:560px){.mo-filtros{grid-template-columns:repeat(3,minmax(0,1fr))}}' +
      '.mo-filtros label{font-size:11px;color:#666;display:flex;flex-direction:column;gap:3px}' +
      '.mo-filtros label[hidden]{display:none}' +
      '.mo-filtros select,.mo-filtros input{padding:8px;border:1px solid #ccc;border-radius:8px;font-size:14px;background:#fff;font-family:inherit;min-width:0;width:100%;box-sizing:border-box}' +
      '.mo-filtros .mo-ativo{border-color:#1D9E75;background:#f4fbf8}' +
      '.mo-mais{background:none;border:0;color:#0f6e56;font-size:13px;font-weight:bold;cursor:pointer;padding:0;font-family:inherit}' +
      '.mo-barra{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 0 8px;flex-wrap:wrap}' +
      '.mo-limpar{background:none;border:0;color:#c0392b;font-size:13px;cursor:pointer;text-decoration:underline;padding:0;font-family:inherit}' +
      '.mo-tot{display:flex;gap:8px;flex-wrap:wrap;margin:2px 0 10px}' +
      '.mo-chip{background:#f1f5f3;border-radius:20px;padding:4px 10px;font-size:12px;color:#444}' +
      '.mo-chip b{color:#0f6e56}';
    document.head.appendChild(st);
  }

  // ---------- modal ----------
  function fechar() {
    var o = document.getElementById('mo-overlay');
    if (o) o.remove();
  }

  function abrirModal() {
    fechar();
    injetarEstilos();
    var o = document.createElement('div');
    o.id = 'mo-overlay';
    o.innerHTML =
      '<div id="mo-box">' +
        '<div class="mo-head"><span>🧾 Meus orçamentos</span><button class="mo-x" id="mo-fechar" aria-label="Fechar">×</button></div>' +
        '<div class="mo-body"><div id="mo-local-wrap"></div><div id="mo-body"></div></div>' +
      '</div>';
    o.addEventListener('click', function (e) { if (e.target === o) fechar(); });
    document.body.appendChild(o);
    document.getElementById('mo-fechar').onclick = fechar;

    // Atalho para os orçamentos guardados neste aparelho (para voltar ao carrinho e editar)
    var n = qtdLocal();
    if (n > 0 && typeof abrirModalOrcamentos === 'function') {
      var wrap = document.getElementById('mo-local-wrap');
      wrap.innerHTML = '<button class="mo-local" id="mo-local">✏️ Continuar editando (' + n + ' salvo' + (n === 1 ? '' : 's') + ' neste aparelho)</button>';
      document.getElementById('mo-local').onclick = function () {
        fechar();
        abrirModalOrcamentos();
      };
    }
  }

  function corpo(html) {
    var b = document.getElementById('mo-body');
    if (b) b.innerHTML = html;
  }

  function mostrarCarregando() {
    corpo('<div class="mo-load"><div class="mo-spin"></div>Carregando orçamentos...</div>');
  }

  function mostrarErro(msg, expirou) {
    corpo('<div class="mo-erro">' + (expirou ? 'Sua sessão expirou.' : 'Não consegui carregar os orçamentos.') +
          '<br><small>' + esc(msg) + '</small><br>' +
          '<button id="mo-retry">' + (expirou ? 'Entrar de novo' : 'Tentar de novo') + '</button></div>');
    var r = document.getElementById('mo-retry');
    if (r) r.onclick = function () {
      if (expirou && window.Sessao) { window.Sessao.sair(); } else { carregar(); }
    };
  }

  // ---------- lista ----------
  function itensHtml(lista) {
    if (!lista.length) return '<div class="mo-vazio">Nenhum orçamento encontrado.</div>';
    return lista.map(function (p, i) {
      return '<div class="mo-item" data-i="' + i + '">' +
               '<div class="mo-cli">' + esc(p.cliente) + '</div>' +
               '<div class="mo-rep">Representante: ' + esc(p.rep) + '</div>' +
               '<div class="mo-row">' +
                 '<span class="mo-data">' + esc(p.data) + (p.hora ? ' às ' + esc(p.hora) : '') + '</span>' +
                 '<span class="mo-bts"><a class="mo-pdf" href="' + esc(p.url) + '" target="_blank" rel="noopener">Ver PDF</a>' +
                 (p.id ? '<button type="button" class="mo-abrir">🛒 Abrir pedido</button>' : '') + '</span>' +
               '</div>' +
               '<div class="mo-msg" hidden></div>' +
             '</div>';
    }).join('');
  }

  // ---------- abrir o orçamento como pedido (carrinho montado, falta só o cliente) ----------
  function abrirNoPedido(p, btn, msg) {
    var S = window.Sessao, sess = S && S.get && S.get(), api = S && S.api && S.api();
    msg.hidden = true;
    if (!sess) { msg.textContent = 'Faça login novamente.'; msg.hidden = false; return; }
    if (!window.repetirPedido) { msg.textContent = 'Recurso indisponível. Atualize a página.'; msg.hidden = false; return; }
    var txt = btn.textContent;
    btn.disabled = true; btn.textContent = 'Buscando itens...';
    fetch(api, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ acao: 'itens_pedido', token: sess.token, fileId: p.id })
    })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res || res.status !== 'success') {
          if (res && res.expirou && S.sair) { S.sair(); return; }
          throw new Error((res && res.message) || 'Resposta inválida do servidor.');
        }
        window.repetirPedido({ itens: res.itens, codigo: res.codigo || p.codigo,
          razao: res.razao || (p.cliente === 'Sem cliente vinculado' ? '' : p.cliente), cnpj: res.cnpj || '', orcamento: true });
      })
      .catch(function (e) {
        msg.textContent = (e && e.message) || 'Não foi possível abrir este orçamento.';
        msg.hidden = false;
      })
      .then(function () { btn.disabled = false; btn.textContent = txt; });
  }

  // ---------- filtros (iguais aos de Meus pedidos) ----------
  var MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  var filtros = { q: '', mes: '', rep: '', cli: '', de: '', ate: '', ordem: 'recentes', mais: false };

  function isoData(p) {
    var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(p.data || '');
    return m ? m[3] + '-' + m[2] + '-' + m[1] : '';
  }

  function aplicarFiltros(lista) {
    var q = norm(filtros.q.trim());
    var f = lista.filter(function (p) {
      var d = isoData(p);
      var semCli = p.cliente === 'Sem cliente vinculado';
      if (q && norm(p.cliente + ' ' + p.rep + ' ' + p.codigo).indexOf(q) < 0) return false;
      if (filtros.mes && d.substr(0, 7) !== filtros.mes) return false;
      if (filtros.rep && p.codigo !== filtros.rep) return false;
      if (filtros.cli === 'com' && semCli) return false;
      if (filtros.cli === 'sem' && !semCli) return false;
      if (filtros.de && d < filtros.de) return false;
      if (filtros.ate && d > filtros.ate) return false;
      return true;
    });
    var ord = {
      recentes: function (a, b) { return (isoData(b).localeCompare(isoData(a))) || (b.ts - a.ts); },
      antigos: function (a, b) { return (isoData(a).localeCompare(isoData(b))) || (a.ts - b.ts); },
      cliente: function (a, b) { return String(a.cliente).localeCompare(String(b.cliente)); },
      rep: function (a, b) { return String(a.rep).localeCompare(String(b.rep)) || (b.ts - a.ts); }
    }[filtros.ordem];
    if (ord) f.sort(ord);
    return f;
  }

  function filtrosAtivos() {
    return !!(filtros.q || filtros.mes || filtros.rep || filtros.cli || filtros.de || filtros.ate || filtros.ordem !== 'recentes');
  }

  function mostrarLista(lista) {
    dadosAtuais = lista;
    if (!lista.length) {
      corpo('<div class="mo-vazio">Nenhum orçamento salvo ainda.</div>');
      return;
    }
    var vistos = {}, reps = {};
    lista.forEach(function (p) { var d = isoData(p); if (d) vistos[d.substr(0, 7)] = true; reps[p.codigo] = p.rep; });
    var meses = Object.keys(vistos).sort().reverse().map(function (k) {
      return { v: k, t: MESES[parseInt(k.substr(5, 2), 10) - 1] + '/' + k.substr(0, 4) };
    });
    if (filtros.mes && !vistos[filtros.mes]) filtros.mes = '';
    var codigos = Object.keys(reps).sort(function (a, b) { return String(reps[a]).localeCompare(String(reps[b])); });
    if (filtros.rep && !reps[filtros.rep]) filtros.rep = '';

    function sel(id, rotulo, opcoes, valor) {
      return '<label>' + rotulo + '<select id="' + id + '">' + opcoes.map(function (o) {
        return '<option value="' + esc(o.v) + '"' + (o.v === valor ? ' selected' : '') + '>' + esc(o.t) + '</option>';
      }).join('') + '</select></label>';
    }

    corpo(
      '<input class="mo-busca" id="mo-busca" placeholder="Buscar por cliente, representante ou código" autocomplete="off" value="' + esc(filtros.q) + '">' +
      '<div class="mo-filtros">' +
        sel('mo-f-mes', 'Mês', [{ v: '', t: 'Todos os meses' }].concat(meses), filtros.mes) +
        (codigos.length > 1 ? sel('mo-f-rep', 'Representante', [{ v: '', t: 'Todos' }].concat(codigos.map(function (c) { return { v: c, t: reps[c] + ' (' + c + ')' }; })), filtros.rep) : '') +
        sel('mo-f-cli', 'Cliente', [{ v: '', t: 'Todos' }, { v: 'com', t: 'Com cliente vinculado' }, { v: 'sem', t: 'Sem cliente vinculado' }], filtros.cli) +
        sel('mo-f-ordem', 'Ordenar por', [{ v: 'recentes', t: 'Mais recentes' }, { v: 'antigos', t: 'Mais antigos' }, { v: 'cliente', t: 'Cliente (A–Z)' }]
          .concat(codigos.length > 1 ? [{ v: 'rep', t: 'Representante (A–Z)' }] : []), filtros.ordem) +
        '<label id="mo-l-de"' + (filtros.mais ? '' : ' hidden') + '>De<input type="date" id="mo-f-de" value="' + esc(filtros.de) + '"></label>' +
        '<label id="mo-l-ate"' + (filtros.mais ? '' : ' hidden') + '>Até<input type="date" id="mo-f-ate" value="' + esc(filtros.ate) + '"></label>' +
      '</div>' +
      '<div class="mo-barra"><button type="button" class="mo-mais" id="mo-mais">' + (filtros.mais ? '− Menos filtros' : '＋ Filtrar por período') + '</button>' +
        '<button type="button" class="mo-limpar" id="mo-limpar" hidden>Limpar filtros</button></div>' +
      '<div class="mo-tot" id="mo-sum"></div><div id="mo-itens"></div>'
    );

    function desenhar() {
      var f = aplicarFiltros(dadosAtuais);
      var semCli = f.filter(function (p) { return p.cliente === 'Sem cliente vinculado'; }).length;
      var nReps = {};
      f.forEach(function (p) { nReps[p.codigo] = true; });
      document.getElementById('mo-sum').innerHTML =
        '<span class="mo-chip"><b>' + f.length + '</b> ' + (f.length === 1 ? 'orçamento' : 'orçamentos') + '</span>' +
        (codigos.length > 1 && f.length ? '<span class="mo-chip"><b>' + Object.keys(nReps).length + '</b> representante(s)</span>' : '') +
        (semCli ? '<span class="mo-chip"><b>' + semCli + '</b> sem cliente</span>' : '');
      var box = document.getElementById('mo-itens');
      box.innerHTML = f.length ? itensHtml(f) : '<div class="mo-vazio">Nenhum orçamento com esses filtros.</div>';
      box.querySelectorAll('.mo-abrir').forEach(function (bt) {
        var item = bt.closest('.mo-item');
        bt.onclick = function () { abrirNoPedido(f[+item.getAttribute('data-i')], bt, item.querySelector('.mo-msg')); };
      });
      [['mo-f-mes', filtros.mes], ['mo-f-rep', filtros.rep], ['mo-f-cli', filtros.cli], ['mo-f-de', filtros.de], ['mo-f-ate', filtros.ate],
       ['mo-f-ordem', filtros.ordem !== 'recentes']].forEach(function (x) {
        var el = document.getElementById(x[0]);
        if (el) el.classList.toggle('mo-ativo', !!x[1]);
      });
      document.getElementById('mo-limpar').hidden = !filtrosAtivos();
    }

    document.getElementById('mo-busca').oninput = function () { filtros.q = this.value; desenhar(); };
    [['mo-f-mes', 'mes'], ['mo-f-rep', 'rep'], ['mo-f-cli', 'cli'], ['mo-f-ordem', 'ordem'], ['mo-f-de', 'de'], ['mo-f-ate', 'ate']].forEach(function (x) {
      var el = document.getElementById(x[0]);
      if (el) el.onchange = function () {
        filtros[x[1]] = this.value;
        if (x[1] === 'mes' && this.value) {
          filtros.de = filtros.ate = '';
          document.getElementById('mo-f-de').value = document.getElementById('mo-f-ate').value = '';
        } else if ((x[1] === 'de' || x[1] === 'ate') && this.value && filtros.mes) {
          filtros.mes = '';
          document.getElementById('mo-f-mes').value = '';
        }
        desenhar();
      };
    });
    document.getElementById('mo-mais').onclick = function () {
      filtros.mais = !filtros.mais;
      document.getElementById('mo-l-de').hidden = document.getElementById('mo-l-ate').hidden = !filtros.mais;
      this.textContent = filtros.mais ? '− Menos filtros' : '＋ Filtrar por período';
    };
    document.getElementById('mo-limpar').onclick = function () {
      var mais = filtros.mais;
      filtros = { q: '', mes: '', rep: '', cli: '', de: '', ate: '', ordem: 'recentes', mais: mais };
      mostrarLista(dadosAtuais);
    };
    desenhar();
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
      body: JSON.stringify({ acao: 'listar_orcamentos', token: sess.token }),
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
        mostrarLista(res.orcamentos || []);
      })
      .catch(function (e) {
        clearTimeout(timer);
        var msg = e && e.name === 'AbortError' ? 'Demorou demais para responder.' : (e && e.message) || String(e);
        mostrarErro(msg, !!(e && e.expirou));
      });
  }

  window.abrirMeusOrcamentos = function () {
    abrirModal();
    carregar();
  };
})();
