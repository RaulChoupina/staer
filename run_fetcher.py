# run_fetcher.py

from database import init_db, upsert_aircraft
from fetcher import fetch_aircraft


def main():
    print(" A inicializar base de dados...")
    init_db()

    print(" A recolher dados do dump1090...")
    aircraft = fetch_aircraft()
    print(f"Encontradas {len(aircraft)} aeronaves com posição válida.")

    print(" A gravar/atualizar na base de dados...")
    upsert_aircraft(aircraft)

    print(" Concluído. Dados guardados em 'staer.db'.")


if __name__ == "__main__":
    main()
