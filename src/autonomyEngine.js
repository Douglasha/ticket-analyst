import fs from "node:fs";
import {
  AUTONOMY_LOG_FILE,
  loadAnalysesCache,
  loadResolvedHistoryCache,
  loadSettings,
  saveAnalysisToCache,
} from "./config.js";
import { GLPIClient } from "./glpiClient.js";
import {
  KnowledgeEngine,
  loadPlaybooks,
  normalizeText,
} from "./knowledgeEngine.js";
import { AIAnalyst } from "./aiAnalyst.js";
import { enrichTicketWithOcr } from "./ocrEngine.js";
import { vectorStore } from "./vectorStore.js";

const GENERIC_CATEGORY_PATTERNS = [
  /solicitacao diversa/i,
  /nao categorizado/i,
  /^t\.i\s*>\s*st$/i,
  /^t\.i\s*>\s*ir$/i,
  /sistemas operacionais/i,
  /instalacao\/configuracao\s*>\s*aplicativos/i,
  /manutencao\s+eletronica/i,
  /manutencao\s+predial/i,
];

function defaultAutonomyLog() {
  return {
    version: 1,
    processed_private_notes: {},
    processed_reclassifications: {},
    total_auto_analyzed: 0,
    total_private_notes_sent: 0,
    total_reclassified: 0,
    last_triage_run_at: null,
    last_triage_count: 0,
    last_rag_sync_at: null,
    last_rag_sync_summary: null,
    events: [],
  };
}

export function loadAutonomyLog() {
  if (!fs.existsSync(AUTONOMY_LOG_FILE)) {
    return defaultAutonomyLog();
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(AUTONOMY_LOG_FILE, "utf8"));
    return { ...defaultAutonomyLog(), ...(parsed || {}) };
  } catch {
    return defaultAutonomyLog();
  }
}

export function saveAutonomyLog(logObj) {
  const safe = {
    ...defaultAutonomyLog(),
    ...logObj,
    events: Array.isArray(logObj?.events) ? logObj.events.slice(0, 150) : [],
  };
  fs.writeFileSync(AUTONOMY_LOG_FILE, JSON.stringify(safe, null, 2), "utf8");
  return safe;
}

export function appendAutonomyEvent(logObj, event) {
  logObj.events = Array.isArray(logObj.events) ? logObj.events : [];
  logObj.events.unshift({
    id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    at: new Date().toISOString(),
    ...event,
  });
  logObj.events = logObj.events.slice(0, 150);
}

/**
 * Dupla barreira anti-duplicação: verifica se o chamado já recebeu Nota Privada do Copiloto
 * tanto no registro persistente local quanto nos acompanhamentos reais do GLPI.
 */
export function hasExistingCopilotPrivateNote(ticket, logObj) {
  const tid = String(ticket?.id || "");
  if (!tid) return true;
  if (logObj?.processed_private_notes?.[tid]) return true;

  const followups = Array.isArray(ticket?.followups) ? ticket.followups : [];
  return followups.some((f) => {
    const txt = String(f?.content || "");
    return (
      /\[TRATATIVA PR[ÉE]VIA\s*-\s*COPILOTO DE T\.I\.\]/i.test(txt) ||
      /\[TRIAGEM AUT[ÔO]NOMA\s*-\s*COPILOTO DE T\.I\.\]/i.test(txt)
    );
  });
}

export function isGenericCategory(categoryName) {
  const norm = normalizeText(categoryName || "");
  if (!norm) return true;
  return GENERIC_CATEGORY_PATTERNS.some((rx) => rx.test(norm));
}

/**
 * Avalia com guardrails rígidos se um chamado pode ser reclassificado automaticamente no GLPI.
 * Retorna { allowed, reason, targetCategoryObj }
 */
export function evaluateSafeReclassification(ticket, analysis, glpiCategories = []) {
  const currentCat = String(ticket?.category || "").trim();
  const suggestedCat = String(analysis?.suggested_category || "").trim();

  if (!suggestedCat) {
    return { allowed: false, reason: "Sem categoria sugerida." };
  }
  if (normalizeText(currentCat) === normalizeText(suggestedCat)) {
    return { allowed: false, reason: "Categoria já corresponde à sugerida." };
  }
  if (!isGenericCategory(currentCat)) {
    return {
      allowed: false,
      reason: `Categoria atual ('${currentCat}') já é específica; mantendo sem alteração automática.`,
    };
  }
  if (/\[r\]\s*$/i.test(String(ticket?.title || ""))) {
    return { allowed: false, reason: "Chamado de rotina preventiva [R]." };
  }

  // Exige alta confiança comprovada (Playbook determinístico ou match >= 0.85 sem relato vago)
  const matches = Array.isArray(analysis?.knowledge_matches) ? analysis.knowledge_matches : [];
  const hasHighConfPlaybook = matches.some(
    (m) => m.layer === "local_playbook" && Number(m.score || 0) >= 0.85
  );
  const isSpecializedHeuristic =
    /heur[íi]stico instant[âa]neo/i.test(String(analysis?.provider_used || "")) &&
    analysis?.sufficiency_status !== "incompleto" &&
    !/PB-UNI-53/i.test(JSON.stringify(analysis?.resolution_steps || []));

  if (!hasHighConfPlaybook && !isSpecializedHeuristic) {
    return {
      allowed: false,
      reason: "Confiança abaixo do limiar de reclassificação automática segura.",
    };
  }

  // Localiza ID oficial no catálogo do GLPI
  const normSug = normalizeText(suggestedCat);
  const targetObj =
    (glpiCategories || []).find((c) => normalizeText(c.completename || c.name) === normSug) ||
    (glpiCategories || []).find((c) => {
      const full = normalizeText(c.completename || c.name);
      return full.endsWith(normSug) || normSug.endsWith(full);
    });

  if (!targetObj || !Number(targetObj.id)) {
    return {
      allowed: false,
      reason: `Categoria sugerida '${suggestedCat}' não localizada no catálogo do GLPI.`,
    };
  }

  return {
    allowed: true,
    reason: hasHighConfPlaybook
      ? "Match determinístico de Playbook (confiança >= 85%)"
      : "Triagem especializada de alta confiança",
    targetCategoryObj: targetObj,
  };
}

let _isRunningSilentCycle = false;
let _isRunningRagSync = false;

/**
 * Executa 1 ciclo da Fase 4 — Autonomia Silenciosa (Risco Zero):
 * 1) Identifica chamados abertos ainda sem análise ou sem Nota Privada do Copiloto;
 * 2) Executa OCR Local + Contexto Ativo + 4 Camadas/RAG + LLM (limite de até 5 por ciclo em CPU);
 * 3) Opcionalmente reclassifica categoria no GLPI (apenas com guardrails de alta confiança);
 * 4) Grava Nota Privada (is_private = true, NUNCA pública) com dupla proteção anti-duplicação.
 */
export async function runSilentAutonomyCycle({ force = false, maxPerCycle = 5 } = {}) {
  const settings = loadSettings();
  if (!force && !settings.auto_triage_enabled) {
    return { ok: true, skipped: true, reason: "Auto-triagem desativada." };
  }
  if (_isRunningSilentCycle) {
    return { ok: true, skipped: true, reason: "Ciclo de autonomia já em execução." };
  }

  _isRunningSilentCycle = true;
  const logObj = loadAutonomyLog();
  let analyzedNow = 0;
  let notesSentNow = 0;
  let reclassifiedNow = 0;

  try {
    const client = new GLPIClient(settings);
    const kbEngine = new KnowledgeEngine(client);
    const analyst = new AIAnalyst(settings);

    const openTickets = await client.listTickets();
    const cache = loadAnalysesCache();
    let glpiCategories = null;

    for (const liteTicket of openTickets) {
      if (analyzedNow >= maxPerCycle) break;

      const tid = Number(liteTicket.id);
      if (!tid) continue;
      // Ignora fechados/solucionados e rotinas internas [R]
      if (
        liteTicket.is_closed_or_solved ||
        liteTicket.status_id === 5 ||
        liteTicket.status_id === 6 ||
        /\[r\]\s*$/i.test(String(liteTicket.title || ""))
      ) {
        continue;
      }

      const alreadyCached = Boolean(cache[String(tid)]);
      const needsNote =
        Boolean(settings.auto_private_note_enabled) &&
        !logObj.processed_private_notes[String(tid)];
      const needsReclass =
        Boolean(settings.auto_reclassify_enabled) &&
        !logObj.processed_reclassifications[String(tid)] &&
        isGenericCategory(liteTicket.category);

      if (alreadyCached && !needsNote && !needsReclass) {
        continue;
      }

      // Carrega o chamado completo (anexos/prints + acompanhamentos reais no GLPI)
      const fullTicket = (await client.getTicket(tid)) || liteTicket;
      if (
        fullTicket.is_closed_or_solved ||
        fullTicket.status_id === 5 ||
        fullTicket.status_id === 6
      ) {
        continue;
      }

      let analysis = cache[String(tid)] || null;
      if (!analysis) {
        try {
          enrichTicketWithOcr(fullTicket);
        } catch {
          fullTicket.ocr_text = fullTicket.ocr_text || "";
        }
        try {
          fullTicket.requester_context = await client.fetchRequesterContext(fullTicket);
        } catch {
          fullTicket.requester_context = null;
        }

        const matches = await kbEngine.searchAllLayers(fullTicket, 4);
        analysis = await analyst.analyzeTicket(fullTicket, matches);
        saveAnalysisToCache(analysis);
        cache[String(tid)] = analysis;
        analyzedNow += 1;
        logObj.total_auto_analyzed += 1;
      }

      // Ação Autônoma 1: Reclassificação Segura de Categoria (se habilitada e aprovada pelos guardrails)
      let reclassBanner = "";
      if (
        settings.auto_reclassify_enabled &&
        !logObj.processed_reclassifications[String(tid)] &&
        !settings.glpi_demo_mode
      ) {
        if (!glpiCategories) {
          try {
            glpiCategories = await client.fetchCategories();
          } catch {
            glpiCategories = [];
          }
        }
        const evalRes = evaluateSafeReclassification(fullTicket, analysis, glpiCategories);
        if (evalRes.allowed && evalRes.targetCategoryObj) {
          try {
            const toName =
              evalRes.targetCategoryObj.completename ||
              evalRes.targetCategoryObj.name ||
              analysis.suggested_category;
            await client.updateTicketCategory(tid, evalRes.targetCategoryObj.id, toName);
            logObj.processed_reclassifications[String(tid)] = {
              at: new Date().toISOString(),
              from_category: fullTicket.category,
              to_category: toName,
              category_id: evalRes.targetCategoryObj.id,
              reason: evalRes.reason,
            };
            logObj.total_reclassified += 1;
            reclassifiedNow += 1;
            reclassBanner = `\n\n[AUTONOMIA SILENCIOSA] Categoria reclassificada automaticamente no GLPI: "${fullTicket.category}" -> "${toName}" (${evalRes.reason}).`;
            appendAutonomyEvent(logObj, {
              type: "auto_reclassify",
              ticket_id: tid,
              title: fullTicket.title,
              status: "ok",
              details: `Reclassificado de "${fullTicket.category}" para "${toName}" (${evalRes.reason}).`,
            });
          } catch (err) {
            appendAutonomyEvent(logObj, {
              type: "auto_reclassify",
              ticket_id: tid,
              title: fullTicket.title,
              status: "error",
              details: `Falha ao reclassificar: ${err.message}`,
            });
          }
        }
      }

      // Ação Autônoma 2: Nota Privada Proativa no GLPI (SEMPRE is_private = true, NUNCA pública!)
      if (settings.auto_private_note_enabled) {
        if (hasExistingCopilotPrivateNote(fullTicket, logObj)) {
          // Marca como já processado para evitar checar repetidamente
          if (!logObj.processed_private_notes[String(tid)]) {
            logObj.processed_private_notes[String(tid)] = {
              at: new Date().toISOString(),
              skipped_existing: true,
            };
          }
        } else if (analysis?.private_note_draft && !settings.glpi_demo_mode) {
          try {
            const noteBody = `${analysis.private_note_draft}${reclassBanner}\n\n_(Nota interna gerada automaticamente pela Triagem Autônoma Silenciosa — visível apenas para a equipe de T.I.)_`;
            await client.addFollowup(tid, noteBody, true, false, false);
            logObj.processed_private_notes[String(tid)] = {
              at: new Date().toISOString(),
              provider: analysis.provider_used || "",
              ocr_chars: Number(analysis.ocr_extracted_chars || 0),
              has_lgpd_alert: Array.isArray(analysis.ocr_alerts) && analysis.ocr_alerts.length > 0,
            };
            logObj.total_private_notes_sent += 1;
            notesSentNow += 1;
            appendAutonomyEvent(logObj, {
              type: "auto_private_note",
              ticket_id: tid,
              title: fullTicket.title,
              status: "ok",
              details: `Nota Privada gravada no GLPI (${analysis.provider_used || "Copiloto"}${
                analysis.ocr_extracted_chars ? ` • OCR ${analysis.ocr_extracted_chars} chars` : ""
              }).`,
            });
          } catch (err) {
            appendAutonomyEvent(logObj, {
              type: "auto_private_note",
              ticket_id: tid,
              title: fullTicket.title,
              status: "error",
              details: `Falha ao gravar Nota Privada: ${err.message}`,
            });
          }
        }
      }
    }

    logObj.last_triage_run_at = new Date().toISOString();
    logObj.last_triage_count = analyzedNow;
    saveAutonomyLog(logObj);

    if (analyzedNow > 0 || notesSentNow > 0 || reclassifiedNow > 0) {
      console.log(
        `[Autonomy/Phase4] Ciclo concluído: ${analyzedNow} analisado(s), ${notesSentNow} nota(s) privada(s), ${reclassifiedNow} reclassificado(s).`
      );
    }

    return {
      ok: true,
      analyzed: analyzedNow,
      private_notes_sent: notesSentNow,
      reclassified: reclassifiedNow,
      last_run: logObj.last_triage_run_at,
    };
  } catch (err) {
    console.error("[Autonomy/Phase4] Erro no ciclo silencioso:", err.message);
    return { ok: false, detail: err.message };
  } finally {
    _isRunningSilentCycle = false;
  }
}

/**
 * Auto-Aprendizado Contínuo: atualiza histórico resolvido do Grupo T.I. e reindexa incrementalmente o RAG (bge-m3).
 */
export async function runAutoRagSync({ force = false } = {}) {
  const settings = loadSettings();
  if (!force && settings.auto_rag_sync_enabled === false) {
    return { ok: true, skipped: true, reason: "Auto-Sync RAG desativado." };
  }
  if (_isRunningRagSync) {
    return { ok: true, skipped: true, reason: "Sincronização RAG já em andamento." };
  }

  _isRunningRagSync = true;
  const logObj = loadAutonomyLog();
  try {
    const client = new GLPIClient(settings);
    const playbooks = loadPlaybooks();
    const res = await vectorStore.reindexAll({
      glpiClient: client,
      playbooks,
      forceFull: false,
    });

    logObj.last_rag_sync_at = new Date().toISOString();
    logObj.last_rag_sync_summary = res.message || (res.ok ? "RAG atualizado." : "Falha no RAG.");
    appendAutonomyEvent(logObj, {
      type: "auto_rag_sync",
      ticket_id: null,
      title: "Auto-Aprendizado RAG (bge-m3)",
      status: res.ok ? "ok" : "error",
      details: logObj.last_rag_sync_summary,
    });
    saveAutonomyLog(logObj);
    return res;
  } catch (err) {
    appendAutonomyEvent(logObj, {
      type: "auto_rag_sync",
      ticket_id: null,
      title: "Auto-Aprendizado RAG (bge-m3)",
      status: "error",
      details: err.message,
    });
    saveAutonomyLog(logObj);
    return { ok: false, detail: err.message };
  } finally {
    _isRunningRagSync = false;
  }
}

/**
 * Analisa os chamados resolvidos do Grupo T.I. para sugerir novos Playbooks recorrentes
 * que ainda não possuem cobertura dedicada em data/playbooks.json.
 */
export function detectPlaybookSuggestions(minOccurrences = 3, maxSuggestions = 6) {
  const history = loadResolvedHistoryCache();
  const playbooks = loadPlaybooks();
  if (!Array.isArray(history) || history.length === 0) return [];

  const pbNormTitles = playbooks.map((p) =>
    normalizeText(`${p.title || ""} ${(p.keywords || []).join(" ")}`)
  );

  const buckets = new Map();
  for (const h of history) {
    const rawTitle = String(h.title || "").trim();
    if (!rawTitle || /\[r\]\s*$/i.test(rawTitle)) continue;

    // Extrai o assunto principal (último segmento do caminho Formcreator)
    const segments = rawTitle.split(">").map((s) => s.trim()).filter(Boolean);
    const parentSeg = segments.length >= 2 ? normalizeText(segments[segments.length - 2]) : "";
    const leaf = segments.length > 0 ? segments[segments.length - 1] : rawTitle;
    // Ignora títulos cujo último segmento é apenas o nome de um colaborador (ex.: "Criação de Usuários > João Silva")
    if (
      /\b(criacao de usuarios|gestao de acessos|acesso e permissoes|desligamento|ferias)\b/i.test(parentSeg) &&
      /^[A-Za-zÀ-ÖØ-öø-ÿ\s]{6,45}$/.test(leaf) &&
      !/\b(erro|sistema|vpn|email|e-mail|hrp|sgh|pep|glpi|nextcloud|ascsac|impressora|senha|rede|wi-?fi|cbo|lote|guia|tabela|relatorio)\b/i.test(
        normalizeText(leaf)
      )
    ) {
      continue;
    }
    const normLeaf = normalizeText(leaf)
      .replace(/\b\d+\b/g, "")
      .replace(/\s+/g, " ")
      .trim();

    if (normLeaf.length < 5 || /^(erro|ajuda|duvida|chamado|solicitacao|suporte|outros)$/i.test(normLeaf)) {
      continue;
    }

    const key = `${normalizeText(h.category || "")}|${normLeaf}`;
    if (!buckets.has(key)) {
      buckets.set(key, {
        topic: leaf,
        normTopic: normLeaf,
        category: h.category || "T.I > ST > Resolução de Problemas",
        count: 0,
        sample_tickets: [],
        sample_solutions: [],
      });
    }
    const b = buckets.get(key);
    b.count += 1;
    if (b.sample_tickets.length < 5) {
      b.sample_tickets.push(h.id || `#${h.ticket_id || ""}`);
    }
    const sol = String(h.summary || h.solution || "").trim();
    if (sol.length >= 20 && b.sample_solutions.length < 3) {
      b.sample_solutions.push(sol.slice(0, 260));
    }
  }

  const suggestions = [];
  for (const b of buckets.values()) {
    if (b.count < minOccurrences) continue;
    // Ignora se já houver um playbook com cobertura muito parecida no título/palavras-chave
    const topicTokens = b.normTopic.split(" ").filter((t) => t.length >= 4);
    const alreadyCovered = pbNormTitles.some((pbTxt) => {
      if (pbTxt.includes(b.normTopic)) return true;
      if (topicTokens.length >= 2) {
        const hits = topicTokens.filter((tk) => pbTxt.includes(tk)).length;
        return hits / topicTokens.length >= 0.75;
      }
      return false;
    });
    if (alreadyCovered) continue;

    suggestions.push({
      topic: b.topic,
      category: b.category,
      occurrences: b.count,
      sample_tickets: b.sample_tickets,
      sample_solutions: b.sample_solutions,
      suggested_keywords: topicTokens.slice(0, 6),
    });
  }

  suggestions.sort((a, b) => b.occurrences - a.occurrences);
  return suggestions.slice(0, maxSuggestions);
}

export function getAutonomyStatusSnapshot() {
  const settings = loadSettings();
  const logObj = loadAutonomyLog();
  return {
    enabled: Boolean(settings.auto_triage_enabled),
    interval_sec: Number(settings.auto_triage_interval_sec || 180),
    auto_private_note_enabled: Boolean(settings.auto_private_note_enabled),
    auto_reclassify_enabled: Boolean(settings.auto_reclassify_enabled),
    auto_rag_sync_enabled: settings.auto_rag_sync_enabled !== false,
    is_running_cycle: _isRunningSilentCycle,
    is_running_rag_sync: _isRunningRagSync,
    last_run: logObj.last_triage_run_at,
    last_count: logObj.last_triage_count || 0,
    total_auto_analyzed: logObj.total_auto_analyzed || 0,
    total_private_notes_sent: logObj.total_private_notes_sent || 0,
    total_reclassified: logObj.total_reclassified || 0,
    last_rag_sync_at: logObj.last_rag_sync_at,
    last_rag_sync_summary: logObj.last_rag_sync_summary,
    recent_events: (logObj.events || []).slice(0, 25),
  };
}
