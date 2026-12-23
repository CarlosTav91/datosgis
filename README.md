# Tipos de datos geográficos en SIG

Sitio web estático con dos partes:

- `index.html`: página educativa sobre los tipos de datos geográficos.
- `visor.html`: visor de datos espaciales hecho con [Leaflet](https://leafletjs.com) 1.9.4.

## Estructura

```
datos-geograficos-sig/
├── index.html            Página educativa
├── visor.html            Visor de datos espaciales
├── css/
│   ├── inicio.css
│   └── visor.css
├── js/
│   ├── inicio.js         Mapa interactivo, formatos y práctica
│   ├── portada-visor.js  Vista previa del visor en la página de inicio
│   ├── bases.js          Bases cartográficas
│   ├── geo.js            Coordenadas y distancias
│   └── visor.js          Lógica del visor
├── data/
│   ├── capas.json        Lista de capas del visor
│   └── prueba.geojson    Datos de prueba (11 puntos)
├── lib/leaflet/          Leaflet incluido en el proyecto
├── .nojekyll
└── .gitignore
```

## Publicar en GitHub Pages

1. Crea un repositorio público y vacío en GitHub, por ejemplo `datos-geograficos-sig`.
2. Desde esta carpeta, cambia `TU_USUARIO` y ejecuta:

   ```bash
   git init
   git add .
   git commit -m "Primera versión del sitio y el visor"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/datos-geograficos-sig.git
   git push -u origin main
   ```

3. En el repositorio: **Settings > Pages > Deploy from a branch**, rama `main`, carpeta `/ (root)`, y guarda.
4. El sitio queda en `https://TU_USUARIO.github.io/datos-geograficos-sig/`.

## Probar en el computador

El navegador bloquea la lectura de los datos si abres `visor.html` con doble clic. Usa la extensión Live Server de VS Code o ejecuta:

```bash
python -m http.server 8000
```

y abre `http://localhost:8000`.

## Agregar otra capa

1. Exporta la capa a GeoJSON en **EPSG:4326** y guárdala en `data/`.
2. Agrega un bloque a `data/capas.json`, separado por coma del anterior:

   ```json
   {
     "id": "estaciones",
     "nombre": "Estaciones",
     "archivo": "data/estaciones.geojson",
     "color": "#5cd6ff",
     "singular": "Estación",
     "campoTitulo": "NOMBRE"
   }
   ```

`campoTitulo` es el atributo que da nombre a cada entidad. Con `null`, el visor las numera.

## Bases cartográficas

Se configuran en `js/bases.js`: Esri (satélite y topográfico), OpenTopoMap, OpenStreetMap y CARTO (oscuro y claro). Cada proveedor tiene sus condiciones de uso; revísalas antes de un uso comercial o de mucho tráfico, y conserva los créditos que aparecen en el mapa.
