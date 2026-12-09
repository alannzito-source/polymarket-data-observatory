# Contribuindo com o Polymarket Data Observatory

Obrigado pelo interesse em evoluir este observatório aberto!

## Princípios Invioláveis
1. **100% Somente Leitura (Read-Only):** Nunca adicione bibliotecas de assinatura/carteira (`web3`, `eth_account`), chaves privadas, tokens (`POLY_API_KEY`, `POLY_SIGNATURE`) ou chamadas `POST`/`PUT`/`DELETE`.
2. **Host Allowlist:** O coletor e qualquer novo conector devem consultar apenas hosts públicos oficiais do Polymarket (`gamma-api.polymarket.com`, `clob.polymarket.com` ou WebSocket público `ws-subscriptions-clob.polymarket.com`). Nunca use a Data API v1 aposentada.
3. **Preservar o Modo Estático (`docs/`):** O painel em `docs/` deve continuar funcionando sem servidor backend obrigatório quando servido pelo GitHub Pages via `./data/snapshot.json`.
4. **Hardening de Front-End:** Zero `innerHTML` com dados externos, zero `eval`, e todos os links externos com `target="_blank" rel="noopener noreferrer"`.

## Como Plugar o Modo Real-Time (WebSocket + FastAPI) Sem Quebrar o Painel Estático
Se você quiser assumir a evolução para tempo real via PR ou Fork, siga este contrato de desacoplamento:

1. **Crie um diretório dedicado para o backend opcional** (ex.: `realtime/`):
   - Conector assíncrono para o WebSocket público do CLOB (`wss://ws-subscriptions-clob.polymarket.com/ws/market`).
   - API FastAPI expondo `GET /api/snapshot` (mesmo schema de `docs/data/snapshot.json`) e `WS /ws/stream` para atualizações incrementais de preço/spread/volume.
2. **Mantenha a degradação graciosa no front-end (`docs/app.js`):**
   - Por padrão, `docs/app.js` lê `./data/snapshot.json`.
   - Opcionalmente, suporte um parâmetro de query ou config explícita (ex.: `?api=https://...`) ou detecção local para alternar do modo `ASYNC SNAPSHOT (3x/DIA)` para `REAL-TIME STREAM`, caindo automaticamente para `./data/snapshot.json` se o backend não estiver ativo.
3. **Persistência & Estatística:**
   - Salve séries temporais em SQLite ou Parquet (ex.: `data/history.sqlite` fora do repositório Git, ou via release/artifact) para calcular médias móveis, volatilidade realizada e *z-score* de anomalias de volume/preço.

## Rodando os Testes Localmente
```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python -m pytest -v
```
