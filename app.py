from flask import Flask, jsonify, render_template, request
import sqlite3
import time
import math

from config import DB_PATH

app = Flask(__name__)

# Coordenadas (exemplos úteis em PT)
AIRPORTS = {
    "LPPR": (41.2420, -8.6785),  # Porto
    "LPPT": (38.7742, -9.1342),  # Lisboa
    "LPFR": (37.0144, -7.9659),  # Faro
}

def haversine_km(lat1, lon1, lat2, lon2):
    R = 6371.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(dlon/2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/aircraft")
def api_aircraft():
    # filtros (query params)
    min_alt = request.args.get("min_alt", type=float)
    max_alt = request.args.get("max_alt", type=float)
    flight_prefix = request.args.get("flight_prefix", default="", type=str).strip().upper()

    # bbox (aviões no espaço aéreo/na área do mapa)
    min_lat = request.args.get("min_lat", type=float)
    max_lat = request.args.get("max_lat", type=float)
    min_lon = request.args.get("min_lon", type=float)
    max_lon = request.args.get("max_lon", type=float)

    # proximidade aeroporto
    airport = request.args.get("airport", default="", type=str).strip().upper()
    radius_km = request.args.get("radius_km", type=float)

    # só ativos (últimos X segundos)
    max_age = request.args.get("max_age", default=60, type=int)
    cutoff = int(time.time()) - max_age

    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    where = ["updated_at >= ?"]
    params = [cutoff]

    if min_alt is not None:
        where.append("altitude >= ?")
        params.append(min_alt)
    if max_alt is not None:
        where.append("altitude <= ?")
        params.append(max_alt)

    if flight_prefix:
        where.append("UPPER(flight) LIKE ?")
        params.append(f"{flight_prefix}%")

    if None not in (min_lat, max_lat, min_lon, max_lon):
        where.append("lat BETWEEN ? AND ?")
        params.extend([min_lat, max_lat])
        where.append("lon BETWEEN ? AND ?")
        params.extend([min_lon, max_lon])

    sql = f"SELECT * FROM aircraft WHERE {' AND '.join(where)}"
    cur.execute(sql, params)
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()

    # filtro extra por proximidade a aeroporto (em Python)
    if airport in AIRPORTS and radius_km is not None:
        a_lat, a_lon = AIRPORTS[airport]
        filtered = []
        for r in rows:
            if r.get("lat") is None or r.get("lon") is None:
                continue
            d = haversine_km(r["lat"], r["lon"], a_lat, a_lon)
            if d <= radius_km:
                r["distance_km"] = round(d, 2)
                filtered.append(r)
        rows = filtered

    return jsonify(rows)

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)
