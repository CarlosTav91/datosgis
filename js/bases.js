// Bases cartográficas del visor. Para agregar otra, copia un bloque y cambia sus datos.
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
const OSM = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const CARTO = OSM + ' &copy; <a href="https://carto.com/attributions">CARTO</a>';

const BASES = [
  { id: 'satelite', nombre: 'Satélite', url: ESRI + 'World_Imagery/MapServer/tile/{z}/{y}/{x}', max: 18, fondo: '#33452f', cred: 'Imágenes &copy; Esri, Maxar, Earthstar Geographics' },
  { id: 'topo', nombre: 'Topográfico', url: ESRI + 'World_Topo_Map/MapServer/tile/{z}/{y}/{x}', max: 18, fondo: '#dfe3cf', cred: '&copy; Esri y colaboradores' },
  { id: 'relieve', nombre: 'Curvas de nivel', url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', max: 17, fondo: '#d9d3b0', cred: OSM + ', SRTM | &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)' },
  { id: 'calles', nombre: 'Calles', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', max: 19, fondo: '#e9e4d8', cred: OSM },
  { id: 'oscuro', nombre: 'Oscuro', url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', max: 20, fondo: '#1b1d1f', cred: CARTO },
  { id: 'claro', nombre: 'Claro', url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', max: 20, fondo: '#e8eaea', cred: CARTO }
];
