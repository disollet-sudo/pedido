/* =============================================
   Di Solle — 25. DESBRAVA DI SOLLE
   Painel → "Desbrava Di Solle" (só para os usuários de USUARIOS_DESBRAVA).
   Abre, numa janela, o relatório da prospecção (app Funil-de-vendas):
   chamados por dia, respostas, orçamentos, pedidos e tempo no app de cada pessoa.
   O acesso aos dados usa o login da prospecção (usuário e PIN da aba Usuarios
   da planilha "clientes Di Solle"), pedido uma vez e lembrado por 30 dias.
   Usado pelo 19-login.js (menu do painel).
   ============================================= */
(function () {
  var URL_DESBRAVA = 'https://disollet-sudo.github.io/Funil-de-vendas/relatorio.html?embed=1&v=20261207-2';
  // login do app de pedidos (ou primeiro nome) que vê o botão
  window.USUARIOS_DESBRAVA = ['roana'];

  var css = document.createElement('style');
  css.textContent =
    '#dz-fundo{position:fixed;inset:0;background:rgba(20,28,40,.55);z-index:1000000;display:flex;align-items:center;justify-content:center;padding:12px}' +
    '#dz-caixa{background:#fff;border-radius:14px;width:100%;max-width:1200px;height:94vh;position:relative;overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.3)}' +
    '#dz-caixa iframe{width:100%;height:100%;border:0;display:block}' +
    '#dz-x{position:absolute;top:10px;right:12px;z-index:2;border:0;background:#fff;font-size:26px;line-height:1;cursor:pointer;color:#6b7380;border-radius:50%;width:34px;height:34px}' +
    '@media(max-width:600px){#dz-fundo{padding:0}#dz-caixa{height:100vh;border-radius:0}}';
  document.head.appendChild(css);

  // true se o usuário logado pode ver o botão
  window.podeVerDesbrava = function (u) {
    if (!u) return false;
    var login = String(u.usuario || '').trim().toLowerCase();
    var primeiro = String(u.nome || '').trim().toLowerCase().split(/\s+/)[0];
    return window.USUARIOS_DESBRAVA.some(function (x) { return x === login || x === primeiro; });
  };

  window.abrirDesbrava = function () {
    if (document.getElementById('dz-fundo')) return;
    var f = document.createElement('div');
    f.id = 'dz-fundo';
    f.innerHTML = '<div id="dz-caixa"><button id="dz-x" aria-label="Fechar">×</button>' +
                  '<iframe src="' + URL_DESBRAVA + '" title="Desbrava Di Solle"></iframe></div>';
    document.body.appendChild(f);
    function fechar() { f.remove(); document.removeEventListener('keydown', esc); }
    function esc(ev) { if (ev.key === 'Escape') fechar(); }
    document.getElementById('dz-x').onclick = fechar;
    f.onclick = function (ev) { if (ev.target === f) fechar(); };
    document.addEventListener('keydown', esc);
  };
})();
