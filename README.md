# Polymarket Data Observatory

> **English Summary:** *Polymarket Data Observatory* is an open-source, 100% read-only, zero-cost statistical observatory for Polymarket prediction markets. A deterministic Python collector runs 3x/day via GitHub Actions, publishes a static JSON snapshot, and powers a Bloomberg-style dark terminal hosted on GitHub Pages. No wallets, no trading, no LLMs — pure public data observation. Contributors are openly invited to take on the **Real-Time Mission** (CLOB WebSocket + FastAPI + historical storage + anomaly detection).

---

## 1. O Porquê (Bandeira Real)

Este projeto nasceu da curiosidade de um profissional e entusiasta da ciência de dados fascinado pelo que os números e as probabilidades coletivas revelam sobre o mundo — geopolítica, economia, tecnologia, cultura e eventos globais em tempo real.

Mesmo sem operar na plataforma, acompanhar como mercados de previsão precificam incertezas, reagem a notícias e concentram liquidez é um laboratório vivo de estatística aplicada, microestrutura de mercado e comportamento coletivo. A ideia aqui foi construir um observatório estatístico aberto, enxuto e assíncrono do universo Polymarket que qualquer pessoa possa auditar, estudar ou clonar em poucos minutos.

---

## 2. Escopo & Transparência

- **100% Somente Leitura (Read-Only):** Zero execução de ordens, zero integração com carteiras/Polygon, zero chaves privadas, zero headers autenticados e zero requisições `POST/PUT/DELETE`.
- **100% Determinístico (Zero LLM):** Todos os indicadores (`yes_pct`, `no_pct`, `spread`, `delta_24h`, `spike_score`, `is_trending`) são calculados matematicamente a partir dos endpoints públicos `https://gamma-api.polymarket.com` e `https://clob.polymarket.com`.
- **Finalidade Exclusivamente Educacional e Estatística:** Voltado ao estudo de dados públicos e visualização de probabilidades implícitas — não constitui recomendação financeira.

---

## 3. Como Funciona (3x/dia · Custo Zero)

```text
Gamma API + CLOB API (Read-Only GET)
        │
        ▼
scripts/collect.py (Python síncrono + estatística determinística)
        │
        ▼
GitHub Actions (.github/workflows/refresh.yml · 11:00, 17:00 e 23:00 UTC / 08:00, 14:00 e 20:00 BRT)
        │  (commita apenas se houver mudança)
        ▼
docs/data/snapshot.json  ──▶  docs/index.html + app.js (GitHub Pages Terminal Dark)
```

- **Regra de preço exibido:** utiliza o *midpoint* `(bestBid + bestAsk) / 2` quando `spread <= 0.10`; caso contrário, usa o último preço de referência para evitar distorções em livros ilíquidos.
- **Degradação graciosa:** se o histórico de preços (`/prices-history`) de algum mercado falhar ou expirar, o coletor preserva o mercado no snapshot com histórico vazio sem derrubar o ciclo.

---

## 4. Como Rodar ou Fazer Fork em 2 Minutos

### No GitHub (Zero Servidor)
1. Faça **Fork** deste repositório (ou use o seu próprio clone em [`alannzito-source/polymarket-data-observatory`](https://github.com/alannzito-source/polymarket-data-observatory)).
2. Vá em **Settings → Pages → Build and deployment**: selecione **Deploy from a branch**, branch `main`, pasta `/docs`.
3. Vá em **Actions → Refresh Polymarket Snapshot** e clique em **Run workflow** (`workflow_dispatch`) para gerar o primeiro `docs/data/snapshot.json` imediatamente.
4. A partir daí, o cron executa automaticamente **3x ao dia** (`08:00`, `14:00` e `20:00` BRT).

### Localmente
```bash
git clone https://github.com/alannzito-source/polymarket-data-observatory.git
cd polymarket-data-observatory
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python scripts/collect.py
.venv/bin/python -m pytest -v
.venv/bin/python -m http.server 8000 --directory docs
```

*(Nota para usuários em redes onde o DNS do provedor não resolve domínios do Polymarket: o GitHub Actions executa a coleta em runners na nuvem normalmente, mesmo que sua rede local bloqueie a resolução DNS.)*

---

## 5. Chamada Aberta — A Missão do Tempo Real (Roadmap)

Hoje o observatório opera de forma enxuta em ciclos batch 3x/dia por uma questão prática de tempo e custo zero de infraestrutura. Porém, há um desejo genuíno de evoluir este projeto para **streaming em tempo real** (conectado diretamente ao WebSocket público do CLOB, com séries históricas contínuas e detecção estatística avançada) assim que houver mais disponibilidade.

**Convite aberto:** se você é desenvolvedor(a), analista ou entusiasta de dados e quiser tomar essa missão para si — seja via **Pull Request** ou **Fork** — fique à vontade para assumir os próximos marcos! Veja as diretrizes em [CONTRIBUTING.md](./CONTRIBUTING.md).

### Próximos 3 Marcos Concretos
1. **Conector WebSocket Live:** consumidor assíncrono para o WebSocket público do CLOB (`wss://ws-subscriptions-clob.polymarket.com`) + proxy leve em FastAPI servindo atualizações em tempo real sem quebrar o modo estático.
2. **Persistência Histórica em SQLite / Parquet:** armazenamento contínuo de snapshots e ticks de preço/volume/liquidez para análises longitudinais e backtests estatísticos.
3. **Detecção Estatística de Anomalias (Z-Score):** cálculo de *z-score* móvel sobre volume, compressão de spread e velocidade de variação de probabilidade para alertar rupturas estatísticas reais.

---

## Licença
Distribuído sob a licença [MIT](./LICENSE).
