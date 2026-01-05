// ===================== MAPA =====================
var map = L.map('map').setView([41.1579, -8.6291], 7);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(map);

// Ícone do avião (SVG)
var planeIcon = L.icon({
  iconUrl: '/static/icons/plane.svg',
  iconSize: [36, 36],
  iconAnchor: [18, 18]
});

var markers = {};        // hex -> marker
var tracks = {};         // hex -> [[lat,lon],...]
var polylines = {};      // hex -> polyline

// ===================== BANDEIRAS =====================
// Companhia -> país (ISO2 para flagcdn)
const AIRLINE_COUNTRY = {
  "TAP": "pt",
  "PGA": "pt",
  "RYR": "ie",
  "EZY": "gb",
  "IBE": "es",
  "AEA": "es",
  "ANE": "es",
  "AFR": "fr",
  "KLM": "nl",
  "DLH": "de",
  "BAW": "gb",
  "SAS": "se",
  "FIN": "fi",
  "AAL": "us",
  "UAL": "us",
  "DAL": "us",
};

// Fallback por ICAO hex (heurística por prefixos mais comuns)
// Isto NÃO é uma tabela completa; é um “melhor esforço” para ficar parecido ao dump1090.
const ICAO_PREFIX_COUNTRY = [
  // Europa (prefixos frequentes)
  { p: "49", c: "pt" }, // Portugal
  { p: "4c", c: "ie" }, // Irlanda
  { p: "45", c: "es" }, // Espanha (muito comum)
  { p: "34", c: "es" }, // Espanha
  { p: "39", c: "it" }, // Itália
  { p: "4b", c: "ch" }, // Suíça (muitos 4B)
  { p: "44", c: "at" }, // Áustria (alguns)
  { p: "47", c: "no" }, // Noruega (alguns)
  { p: "48", c: "pl" }, // Polónia
  { p: "4a", c: "se" }, // Suécia (alguns)
  { p: "4d", c: "lu" }, // Luxemburgo (alguns)
  { p: "4f", c: "is" }, // Islândia (alguns)
  { p: "3",  c: "fr" }, // França (3xxxxx)
  { p: "4",  c: "de" }, // Alemanha (4xxxxx) — genérico

  // UK e USA (heurística)
  { p: "40", c: "gb" }, // UK (muitos 40xxxx)
  { p: "43", c: "gb" }, // UK (alguns)
  { p: "a",  c: "us" }, // EUA (a/aa/ab...)
];

// HTML da bandeira
function flagHtml(country) {
  return `
    <img
      src="https://flagcdn.com/w20/${country}.png"
      srcset="https://flagcdn.com/w40/${country}.png 2x"
      width="20"
      height="15"
      style="vertical-align: middle; margin-left: 8px; border-radius: 2px;"
      alt="${country}"
    />
  `;
}

// devolve bandeira: 1) callsign -> companhia  2) hex -> país
function getFlagImg(flight, hex) {
  // 1) tentar pela companhia (callsign)
  if (flight) {
    const f = String(flight).trim().toUpperCase();
    if (f.length >= 3) {
      const prefix = f.substring(0, 3);
      const country = AIRLINE_COUNTRY[prefix];
      if (country) return flagHtml(country);
    }
  }

  // 2) fallback por ICAO hex
  if (hex) {
    const h = String(hex).trim().toLowerCase();
    for (const rule of ICAO_PREFIX_COUNTRY) {
      if (h.startsWith(rule.p)) {
        return flagHtml(rule.c);
      }
    }
  }

  return "";
}

// ===================== FILTROS (QUERY STRING) =====================
function buildQuery() {
  const flight_prefix = document.getElementById("flight_prefix").value.trim();
  const min_alt = document.getElementById("min_alt").value.trim();
  const max_alt = document.getElementById("max_alt").value.trim();
  const airport = document.getElementById("airport").value.trim();
  const radius_km = document.getElementById("radius_km").value.trim();
  const only_in_map = document.getElementById("only_in_map").checked;
  const max_age = document.getElementById("max_age").value.trim();

  const params = new URLSearchParams();

  if (flight_prefix) params.set("flight_prefix", flight_prefix);
  if (min_alt) params.set("min_alt", min_alt);
  if (max_alt) params.set("max_alt", max_alt);
  if (airport) params.set("airport", airport);
  if (radius_km) params.set("radius_km", radius_km);
  if (max_age) params.set("max_age", max_age);

  if (only_in_map) {
    const b = map.getBounds();
    params.set("min_lat", b.getSouth());
    params.set("max_lat", b.getNorth());
    params.set("min_lon", b.getWest());
    params.set("max_lon", b.getEast());
  }

  return params.toString();
}

// ===================== TABELA LATERAL =====================
function updateTable(list) {
  const tbody = document.querySelector("#aircraft-table tbody");
  tbody.innerHTML = "";

  // ordenar por altitude desc
  list = list.slice().sort((a, b) => (b.altitude ?? -1) - (a.altitude ?? -1));

  list.forEach(ac => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${(ac.flight || "").trim() || ac.hex}</td>
      <td>${ac.altitude ?? "—"}</td>
      <td>${ac.speed ?? "—"}</td>
    `;

    tr.onclick = () => {
      if (ac.lat != null && ac.lon != null) {
        map.setView([ac.lat, ac.lon], Math.max(map.getZoom(), 10));
        const m = markers[ac.hex];
        if (m) m.openPopup();
      }
    };

    tbody.appendChild(tr);
  });
}

// ===================== UPDATE MAPA + TRAJETÓRIA + POPUP =====================
async function updateAircraft() {
  try {
    const qs = buildQuery();
    const res = await fetch(`/api/aircraft?${qs}`);
    const list = await res.json();

    updateTable(list);

    const active = new Set();

    for (const ac of list) {
      if (!ac.hex || ac.lat == null || ac.lon == null) continue;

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

      // trajetória (últimos 40 pontos)
      if (!tracks[ac.hex]) tracks[ac.hex] = [];
      tracks[ac.hex].push(pos);
      if (tracks[ac.hex].length > 40) tracks[ac.hex].shift();

      if (!polylines[ac.hex]) {
        polylines[ac.hex] = L.polyline(tracks[ac.hex], { weight: 2 }).addTo(map);
      } else {
        polylines[ac.hex].setLatLngs(tracks[ac.hex]);
      }

      // popup com bandeira (callsign ou fallback por hex)
      const name = (ac.flight || "").trim() || "(sem callsign)";
      const flag = getFlagImg(ac.flight, ac.hex);
      const dist = (ac.distance_km != null) ? `<br><b>Dist:</b> ${ac.distance_km} km` : "";

      markers[ac.hex].bindPopup(
        `<div style="font-weight:700; font-size:1.05rem; display:flex; align-items:center;">
            <span>${name}</span>
            ${flag}
         </div>
         <div style="margin-top:4px;">
           <b>ICAO:</b> ${ac.hex}<br>
           <b>Alt:</b> ${ac.altitude ?? "—"} ft<br>
           <b>Spd:</b> ${ac.speed ?? "—"} kt<br>
           <b>Track:</b> ${ac.track ?? "—"}°${dist}
         </div>`
      );
    }

    // remover os que desapareceram (e limpar trilhos)
    Object.keys(markers).forEach(hex => {
      if (!active.has(hex)) {
        map.removeLayer(markers[hex]);
        delete markers[hex];

        if (polylines[hex]) {
          map.removeLayer(polylines[hex]);
          delete polylines[hex];
        }
        delete tracks[hex];
      }
    });

  } catch (e) {
    console.error("Erro updateAircraft:", e);
  }
}

// botão aplicar
document.getElementById("applyBtn").onclick = () => updateAircraft();

// atualizar quando se move o mapa (se filtro “só no mapa” estiver ativo)
map.on("moveend", () => {
  if (document.getElementById("only_in_map").checked) updateAircraft();
});

updateAircraft();
setInterval(updateAircraft, 5000);
