# GLPI Ticket Analyst — Copiloto de Triagem, RAG Local e Autonomia de T.I. (Unimed)

![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=flat-square&logo=node.js&logoColor=white)
![GLPI](https://img.shields.io/badge/GLPI-11%20REST%20API-0f4c43?style=flat-square)
![Ollama Local](https://img.shields.io/badge/LLM%20Local-qwen2.5%3A7b%20%2B%20bge--m3-007a52?style=flat-square)
![OCR](https://img.shields.io/badge/OCR%20Local-Tesseract%20CPU%20%2B%20LGPD-0284c7?style=flat-square)
![Playbooks](https://img.shields.io/badge/Playbooks%20Unimed-96%20ativos-123b31?style=flat-square)
![Regressão](https://img.shields.io/badge/Testes%20Heur%C3%ADsticos-46%2F46%20passando-16a34a?style=flat-square)

Plataforma web on-premise em **Node.js (Express)** integrada em tempo real à **API REST do GLPI 11**, desenvolvida para a equipe de **T.I. da Unimed Sudoeste de Minas / Hospital Unimed**.

O sistema atua como um **Copiloto de Triagem e Tratativa Prévia 100% local e privado (LGPD)**: lê chamados e prints anexados via OCR em CPU, consulta o contexto real do solicitante no GLPI, pesquisa **4 camadas de conhecimento com RAG Vetorial Semântico**, valida suficiência de dados, sugere e aplica **reclassificação de categorias**, gera **Notas Técnicas Privadas** e **Respostas Públicas formatadas em HTML**, e opera em modo de **Autonomia Silenciosa 24/7**.

---

## Arquitetura do Pipeline de Inteligência

```mermaid
flowchart LR
    GLPI["GLPI 11 REST API\n(Tickets, FormCreator, Anexos,\nKB Oficial e Histórico T.I.)"]
    OCR["OCR Local CPU\n(Tesseract por+eng\n+ Máscara LGPD)"]
    CTX["Contexto Ativo\n(Grupos, Últimos Tickets\ne Validação de IDs)"]
    RAG["Busca Híbrida em 4 Camadas\n+ RAG Semântico (bge-m3)\ncom Isolamento de Domínio"]
    AI["Motor de Triagem\n(96 Playbooks Heurísticos\n+ Ollama qwen2.5:7b / Gemini / OpenAI)"]
    UI["Interface Web (Modo Foco)\n& Autonomia Silenciosa 24/7"]
    OUT["Ações no GLPI\n(Nota Privada, Resposta HTML,\nReclassificação e Status)"]

    GLPI --> OCR --> RAG
    GLPI --> CTX --> AI
    GLPI --> RAG --> AI --> UI --> OUT
```

---

## Principais Funcionalidades

### 1. Integração Completa com a API REST do GLPI 11
- **Fila Ativa em Tempo Real (`GET /Ticket`):** Lista apenas chamados em aberto (Novos, Em Atendimento e Pendentes), ocultando Solucionados (`5`), Fechados (`6`) e Lixeira (`is_deleted = 1`).
- **Parser Estruturado de Formulários (`FormCreator`):** Extrai automaticamente `Tipo de Solicitação`, `Setor Solicitante`, `Localização`, `Título`, `Ativos`, `Nome`, `CPF`, `Acessos`, `Motivo`, `Problema`, `Aplicação`, `Observações` (inclusive múltiplos cadastros) e `Descrição`.
- **Formatação Rica HTML para Acompanhamentos (`POST /Ticket/:id/ITILFollowup`):**
  - Converte automaticamente Markdown em **HTML rico compatível com GLPI 11 e notificações SMTP** (`<p>`, `<strong>`, listas `<ol>`/`<ul>`, badges `<code>`, blocos `<pre><code>` para SQL e links clicáveis), eliminando asteriscos crus na linha do tempo.
  - Botão **Pré-visualizar GLPI** antes do envio e **Copiar** com suporte a HTML rico + texto limpo.
  - **Aviso Institucional de Transparência (IA Local):** Rodapé discreto configurável em respostas públicas informando que a triagem inicial foi assistida por agente de IA local (sem poluir Notas Privadas).
  - Opção integrada para alterar o status para **Pendente** (`status = 4`) na mesma sessão.
- **Reclassificação Interativa de Categorias (`GET /ITILCategory` + `PUT /Ticket/:id`):** Detecta chamados abertos em categorias genéricas ou incorretas e permite corrigir o `itilcategories_id` no GLPI em 1 clique.
- **Rotinas Preventivas (`[R]`) e Incidentes em Massa:** Rebaixa e permite ocultar rotinas `[R]` na fila; detecta automaticamente surtos/incidentes correlatos (`WConect`, `Wi-Fi`, `VoIP`, `HRP`, `Spdata`, `Impressoras`, `Nextcloud`) exibindo banner com filtro rápido.

---

### 2. Conhecimento em 4 Camadas + RAG Vetorial Semântico Local (Fase 1)
O motor híbrido ([`src/knowledgeEngine.js`](src/knowledgeEngine.js) + [`src/vectorStore.js`](src/vectorStore.js)) combina busca lexical ponderada e **RAG Semântico local** via Ollama (`/api/embed`, modelo **`bge-m3`**) com persistência incremental por hash SHA-256 (`data/vector_index.json`) e **isolamento estrito de domínio/sistema** (impedindo contaminação cruzada entre `HRP`, `SGH`, `PEP Prontu+`, `Nextcloud`, `GLPI`, `ASCSAC`, etc.):

1. **1ª Camada — Base de Conhecimento Oficial do GLPI (`KnowbaseItem`):** Artigos e manuais institucionais sincronizados do GLPI.
2. **2ª Camada — Histórico Cumulativo de Chamados Resolvidos da T.I. (`data/resolved_history.json`):** Estritamente filtrado para chamados atribuídos ao **Grupo T.I (`Group ID = 12`, `type = 2`)**.
3. **3ª Camada — 96 Playbooks Locais da Unimed (`data/playbooks.json`):** Regras de negócio, checklists de suficiência (`COMPLETO` / `PARCIAL` / `INCOMPLETO`), passos técnicos e respostas padronizadas (`PB-UNI-01` a `PB-UNI-94` + base Service Desk). Qualquer chamado resolvido ou analisado pode ser promovido a Playbook em 1 clique (**Virar Playbook**).
4. **4ª Camada — Memória de Aprendizado Contínuo com Curadoria (`data/learned_feedback.json`):** Aprende com correções enviadas pelo analista via **Orientar IA** ou respostas públicas ajustadas, reutilizando o padrão em demandas futuras semelhantes.

Além das 4 camadas, o **Contexto Ativo do Solicitante** (`GLPIClient.fetchRequesterContext`) consulta em modo *read-only* os grupos/perfis reais do solicitante, seus últimos 5 chamados e valida a existência real (`200/403/404`) de IDs de tickets citados na descrição.

---

### 3. Leitura Automática de Prints via OCR Local em CPU + Proteção LGPD (Fase 2)
- **Motor Cross-Platform Ultraleve ([`src/ocrEngine.js`](src/ocrEngine.js)):** No container Docker Alpine, executa `tesseract-ocr` (`por+eng`, `--psm 3` com fallback `--psm 6`) diretamente via `stdin/stdout` em ~300–700ms na CPU (zero arquivo temporário + cache em memória). No Windows local, suporta Tesseract ou fallback via Windows Media OCR.
- **Integração End-to-End:** O texto extraído dos prints (`ticket.ocr_text`) alimenta a busca nas 4 camadas, o RAG semântico, a detecção heurística, o prompt da LLM (com compactação inteligente de stack traces extensos), a Nota Privada e o card dedicado **Texto Extraído (OCR Local)** no Modo Foco.
- **Detector LGPD de Senha em Print:** Identifica possíveis senhas expostas em capturas de tela de login, mascara automaticamente como `[SENHA_OCULTADA_LGPD]` e emite alerta imediato para a equipe de T.I.

---

### 4. Curadoria de Memórias (👍/👎) e Benchmark de Modelos Ollama (Fase 3)
- **Governança de Memórias (`GET/POST/PUT/DELETE /api/memories`):** Permite votar `👍` (reforça relevância) ou `👎` (penaliza), ativar/desativar ou excluir memórias aprendidas — tanto inline nas fontes consultadas do chamado quanto na aba dedicada **4ª • Memórias**, atualizando o índice RAG em tempo real.
- **Gestão e Benchmark de Modelos Locais (`GET /api/ollama/models` & `POST /api/ollama/benchmark`):** Na aba *Configurações*, lista modelos instalados no Ollama, exibe RAM livre do servidor, roda benchmark real em CPU (latência, `tokens/s`, consumo de RAM, validade JSON e amostra em PT-BR) e permite alternar o modelo ativo (ex.: **`qwen2.5:7b`**, `qwen2.5:3b`, `llama3.1:8b`) em 1 clique.

---

### 5. Autonomia Silenciosa 24/7 de Risco Zero (Fase 4)
Implementada em [`src/autonomyEngine.js`](src/autonomyEngine.js) com trilha de auditoria persistida em `data/autonomy_log.json`:
- **Nota Privada Automática no GLPI:** Quando ativada, varre periodicamente novos chamados do grupo T.I. (ignorando rotinas `[R]`), executa OCR + Contexto Ativo + 4 Camadas/RAG + LLM e grava a **Nota Privada (`is_private = true`)** diretamente no GLPI, com **dupla barreira anti-duplicação** (log local + leitura real de `ticket.followups`). *Nunca envia mensagens públicas sozinha.*
- **Reclassificação Automática Segura (opt-in):** Atua exclusivamente quando a categoria atual é genérica (`Solicitação Diversa`, `Sistemas Operacionais`, `Aplicativos`, etc.) e há alta confiança comprovada (`local_playbook >= 0.85` ou heurística especializada não-vaga).
- **Auto-Aprendizado Contínuo:** Sincroniza o índice RAG incrementalmente a cada 6 horas e detecta temas recorrentes (`>= 3` chamados resolvidos sem Playbook dedicado), exibindo sugestões de criação em 1 clique na aba de Playbooks.

---

### 6. Interface Web Moderna e Observabilidade MLOps
- **Fluxo Fila 100% ↔ Modo Foco (2 Colunas):** Lista de chamados limpa com KPIs compactos; ao abrir um ticket, a tela muda para o Modo Foco (esquerda: *Relato, Anexos, OCR e Acompanhamentos*; direita: *Diagnóstico Técnico, Telemetria em 1 linha, Reclassificação e Abas Resposta & Envio / Roteiro & Bases*).
- **Cards com Altura Dinâmica:** Relato, Acompanhamentos no GLPI, Orientar IA e Resposta/Pré-visualização adaptam-se automaticamente ao tamanho do conteúdo, sem mini barras de rolagem internas.
- **Sidebar Moderna & Tema Claro/Escuro:** Menu lateral recolhível internamente no padrão visual Unimed, favicon SVG institucional ([`static/favicon.svg`](static/favicon.svg)) e alto contraste revisado para modo escuro.
- **Base & Playbooks em 4 Abas Full-Width:** Separação dedicada por camada (`1ª • Base KB GLPI`, `2ª • Resolvidos`, `3ª • Playbooks`, `4ª • Memórias 👍/👎`) com busca independente.
- **Telemetria MLOps em Tempo Real:** Monitora RAM do host, RSS do processo Node.js, memória RAM/VRAM alocada no Ollama (`/api/ps`), latência e tokens por análise.
- **Segurança ([`src/auth.js`](src/auth.js)):** Autenticação integrada ao próprio login do GLPI (restrita a perfis técnicos de T.I.) + credencial local de contingência, com sessões assinadas em **HMAC-SHA256**.

---

## Estrutura do Repositório

| Caminho | Descrição |
| :--- | :--- |
| [`src/server.js`](src/server.js) | Servidor Express e rotas REST (tickets, triagem, GLPI, RAG, OCR, memórias, Ollama, autonomia, telemetria e autenticação). |
| [`src/glpiClient.js`](src/glpiClient.js) | Cliente da API REST do GLPI 11 (`Ticket`, `ITILFollowup` com HTML rico, `ITILCategory`, `KnowbaseItem`, `ITILSolution`, `Document`, `Group_Ticket` e Contexto Ativo). |
| [`src/aiAnalyst.js`](src/aiAnalyst.js) | Motor de diagnóstico, 96 regras heurísticas da Unimed, validação de suficiência, inferência de categorias e integração com Ollama, Gemini e OpenAI. |
| [`src/knowledgeEngine.js`](src/knowledgeEngine.js) | Parser de formulários FormCreator, busca híbrida nas 4 camadas, detecção de incidentes em massa e pontuação ponderada. |
| [`src/vectorStore.js`](src/vectorStore.js) | Armazenamento vetorial local incremental (`data/vector_index.json`) usando embeddings `bge-m3` via Ollama com filtro de domínio. |
| [`src/ocrEngine.js`](src/ocrEngine.js) | Extração de texto de imagens/prints anexados em CPU (`tesseract-ocr` / Windows OCR) + detector e mascaramento LGPD de senhas. |
| [`src/autonomyEngine.js`](src/autonomyEngine.js) | Motor da Fase 4: Nota Privada automática anti-duplicação, reclassificação segura opt-in, sync RAG 6h e sugestões de Playbooks. |
| [`src/config.js`](src/config.js) | Persistência segura em `data/` (configurações, cache de análises, histórico resolvido, memórias curadas e log de autonomia). |
| [`src/auth.js`](src/auth.js) | Autenticação integrada ao GLPI + contingência local e assinatura HMAC-SHA256. |
| [`static/`](static/) | Frontend moderno (`index.html`, `app.js`, `styles.css`, `favicon.svg`). |
| [`data/playbooks.json`](data/playbooks.json) | 96 Playbooks oficiais de processos da T.I. Unimed. |
| [`scripts/test_playbook_regressions.js`](scripts/test_playbook_regressions.js) | Suíte automatizada de regressão heurística (`npm test` — 46 cenários validados em <1s). |
| [`Dockerfile`](Dockerfile) & [`docker-compose.yml`](docker-compose.yml) | Orquestração Docker on-premise (Node 20 Alpine + Tesseract OCR + Ollama otimizado para CPU/GPU). |
| [`update.sh`](update.sh) | Script de atualização controlada em produção (GitHub `main` → rebuild/restart Docker). |
| [`docs/`](docs/) | Guia de deploy Docker ([`DEPLOY_DOCKER_ONPREMISE.md`](docs/DEPLOY_DOCKER_ONPREMISE.md)) e documentações de referência da Base de Conhecimento do GLPI. |

---

## Principais Endpoints da API

- **Triagem e GLPI:** `GET /api/tickets`, `POST /api/tickets/:id/analyze`, `POST /api/tickets/analyze-batch`, `POST /api/tickets/:id/followup`, `PUT /api/tickets/:id/category`, `GET /api/glpi/categories`, `GET /api/tickets/incident-clusters`
- **Conhecimento e Playbooks:** `GET /api/knowledge`, `GET/POST/PUT/DELETE /api/playbooks`, `GET /api/rag/status`, `POST /api/rag/reindex`
- **Curadoria de Memórias:** `GET /api/memories`, `POST /api/memories/:ticketId/vote`, `PUT/DELETE /api/memories/:ticketId`
- **Ollama & MLOps:** `GET /api/ollama/models`, `POST /api/ollama/benchmark`, `GET /api/system/telemetry`, `GET /api/system/test-regressions`
- **Autonomia 24/7:** `GET /api/autonomy/status`, `POST /api/autonomy/run-now`, `POST /api/autonomy/sync-rag`, `GET /api/autonomy/suggestions`, `POST /api/system/auto-triage/toggle`

---

## Implantação On-Premise com Docker (Produção)

Para o guia passo a passo completo de servidor Linux, volumes e GPU opcional, consulte **[docs/DEPLOY_DOCKER_ONPREMISE.md](docs/DEPLOY_DOCKER_ONPREMISE.md)**.

### 1. Subida inicial e download dos modelos recomendados (16 GB RAM CPU-only)
O [`docker-compose.yml`](docker-compose.yml) já configura `OLLAMA_MAX_LOADED_MODELS=2`, `OLLAMA_KEEP_ALIVE=30m` e `OLLAMA_FLASH_ATTENTION=1` para manter o modelo de chat e o modelo de embeddings residentes em RAM sem recargas constantes:

```bash
docker compose up -d --build

# Modelo principal de chat recomendado para 16 GB RAM (melhor PT-BR e raciocínio):
docker compose exec ollama ollama pull qwen2.5:7b

# Modelo de embeddings semânticos para o RAG vetorial local:
docker compose exec ollama ollama pull bge-m3

# (Opcional) Modelo leve alternativo para máquinas com menos RAM ou modelo de visão:
docker compose exec ollama ollama pull qwen2.5:3b
docker compose exec ollama ollama pull qwen2.5vl:3b
```

### 2. Atualização Contínua em Produção (`./update.sh`)
No servidor de produção (`/opt/ticket-analyst`), basta executar:

```bash
./update.sh
```

O script sincroniza o repositório com `origin/main`, reconstrói a imagem da aplicação preservando `./data` e o volume de modelos do Ollama, e valida a integridade dos containers em segundos. Use `./update.sh --force` para forçar o rebuild mesmo sem novos commits.

---

## Execução Local (Windows / Desenvolvimento)

### 1. Iniciar o Ollama local
```powershell
ollama serve
```
*(Ou `npm run llm:start` para iniciar em segundo plano no Windows.)*

### 2. Iniciar o servidor do Ticket Analyst
> **Importante no Windows:** prefira `npm start` (`node src/server.js`) em vez de `node --watch` em uso contínuo para evitar reinícios durante envios longos de e-mail SMTP do GLPI.

```powershell
npm install
npm start
```
Acesse no navegador: **http://localhost:8000**

### 3. Executar a suíte de testes de regressão
```powershell
npm test
```
Executa os **46 cenários de regressão heurística** em isolamento de rede, garantindo integridade e ausência de colisões entre os **96 playbooks**.

---

## Roadmap de Evolução

- [x] **Fase 1 — RAG Vetorial Semântico Local (`bge-m3`) + Contexto Ativo do Solicitante**
- [x] **Fase 2 — Leitura Automática de Prints via OCR Local em CPU (`tesseract-ocr`) + Proteção LGPD**
- [x] **Fase 3 — Curadoria de Memórias Aprendidas (`👍/👎`) + Benchmark & Upgrade de Modelos Ollama (`qwen2.5:7b`)**
- [x] **Fase 4 — Autonomia Silenciosa 24/7 de Risco Zero (Nota Privada Automática, Reclassificação Segura Opt-In, Sync RAG 6h e Sugestões de Playbooks)**
- [ ] **Fase 5 — Semáforo de Autonomia nas Respostas Públicas (Whitelist Segura 🟢 / 🟡 / 🔴):** auto-envio restrito a fluxos 100% determinísticos aprovados, fila de aprovação em 1 clique e bloqueio total para demandas críticas/banco.
- [ ] **Fase 6 — Agente Investigador (*Read-Only* em Tempo Real) + Painel de ROI & Acurácia:** consulta automática ao Inventário do GLPI (computador/patrimônio/impressoras), sondagem *read-only* de conectividade (`ONLINE/OFFLINE`) e métricas de economia de tempo e taxa de edição da equipe.
