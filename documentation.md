# STAER – Sistema de Visualização de Tráfego Aéreo ADS-B

Projeto desenvolvido no âmbito da unidade curricular **STAER**, com o objetivo de recolher,
processar e visualizar dados ADS-B provenientes de um recetor `dump1090`, permitindo a
monitorização em tempo quase real do tráfego aéreo.

---

## 1. Enquadramento

O sistema ADS-B (Automatic Dependent Surveillance–Broadcast) permite que aeronaves
transmitam periodicamente informação como posição, altitude, velocidade e identificação,
utilizando sinais de rádio.  
Este projeto demonstra a recolha desses dados e a sua visualização num mapa interativo,
recorrendo a tecnologias web e a um servidor local.

---

## 2. Arquitetura Geral do Sistema

O projeto está dividido em três camadas principais:

1. **Recolha de dados**
2. **Armazenamento**
3. **Visualização web**

### 2.1 Recolha de Dados ADS-B

Os dados são obtidos a partir de um endpoint `dump1090`, fornecido sob a forma de um ficheiro
JSON (`aircraft.json`).  
A recolha é efetuada através do script `fetcher.py`, que normaliza a informação relevante
(posição, altitude, velocidade, rumo e identificação).

Os dados podem ser recolhidos:
- Pontualmente (`run_fetcher.py`)
- De forma contínua e periódica (`loop_fetcher.py`)

---

### 2.2 Armazenamento em Base de Dados

Os dados recolhidos são armazenados numa base de dados **SQLite** (`staer.db`), utilizando a
tabela `aircraft`, onde cada aeronave é identificada de forma única pelo seu endereço ICAO
(`hex`).

O módulo `database.py` é responsável por:
- Inicialização da base de dados
- Inserção e atualização dos registos (UPSERT)
- Limpeza automática de aeronaves não ativas

---

### 2.3 Servidor Web e API

O servidor web é implementado com **Flask** (`app.py`) e disponibiliza:

- Interface web principal (`/`)
- API REST (`/api/aircraft`) para acesso aos dados da base de dados

Esta separação permite uma clara distinção entre backend (dados) e frontend (visualização).

---

## 3. Visualização dos Dados

A visualização é realizada através de um mapa interativo baseado em:

- **Leaflet.js**
- **OpenStreetMap**

Cada aeronave é representada por:
- Um ícone de avião (SVG)
- Orientação conforme o rumo (`track`)
- Pop-up informativo com:
  - Callsign
  - Altitude
  - Velocidade
  - Endereço ICAO
  - Bandeira do país (quando possível)

### 3.1 Trajetória das Aeronaves

O sistema mantém um histórico limitado das últimas posições de cada aeronave,
permitindo desenhar a sua trajetória no mapa através de linhas (polylines).

---

### 3.2 Tabela Lateral

É apresentada uma tabela lateral semelhante à do `dump1090`, contendo:
- Identificação da aeronave
- Altitude
- Velocidade

A tabela permite ainda centrar o mapa numa aeronave ao selecionar a respetiva linha.

---

### 3.3 Filtros Disponíveis

O sistema suporta vários filtros aplicados dinamicamente:
- Prefixo do callsign
- Altitude mínima e máxima
- Apenas aeronaves visíveis no mapa
- Idade máxima do último update

Estes filtros permitem uma análise seletiva do tráfego aéreo.

---

## 4. Identificação do País de Registo

A identificação do país de registo é realizada de forma heurística, recorrendo a:
- Prefixo do callsign (companhia aérea)
- Prefixos do endereço ICAO (quando possível)

Devido à natureza do protocolo ADS-B, nem todas as aeronaves transmitem informação suficiente
para identificação completa, constituindo esta uma limitação inerente à tecnologia.

---

## 5. Limitações e Aspetos Técnicos

- A receção ADS-B pode ser afetada por:
  - Obstáculos físicos (edifícios, relevo)
  - Distância ao recetor
  - Potência e qualidade da antena
- Nem todas as aeronaves transmitem callsign ou dados completos
- O sistema não substitui soluções profissionais certificadas

---

## 6. Tecnologias Utilizadas

- Python 3
- Flask
- SQLite
- Leaflet.js
- OpenStreetMap
- dump1090
- HTML / CSS / JavaScript

---