// Vista previa del visor en la página de inicio.
(async () => {
  const m = L.map('mini', { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false }).setView([7.19, -73.12], 11);
  L.tileLayer(BASES[0].url, { maxZoom: BASES[0].max, attribution: BASES[0].cred }).addTo(m);
  try {
    for (const c of await (await fetch('data/capas.json')).json()) {
      const g = L.geoJSON(await (await fetch(c.archivo)).json(), { interactive: false, style: { color: c.color }, pointToLayer: (_, p) => L.circleMarker(p, { radius: 9, color: '#102018', weight: 3, fillColor: c.color, fillOpacity: 1 }) }).addTo(m);
      m.fitBounds(g.getBounds(), { padding: [30, 30] });
    }
  } catch { /* sin servidor local solo se ve la base */ }
})();
