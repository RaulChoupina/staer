// MAPA
var map = L.map('map').setView([41.1579, -8.6291], 7);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 18
}).addTo(map);

// Ícone do avião
var planeIcon = L.icon({
  iconUrl: '/static/icons/plane.svg',
  iconSize: [36, 36],
  iconAnchor: [18, 18]
});

var markers = {}; // hex -> marker

function updateAircraft() {
  fetch('/api/aircraft')
    .then(r => r.json())
    .then(list => {
      // list é um ARRAY de aeronaves (porque o Flask devolve jsonify(list))
      const active = new Set();

      list.forEach(ac => {
        if (!ac.hex || ac.lat == null || ac.lon == null) return;

        active.add(ac.hex);

        const pos = [ac.lat, ac.lon];
        const heading = ac.track || 0;

        if (!markers[ac.hex]) {
          markers[ac.hex] = L.marker(pos, {
            icon: planeIcon,
            rotationAngle: heading,
            rotationOrigin: 'center center'
          }).addTo(map);
        } else {
          markers[ac.hex].setLatLng(pos);
          markers[ac.hex].setRotationAngle(heading);
        }

        markers[ac.hex].bindPopup(
          `<b>${(ac.flight || '').trim() || '(sem callsign)'}</b><br>
           <b>ICAO:</b> ${ac.hex}<br>
           <b>Altitude:</b> ${ac.altitude ?? '—'} ft<br>
           <b>Speed:</b> ${ac.speed ?? '—'} kt<br>
           <b>Track:</b> ${ac.track ?? '—'}°`
        );
      });

      // remover marcadores que já não estão ativos
      Object.keys(markers).forEach(hex => {
        if (!active.has(hex)) {
          map.removeLayer(markers[hex]);
          delete markers[hex];
        }
      });
    })
    .catch(err => console.error('Erro ao buscar /api/aircraft:', err));
}

updateAircraft();
setInterval(updateAircraft, 5000);
