// Funciones geográficas sin dependencias.

// WGS 84 / MAGNA-SIRGAS (grados) a EPSG:9377, Origen Nacional de Colombia (metros).
// Transversa de Mercator: lat 4, lon -73, k 0.9992, FE 5.000.000, FN 2.000.000, elipsoide GRS80.
function aOrigenNacional(lat, lon) {
  const a = 6378137, f = 1 / 298.257222101, n = f / (2 - f), k = 0.9992, r = Math.PI / 180;
  const A = a / (1 + n) * (1 + n ** 2 / 4 + n ** 4 / 64);
  const al = [n / 2 - 2 * n ** 2 / 3 + 5 * n ** 3 / 16, 13 * n ** 2 / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240];
  const c = 2 * Math.sqrt(n) / (1 + n);
  const proy = (la, dl) => {
    const s = Math.sin(la), t = Math.sinh(Math.atanh(s) - c * Math.atanh(c * s));
    const xi = Math.atan2(t, Math.cos(dl)), eta = Math.atanh(Math.sin(dl) / Math.sqrt(1 + t * t));
    let N = xi, E = eta;
    al.forEach((v, i) => { const j = 2 * (i + 1); N += v * Math.sin(j * xi) * Math.cosh(j * eta); E += v * Math.cos(j * xi) * Math.sinh(j * eta); });
    return [k * A * E, k * A * N];
  };
  const p = proy(lat * r, (lon + 73) * r), o = proy(4 * r, 0);
  return { este: 5e6 + p[0], norte: 2e6 + p[1] - o[1] };
}

function aGMS(v, pos, neg) {
  let s = Math.round(Math.abs(v) * 36000) / 10;
  const g = Math.floor(s / 3600); s -= g * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  return `${g}° ${String(m).padStart(2, '0')}' ${s.toFixed(1).padStart(4, '0')}" ${v < 0 ? neg : pos}`;
}

// Distancia mínima en metros entre un lugar [lon, lat] y una geometría GeoJSON (0 si está dentro de un polígono).
function distanciaA(geom, [lon, lat]) {
  const ky = 111195, kx = ky * Math.cos(lat * Math.PI / 180);
  const xy = p => [(p[0] - lon) * kx, (p[1] - lat) * ky];
  const pto = p => L.latLng(lat, lon).distanceTo([p[1], p[0]]);
  const linea = l => {
    let m = Infinity;
    for (let i = 1; i < l.length; i++) {
      const [a, b] = xy(l[i - 1]), [c, d] = xy(l[i]), u = c - a, v = d - b, q = u * u + v * v;
      const t = q ? Math.max(0, Math.min(1, -(a * u + b * v) / q)) : 0;
      m = Math.min(m, Math.hypot(a + t * u, b + t * v));
    }
    return m;
  };
  const poli = an => {
    let dentro = false;
    for (const l of an) for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
      const [a, b] = l[i], [c, d] = l[j];
      if (b > lat !== d > lat && lon < (c - a) * (lat - b) / (d - b) + a) dentro = !dentro;
    }
    return dentro ? 0 : Math.min(...an.map(linea));
  };
  const C = geom.coordinates;
  switch (geom.type) {
    case 'Point': return pto(C);
    case 'MultiPoint': return Math.min(...C.map(pto));
    case 'LineString': return linea(C);
    case 'MultiLineString': return Math.min(...C.map(linea));
    case 'Polygon': return poli(C);
    case 'MultiPolygon': return Math.min(...C.map(poli));
    case 'GeometryCollection': return Math.min(...geom.geometries.map(g => distanciaA(g, [lon, lat])));
  }
  return Infinity;
}
