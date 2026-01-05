# loop_fetcher.py

import time
from database import init_db, upsert_aircraft
from fetcher import fetch_aircraft


def main():
    print(" A inicializar base de dados...")
    init_db()

    INTERVALO = 15  # segundos (podes mudar para 5, 15, etc.)

    while True:
        try:
            print("\n A recolher dados do dump1090...")
            aircraft = fetch_aircraft()
            print(f"Encontradas {len(aircraft)} aeronaves com posição válida.")

            print(" A gravar/atualizar na base de dados...")
            upsert_aircraft(aircraft)
            print(" Atualização concluída. A aguardar...")

        except Exception as e:
            print(f" Erro: {e}")

        time.sleep(INTERVALO)


if __name__ == "__main__":
    main()
