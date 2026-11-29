---
title: Mappa di Wadon
---
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />

<img id="wadon-map-source" src="Images/Map.webp" style="display: none;" />

<div id="wadon-map" style="height: 800px; width: 100%; border-radius: 8px; border: 1px solid var(--lightgray); z-index: 1; background: #1a1a1a;"></div>
<div id="wadon-measure" style="margin-top: 8px; font-size: 0.9em; color: var(--gray);">
  Clicca due punti sulla mappa per misurare la distanza (Scala: 1.5625 km/px).
</div>

<script>
  (function() {
    function initWadonMap() {
      const mapContainer = document.getElementById("wadon-map");
      const imgSource = document.getElementById("wadon-map-source");
      if (!mapContainer || !imgSource || mapContainer._leaflet_id) return;

      const imgWidth = 7680;
      const imgHeight = 4320;
      const scaleKmPerPx = 1.5625;
      const bounds = [[0, 0], [imgHeight, imgWidth]];

      const map = L.map("wadon-map", {
        crs: L.CRS.Simple,
        minZoom: -3,
        maxZoom: 30,
        zoomSnap: 0.5,
        zoomDelta: 0.5
      });

      // Legge l'URL reale risolto direttamente da Quartz!
      const resolvedUrl = imgSource.getAttribute("src");
      L.imageOverlay("https://tankdadenk07.github.io/wadon/static/map.webp", bounds).addTo(map);
      map.setView([imgHeight / 2, imgWidth / 2], -2);

      const luoghi = [
        // { nome: "Capitale", coords: [2160, 3840], url: "/wadon/Wadon/Luogo" }
      ];

      luoghi.forEach(luogo => {
        L.marker(luogo.coords)
          .addTo(map)
          .bindPopup(`<a href="${luogo.url}"><b>${luogo.nome}</b></a>`);
      });

      let punti = [];
      let linea = null;
      const infoBox = document.getElementById("wadon-measure");

      map.on("click", (e) => {
        if (punti.length === 2) {
          punti = [];
          if (linea) map.removeLayer(linea);
        }
        punti.push(e.latlng);
        if (punti.length === 2) {
          const dy = punti[1].lat - punti[0].lat;
          const dx = punti[1].lng - punti[0].lng;
          const distKm = (Math.sqrt(dx * dx + dy * dy) * scaleKmPerPx).toFixed(2);
          linea = L.polyline(punti, { color: "#e63946", weight: 3, dashArray: "6, 6" }).addTo(map);
          infoBox.innerHTML = `Distanza misurata: <b>${distKm} km</b> (clicca di nuovo per azzerare)`;
        } else {
          infoBox.innerHTML = `Punto iniziale impostato (${Math.round(e.latlng.lat)}, ${Math.round(e.latlng.lng)}). Clicca il secondo punto...`;
        }
      });
    }

    function loadLeafletAndRun() {
      if (window.L) {
        initWadonMap();
      } else {
        const script = document.createElement("script");
        script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
        script.onload = initWadonMap;
        document.head.appendChild(script);
      }
    }

    document.addEventListener("nav", loadLeafletAndRun);
    loadLeafletAndRun();
  })();
</script>