/* =============================================
   Di Solle — 26. ACESSOS
   - Avisa o servidor quando o app abre com a sessão salva (o login já é
     registrado pelo próprio servidor). O servidor conta no máximo 1 acesso
     a cada 30 min por usuário, então F5 não infla o número.
   - Painel (gestor/admin): card "Top 5 acessos" do mês, abaixo do Top 5 de vendas.
   - Botão "Acessos" do painel: lista de quem entrou no app, quantas vezes,
     em quantos dias, último acesso e aparelho, com filtros.
     Gestor vê a própria equipe; admin vê todos.
   Carregar DEPOIS do 19-login.js e do 21-painel-gestao.js.
   ============================================= */
(function () {
  'use strict';

  var MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  var PERFIS = { REPRESENTANTE: 'Representante', GESTOR: 'Gestor', ADMIN: 'Admin' };
  var TTL = 2 * 60 * 1000;
  var cache = {};
  var registrou = false;
  var estado = { periodo: 'mes', q: '', perfil: '', ordem: 'mais', aba: 'pessoas' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function sessao() { return window.Sessao && window.Sessao.get && window.Sessao.get(); }
  function ehGestao(s) { return !!(s && s.usuario && (s.usuario.perfil === 'GESTOR' || s.usuario.perfil === 'ADMIN')); }

  // "2026-12-08 14:32:10" -> "hoje às 14:32" / "ontem às 09:10" / "05/12 às 10:00" / "05/12/2025"
  function quando(txt) {
    if (!txt) return 'nunca';
    var d = txt.substr(0, 10), h = txt.substr(11, 5);
    var hoje = new Date(), ontem = new Date(Date.now() - 86400000);
    function iso(x) { return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); }
    if (d === iso(hoje)) return 'hoje às ' + h;
    if (d === iso(ontem)) return 'ontem às ' + h;
    var dm = d.substr(8, 2) + '/' + d.substr(5, 2);
    return d.substr(0, 4) === String(hoje.getFullYear()) ? dm + ' às ' + h : dm + '/' + d.substr(0, 4);
  }

  function estilos() {
    if (document.getElementById('ac-style')) return;
    var st = document.createElement('style');
    st.id = 'ac-style';
    st.textContent =
      '#pg-acessos-box{margin-top:14px}' +
      '.ac-card{background:#fff;border-radius:12px;box-shadow:0 2px 12px rgba(0,0,0,.06);padding:18px 20px;font-family:Arial,sans-serif}' +
      '.ac-tit{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#777;font-weight:bold;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px}' +
      '.ac-tit button{background:none;border:0;color:#1D9E75;font-weight:bold;font-size:12px;cursor:pointer;text-transform:none;letter-spacing:0;padding:0}' +
      '.ac-top{display:flex;align-items:center;gap:10px;margin-top:12px}' +
      '.ac-pos{width:28px;text-align:center;font-size:18px;flex:none}' +
      '.ac-top-corpo{flex:1;min-width:0}' +
      '.ac-linha{display:flex;justify-content:space-between;gap:8px;font-size:14px}' +
      '.ac-linha b{color:#222;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.ac-linha span{color:#2563eb;font-weight:bold;white-space:nowrap}' +
      '.ac-track{height:8px;background:#e9eef7;border-radius:20px;overflow:hidden;margin-top:5px}' +
      '.ac-fill{height:100%;background:#3b82f6;border-radius:20px}' +
      '.ac-vazio{color:#777;font-size:14px;padding:10px 0}' +
      '.ac-load{text-align:center;color:#666;font-size:14px;padding:22px}' +
      '.ac-spin{width:30px;height:30px;margin:0 auto 8px;border:4px solid #e9eef7;border-top-color:#3b82f6;border-radius:50%;animation:acspin .8s linear infinite}' +
      '@keyframes acspin{to{transform:rotate(360deg)}}' +
      // tela
      '#ac-overlay{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:100000;display:flex;align-items:flex-end;justify-content:center;font-family:Arial,sans-serif}' +
      '#ac-box{background:#fff;width:100%;max-width:680px;max-height:94vh;border-radius:16px 16px 0 0;display:flex;flex-direction:column;overflow:hidden}' +
      '@media(min-width:700px){#ac-overlay{align-items:center}#ac-box{border-radius:16px}}' +
      '.ac-head{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid #e5e5e5;font-weight:bold;font-size:17px;color:#0f6e56}' +
      '.ac-head button{border:none;background:none;cursor:pointer;color:#666}' +
      '.ac-x{font-size:26px;line-height:1;padding:2px 8px}' +
      '.ac-upd{font-size:13px;color:#1D9E75!important;font-weight:bold;margin-right:6px}' +
      '.ac-body{overflow-y:auto;padding:12px 16px 22px;-webkit-overflow-scrolling:touch}' +
      '.ac-busca{width:100%;padding:10px;border:1px solid #ccc;border-radius:8px;font-size:15px;box-sizing:border-box;margin-bottom:8px}' +
      '.ac-filtros{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:8px}' +
      '@media(min-width:560px){.ac-filtros{grid-template-columns:repeat(3,minmax(0,1fr))}}' +
      '.ac-filtros label{font-size:11px;color:#666;display:flex;flex-direction:column;gap:3px}' +
      '.ac-filtros select{padding:8px;border:1px solid #ccc;border-radius:8px;font-size:14px;background:#fff;font-family:inherit;min-width:0;width:100%}' +
      '.ac-chips{display:flex;gap:8px;flex-wrap:wrap;margin:2px 0 10px}' +
      '.ac-chip{background:#f1f5f3;border-radius:20px;padding:4px 10px;font-size:12px;color:#444}' +
      '.ac-chip b{color:#0f6e56}' +
      '.ac-abas{display:flex;gap:6px;margin-bottom:10px}' +
      '.ac-abas button{flex:1;border:1px solid #d6dfdb;background:#fff;color:#555;border-radius:8px;padding:8px;font-size:13px;font-weight:bold;cursor:pointer;font-family:inherit}' +
      '.ac-abas button.on{background:#0f6e56;border-color:#0f6e56;color:#fff}' +
      '.ac-p{border:1px solid #e1e1e1;border-radius:10px;padding:10px 12px;margin-bottom:8px;background:#fafafa}' +
      '.ac-p.zero{opacity:.6}' +
      '.ac-p-topo{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}' +
      '.ac-p-nome b{font-size:15px;color:#222}' +
      '.ac-p-nome small{display:block;color:#888;font-size:12px;margin-top:2px}' +
      '.ac-n{text-align:right;flex:none}' +
      '.ac-n b{display:block;font-size:20px;color:#2563eb;line-height:1}' +
      '.ac-n small{font-size:11px;color:#888}' +
      '.ac-p-info{display:flex;gap:12px;flex-wrap:wrap;font-size:12px;color:#666;margin-top:6px}' +
      '.ac-log{display:flex;justify-content:space-between;gap:10px;padding:9px 2px;border-bottom:1px solid #eee;font-size:13px}' +
      '.ac-log b{color:#222}.ac-log span{color:#777;white-space:nowrap}' +
      '.ac-erro{text-align:center;color:#555;font-size:14px;padding:20px}' +
      '.ac-erro button{margin-top:10px;background:#1D9E75;color:#fff;border:0;border-radius:8px;padding:8px 18px;font-weight:bold;cursor:pointer}';
    document.head.appendChild(st);
  }

  // ---------- servidor ----------
  function chamar(corpo, ms) {
    var s = sessao();
    var api = window.Sessao && window.Sessao.api && window.Sessao.api();
    if (!s) return Promise.reject(Object.assign(new Error('Faça login novamente.'), { expirou: true }));
    if (!api) return Promise.reject(new Error('URL do Apps Script não encontrada.'));
    corpo.token = s.token;
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, ms || 45000);
    return fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                        body: JSON.stringify(corpo), signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (res) { clearTimeout(timer); return res; })
      .catch(function (e) {
        clearTimeout(timer);
        if (e && e.name === 'AbortError') throw new Error('Demorou demais para responder.');
        throw e;
      });
  }

  function periodoObj(v) {
    if (v === 'mes') return { tipo: 'mes' };
    if (v === 'tudo') return { tipo: 'tudo' };
    if (v.indexOf('d') === 0) return { tipo: 'dias', n: parseInt(v.substr(1), 10) };
    return { tipo: 'mes', mesIdx: parseInt(v.substr(1), 10) };      // 'm10' = novembro
  }

  function buscar(per, forcar) {
    var s = sessao();
    var c = cache[per];
    if (!forcar && s && c && c.token === s.token && Date.now() - c.ts < TTL) return Promise.resolve(c.res);
    return chamar({ acao: 'resumo_acessos', periodo: periodoObj(per) }).then(function (res) {
      if (!res || res.status !== 'success' || !Array.isArray(res.pessoas)) {
        var e = new Error((res && res.message) || 'O servidor ainda não tem a função de acessos.');
        e.expirou = !!(res && res.expirou);
        throw e;
      }
      cache[per] = { ts: Date.now(), token: s.token, res: res };
      return res;
    });
  }

  function registrarAbertura() {
    if (registrou || !sessao()) return;
    registrou = true;
    var ap = window.Sessao && window.Sessao.aparelho ? window.Sessao.aparelho() : 'computador';
    chamar({ acao: 'registrar_acesso', aparelho: ap }, 20000).catch(function () {});
  }

  // ---------- card Top 5 do painel ----------
  function medalha(i) { return ['🥇', '🥈', '🥉', '4º', '5º'][i] || (i + 1) + 'º'; }

  function cardTop5() {
    var box = document.getElementById('pg-acessos-box');
    if (!box || !ehGestao(sessao())) return;
    estilos();
    box.innerHTML = '<div class="ac-card ac-load"><div class="ac-spin"></div>Carregando acessos...</div>';
    buscar('mes', false)
      .then(function (res) {
        var b = document.getElementById('pg-acessos-box');
        if (!b) return;
        var mes = MESES[new Date().getMonth()];
        var h = '<div class="ac-card"><div class="ac-tit"><span>👀 Top 5 acessos · ' + esc(mes) + '</span>' +
                '<button type="button" id="ac-ver">Ver todos ›</button></div>';
        if (!res.top5.length) {
          h += '<div class="ac-vazio">Nenhum acesso registrado neste mês ainda.</div>';
        } else {
          var max = res.top5[0].acessos || 1;
          res.top5.forEach(function (p, i) {
            h += '<div class="ac-top"><div class="ac-pos">' + medalha(i) + '</div><div class="ac-top-corpo">' +
                 '<div class="ac-linha"><b>' + esc(p.nome) + '</b><span>' + p.acessos + (p.acessos === 1 ? ' acesso' : ' acessos') + '</span></div>' +
                 '<div class="ac-track"><div class="ac-fill" style="width:' + Math.max(4, Math.round(p.acessos / max * 100)) + '%"></div></div>' +
                 '</div></div>';
          });
        }
        b.innerHTML = h + '</div>';
        document.getElementById('ac-ver').onclick = function () { window.abrirAcessos(); };
      })
      .catch(function () {
        var b = document.getElementById('pg-acessos-box');
        if (b) b.innerHTML = '';                      // sem a função no servidor: some sem incomodar
      });
  }

  // ---------- tela Acessos ----------
  function fechar() { var o = document.getElementById('ac-overlay'); if (o) o.remove(); }

  function opcoesPeriodo() {
    var m = new Date().getMonth();
    var ops = [{ v: 'mes', t: 'Este mês (' + MESES[m] + ')' }];
    for (var i = 1; i <= 5; i++) {
      var k = (m - i + 12) % 12;
      ops.push({ v: 'm' + k, t: MESES[k] + (m - i < 0 ? ' (ano passado)' : '') });
    }
    return ops.concat([{ v: 'd7', t: 'Últimos 7 dias' }, { v: 'd30', t: 'Últimos 30 dias' }, { v: 'tudo', t: 'Todo o período' }]);
  }

  function sel(id, rot, ops, val) {
    return '<label>' + rot + '<select id="' + id + '">' + ops.map(function (o) {
      return '<option value="' + esc(o.v) + '"' + (o.v === val ? ' selected' : '') + '>' + esc(o.t) + '</option>';
    }).join('') + '</select></label>';
  }

  function desenhar(res) {
    var corpo = document.getElementById('ac-corpo');
    if (!corpo) return;
    var ehAdmin = res.perfil === 'ADMIN';
    corpo.innerHTML =
      '<input class="ac-busca" id="ac-q" placeholder="Buscar por nome ou código" autocomplete="off" value="' + esc(estado.q) + '">' +
      '<div class="ac-filtros">' +
        sel('ac-per', 'Período', opcoesPeriodo(), estado.periodo) +
        (ehAdmin ? sel('ac-perfil', 'Perfil', [{ v: '', t: 'Todos' }, { v: 'REPRESENTANTE', t: 'Representantes' },
                                               { v: 'GESTOR', t: 'Gestores' }, { v: 'ADMIN', t: 'Admins' }], estado.perfil) : '') +
        sel('ac-ordem', 'Ordenar por', [{ v: 'mais', t: 'Mais acessos' }, { v: 'menos', t: 'Menos acessos' },
                                        { v: 'ultimo', t: 'Último acesso' }, { v: 'nome', t: 'Nome (A–Z)' }], estado.ordem) +
      '</div>' +
      '<div class="ac-chips" id="ac-chips"></div>' +
      '<div class="ac-abas"><button type="button" data-aba="pessoas">Por pessoa</button><button type="button" data-aba="log">Últimos acessos</button></div>' +
      '<div id="ac-lista"></div>';

    function lista() {
      var q = norm(estado.q.trim());
      var f = res.pessoas.filter(function (p) {
        if (estado.perfil && p.perfil !== estado.perfil) return false;
        return !q || norm(p.nome + ' ' + p.codigo + ' ' + p.usuario).indexOf(q) >= 0;
      });
      var ord = {
        mais: function (a, b) { return (b.acessos - a.acessos) || a.nome.localeCompare(b.nome); },
        menos: function (a, b) { return (a.acessos - b.acessos) || a.nome.localeCompare(b.nome); },
        ultimo: function (a, b) { return (b.ultimo > a.ultimo ? 1 : b.ultimo < a.ultimo ? -1 : 0) || a.nome.localeCompare(b.nome); },
        nome: function (a, b) { return a.nome.localeCompare(b.nome); }
      }[estado.ordem];
      f.sort(ord);
      return f;
    }

    function render() {
      var f = lista();
      var total = f.reduce(function (a, p) { return a + p.acessos; }, 0);
      var com = f.filter(function (p) { return p.acessos > 0; }).length;
      document.getElementById('ac-chips').innerHTML =
        '<span class="ac-chip"><b>' + total + '</b> ' + (total === 1 ? 'acesso' : 'acessos') + '</span>' +
        '<span class="ac-chip"><b>' + com + '</b> de ' + f.length + ' entraram</span>' +
        (f.length - com ? '<span class="ac-chip"><b>' + (f.length - com) + '</b> sem acesso no período</span>' : '');
      document.querySelectorAll('.ac-abas button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-aba') === estado.aba); });
      var el = document.getElementById('ac-lista');

      if (estado.aba === 'log') {
        var nomes = {};
        f.forEach(function (p) { nomes[p.nome] = true; });
        var log = res.recentes.filter(function (r) { return nomes[r.nome]; });
        el.innerHTML = log.length ? log.map(function (r) {
          return '<div class="ac-log"><div><b>' + esc(r.nome) + '</b> <small style="color:#888">' + esc(PERFIS[r.perfil] || r.perfil) + '</small></div>' +
                 '<span>' + (r.aparelho === 'celular' ? '📱' : '💻') + ' ' + esc(quando(r.quando)) + (r.tipo === 'login' ? ' · login' : '') + '</span></div>';
        }).join('') + '<div class="ac-vazio" style="font-size:12px">' + (log.length === 1 ? 'Mostrando o acesso mais recente do período.' : 'Mostrando os ' + log.length + ' acessos mais recentes do período.') + '</div>'
          : '<div class="ac-vazio">Nenhum acesso no período.</div>';
        return;
      }

      var max = f.reduce(function (a, p) { return Math.max(a, p.acessos); }, 0) || 1;
      el.innerHTML = f.length ? f.map(function (p) {
        return '<div class="ac-p' + (p.acessos ? '' : ' zero') + '">' +
          '<div class="ac-p-topo"><div class="ac-p-nome"><b>' + esc(p.nome) + '</b><small>' + esc(PERFIS[p.perfil] || p.perfil) +
            (p.codigo ? ' · cód. ' + esc(p.codigo) : '') + '</small></div>' +
          '<div class="ac-n"><b>' + p.acessos + '</b><small>' + (p.acessos === 1 ? 'acesso' : 'acessos') + '</small></div></div>' +
          (p.acessos ? '<div class="ac-track"><div class="ac-fill" style="width:' + Math.max(3, Math.round(p.acessos / max * 100)) + '%"></div></div>' : '') +
          '<div class="ac-p-info"><span>🕒 Último: <b>' + esc(quando(p.ultimo)) + '</b></span>' +
            (p.acessos ? '<span>📅 ' + p.diasDistintos + (p.diasDistintos === 1 ? ' dia' : ' dias') + '</span>' +
                         '<span>📱 ' + p.celular + ' · 💻 ' + p.computador + '</span>' : '<span>Sem acesso no período</span>') +
          '</div></div>';
      }).join('') : '<div class="ac-vazio">Ninguém encontrado.</div>';
    }

    document.getElementById('ac-q').oninput = function () { estado.q = this.value; render(); };
    document.getElementById('ac-ordem').onchange = function () { estado.ordem = this.value; render(); };
    var pf = document.getElementById('ac-perfil');
    if (pf) pf.onchange = function () { estado.perfil = this.value; render(); };
    document.getElementById('ac-per').onchange = function () { estado.periodo = this.value; carregar(false); };
    document.querySelectorAll('.ac-abas button').forEach(function (b) {
      b.onclick = function () { estado.aba = this.getAttribute('data-aba'); render(); };
    });
    render();
  }

  function carregar(forcar) {
    var corpo = document.getElementById('ac-corpo');
    if (!corpo) return;
    corpo.innerHTML = '<div class="ac-load"><div class="ac-spin"></div>Carregando acessos...</div>';
    buscar(estado.periodo, !!forcar)
      .then(desenhar)
      .catch(function (e) {
        var c = document.getElementById('ac-corpo');
        if (!c) return;
        c.innerHTML = '<div class="ac-erro">' + (e && e.expirou ? 'Sua sessão expirou.' : 'Não consegui carregar os acessos.') +
          '<br><small>' + esc(e && e.message || e) + '</small><br><button id="ac-retry">' + (e && e.expirou ? 'Entrar de novo' : 'Tentar de novo') + '</button></div>';
        document.getElementById('ac-retry').onclick = function () { if (e && e.expirou && window.Sessao) window.Sessao.sair(); else carregar(true); };
      });
  }

  window.abrirAcessos = function () {
    if (!ehGestao(sessao())) { alert('Acesso restrito a gestores.'); return; }
    estilos();
    fechar();
    var o = document.createElement('div');
    o.id = 'ac-overlay';
    o.innerHTML = '<div id="ac-box"><div class="ac-head"><span>📈 Acessos</span>' +
      '<span><button class="ac-upd" id="ac-upd">Atualizar</button><button class="ac-x" id="ac-x" aria-label="Fechar">×</button></span></div>' +
      '<div class="ac-body" id="ac-corpo"></div></div>';
    o.addEventListener('click', function (e) { if (e.target === o) fechar(); });
    document.body.appendChild(o);
    document.getElementById('ac-x').onclick = fechar;
    document.getElementById('ac-upd').onclick = function () { cache = {}; carregar(true); cardTop5(); };
    carregar(false);
  };

  // ---------- ganchos com o painel ----------
  function aoMontarPainel() {
    registrarAbertura();
    cardTop5();
  }
  document.addEventListener('painel:montado', aoMontarPainel);
  // painel já desenhado antes deste arquivo carregar (o aviso normal chega depois do DOMContentLoaded)
  if (document.readyState !== 'loading' && document.getElementById('tela-painel')) aoMontarPainel();
})();
