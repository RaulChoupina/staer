# fetcher.py

import time
from typing import List, Dict

import requests

from config import DUMP1090_URL


def fetch_aircraft() -> List[Dict]:
    """
    Vai buscar o JSON ao dump1090 e devolve uma lista de dicionários
    normalizados para a BD.
    """
    resp = requests.get(DUMP1090_URL, timeout=5)
    resp.raise_for_status()

    data = resp.json()
    aircraft_list = data.get("aircraft", [])
    now = int(time.time())

    normalized = []
    for ac in aircraft_list:
        # ALTITUDE (pode vir como número, "ground" ou ausente)
        altitude = ac.get("altitude")
        if isinstance(altitude, str) and altitude.lower() == "ground":
            altitude = 0
        if altitude is None:
            altitude = ac.get("alt_baro") or ac.get("alt_geom")

        # SPEED (dump1090 costuma usar "speed"; fallback para outros)
        speed = ac.get("speed")
        if speed is None:
            speed = ac.get("gs") or ac.get("tas") or ac.get("ias")

        normalized.append(
            {
                "hex": ac.get("hex"),
                "flight": (ac.get("flight") or "").strip(),
                "lat": ac.get("lat"),
                "lon": ac.get("lon"),
                "altitude": altitude,
                "track": ac.get("track"),
                "speed": speed,
                "updated_at": now,
            }
        )

    # manter só aeronaves com posição válida
    normalized = [
        r for r in normalized
        if r["hex"] is not None and r["lat"] is not None and r["lon"] is not None
    ]

    return normalized
