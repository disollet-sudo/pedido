/* =============================================
   Di Solle — 24. CONSULTA DE PREÇOS
   Painel → "Ver preços": abre a tela dos itens só para consulta.
   O usuário escolhe UF e prazo numa barra no topo e os preços dos cards mudam.
   Botões de pedido/carrinho ficam escondidos. Ao voltar ao painel, carrinho,
   UF e prazo voltam a ser exatamente o que eram antes (nada é salvo durante a consulta).
   Usado pelo 19-login.js (menu do painel). Depende de 10-carrinho.js e 03-persistencia-local.js.
   ============================================= */
(function () {
  var ativa = false;
  var guardado = null;

  var css = document.createElement('style');
  css.textContent =
    'body.modo-consulta #badge,body.modo-consulta header .header-inner>button,body.modo-consulta #icons-actions,' +
    'body.modo-consulta #info-repre-box,body.modo-consulta aside.painel,body.modo-consulta .mob-bar,' +
    'body.modo-consulta #b-sheet,body.modo-consulta #sh-ov,body.modo-consulta .card-badge-qty,' +
    'body.modo-consulta #modal .qty-row,body.modo-consulta #btn-add-modal{display:none!important}' +
    'body.modo-consulta .main{grid-template-columns:1fr}' +
    'body.modo-consulta .card.sel{border-color:var(--borda)}' +
    '#cp-bar{max-width:1200px;margin:10px auto 0;display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;font-family:Arial,sans-serif}' +
    '#cp-bar .cp-tit{color:#fff;font-weight:bold;font-size:15px;margin-right:auto;align-self:center}' +
    '#cp-bar .cp-tit small{display:block;color:#9fb3ab;font-weight:normal;font-size:11px;margin-top:2px}' +
    '#cp-bar label{display:flex;flex-direction:column;color:#cfd8d4;font-size:11px;gap:3px}' +
    '#cp-bar select{background:#fff;color:#111;border:0;border-radius:8px;padding:8px 10px;font-size:14px;font-weight:bold;min-width:120px}' +
    '#cp-bar .cp-tab{color:#fff;font-size:12px;background:#1D9E75;border-radius:20px;padding:4px 10px;align-self:center;white-space:nowrap}' +
    '#cp-nota{display:none}body.modo-consulta #cp-nota{display:block;font-size:12px;color:#555;background:#fff8e1;border:1px solid #f0d98c;border-radius:8px;padding:8px 10px;margin-top:10px}' +
    '@media(max-width:600px){#cp-bar{gap:6px 8px;margin-top:8px}#cp-bar .cp-tit{flex:1 1 auto;white-space:nowrap;margin:0;font-size:14px}#cp-bar .cp-tit small{display:none}' +
    '#cp-bar .cp-tab{font-size:10px;padding:3px 8px}#cp-bar label{flex:1 1 calc(50% - 4px)}#cp-bar select{min-width:0;width:100%;padding:7px 8px}}';
  document.head.appendChild(css);

  function $(id) { return document.getElementById(id); }

  function ufIcms12(uf) { return ['RS', 'SC', 'PR', 'SP', 'MG', 'RJ'].indexOf(uf) >= 0; }

  // Nome da tabela usada nos cards (com o carrinho vazio é sempre a tabela base)
  function atualizarInfo() {
    var t = $('cp-tab');
    if (!t) return;
    var uf = $('uf-d') ? $('uf-d').value : '';
    t.textContent = ufIcms12(uf) ? 'Tabela M26121 · ICMS 12%' : 'Tabela M26071 · ICMS 7%';
    var n = $('cp-sub');
    if (n) n.textContent = 'Preço unitário sem IPI · pedidos acima de ' +
      (ufIcms12(uf) ? 'R$ 2.500' : 'R$ 5.000') + ' usam a tabela ' + (ufIcms12(uf) ? 'M26122' : 'M26072');
  }

  function copiarOpcoes(origem, destino) {
    destino.innerHTML = '';
    Array.prototype.forEach.call(origem.options, function (o) {
      if (!o.value) return;                       // pula "Selecione o Estado..."
      var n = document.createElement('option');
      n.value = o.value; n.textContent = o.textContent;
      destino.appendChild(n);
    });
  }

  function montarBarra() {
    var b = $('cp-bar');
    if (b) b.remove();
    b = document.createElement('div');
    b.id = 'cp-bar';
    b.innerHTML =
      '<div class="cp-tit">💲 Consulta de preços<small id="cp-sub"></small></div>' +
      '<span class="cp-tab" id="cp-tab"></span>' +
      '<label>UF<select id="cp-uf"></select></label>' +
      '<label>Prazo<select id="cp-prazo"></select></label>';
    document.querySelector('header').appendChild(b);

    var selUf = $('cp-uf'), selPrazo = $('cp-prazo');
    copiarOpcoes($('uf-d'), selUf);
    copiarOpcoes($('prazo-d'), selPrazo);
    selUf.value = $('uf-d').value;
    selPrazo.value = $('prazo-d').value;

    selUf.onchange = function () {
      $('uf-d').value = selUf.value;
      alterouUF('uf-d');
      atualizarInfo();
    };
    selPrazo.onchange = function () {
      $('prazo-d').value = selPrazo.value;
      alterouPrazoBase('prazo-d', 'prazo-m');
      // a consulta é sempre a tabela geral (sem tabela especial de cliente)
      try { CLIENTE_ESPECIAL_ATIVO = false; } catch (e) {}
      calcularTudo();
      atualizarInfo();
    };

    // aviso no topo da grade quando não há UF carregada ainda
    if (!$('cp-nota')) {
      var nota = document.createElement('div');
      nota.id = 'cp-nota';
      var grid = $('grid');
      if (grid && grid.parentNode) grid.parentNode.insertBefore(nota, grid);
    }
    var nt = $('cp-nota');
    if (nt) {
      nt.textContent = selUf.options.length ? '' : 'Catálogo ainda carregando… aguarde um instante e escolha a UF.';
      nt.style.display = selUf.options.length ? 'none' : '';
    }
    atualizarInfo();
  }

  function entrar() {
    if (typeof SELECIONADOS === 'undefined' || !$('uf-d') || !$('prazo-d')) return;
    if (!ativa) {
      guardado = {
        selecionados: SELECIONADOS,
        especial: (typeof CLIENTE_ESPECIAL_ATIVO !== 'undefined') ? CLIENTE_ESPECIAL_ATIVO : false,
        uf: $('uf-d').value,
        prazo: $('prazo-d').value,
        subprazo: $('subprazo-d') ? $('subprazo-d').value : ''
      };
      ativa = true;
      RESTAURANDO_ESTADO = true;                  // não grava nada no localStorage durante a consulta
      SELECIONADOS = {};                          // carrinho vazio = preço de tabela base
      try { CLIENTE_ESPECIAL_ATIVO = false; } catch (e) {}
    }
    document.body.classList.add('modo-consulta');

    // UF padrão: a que já estava escolhida; se nenhuma, RS
    if (!$('uf-d').value && $('uf-d').querySelector('option[value="RS"]')) {
      $('uf-d').value = 'RS'; if ($('uf-m')) $('uf-m').value = 'RS';
    }
    montarBarra();
    if (typeof calcularTudo === 'function') calcularTudo();
    try { window.scrollTo(0, 0); } catch (e) {}
  }

  function sair() {
    var b = $('cp-bar');
    if (b) b.remove();
    document.body.classList.remove('modo-consulta');
    if (!ativa) return;
    ativa = false;
    var g = guardado; guardado = null;
    SELECIONADOS = g.selecionados;
    try { CLIENTE_ESPECIAL_ATIVO = g.especial; } catch (e) {}
    $('uf-d').value = g.uf; if ($('uf-m')) $('uf-m').value = g.uf;
    $('prazo-d').value = g.prazo;
    alterouPrazoBase('prazo-d', 'prazo-m');
    ['subprazo-d', 'subprazo-m'].forEach(function (id) {
      var s = $(id);
      if (s && g.subprazo && s.querySelector('option[value="' + g.subprazo + '"]')) s.value = g.subprazo;
    });
    RESTAURANDO_ESTADO = false;
    if (typeof calcularTudo === 'function') calcularTudo();
  }

  window.ConsultaPrecos = { entrar: entrar, sair: sair, ativa: function () { return ativa; } };
})();
