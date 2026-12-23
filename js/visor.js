(async () => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const num = (v, d = 0) => v.toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });
  const dist = m => m < 1000 ? num(m) + ' m' : num(m / 1000, 2) + ' km';
  const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const ROJO = '#ff4d5e';
  let tAviso;
  const avisar = (t, fijo) => { clearTimeout(tAviso); $('aviso').textContent = t; $('aviso').hidden = false; if (!fijo) tAviso = setTimeout(() => $('aviso').hidden = true, 5000); };

  /* ---------- Mapa y bases ---------- */
  const mapa = L.map('mapa', { zoomControl: false, attributionControl: true }).setView([7.19, -73.12], 11);
  L.control.zoom({ position: 'topleft', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(mapa);
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(mapa);
  const tesela = (b, z = 10, lat = 7.19, lon = -73.12) => {
    const n = 2 ** z, r = lat * Math.PI / 180;
    return b.url.replace('{s}', 'a').replace('{r}', '').replace('{z}', z)
      .replace('{x}', Math.floor((lon + 180) / 360 * n))
      .replace('{y}', Math.floor((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * n));
  };
  let capaBase, baseId;
  function ponerBase(id) {
    const b = BASES.find(b => b.id === id) || BASES[0];
    baseId = b.id;
    if (capaBase) capaBase.remove();
    $('mapa').style.background = b.fondo;
    let fallos = 0, bien = 0;
    capaBase = L.tileLayer(b.url, { maxNativeZoom: b.max, maxZoom: 20, attribution: b.cred, referrerPolicy: 'strict-origin-when-cross-origin' })
      .on('tileload', () => bien++)
      .on('tileerror', () => { if (++fallos === 6 && !bien) avisar(`La base "${b.nombre}" no responde. Revisa tu conexión o elige otra.`); })
      .addTo(mapa);
    $('bases').innerHTML = BASES.map(x => `<button data-b="${x.id}" aria-pressed="${x.id === b.id}"><span style="background-color:${x.fondo};background-image:url('${tesela(x)}')"></span><b>${x.nombre}</b></button>`).join('');
    try { localStorage.setItem('visor-base', b.id); } catch {}
  }
  let guardada; try { guardada = localStorage.getItem('visor-base'); } catch {}
  ponerBase(guardada);
  $('bases').onclick = e => { const b = e.target.closest('button'); if (b) { ponerBase(b.dataset.b); $('bases').querySelector(`[data-b=${baseId}]`).focus(); } };

  /* ---------- Capas ---------- */
  const capas = [], items = [];
  let sel = null, centro = null, circulo = null, modo = null;
  const estilo = it => {
    const s = it === sel, si = it.visible;
    return { radius: s ? 18 : 14, color: s ? '#fff' : '#102018', weight: s ? 4 : 3, fillColor: s ? ROJO : it.capa.color, fillOpacity: si ? (it.poli ? .45 : 1) : .15, opacity: si ? 1 : .2 };
  };
  const estiloLinea = it => ({ color: it === sel ? ROJO : it.capa.color, weight: it === sel ? 7 : 4, opacity: it.visible ? 1 : .2, fill: false });
  const pintar = it => it.lyr.setStyle ? it.lyr.setStyle(it.linea ? estiloLinea(it) : estilo(it)) : 0;

  function agregarCapa(def, datos) {
    if (datos.type === 'Feature') datos = { type: 'FeatureCollection', features: [datos] };
    if (datos.type !== 'FeatureCollection' || !Array.isArray(datos.features)) throw new Error('no es un FeatureCollection');
    const feats = datos.features.filter(f => f && f.geometry);
    if (!feats.length) throw new Error('no tiene geometrías');
    let c = feats[0].geometry; while (c.geometries) c = c.geometries[0]; c = c.coordinates; while (Array.isArray(c[0])) c = c[0];
    if (Math.abs(c[0]) > 180 || Math.abs(c[1]) > 90) throw new Error('sus coordenadas no están en grados; reproyéctalo a EPSG:4326');
    const capa = { ...def, grupo: L.featureGroup().addTo(mapa), activa: true, n: feats.length };
    feats.forEach((f, i) => {
      const t = f.geometry.type, it = { capa, f, n: i + 1, visible: true, linea: /Line/.test(t), poli: /Polygon/.test(t) };
      const campo = def.campoTitulo && f.properties?.[def.campoTitulo];
      it.titulo = campo != null && campo !== '' ? String(campo) : `${def.singular || 'Entidad'} ${it.n}`;
      it.lyr = L.geoJSON(f, { pointToLayer: (_, ll) => L.circleMarker(ll) });
      const b = it.lyr.getBounds(); it.pos = b.getCenter();
      if (t === 'Point' && feats.length <= 200) it.lyr.eachLayer(l => l.bindTooltip(String(it.n), { permanent: true, direction: 'center', className: 'num' }));
      it.lyr.on('click', e => { if (!modo) { L.DomEvent.stop(e); elegir(it); } });
      it.lyr.addTo(capa.grupo); items.push(it); pintar(it);
    });
    if (items.at(-1).poli) capa.grupo.bringToBack();
    capas.push(capa); listarCapas(); filtrar();
    return capa;
  }
  function listarCapas() {
    $('capas').innerHTML = capas.map((c, i) => `<div class="capa"><input type="checkbox" id="cp${i}" data-i="${i}" ${c.activa ? 'checked' : ''}><label for="cp${i}">${esc(c.nombre)}</label><input type="color" data-i="${i}" value="${esc(c.color)}" aria-label="Color de ${esc(c.nombre)}"></div>`).join('');
  }
  $('capas').oninput = e => {
    const c = capas[e.target.dataset.i];
    if (e.target.type === 'color') { c.color = e.target.value; filtrar(); return; }
    c.activa = e.target.checked;
    c.activa ? c.grupo.addTo(mapa) : c.grupo.remove();
    if (!c.activa && sel?.capa === c) elegir(null);
    filtrar();
  };
  const verTodo = () => {
    const b = L.latLngBounds([]); capas.filter(c => c.activa).forEach(c => b.extend(c.grupo.getBounds()));
    if (b.isValid()) mapa.fitBounds(b, { padding: [60, 60], maxZoom: 16, animate: !quieto });
  };
  $('btn-todo').onclick = verTodo;

  /* ---------- Consulta ---------- */
  function filtrar() {
    const q = $('buscar').value.trim().toLowerCase(), r = $('km').value * 1000;
    const activos = items.filter(i => i.capa.activa);
    activos.forEach(it => {
      const txt = [it.titulo, ...Object.entries(it.f.properties || {}).map(([k, v]) => `${k}: ${v}`)].join(' | ').toLowerCase();
      it.d = centro ? distanciaA(it.f.geometry, [centro.lng, centro.lat]) : null;
      it.visible = (!q || (/^\d+$/.test(q) ? it.n === +q || Object.values(it.f.properties || {}).some(v => String(v) === q) : txt.includes(q))) && (!centro || it.d <= r);
      pintar(it);
      it.lyr.eachLayer(l => l.getTooltip?.()?.getElement()?.classList.toggle('tenue', !it.visible));
    });
    const res = resultados();
    $('n').textContent = num(res.length);
    $('de').textContent = `de ${num(activos.length)} ${activos.length === 1 ? 'entidad' : 'entidades'}`;
    $('lista').innerHTML = res.slice(0, 300).map(it => `<li><button data-k="${items.indexOf(it)}" aria-current="${it === sel}"><i style="background:${esc(it.capa.color)}">${it.n}</i><span>${esc(it.titulo)}<code>${it.pos.lat.toFixed(5)}, ${it.pos.lng.toFixed(5)}</code></span><small>${it.d != null ? dist(it.d) : ''}</small></button></li>`).join('')
      + (res.length > 300 ? `<li>Se listan las primeras 300. La descarga incluye todas.</li>` : '')
      || '<li style="padding:14px 0">Nada coincide. Amplía el radio o cambia la búsqueda.</li>';
    $('btn-limpiar').hidden = !q && !centro;
    $('exp-geojson').disabled = $('exp-csv').disabled = !res.length;
    if (circulo) circulo.setRadius(r);
    $('km-txt').textContent = num($('km').value * 1, 1) + ' km';
    $('ayuda-radio').textContent = centro ? 'Toca otro lugar para mover el centro.' : 'Toca el mapa para fijar el centro.';
  }
  const resultados = () => { const r = items.filter(i => i.capa.activa && i.visible); return centro ? r.sort((a, b) => a.d - b.d) : r; };
  $('buscar').oninput = $('km').oninput = filtrar;
  $('lista').onclick = e => { const b = e.target.closest('button'); if (b) { const k = b.dataset.k; elegir(items[k], true); $('lista').querySelector(`[data-k="${k}"]`)?.focus(); } };

  function ponerModo(m) {
    if (modo === 'medir' && m !== 'medir') borrarMedida();
    modo = m;
    $('btn-radio').setAttribute('aria-pressed', m === 'radio'); $('btn-medir').setAttribute('aria-pressed', m === 'medir');
    $('mapa').classList.toggle('apuntar', !!m); $('caja-radio').hidden = m !== 'radio' && !centro;
    m === 'medir' ? mapa.doubleClickZoom.disable() : mapa.doubleClickZoom.enable();
  }
  $('btn-radio').onclick = () => { ponerModo(modo === 'radio' ? null : 'radio'); filtrar(); };
  $('btn-limpiar').onclick = () => { $('buscar').value = ''; centro = null; circulo?.remove(); circulo = null; ponerModo(null); filtrar(); };

  /* ---------- Medir ---------- */
  let traza = [], linea = null;
  const borrarMedida = () => { traza = []; linea?.remove(); linea = null; };
  $('btn-medir').onclick = () => { ponerModo(modo === 'medir' ? null : 'medir'); if (modo) avisar('Toca varios puntos para medir. Pulsa Medir otra vez para borrar.'); };
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (modo) ponerModo(null); else elegir(null); } });

  mapa.on('click', e => {
    if (modo === 'radio') {
      centro = e.latlng.wrap();
      if (!circulo) circulo = L.circle(centro, { radius: 1, color: '#fff', weight: 3, dashArray: '8 6', fillColor: '#fff', fillOpacity: .12, interactive: false }).addTo(mapa);
      circulo.setLatLng(centro); filtrar();
    } else if (modo === 'medir') {
      traza.push(e.latlng);
      if (!linea) linea = L.polyline([e.latlng], { color: ROJO, weight: 5, interactive: false }).addTo(mapa).bindTooltip('', { permanent: true, direction: 'right', offset: [10, 0], className: 'medida' });
      linea.setLatLngs(traza);
      const m = traza.slice(1).reduce((s, p, i) => s + p.distanceTo(traza[i]), 0);
      linea.setTooltipContent(dist(m)); linea.openTooltip(e.latlng);
    } else elegir(null);
  });
  mapa.on('mousemove', e => { const p = e.latlng.wrap(); $('cursor').textContent = `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`; }).on('mouseout', () => $('cursor').textContent = '');

  /* ---------- Ficha ---------- */
  function elegir(it, volar) {
    const antes = sel; sel = it;
    if (antes) pintar(antes);
    if (it) {
      pintar(it); it.lyr.bringToFront();
      if (volar) {
        const b = it.lyr.getBounds(), z = Math.max(mapa.getZoom(), 14);
        it.f.geometry.type === 'Point' ? (quieto ? mapa.setView(it.pos, z) : mapa.flyTo(it.pos, z, { duration: .9 })) : mapa.fitBounds(b, { maxZoom: 16, padding: [60, 60] });
      }
    }
    $('lista').querySelectorAll('button').forEach(b => b.setAttribute('aria-current', items[b.dataset.k] === it));
    $('ficha').hidden = !it; if (!it) return;
    const { lat, lng } = it.pos, on = aOrigenNacional(lat, lng), pt = it.f.geometry.type === 'Point';
    const enCol = lat > -5 && lat < 14 && lng > -83 && lng < -66;
    let cerca = null;
    if (pt) items.forEach(o => { if (o !== it && o.capa.activa) { const d = distanciaA(o.f.geometry, [lng, lat]); if (!cerca || d < cerca.d) cerca = { d, o }; } });
    const filas = [
      ...Object.entries(it.f.properties || {}).map(([k, v]) => [k, v == null ? 'sin dato' : typeof v === 'object' ? JSON.stringify(v) : v]),
      ['Geometría', it.f.geometry.type],
      [pt ? 'Latitud' : 'Lat. del centro', aGMS(lat, 'N', 'S')], [pt ? 'Longitud' : 'Lon. del centro', aGMS(lng, 'E', 'O')],
      ['Decimal', `${lat.toFixed(6)}, ${lng.toFixed(6)}`],
      ...(enCol ? [['Origen Nacional', `${num(on.este, 2)} E  ${num(on.norte, 2)} N`]] : []),
      ...(cerca ? [['Más cercano', `${cerca.o.titulo}, a ${dist(cerca.d)}`]] : [])
    ];
    $('ficha').innerHTML = `<button class="x" aria-label="Cerrar ficha">×</button><h2>${esc(it.titulo)}</h2><p>${esc(it.capa.nombre)}</p><dl>${filas.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl><button class="cp">Copiar coordenadas</button>`;
    $('ficha').querySelector('.x').onclick = () => elegir(null);
    $('ficha').querySelector('.cp').onclick = async e => { const b = e.target; try { await navigator.clipboard.writeText(`${lat.toFixed(6)}, ${lng.toFixed(6)}`); b.textContent = 'Copiadas'; } catch { b.textContent = 'No se pudo copiar'; } };
  }

  /* ---------- Exportar ---------- */
  const bajar = (txt, nombre, tipo) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: tipo })); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $('exp-geojson').onclick = () => bajar(JSON.stringify({ type: 'FeatureCollection', features: resultados().map(i => i.f) }, null, 1), 'consulta.geojson', 'application/geo+json');
  $('exp-csv').onclick = () => {
    const r = resultados(), campos = [...new Set(r.flatMap(i => Object.keys(i.f.properties || {})))];
    const q = v => { v = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
    const filas = [['capa', 'numero', ...campos, 'longitud', 'latitud', 'este_9377', 'norte_9377'], ...r.map(i => { const o = aOrigenNacional(i.pos.lat, i.pos.lng); return [i.capa.nombre, i.n, ...campos.map(c => i.f.properties?.[c]), i.pos.lng, i.pos.lat, o.este.toFixed(3), o.norte.toFixed(3)]; })];
    bajar('\ufeff' + filas.map(f => f.map(q).join(',')).join('\r\n'), 'consulta.csv', 'text/csv');
  };

  /* ---------- Archivos propios ---------- */
  const COL = ['#5cd6ff', '#ffb84d', '#ff9ad5', '#b79bff'];
  async function abrir(files) {
    for (const f of files) try {
      const c = agregarCapa({ nombre: f.name.replace(/\.(geo)?json$/i, ''), color: COL[(capas.length + 3) % 4] }, JSON.parse(await f.text()));
      mapa.fitBounds(c.grupo.getBounds(), { padding: [60, 60], maxZoom: 16 }); $('aviso').hidden = true;
    } catch (e) { avisar(`No se pudo abrir ${f.name}: ${e instanceof SyntaxError ? 'no es un JSON válido' : e.message}.`); }
  }
  $('archivo').onchange = e => { abrir([...e.target.files]); e.target.value = ''; };
  const M = document.querySelector('main');
  addEventListener('dragover', e => { e.preventDefault(); M.classList.add('soltar'); });
  addEventListener('dragleave', e => { if (!e.relatedTarget) M.classList.remove('soltar'); });
  addEventListener('drop', e => { e.preventDefault(); M.classList.remove('soltar'); abrir([...e.dataTransfer.files]); });

  /* ---------- Inicio ---------- */
  document.querySelector('.tabs').onclick = e => {
    const t = e.target.dataset.tab; if (!t) return;
    document.querySelectorAll('.tabs button').forEach(b => { const s = b.dataset.tab === t; b.setAttribute('aria-pressed', s); $('tab-' + b.dataset.tab).hidden = !s; });
  };
  new ResizeObserver(() => mapa.invalidateSize()).observe($('mapa'));
  filtrar();
  try {
    const leer = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} respondió ${r.status}`); return r.json(); };
    for (const def of await leer('data/capas.json')) try { agregarCapa(def, await leer(def.archivo)); } catch (e) { avisar(`No se cargó la capa "${def.nombre}": ${e.message}.`, true); }
    verTodo();
  } catch (e) {
    avisar(location.protocol === 'file:' ? 'El navegador bloquea los datos al abrir el archivo con doble clic. Usa Live Server o publícalo en GitHub Pages; también puedes arrastrar aquí tu GeoJSON.' : `No se pudo leer data/capas.json: ${e.message}`, true);
  }
})();
