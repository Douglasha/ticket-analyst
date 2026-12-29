import fs from "node:fs";
import crypto from "node:crypto";
import { VECTOR_INDEX_FILE, loadSettings, loadLearnedFeedback } from "./config.js";

function normalizeForDomain(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Classifica o domínio/sistema principal de um chamado, KB ou memória.
 * Usado como filtro de metadados no RAG para impedir contaminação cruzada entre sistemas.
 */
export function inferSystemDomain(text) {
  const norm = normalizeForDomain(text);
  if (!norm) return "geral";

  const rules = [
    { domain: "hrp", regex: /\b(hrp|web\s*saude|intercambio|ptu|a500|cadbenef|sguia|slote|pessoacontrato|scorpoclinico|scbos|ide\s+engine|idbcsql)\b/i },
    { domain: "sgh_spdata", regex: /\b(sgh|spdata|prontu\+|pep|controle\s+de\s+contas|faturamento\s+de\s+convenios|emissao\s+de\s+contas|tabela\s+tuss|mat\.\/med\.)\b/i },
    { domain: "nextcloud", regex: /\b(nextcloud|nextclaud|unidrive|uni\s*drive|provedor\s+do\s+arquivo\s+de\s+nuvem|opcoes\s+de\s+partilha)\b/i },
    { domain: "ascsac", regex: /\b(ascsac|whatsapp\s+corporativo)\b/i },
    { domain: "wconect", regex: /\b(wconect|wconnect)\b/i },
    { domain: "benner", regex: /\b(benner|meu\s+ponto|relogio\s+de\s+ponto|ponto\s+eletronico)\b/i },
    { domain: "autentique", regex: /\b(autentique|docusign|assinatura\s+digital|tcle)\b/i },
    { domain: "autolac", regex: /\b(autolac|palc)\b/i },
    { domain: "glpi", regex: /\b(glpi|formcreator|smartfilters|tecmonitor|agent\s*mobile|painel\s+de\s+compras|monitor\s+de\s+sla|monitor\s+dos\s+tecnicos|aplicacoes\s+unimed|ticket\.form\.php)\b/i },
    { domain: "intranet", regex: /\b(intranet|eventos\s+e\s+presencas|agenda\s+oncologia)\b/i },
    { domain: "vpn_rede", regex: /\b(vpn|scpiumhi|forticlient|fortigate|eversafe|wi-?fi|roteador|ramal|voip|pabx|telefone\s+mudo)\b/i },
    { domain: "impressora", regex: /\b(impressora|toner|tonner|spooler|samsung\s+m40|epson|zebra|scanner|digitaliza[cç][aã]o|scan\s+to\s+e-?mail)\b/i },
    { domain: "email", regex: /\b(webmail|assinatura\s+de\s+e-?mail|e-?mail\s+institucional|lista\s+de\s+e-?mail|geral\s+unimed)\b/i },
    { domain: "hardware", regex: /\b(nobreak|ups|teclado|mouse|monitor|computador\s+nao\s+liga|fonte|cpu)\b/i },
  ];

  for (const r of rules) {
    if (r.regex.test(norm)) return r.domain;
  }
  return "geral";
}

function sha256(str) {
  return crypto.createHash("sha256").update(String(str || ""), "utf8").digest("hex").slice(0, 16);
}

export function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    dot += x * y;
    normA += x * x;
    normB += y * y;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function stripBase64AndTrim(text, maxChars = 1800) {
  const clean = String(text || "")
    .replace(/data:image\/[a-zA-Z0-9+.-]+;base64,[A-Za-z0-9+/=\s]+/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > maxChars ? clean.slice(0, maxChars) : clean;
}

class LocalVectorStore {
  constructor() {
    this.index = null;
    this.isIndexing = false;
    this.lastProgress = null;
    this._availabilityCache = { checkedAt: 0, ok: false, model: "", reason: "" };
  }

  _loadIndex() {
    if (this.index) return this.index;
    if (fs.existsSync(VECTOR_INDEX_FILE)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(VECTOR_INDEX_FILE, "utf-8"));
        if (parsed && Array.isArray(parsed.items)) {
          this.index = parsed;
          return this.index;
        }
      } catch {
        // recria índice limpo se corrompido
      }
    }
    this.index = {
      version: 1,
      model: "",
      updated_at: null,
      items: [],
    };
    return this.index;
  }

  _saveIndex() {
    if (!this.index) return;
    fs.writeFileSync(VECTOR_INDEX_FILE, JSON.stringify(this.index), "utf-8");
  }

  async checkEmbeddingModelAvailable(settingsOverride = null, force = false) {
    const settings = settingsOverride || loadSettings();
    if (settings.rag_enabled === false) {
      return { ok: false, model: "", reason: "RAG desativado nas configurações." };
    }
    const baseUrl = (settings.ollama_base_url || "http://localhost:11434").replace(/\/+$/, "");
    const embedModel = (settings.ollama_embed_model || "bge-m3").trim();
    const now = Date.now();
    if (
      !force &&
      this._availabilityCache.checkedAt &&
      now - this._availabilityCache.checkedAt < 60000 &&
      this._availabilityCache.model === embedModel
    ) {
      return this._availabilityCache;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2000);
      const res = await fetch(`${baseUrl}/api/tags`, { signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) {
        this._availabilityCache = { checkedAt: now, ok: false, model: embedModel, reason: `Ollama HTTP ${res.status}` };
        return this._availabilityCache;
      }
      const data = await res.json();
      const models = Array.isArray(data?.models) ? data.models.map((m) => String(m.name || "")) : [];
      const baseName = embedModel.split(":")[0].toLowerCase();
      const matched = models.find((m) => m.toLowerCase() === embedModel.toLowerCase() || m.toLowerCase().startsWith(`${baseName}:`));
      if (matched) {
        this._availabilityCache = { checkedAt: now, ok: true, model: matched, reason: "Disponível no Ollama local" };
      } else {
        this._availabilityCache = {
          checkedAt: now,
          ok: false,
          model: embedModel,
          reason: `Modelo '${embedModel}' não baixado no Ollama (execute: ollama pull ${embedModel})`,
        };
      }
      return this._availabilityCache;
    } catch (err) {
      this._availabilityCache = {
        checkedAt: now,
        ok: false,
        model: embedModel,
        reason: `Ollama inacessível (${err.name === "AbortError" ? "timeout" : err.message})`,
      };
      return this._availabilityCache;
    }
  }

  async embedText(text, settingsOverride = null) {
    const settings = settingsOverride || loadSettings();
    const baseUrl = (settings.ollama_base_url || "http://localhost:11434").replace(/\/+$/, "");
    const avail = await this.checkEmbeddingModelAvailable(settings);
    if (!avail.ok) return null;

    const cleanInput = stripBase64AndTrim(text, 2000);
    if (!cleanInput) return null;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      // Endpoint moderno do Ollama (>= 0.3): /api/embed (mantém bge-m3 residente junto ao modelo de chat)
      const res = await fetch(`${baseUrl}/api/embed`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: avail.model, input: cleanInput, keep_alive: "30m" }),
        signal: controller.signal,
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.embeddings) && Array.isArray(data.embeddings[0])) {
          return data.embeddings[0];
        }
      }
      // Fallback para versões antigas do Ollama: /api/embeddings
      const resLegacy = await fetch(`${baseUrl}/api/embeddings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: avail.model, prompt: cleanInput }),
        signal: controller.signal,
      });
      if (resLegacy.ok) {
        const data = await resLegacy.json();
        if (Array.isArray(data?.embedding)) return data.embedding;
      }
      return null;
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  async getStatus(settingsOverride = null) {
    const settings = settingsOverride || loadSettings();
    const idx = this._loadIndex();
    const avail = await this.checkEmbeddingModelAvailable(settings);
    const counts = { glpi_kb: 0, local_playbook: 0, glpi_history: 0, learned_memory: 0 };
    for (const item of idx.items || []) {
      if (counts[item.layer] !== undefined) counts[item.layer]++;
    }
    return {
      enabled: settings.rag_enabled !== false,
      ollama_available: avail.ok,
      embed_model: avail.model || settings.ollama_embed_model || "bge-m3",
      reason: avail.reason,
      indexed_model: idx.model || null,
      updated_at: idx.updated_at,
      total_vectors: (idx.items || []).length,
      counts,
      is_indexing: this.isIndexing,
      last_progress: this.lastProgress,
    };
  }

  /**
   * Re-indexação incremental (hash SHA-256): só calcula embeddings de documentos novos ou alterados.
   */
  async reindexAll({ glpiClient, playbooks = [], forceFull = false } = {}) {
    if (this.isIndexing) {
      return { ok: false, message: "Indexação RAG já está em andamento." };
    }
    const settings = loadSettings();
    const avail = await this.checkEmbeddingModelAvailable(settings, true);
    if (!avail.ok) {
      return { ok: false, message: avail.reason };
    }

    this.isIndexing = true;
    const startedAt = Date.now();
    try {
      const idx = this._loadIndex();
      const modelChanged = idx.model && idx.model !== avail.model;
      const existingMap = new Map();
      if (!forceFull && !modelChanged) {
        for (const item of idx.items || []) {
          existingMap.set(item.id, item);
        }
      }

      const docsToIndex = [];

      // 1ª Camada: Base de Conhecimento Oficial do GLPI
      if (glpiClient && typeof glpiClient.fetchKbArticles === "function") {
        const kbArticles = await glpiClient.fetchKbArticles();
        for (const kb of kbArticles || []) {
          const kbSourceId = kb.source_id || kb.id || `KB-${kb.kb_id || "?"}`;
          const cleanBody = stripBase64AndTrim(kb.full_content || kb.summary || kb.content || "", 1800);
          const docText = `[Base de Conhecimento GLPI ${kbSourceId}] ${kb.title || ""} | Categoria: ${kb.category || ""} | ${cleanBody}`;
          docsToIndex.push({
            id: `glpi_kb:${kbSourceId}`,
            layer: "glpi_kb",
            layer_label: "1ª Camada • Base de Conhecimento GLPI (RAG Semântico)",
            source_id: kbSourceId,
            title: kb.title || kbSourceId,
            category: kb.category || "Base de Conhecimento GLPI",
            summary: (kb.summary || cleanBody).slice(0, 600),
            steps: Array.isArray(kb.steps) ? kb.steps : [],
            domain: inferSystemDomain(`${kb.title || ""} ${kb.category || ""} ${cleanBody.slice(0, 500)}`),
            docText,
            hash: sha256(`${avail.model}|${docText}`),
          });
        }
      }

      // 3ª Camada: Playbooks Locais
      for (const pb of playbooks || []) {
        const docText = `[Playbook ${pb.id}] ${pb.title || ""} | Domínio: ${pb.domain || ""} | Sintomas: ${pb.symptoms || ""} | Palavras: ${(pb.keywords || []).join(", ")}`;
        docsToIndex.push({
          id: `local_playbook:${pb.id}`,
          layer: "local_playbook",
          layer_label: "3ª Camada • Playbook Local (RAG Semântico)",
          source_id: pb.id,
          title: pb.title || pb.id,
          category: pb.domain || "Playbook TI",
          summary: pb.symptoms || "",
          steps: Array.isArray(pb.resolution_steps) ? pb.resolution_steps : [],
          domain: inferSystemDomain(`${pb.title || ""} ${pb.domain || ""} ${pb.symptoms || ""}`),
          docText,
          hash: sha256(`${avail.model}|${docText}`),
        });
      }

      // 2ª Camada: Histórico de Chamados Resolvidos do Grupo T.I. (300 mais recentes)
      if (glpiClient && typeof glpiClient.fetchResolvedHistory === "function") {
        const resolved = await glpiClient.fetchResolvedHistory();
        const recentResolved = (resolved || []).slice(0, 300);
        for (const h of recentResolved) {
          const histSourceId = h.source_id || h.id || `#${h.ticket_id || "?"}`;
          const cleanSol = stripBase64AndTrim(h.solution || h.summary || (Array.isArray(h.steps) ? h.steps.join(" ") : ""), 900);
          const docText = `[Chamado Resolvido ${histSourceId}] ${h.title || ""} | Categoria: ${h.category || ""} | Solução: ${cleanSol}`;
          docsToIndex.push({
            id: `glpi_history:${histSourceId}`,
            layer: "glpi_history",
            layer_label: "2ª Camada • Chamado Resolvido (RAG Semântico)",
            source_id: histSourceId,
            ticket_id: h.ticket_id || null,
            title: h.title || histSourceId,
            category: h.category || "Histórico GLPI",
            summary: cleanSol.slice(0, 500),
            steps: Array.isArray(h.steps) && h.steps.length > 0 ? h.steps : cleanSol ? [cleanSol] : [],
            domain: inferSystemDomain(`${h.title || ""} ${h.category || ""} ${cleanSol.slice(0, 400)}`),
            docText,
            hash: sha256(`${avail.model}|${docText}`),
          });
        }
      }

      // 4ª Camada: Memórias Aprendidas (somente ativas)
      const learnedList = loadLearnedFeedback();
      for (const mem of learnedList || []) {
        if (mem.enabled === false) continue;
        const docText = `[Memória #${mem.ticket_id}] ${mem.title || ""} | Categoria: ${mem.category || ""} | Resumo: ${mem.problem_summary || ""} | Diretriz: ${mem.custom_instruction || ""}`;
        docsToIndex.push({
          id: `learned_memory:MEM-#${mem.ticket_id}`,
          layer: "learned_memory",
          layer_label: "Memória Contínua • Aprendido com o Analista (RAG Semântico)",
          source_id: `MEM-#${mem.ticket_id}`,
          ticket_id: mem.ticket_id,
          title: mem.title || `Padrão aprendido no Chamado #${mem.ticket_id}`,
          category: mem.category || "Aprendizado Contínuo",
          summary: mem.reply_template || mem.custom_instruction || "",
          steps: mem.resolution_steps || [],
          reply_template: mem.reply_template || "",
          required_info: mem.required_info || [],
          sufficiency_status: mem.sufficiency_status || "",
          custom_instruction: mem.custom_instruction || "",
          domain: inferSystemDomain(`${mem.title || ""} ${mem.problem_summary || ""} ${mem.custom_instruction || ""}`),
          docText,
          hash: sha256(`${avail.model}|${docText}`),
        });
      }

      const nextItems = [];
      let embeddedNow = 0;
      let reusedCount = 0;
      let failedCount = 0;

      for (let i = 0; i < docsToIndex.length; i++) {
        const d = docsToIndex[i];
        const prev = existingMap.get(d.id);
        if (prev && prev.hash === d.hash && Array.isArray(prev.vector) && prev.vector.length > 0) {
          nextItems.push({ ...prev, ...d, docText: undefined, vector: prev.vector });
          reusedCount++;
          continue;
        }
        const vec = await this.embedText(d.docText, settings);
        if (vec && vec.length > 0) {
          nextItems.push({ ...d, docText: undefined, vector: vec });
          embeddedNow++;
        } else {
          failedCount++;
        }
        if ((i + 1) % 20 === 0 || i === docsToIndex.length - 1) {
          this.lastProgress = {
            processed: i + 1,
            total: docsToIndex.length,
            embedded_new: embeddedNow,
            reused: reusedCount,
            failed: failedCount,
          };
        }
      }

      this.index = {
        version: 1,
        model: avail.model,
        updated_at: new Date().toISOString(),
        items: nextItems,
      };
      this._saveIndex();

      const elapsedMs = Date.now() - startedAt;
      return {
        ok: true,
        model: avail.model,
        total_vectors: nextItems.length,
        embedded_new: embeddedNow,
        reused: reusedCount,
        failed: failedCount,
        elapsed_ms: elapsedMs,
        message: `Índice RAG atualizado (${nextItems.length} vetores no modelo ${avail.model}: ${embeddedNow} novos, ${reusedCount} reaproveitados em ${(elapsedMs / 1000).toFixed(1)}s).`,
      };
    } finally {
      this.isIndexing = false;
    }
  }

  /**
   * Remove imediatamente um item do índice vetorial em memória e disco (ex.: ao desativar ou excluir uma memória).
   */
  removeItemById(itemId) {
    const idx = this._loadIndex();
    if (!idx || !Array.isArray(idx.items)) return false;
    const before = idx.items.length;
    idx.items = idx.items.filter((it) => it.id !== itemId);
    if (idx.items.length !== before) {
      idx.updated_at = new Date().toISOString();
      this.index = idx;
      this._saveIndex();
      return true;
    }
    return false;
  }

  /**
   * Busca semântica rápida por cosseno com filtro rígido de domínio/sistema.
   */
  async semanticSearch(ticket, topK = 6, minSimilarity = 0.58) {
    const settings = loadSettings();
    if (settings.rag_enabled === false) return [];

    const idx = this._loadIndex();
    if (!idx.items || idx.items.length === 0) return [];

    const avail = await this.checkEmbeddingModelAvailable(settings);
    if (!avail.ok) return [];
    if (idx.model && idx.model !== avail.model) return [];

    const ocrSnippet = ticket.ocr_text ? ` | Texto OCR dos Prints: ${stripBase64AndTrim(ticket.ocr_text, 700)}` : "";
    const queryText = `${ticket.title || ""} | Categoria: ${ticket.category || ""} | ${stripBase64AndTrim(ticket.content || "", 1200)}${ocrSnippet}`;
    const ticketDomain = inferSystemDomain(queryText);
    const queryVec = await this.embedText(queryText, settings);
    if (!queryVec) return [];

    // Respeita em tempo real memórias desativadas/curadas
    const learnedNow = loadLearnedFeedback();
    const learnedStateMap = new Map(
      (learnedNow || []).map((m) => [`MEM-#${m.ticket_id}`, m])
    );

    const scored = [];
    for (const item of idx.items) {
      if (item.layer === "learned_memory") {
        const memMeta = learnedStateMap.get(item.source_id);
        if (!memMeta || memMeta.enabled === false) continue;
      }
      // Filtro anti-contaminação cruzada entre sistemas distintos
      if (
        ticketDomain !== "geral" &&
        item.domain &&
        item.domain !== "geral" &&
        item.domain !== ticketDomain
      ) {
        continue;
      }
      // Nunca retornar o próprio chamado na camada de histórico
      if (item.layer === "glpi_history" && item.source_id === `#${ticket.id}`) {
        continue;
      }

      let sim = cosineSimilarity(queryVec, item.vector);
      if (item.layer === "learned_memory") {
        const memMeta = learnedStateMap.get(item.source_id);
        if (memMeta) {
          const voteDelta =
            Math.min(0.05, Number(memMeta.upvotes || 0) * 0.015) -
            Math.min(0.18, Number(memMeta.downvotes || 0) * 0.05);
          sim = Math.max(0, Math.min(0.99, sim + voteDelta));
        }
      }
      if (sim >= minSimilarity) {
        scored.push({
          layer: item.layer,
          layer_label: item.layer_label,
          source_id: item.source_id,
          ticket_id: item.ticket_id,
          title: item.title,
          category: item.category,
          summary: item.summary,
          steps: item.steps || [],
          reply_template: item.reply_template,
          required_info: item.required_info,
          sufficiency_status: item.sufficiency_status,
          custom_instruction: item.custom_instruction,
          domain: item.domain,
          semantic_score: Number(sim.toFixed(4)),
          score: Number(Math.min(0.94, sim).toFixed(4)),
        });
      }
    }

    scored.sort((a, b) => b.semantic_score - a.semantic_score);
    return scored.slice(0, topK);
  }
}

export const vectorStore = new LocalVectorStore();
