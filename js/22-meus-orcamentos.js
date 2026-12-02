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
      '#mo-box{background:#fff;width:100%;max-width:580px;max-height:90vh;border-radius:16px 16px 0 0;display:flex;flex-direction:column;overflow:hidden}' +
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
      '.mo-pdf{background:#1D9E75;color:#fff;text-decoration:none;font-weight:bold;font-size:13px;padding:7px 14px;border-radius:8px;white-space:nowrap}' +
      '.mo-vazio,.mo-erro{text-align:center;padding:30px 10px;color:#555;font-size:15px}' +
      '.mo-erro button{margin-top:12px;background:#1D9E75;color:#fff;border:none;border-radius:8px;padding:9px 20px;font-size:14px;font-weight:bold;cursor:pointer}';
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
    return lista.map(function (p) {
      return '<div class="mo-item">' +
               '<div class="mo-cli">' + esc(p.cliente) + '</div>' +
               '<div class="mo-rep">Representante: ' + esc(p.rep) + '</div>' +
               '<div class="mo-row">' +
                 '<span class="mo-data">' + esc(p.data) + (p.hora ? ' às ' + esc(p.hora) : '') + '</span>' +
                 '<a class="mo-pdf" href="' + esc(p.url) + '" target="_blank" rel="noopener">Abrir PDF</a>' +
               '</div>' +
             '</div>';
    }).join('');
  }

  function mostrarLista(lista) {
    dadosAtuais = lista;
    if (!lista.length) {
      corpo('<div class="mo-vazio">Nenhum orçamento salvo ainda.</div>');
      return;
    }
    corpo(
      '<input class="mo-busca" id="mo-busca" placeholder="Buscar por cliente ou representante" autocomplete="off">' +
      '<div class="mo-sum" id="mo-sum"></div><div id="mo-itens"></div>'
    );
    function desenhar() {
      var q = norm(document.getElementById('mo-busca').value.trim());
      var f = !q ? dadosAtuais : dadosAtuais.filter(function (p) {
        return norm(p.cliente + ' ' + p.rep).indexOf(q) >= 0;
      });
      document.getElementById('mo-sum').textContent = f.length + (f.length === 1 ? ' orçamento' : ' orçamentos');
      document.getElementById('mo-itens').innerHTML = itensHtml(f);
    }
    document.getElementById('mo-busca').oninput = desenhar;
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
