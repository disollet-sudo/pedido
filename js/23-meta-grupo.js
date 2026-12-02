/* =============================================
   Di Solle — 23. META DO GRUPO (painel do representante)
   Para representantes de um gestor listado em GRUPOS_META (Apps Script,
   01_Config.gs), o "meu_resumo" devolve também "grupo": meta somada de
   todos os representantes do gestor, vendido, pedidos, cada representante
   e as vendas por dia. Aqui vira uma linha compacta no topo do painel
   (acima da logo), com um olho que abre:
   - número principal + barra de progresso com a marca do "ritmo de hoje";
   - gráfico do acumulado do mês contra o ritmo necessário para bater a meta;
   - barras por representante (vendido x meta de cada um).
   Chamado pelo 19-login.js (carregarMeuResumo). Carregar antes do 16-init.js.
   ============================================= */
(function () {
  'use strict';

  var VERDE = '#1D9E75', VERDE_ESC = '#0f6e56', REF = '#475467', TXT = '#222', SUAVE = '#6b7280', GRADE = '#e5ebe8';
  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  var NS = 'http://www.w3.org/2000/svg';

  function brl(v) { return (v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  function curto(v) {
    v = v || 0;
    if (Math.abs(v) >= 1e6) return 'R$ ' + (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi';
    if (Math.abs(v) >= 1e3) return 'R$ ' + (v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
    return 'R$ ' + Math.round(v).toLocaleString('pt-BR');
  }
  function pct(v, m) { return m > 0 ? Math.round((v / m) * 100) : null; }
  function svg(tag, at) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); return e; }
  function txt(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function estilos() {
    if (document.getElementById('mg-style')) return;
    var st = document.createElement('style');
    st.id = 'mg-style';
    st.textContent =
      '#pn-grupo{background:#fff;border-radius:12px;box-shadow:0 2px 12px rgba(0,0,0,.06);padding:12px 16px;margin-bottom:14px;font-family:Arial,sans-serif;color:' + TXT + '}' +
      '.mg-lin{display:flex;align-items:center;gap:10px;flex-wrap:wrap}' +
      '.mg-lin .rot{font-size:13px;font-weight:bold;color:' + VERDE_ESC + ';white-space:nowrap}' +
      '.mg-lin .val{font-size:15px;font-weight:bold;color:' + TXT + ';white-space:nowrap}.mg-lin .val span{font-weight:normal;color:' + SUAVE + ';font-size:13px}' +
      '.mg-olho{margin-left:auto;border:1px solid #d7e3dd;background:#fff;border-radius:20px;padding:4px 12px;font-size:13px;color:' + VERDE_ESC + ';cursor:pointer;font-family:inherit;white-space:nowrap}' +
      '.mg-olho:hover{border-color:' + VERDE + '}' +
      '.mg-mais{border-top:1px solid #eef3f0;margin-top:12px;padding-top:4px}' +
      '.mg-top{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}' +
      '.mg-top h2{margin:0;font-size:17px;color:' + VERDE_ESC + '}.mg-top small{color:' + SUAVE + ';font-size:12px}' +
      '.mg-hero{display:flex;align-items:flex-end;gap:14px;flex-wrap:wrap;margin:12px 0 6px}' +
      '.mg-hero b{font-size:30px;color:' + VERDE_ESC + ';line-height:1}.mg-hero span{color:' + SUAVE + ';font-size:14px}' +
      '.mg-st{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:bold;border-radius:20px;padding:2px 9px;white-space:nowrap}' +
      '.mg-st.ok{background:#E1F5EE;color:' + VERDE_ESC + '}.mg-st.baixo{background:#FEF3C7;color:#92400E}' +
      '.mg-trk{position:relative;height:8px;background:#e9efec;border-radius:20px;margin:10px 0 18px}' +
      '.mg-fil{position:absolute;left:0;top:0;bottom:0;background:' + VERDE + ';border-radius:20px}' +
      '.mg-mk{position:absolute;top:-4px;bottom:-4px;width:2px;background:' + REF + ';border-radius:2px}' +
      '.mg-mk i{position:absolute;top:14px;left:50%;transform:translateX(-50%);font-style:normal;font-size:10px;color:' + REF + ';white-space:nowrap}' +
      '.mg-sub{font-size:13px;color:' + SUAVE + ';margin:10px 0 6px}' +
      '.mg-sec{font-size:13px;font-weight:bold;color:' + TXT + ';margin:18px 0 6px}' +
      '.mg-leg{display:flex;gap:16px;flex-wrap:wrap;font-size:12px;color:' + SUAVE + ';margin-bottom:4px}' +
      '.mg-leg span{display:inline-flex;align-items:center;gap:6px}' +
      '.mg-leg i{display:inline-block;width:18px;height:0;border-top:2px solid ' + VERDE + '}.mg-leg i.ref{border-top:2px dashed ' + REF + '}' +
      '.mg-graf{position:relative}.mg-graf svg{width:100%;height:auto;display:block;overflow:visible}' +
      '.mg-tip{position:absolute;pointer-events:none;background:#fff;border:1px solid #dfe7e3;box-shadow:0 4px 14px rgba(0,0,0,.12);border-radius:8px;padding:7px 10px;font-size:12px;color:' + TXT + ';white-space:nowrap;display:none;z-index:2}' +
      '.mg-tip b{display:block;margin-bottom:2px}' +
      '.mg-row{display:grid;grid-template-columns:110px 1fr auto;align-items:center;gap:10px;padding:6px 0}' +
      '.mg-row .nm{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.mg-row .nm em{font-style:normal;font-size:10px;font-weight:bold;background:#E1F5EE;color:' + VERDE_ESC + ';border-radius:20px;padding:1px 6px;margin-left:4px}' +
      '.mg-row .bar{position:relative;height:10px;background:#eef3f0;border-radius:6px}' +
      '.mg-row .bar .v{position:absolute;left:0;top:0;bottom:0;background:' + VERDE + ';border-radius:0 4px 4px 0}' +
      '.mg-row .bar .m{position:absolute;top:-3px;bottom:-3px;width:2px;background:' + REF + '}' +
      '.mg-row .vl{font-size:12px;color:' + SUAVE + ';text-align:right;min-width:92px}.mg-row .vl b{color:' + TXT + '}' +
      '.mg-row.eu .nm{font-weight:bold}' +
      '@media(max-width:520px){#pn-grupo{padding:16px}.mg-row{grid-template-columns:80px 1fr auto}.mg-hero b{font-size:26px}}';
    document.head.appendChild(st);
  }

  // ---------- gráfico do acumulado ----------
  function graficoAcumulado(box, g) {
    // desenha na largura real do cartão (no celular as letras não encolhem)
    var W = Math.max(300, Math.round(box.clientWidth || 640)), H = W < 480 ? 200 : 230, L = 62, R = 14, T = 22, B = 28;
    var dias = g.diasMes, hoje = Math.min(g.hoje, dias);
    var acum = [], s = 0;
    for (var i = 0; i < hoje; i++) { s += g.porDia[i] || 0; acum.push(s); }
    // eixo com valores redondos (10 mil, 20 mil, 25 mil, 50 mil...)
    var bruto = Math.max(g.meta, s, 1) * 1.05 / 4;
    var mag = Math.pow(10, Math.floor(Math.log10(bruto)));
    var passo = [1, 2, 2.5, 5, 10].map(function (f) { return f * mag; }).filter(function (v) { return v >= bruto; })[0];
    var maxY = passo * 4;
    var x = function (d) { return L + (d / dias) * (W - L - R); };      // d = 0..dias (fim do dia d)
    var y = function (v) { return T + (1 - v / maxY) * (H - T - B); };

    var el = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Vendido acumulado no mês ' + curto(s) + (g.meta ? ' de uma meta de ' + curto(g.meta) : '') });

    // grade e eixo Y (recessivos)
    for (var k = 0; k <= 4; k++) {
      var v = passo * k, yy = y(v);
      el.appendChild(svg('line', { x1: L, x2: W - R, y1: yy, y2: yy, stroke: GRADE, 'stroke-width': 1 }));
      var t = svg('text', { x: L - 8, y: yy + 4, 'text-anchor': 'end', 'font-size': 11, fill: SUAVE }); t.textContent = curto(v); el.appendChild(t);
    }
    // eixo X: alguns dias
    [1, 5, 10, 15, 20, 25, dias].forEach(function (d) {
      if (d > dias) return;
      var t = svg('text', { x: x(d - 0.5), y: H - 8, 'text-anchor': 'middle', 'font-size': 11, fill: SUAVE }); t.textContent = d; el.appendChild(t);
    });

    // ritmo da meta (referência tracejada) + rótulo direto
    if (g.meta > 0) {
      el.appendChild(svg('line', { x1: x(0), y1: y(0), x2: x(dias), y2: y(g.meta), stroke: REF, 'stroke-width': 2, 'stroke-dasharray': '6 5' }));
      var tm = svg('text', { x: x(dias), y: y(g.meta) - 8, 'text-anchor': 'end', 'font-size': 11, fill: REF, 'font-weight': 'bold' }); tm.textContent = 'Meta ' + curto(g.meta); el.appendChild(tm);
    }

    // acumulado: área suave + linha
    if (hoje > 0) {
      var pts = [[x(0), y(0)]];
      acum.forEach(function (v, i) { pts.push([x(i + 1), y(v)]); });
      var dLinha = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
      el.appendChild(svg('path', { d: dLinha + ' L' + x(hoje).toFixed(1) + ' ' + y(0) + ' Z', fill: VERDE, 'fill-opacity': 0.1 }));
      el.appendChild(svg('path', { d: dLinha, fill: 'none', stroke: VERDE, 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      var ult = pts[pts.length - 1];
      el.appendChild(svg('circle', { cx: ult[0], cy: ult[1], r: 5, fill: VERDE, stroke: '#fff', 'stroke-width': 2 }));
      var tv = svg('text', { x: ult[0], y: ult[1] - 11, 'text-anchor': ult[0] > W - R - 50 ? 'end' : (ult[0] < L + 40 ? 'start' : 'middle'), 'font-size': 12, 'font-weight': 'bold', fill: TXT }); tv.textContent = curto(s); el.appendChild(tv);
    }

    // camada de hover: um alvo por dia, linha-guia e balão
    var guia = svg('line', { y1: T, y2: H - B, stroke: '#9aa8a2', 'stroke-width': 1, 'stroke-dasharray': '2 3', visibility: 'hidden' });
    var ponto = svg('circle', { r: 4, fill: VERDE, stroke: '#fff', 'stroke-width': 2, visibility: 'hidden' });
    el.appendChild(guia); el.appendChild(ponto);
    var tip = document.createElement('div'); tip.className = 'mg-tip';
    for (var d = 1; d <= dias; d++) (function (d) {
      var alvo = svg('rect', { x: x(d - 1), y: T, width: (W - L - R) / dias, height: H - T - B, fill: 'transparent' });
      alvo.addEventListener('mouseenter', mostrar); alvo.addEventListener('touchstart', mostrar, { passive: true });
      alvo.addEventListener('mouseleave', esconder);
      function mostrar() {
        var gx = x(d);
        guia.setAttribute('x1', gx); guia.setAttribute('x2', gx); guia.setAttribute('visibility', 'visible');
        var html = '<b>Dia ' + d + '</b>';
        if (d <= hoje) {
          ponto.setAttribute('cx', gx); ponto.setAttribute('cy', y(acum[d - 1])); ponto.setAttribute('visibility', 'visible');
          html += 'Vendido no dia: ' + brl(g.porDia[d - 1]) + '<br>Acumulado: ' + brl(acum[d - 1]);
        } else { ponto.setAttribute('visibility', 'hidden'); html += 'Ainda não chegou'; }
        if (g.meta > 0) html += '<br>Ritmo da meta: ' + brl(g.meta * d / dias);
        tip.innerHTML = html; tip.style.display = 'block';
        var r = el.getBoundingClientRect(), esc = r.width / W;
        var left = gx * esc + 12; if (left + 190 > r.width) left = gx * esc - 200;
        tip.style.left = Math.max(0, left) + 'px'; tip.style.top = (T * esc) + 'px';
      }
      function esconder() { guia.setAttribute('visibility', 'hidden'); ponto.setAttribute('visibility', 'hidden'); tip.style.display = 'none'; }
      el.appendChild(alvo);
    })(d);

    var g0 = document.createElement('div'); g0.className = 'mg-graf';
    g0.appendChild(el); g0.appendChild(tip);
    box.appendChild(g0);
  }

  // ---------- barras por representante ----------
  function barras(box, g) {
    var lista = g.membros.slice().sort(function (a, b) { return b.vendido - a.vendido; });
    var escala = Math.max.apply(null, lista.map(function (m) { return Math.max(m.meta, m.vendido); }).concat([1]));
    lista.forEach(function (m) {
      var p = pct(m.vendido, m.meta);
      var row = document.createElement('div');
      row.className = 'mg-row' + (m.eu ? ' eu' : '');
      row.title = m.nome + ': ' + brl(m.vendido) + (m.meta ? ' de ' + brl(m.meta) + ' (' + p + '%)' : ' · meta não cadastrada') +
                  ' · ' + m.pedidos + (m.pedidos === 1 ? ' pedido' : ' pedidos');
      row.innerHTML = '<div class="nm">' + txt(m.nome) + (m.eu ? '<em>você</em>' : '') + '</div>' +
        '<div class="bar"><div class="v" style="width:' + (m.vendido / escala * 100).toFixed(1) + '%"></div>' +
        (m.meta ? '<div class="m" style="left:calc(' + (m.meta / escala * 100).toFixed(1) + '% - 1px)"></div>' : '') + '</div>' +
        '<div class="vl"><b>' + curto(m.vendido) + '</b>' + (p !== null ? ' · ' + p + '%' : '') + '</div>';
      box.appendChild(row);
    });
  }

  var CHAVE_ABERTO = 'mg_aberto';
  function lerAberto() { try { return localStorage.getItem(CHAVE_ABERTO) === '1'; } catch (e) { return false; } }
  function gravarAberto(v) { try { localStorage.setItem(CHAVE_ABERTO, v ? '1' : '0'); } catch (e) {} }

  // Linha compacta no topo do painel (acima da logo); o olho abre os detalhes e os gráficos
  window.renderMetaGrupo = function (g) {
    var old = document.getElementById('pn-grupo'); if (old) old.remove();
    var wrap = document.querySelector('#tela-painel .pn-wrap');
    if (!g || !wrap) return;
    estilos();
    var dias = g.diasMes, hoje = Math.min(g.hoje, dias);
    var esperado = g.meta > 0 ? g.meta * hoje / dias : 0;
    var p = pct(g.vendido, g.meta);
    var falta = Math.max(g.meta - g.vendido, 0), restam = Math.max(dias - hoje, 0);
    var mes = MESES[new Date().getMonth()];

    var c = document.createElement('div');
    c.id = 'pn-grupo';
    var h = '<div class="mg-lin"><span class="rot">🎯 Meta do grupo · ' + mes + '</span>' +
            '<span class="val">' + brl(g.vendido) + ' <span>' +
            (g.meta > 0 ? 'de ' + brl(g.meta) + ' · <b>' + p + '%</b>' : '· meta não cadastrada') + '</span></span>';
    if (g.meta > 0) {
      h += g.vendido >= esperado
        ? '<span class="mg-st ok">✓ No ritmo</span>'
        : '<span class="mg-st baixo">⚠ Abaixo do ritmo</span>';
    }
    h += '<button type="button" class="mg-olho" aria-expanded="false">👁 Ver detalhes</button></div>';
    if (g.meta > 0) {
      h += '<div class="mg-trk" aria-hidden="true"><div class="mg-fil" style="width:' + Math.min(p, 100) + '%"></div>' +
           '<div class="mg-mk" style="left:calc(' + Math.min(esperado / g.meta * 100, 100).toFixed(1) + '% - 1px)"><i>hoje</i></div></div>';
    }
    c.innerHTML = h;
    wrap.insertBefore(c, wrap.firstChild);

    var mais = document.createElement('div');
    mais.className = 'mg-mais';
    mais.hidden = true;
    c.appendChild(mais);
    var montado = false;
    function montar() {
      if (montado) return;
      montado = true;
      var t = '<div class="mg-sub">Equipe ' + txt(g.gestor) + ' · ' + g.membros.length + ' representante' + (g.membros.length === 1 ? '' : 's') +
              ' · ' + g.pedidos + (g.pedidos === 1 ? ' pedido' : ' pedidos') + '</div>';
      if (g.meta > 0) {
        t += '<div class="mg-sub">' + (g.vendido < esperado ? 'Faltam <b>' + curto(esperado - g.vendido) + '</b> para o esperado de hoje. ' : '') +
             (falta > 0
               ? 'Para bater a meta faltam <b>' + brl(falta) + '</b>' + (restam > 0 ? ' em ' + restam + ' dia' + (restam === 1 ? '' : 's') + ' · cerca de <b>' + curto(falta / restam) + ' por dia</b>' : '')
               : '🎉 Meta do grupo batida!') + '</div>';
      }
      t += '<div class="mg-sec">Como está indo o mês</div>' +
           '<div class="mg-leg"><span><i></i>Vendido acumulado</span>' + (g.meta > 0 ? '<span><i class="ref"></i>Ritmo para bater a meta</span>' : '') + '</div>';
      mais.innerHTML = t;
      var area = document.createElement('div'); mais.appendChild(area);
      graficoAcumulado(area, g);
      var sec = document.createElement('div'); sec.className = 'mg-sec'; sec.textContent = 'Por representante';
      mais.appendChild(sec);
      if (g.membros.some(function (m) { return m.meta > 0; })) {
        var lg = document.createElement('div'); lg.className = 'mg-leg';
        lg.innerHTML = '<span><i style="width:14px;height:8px;border:0;background:' + VERDE + ';border-radius:2px"></i>Vendido</span>' +
                       '<span><i style="width:2px;height:12px;border:0;background:' + REF + '"></i>Meta de cada um</span>';
        mais.appendChild(lg);
      }
      barras(mais, g);
    }
    var olho = c.querySelector('.mg-olho');
    function abrir(v) {
      mais.hidden = !v;
      if (v) montar();                       // o gráfico só é desenhado quando aparece (precisa da largura)
      olho.textContent = v ? '🙈 Ocultar' : '👁 Ver detalhes';
      olho.setAttribute('aria-expanded', v ? 'true' : 'false');
    }
    olho.onclick = function () { var v = mais.hidden; abrir(v); gravarAberto(v); };
    abrir(lerAberto());
  };
})();
