# db.py

import sqlite3
import time
from typing import Iterable, Dict
from config import DB_PATH


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    return conn


def init_db():
    conn = get_connection()
    cur = conn.cursor()

    # tabela principal (estado atual)
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS aircraft (
            hex TEXT PRIMARY KEY,
            flight TEXT,
            lat REAL,
            lon REAL,
            altitude INTEGER,
            track REAL,
            speed REAL,
            updated_at INTEGER
        )
        """
    )

    # cache de callsigns (não apagamos com frequência)
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS callsign_cache (
            hex TEXT PRIMARY KEY,
            flight TEXT NOT NULL,
            updated_at INTEGER
        )
        """
    )

    conn.commit()
    conn.close()


def upsert_aircraft(records: Iterable[Dict]):
    """
    - Guarda o estado atual em 'aircraft'
    - Mantém cache do último callsign válido em 'callsign_cache'
    - Se vier sem callsign, tenta preencher usando a cache
    - Remove aviões não vistos há mais de 60s da tabela 'aircraft' (estado atual)
    """
    conn = get_connection()
    cur = conn.cursor()

    # carregar cache para memória (rápido e simples)
    cur.execute("SELECT hex, flight FROM callsign_cache")
    cache = {row[0]: row[1] for row in cur.fetchall()}

    for ac in records:
        hx = ac.get("hex")
        if not hx:
            continue

        # normalizar flight
        flight = (ac.get("flight") or "").strip()

        # se veio vazio, tenta usar cache
        if not flight:
            flight = cache.get(hx, "")

        ac = dict(ac)  # garantir que podemos alterar o dict
        ac["flight"] = flight

        # se temos um callsign válido, atualiza a cache (para o futuro)
        if flight:
            cur.execute(
                """
                INSERT INTO callsign_cache (hex, flight, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(hex) DO UPDATE SET
                    flight=excluded.flight,
                    updated_at=excluded.updated_at
                """,
                (hx, flight, ac.get("updated_at", int(time.time())))
            )
            cache[hx] = flight

        # UPSERT do estado atual
        cur.execute(
            """
            INSERT INTO aircraft (hex, flight, lat, lon, altitude, track, speed, updated_at)
            VALUES (:hex, :flight, :lat, :lon, :altitude, :track, :speed, :updated_at)
            ON CONFLICT(hex) DO UPDATE SET
                flight=excluded.flight,
                lat=excluded.lat,
                lon=excluded.lon,
                altitude=excluded.altitude,
                track=excluded.track,
                speed=excluded.speed,
                updated_at=excluded.updated_at
            """,
            ac,
        )

    # apagar aviões não vistos há mais de 60s (só da tabela 'aircraft')
    cutoff = int(time.time()) - 60
    cur.execute("DELETE FROM aircraft WHERE updated_at < ?", (cutoff,))

    conn.commit()
    conn.close()
