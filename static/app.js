let state = {
  user: null,
  tickets: [],
  analyses: {},
  groups: [],
  selectedTicketId: null,
  viewMode: "queue", // 'queue' | 'focus'
  focusActionTab: "reply", // 'reply' | 'steps'
  ocrExpanded: false,
  activeDraftMode: "public", // 'public' | 'private'
  knowledge: {
    layer1_glpi_kb: [],
    layer2_glpi_history: [],
    layer3_local_playbooks: [],
  },
  glpiCategories: [],
  dismissedCategoryTickets: {},
  settings: null,
  clusterFilterTicketIds: null,
  incidentClusters: [],
  autoTriage: {
    enabled: false,
    lastRun: null,
  },
};

let searchTimeout = null;

async function apiFetch(url, options = {}) {
  const token = localStorage.getItem("ta_auth_token");
  const headers = { ...(options.headers || {}) };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  const res = await fetch(url, {
    ...options,
    headers,
    credentials: "same-origin",
  });
  if (res.status === 401 && !url.startsWith("/api/auth/")) {
    state.user = null;
    localStorage.removeItem("ta_auth_token");
    showLoginScreen(false);
    throw new Error("Sessão expirada. Faça login novamente.");
  }
  return res;
}

document.addEventListener("DOMContentLoaded", async () => {
  initTheme();
  initSidebar();

  // Foca inicialmente no campo de usuário sem interferir em digitação já iniciada
  const initialUsernameInput = document.getElementById("login-username");
  if (initialUsernameInput && !document.activeElement?.tagName?.match(/INPUT|TEXTAREA|SELECT/i)) {
    initialUsernameInput.focus();
  }

  await checkAuthStatus();
  if (state.user) {
    fetchSystemTelemetry();
    checkAutoTriageStatus();
    fetchIncidentClusters();
  }

  // Atualiza telemetria da máquina e status do modelo a cada 6s
  setInterval(() => {
    if (state.user && !document.hidden) {
      fetchSystemTelemetry();
    }
  }, 6000);

  // Sincroniza a fila automaticamente a cada 60s para remover chamados solucionados/fechados no GLPI
  setInterval(() => {
    if (state.user && !document.getElementById("tab-triage")?.classList.contains("hidden")) {
      loadTickets(false);
      fetchIncidentClusters();
    }
  }, 60000);
});

document.addEventListener("keydown", (event) => {
  if (event.altKey && (event.key === "b" || event.key === "B")) {
    event.preventDefault();
    toggleSidebar();
  }
});

async function checkAuthStatus() {
  try {
    const res = await apiFetch("/api/auth/me");
    if (!res.ok) {
      showLoginScreen(false);
      return;
    }
    const data = await res.json();
    if (data.authenticated && data.user) {
      applyAuthenticatedUser(data.user);
      hideLoginScreen();
      await loadSettingsData();
      await loadTickets(true);
    } else {
      showLoginScreen(false);
    }
  } catch {
    showLoginScreen(false);
  }
}

function showLoginScreen(forceFocus = false) {
  const screen = document.getElementById("login-screen");
  const wasHidden = screen ? screen.classList.contains("hidden") : false;
  if (screen) screen.classList.remove("hidden");

  // Proteção de foco: se o usuário já estiver interagindo ou focado em Usuário ou Senha,
  // NUNCA sequestra o foco de volta para o primeiro campo a menos que forceFocus seja explicitamente true.
  const activeEl = document.activeElement;
  const usernameInput = document.getElementById("login-username");
  const passwordInput = document.getElementById("login-password");
  const isInteracting =
    activeEl && (activeEl === usernameInput || activeEl === passwordInput);

  if (isInteracting && !forceFocus) {
    return;
  }

  // Se a tela de login já estava visível e não é um foco forçado, não interfere na digitação
  if (!wasHidden && !forceFocus) {
    return;
  }

  // Foco inteligente
  if (usernameInput) {
    setTimeout(() => {
      // Reavalia antes de focar: se o usuário clicou ou focou na senha nesse intervalo, não rouba o foco
      const currentActive = document.activeElement;
      if (currentActive === passwordInput) return;

      if (!usernameInput.value.trim()) {
        usernameInput.focus();
      } else if (passwordInput && !passwordInput.value) {
        passwordInput.focus();
      }
    }, 50);
  }
}

function hideLoginScreen() {
  const screen = document.getElementById("login-screen");
  if (screen) screen.classList.add("hidden");
}

function applyAuthenticatedUser(user) {
  state.user = user;
  const nameEl = document.getElementById("sidebar-user-name");
  const roleEl = document.getElementById("sidebar-user-role");
  const avatarEl = document.getElementById("sidebar-user-avatar");

  const displayName = user.fullName || user.username || "Analista T.I.";
  const displayRole = user.role || "Analista T.I.";
  if (nameEl) nameEl.textContent = displayName;
  if (roleEl) roleEl.textContent = displayRole;
  if (avatarEl) {
    const parts = displayName.trim().split(/\s+/);
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
        : displayName.slice(0, 2).toUpperCase();
    avatarEl.textContent = initials;
    avatarEl.title = `${displayName} • ${displayRole}`;
  }
}

function toggleLoginPasswordVisibility() {
  const input = document.getElementById("login-password");
  const icon = document.getElementById("login-pass-icon");
  if (!input) return;
  if (input.type === "password") {
    input.type = "text";
    if (icon) icon.textContent = "visibility_off";
  } else {
    input.type = "password";
    if (icon) icon.textContent = "visibility";
  }
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  const username = document.getElementById("login-username").value.trim();
  const password = document.getElementById("login-password").value;
  const errBox = document.getElementById("login-error");
  const errText = document.getElementById("login-error-text");
  const btn = document.getElementById("btn-login-submit");

  errBox.classList.add("hidden");
  const origHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span class="material-symbols-outlined icon-sm animate-spin-slow">progress_activity</span><span>Autenticando no GLPI...</span>`;

  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();

    if (!res.ok || !data.ok) {
      errText.textContent = data.detail || "Falha na autenticação.";
      errBox.classList.remove("hidden");
      return;
    }

    if (data.token) {
      localStorage.setItem("ta_auth_token", data.token);
    }

    document.getElementById("login-password").value = "";
    applyAuthenticatedUser(data.user);
    hideLoginScreen();
    showToast(`Bem-vindo(a), ${data.user.firstName || data.user.fullName}!`);

    await loadSettingsData();
    await loadTickets(true);
    fetchSystemTelemetry();
    checkAutoTriageStatus();
    fetchIncidentClusters();
  } catch (err) {
    errText.textContent = "Erro ao conectar ao servidor: " + err.message;
    errBox.classList.remove("hidden");
  } finally {
    btn.disabled = false;
    btn.innerHTML = origHtml;
  }
}

async function logoutUser() {
  try {
    await apiFetch("/api/auth/logout", { method: "POST" });
  } catch {
    // ignora erro
  }
  localStorage.removeItem("ta_auth_token");
  state.user = null;
  state.tickets = [];
  showLoginScreen(true);
  showToast("Sessão encerrada com segurança.", "info");
}

function initTheme() {
  const savedTheme = localStorage.getItem("ticket_analyst_theme_v2") || "light";
  applyTheme(savedTheme);
}

function initSidebar() {
  const savedCollapsed = localStorage.getItem("ticket_analyst_sidebar_collapsed") === "true";
  applySidebarState(savedCollapsed);
}

function toggleSidebar() {
  const sidebar = document.getElementById("app-sidebar");
  if (!sidebar) return;
  const nextCollapsed = !sidebar.classList.contains("collapsed");
  localStorage.setItem("ticket_analyst_sidebar_collapsed", String(nextCollapsed));
  applySidebarState(nextCollapsed);
}

function applySidebarState(collapsed) {
  const sidebar = document.getElementById("app-sidebar");
  const icon = document.getElementById("sidebar-toggle-icon");
  const btn = document.getElementById("sidebar-toggle-btn");
  if (!sidebar) return;

  if (collapsed) {
    sidebar.classList.add("collapsed");
    if (icon) icon.textContent = "left_panel_open";
    if (btn) btn.title = "Expandir menu lateral (Alt+B)";
  } else {
    sidebar.classList.remove("collapsed");
    if (icon) icon.textContent = "left_panel_close";
    if (btn) btn.title = "Recolher menu lateral (Alt+B)";
  }
}

function toggleTheme() {
  const isDark = document.documentElement.classList.contains("dark");
  const next = isDark ? "light" : "dark";
  localStorage.setItem("ticket_analyst_theme_v2", next);
  applyTheme(next);
}

function applyTheme(theme) {
  const iconEl = document.getElementById("theme-icon");
  const labelEl = document.getElementById("theme-label");
  const metaScheme = document.getElementById("meta-color-scheme");
  if (theme === "dark") {
    document.documentElement.classList.add("dark");
    document.documentElement.style.colorScheme = "dark";
    if (metaScheme) metaScheme.setAttribute("content", "dark");
    if (iconEl) iconEl.textContent = "contrast";
    if (labelEl) labelEl.textContent = "Tema claro";
  } else {
    document.documentElement.classList.remove("dark");
    document.documentElement.style.colorScheme = "only light";
    if (metaScheme) metaScheme.setAttribute("content", "only light");
    document.querySelectorAll("style.darkreader").forEach((el) => el.remove());
    if (iconEl) iconEl.textContent = "contrast";
    if (labelEl) labelEl.textContent = "Tema escuro";
  }
}

function showToast(message, type = "success") {
  const container = document.getElementById("toast-container");
  const el = document.createElement("div");
  const colors =
    type === "error"
      ? "bg-[#dc2626] text-white border-red-700"
      : type === "info"
      ? "bg-[#01473e] text-white border-teal-800"
      : "bg-[#0f4c43] text-white border-teal-800";

  const iconName =
    type === "error" ? "error" : type === "info" ? "info" : "check_circle";

  el.className = `flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-medium shadow-lg transition-all ${colors}`;
  el.innerHTML = `
    <span class="material-symbols-outlined icon-sm text-emerald-300">${iconName}</span>
    <span>${escapeHtml(message)}</span>
  `;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 4000);
}

function autoResizeTextarea(el, minHeight = 160) {
  if (!el || el.classList.contains("hidden")) return;
  el.style.height = "auto";
  if (el.scrollHeight > 0) {
    el.style.height = `${Math.max(minHeight, el.scrollHeight + 4)}px`;
  } else {
    el.style.height = `${minHeight}px`;
  }
}

window.addEventListener("resize", () => {
  autoResizeTextarea(document.getElementById("draft-textarea"), 160);
  autoResizeTextarea(document.getElementById("custom-instruction-input"), 44);
});

function toggleCustomPrompt() {
  const bar = document.getElementById("custom-instruction-bar");
  bar.classList.toggle("hidden");
  if (!bar.classList.contains("hidden")) {
    const input = document.getElementById("custom-instruction-input");
    if (input) {
      input.focus();
      requestAnimationFrame(() => autoResizeTextarea(input, 44));
    }
  }
}

function switchTab(tabName) {
  ["triage", "knowledge", "settings"].forEach((t) => {
    const sec = document.getElementById(`tab-${t}`);
    const btn = document.getElementById(`tab-btn-${t}`);
    if (t === tabName) {
      sec.classList.remove("hidden");
      btn.classList.add("active");
    } else {
      sec.classList.add("hidden");
      btn.classList.remove("active");
    }
  });

  if (tabName === "knowledge") {
    loadKnowledgeLayers();
  } else if (tabName === "settings") {
    loadSettingsData();
  }
}

function debounceLoadTickets() {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => loadTickets(false), 240);
}

async function loadTickets(autoSelectFirst = false) {
  const group = document.getElementById("filter-group").value;
  const status = document.getElementById("filter-status").value;
  const q = document.getElementById("filter-search").value;

  const params = new URLSearchParams();
  if (group && group !== "Todos") params.set("group", group);
  if (status && status !== "0") params.set("status", status);
  if (q && q.trim()) params.set("q", q.trim());

  try {
    const res = await apiFetch(`/api/tickets?${params.toString()}`);
    const data = await res.json();

    const prevTicketsMap = new Map((state.tickets || []).map((t) => [t.id, t]));
    state.tickets = (data.tickets || [])
      .filter(
        (t) =>
          t.status_id !== 5 &&
          t.status_id !== 6 &&
          !t.is_closed_or_solved &&
          !/solucionado|fechado/i.test(t.status_label || "")
      )
      .map((t) => {
        const prev = prevTicketsMap.get(t.id);
        if (!prev) return t;
        // Preserva anexos/imagens e acompanhamentos já carregados para o chamado selecionado (evita sumir no refresh)
        const hasNewDocs = Array.isArray(t.documents) && t.documents.length > 0;
        const hasPrevDocs = Array.isArray(prev.documents) && prev.documents.length > 0;
        const hasNewFollowups = Array.isArray(t.followups) && t.followups.length > 0;
        const hasPrevFollowups = Array.isArray(prev.followups) && prev.followups.length > 0;
        return {
          ...t,
          documents: hasNewDocs ? t.documents : hasPrevDocs ? prev.documents : t.documents || [],
          has_attachments: hasNewDocs || hasPrevDocs || Boolean(t.has_attachments),
          followups: hasNewFollowups ? t.followups : hasPrevFollowups ? prev.followups : t.followups || [],
        };
      });

    // Aplica filtro por cluster de incidente se ativo
    if (Array.isArray(state.clusterFilterTicketIds) && state.clusterFilterTicketIds.length > 0) {
      state.tickets = state.tickets.filter((t) =>
        state.clusterFilterTicketIds.includes(t.id)
      );
    }

    state.analyses = { ...state.analyses, ...(data.analyses || {}) };

    // Atualiza indicador de modo (Simulação vs Produção)
    const connBadge = document.getElementById("connection-badge");
    const sideMode = document.getElementById("sidebar-mode-text");
    if (data.mode === "demo") {
      connBadge.textContent = "Central GLPI • Modo Simulação";
      if (sideMode) sideMode.textContent = "Simulação";
    } else {
      connBadge.textContent = "Central GLPI • Produção Conectada";
      if (sideMode) sideMode.textContent = "Online";
    }

    // Popula dropdown de grupos dinamicamente
    const groupSelect = document.getElementById("filter-group");
    const currentVal = groupSelect.value;
    if (data.groups && data.groups.length > 0) {
      groupSelect.innerHTML = `<option value="Todos">Todos os Grupos</option>`;
      data.groups.forEach((g) => {
        const opt = document.createElement("option");
        opt.value = g;
        opt.textContent = g;
        groupSelect.appendChild(opt);
      });
      if (data.groups.includes(currentVal)) {
        groupSelect.value = currentVal;
      } else {
        groupSelect.value = "Todos";
      }
    }

    updateKpiCards();
    renderTicketList();
    updateFocusNavBar();

    const stillExists = state.tickets.find((t) => t.id === state.selectedTicketId);
    if (state.viewMode === "focus" && stillExists) {
      renderTicketWorkspace(stillExists);
    } else if (state.viewMode === "focus" && !stillExists) {
      showQueueView();
    } else {
      showQueueView();
    }
  } catch (err) {
    showToast("Erro ao carregar chamados: " + err.message, "error");
  }
}

function updateKpiCards() {
  const total = state.tickets.length;
  let missingCount = 0;
  let readyCount = 0;

  state.tickets.forEach((t) => {
    const a = state.analyses[String(t.id)];
    if (a) {
      readyCount += 1;
      if (a.sufficiency_status === "incompleto" || (a.missing_info && a.missing_info.length > 0)) {
        missingCount += 1;
      }
    }
  });

  document.getElementById("kpi-total-tickets").textContent = total;
  document.getElementById("kpi-missing-info").textContent = missingCount;
  document.getElementById("kpi-ready-count").textContent = readyCount;
}

function getStatusBadgeClass(statusId) {
  if (statusId === 1) return "pill-status-active";
  if (statusId === 2 || statusId === 3) return "pill-brand-soft";
  if (statusId === 4)
    return "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30";
  return "surface-sub";
}

function getUrgencyBadgeClass(urgencyLabel) {
  const u = (urgencyLabel || "").toLowerCase();
  if (u.includes("muito alta") || u.includes("crítica"))
    return "bg-[#dc2626] text-white";
  if (u.includes("alta"))
    return "bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30";
  return "surface-sub";
}

function renderTicketList() {
  const listEl = document.getElementById("ticket-list");

  if (state.tickets.length === 0) {
    listEl.innerHTML = `
      <div class="p-8 text-center text-xs" style="color: var(--text-muted);">
        Nenhum chamado encontrado para o filtro selecionado.
      </div>`;
    return;
  }

  listEl.innerHTML = state.tickets
    .map((t) => {
      const isSelected = t.id === state.selectedTicketId;
      const analysis = state.analyses[String(t.id)];

      // Pílula de status no padrão Counters ("• Ativa" -> "• Pronta" / "• Pedir Dados")
      let statusPill = `
        <span class="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full surface-sub" style="color: var(--text-muted);">
          • Pendente
        </span>`;

      if (analysis) {
        if (analysis.sufficiency_status === "incompleto") {
          statusPill = `
            <span class="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30">
              • Pedir Dados
            </span>`;
        } else {
          statusPill = `
            <span class="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full pill-status-active">
              • Pronta
            </span>`;
        }
      }

      const urgBadgeCls = getUrgencyBadgeClass(t.urgency_label);
      const hasAttachBadge = t.has_attachments
        ? `<span class="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded surface-sub shrink-0" style="color: var(--text-muted);" title="Chamado possui anexos/imagens"><span class="material-symbols-outlined" style="font-size: 12px;">attach_file</span></span>`
        : "";
      const telSnippet =
        analysis && analysis.telemetry && analysis.telemetry.formatted_badge
          ? `<span class="hidden sm:inline-flex items-center text-[10px] font-mono opacity-80 truncate max-w-[240px]" style="color: var(--brand-soft-text);" title="Duração: ${analysis.telemetry.duration_ms || 0}ms | Tokens: ${analysis.telemetry.tokens?.total_tokens || "--"}">${escapeHtml(analysis.telemetry.formatted_badge)}</span>`
          : "";

      return `
        <div
          onclick="selectTicket(${t.id})"
          class="ticket-row group cursor-pointer px-4 py-3.5 transition ${isSelected ? "active" : ""}"
        >
          <div class="grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-3 items-center">
            <!-- Coluna 1: #ID + Assunto + Telemetria -->
            <div class="md:col-span-6 min-w-0 space-y-1">
              <div class="flex items-center gap-2 min-w-0">
                <span class="text-xs font-mono font-bold px-2 py-0.5 rounded pill-brand-soft shrink-0">#${t.id}</span>
                <span class="text-xs font-semibold truncate" style="color: var(--text-main);" title="${escapeHtml(t.title)}">
                  ${escapeHtml(t.title)}
                </span>
                ${hasAttachBadge}
              </div>
              ${telSnippet ? `<div class="flex items-center gap-2 pl-0.5">${telSnippet}</div>` : ""}
            </div>

            <!-- Coluna 2: Solicitante + Status GLPI + Grupo -->
            <div class="md:col-span-3 min-w-0 space-y-0.5 text-[11px]" style="color: var(--text-muted);">
              <div class="font-medium truncate" style="color: var(--text-secondary);">${escapeHtml(t.requester)}</div>
              <div class="flex items-center gap-1.5 truncate">
                <span>${escapeHtml(t.status_label)}</span>
                <span>•</span>
                <span class="truncate font-medium">${escapeHtml(t.assigned_group)}</span>
              </div>
            </div>

            <!-- Coluna 3: Urgência + Status da Tratativa + Seta -->
            <div class="md:col-span-3 flex items-center md:justify-end gap-2 shrink-0">
              <span class="text-[10px] font-medium px-2 py-0.5 rounded-full ${urgBadgeCls}">${escapeHtml(t.urgency_label || "Média")}</span>
              ${statusPill}
              <span class="material-symbols-outlined icon-sm opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition hidden md:inline" style="color: var(--brand-soft-text);">chevron_right</span>
            </div>
          </div>
        </div>
      `;
    })
    .join("");
}

async function selectTicket(ticketId) {
  state.selectedTicketId = ticketId;
  state.ocrExpanded = false;
  const ocrPre = document.getElementById("analysis-ocr-text");
  const ocrLbl = document.getElementById("ocr-expand-label");
  if (ocrPre) {
    ocrPre.classList.remove("max-h-[480px]");
    ocrPre.classList.add("max-h-28");
  }
  if (ocrLbl) ocrLbl.textContent = "Expandir";

  showFocusView();
  switchFocusActionTab("reply");
  renderTicketList();
  updateFocusNavBar();

  const ticket = state.tickets.find((t) => t.id === ticketId);
  if (!ticket) return;

  renderTicketWorkspace(ticket);

  if (!state.analyses[String(ticketId)]) {
    await analyzeCurrentTicket(false);
  } else {
    renderAnalysisBox(state.analyses[String(ticketId)]);
  }

  // Sincroniza status real e acompanhamentos do chamado no GLPI
  try {
    const res = await apiFetch(`/api/tickets/${ticketId}`);
    if (res.ok) {
      const data = await res.json();
      const liveTicket = data.ticket;
      if (liveTicket) {
        if (
          liveTicket.is_closed_or_solved ||
          liveTicket.status_id === 5 ||
          liveTicket.status_id === 6 ||
          /solucionado|fechado/i.test(liveTicket.status_label || "")
        ) {
          state.tickets = state.tickets.filter((t) => t.id !== ticketId);
          updateKpiCards();
          renderTicketList();
          updateFocusNavBar();
          showToast(
            `Chamado #${ticketId} já está ${liveTicket.status_label} no GLPI e saiu da fila.`,
            "info"
          );
          if (state.tickets.length > 0) {
            await selectTicket(state.tickets[0].id);
          } else {
            showQueueView();
          }
          return;
        }
        const idx = state.tickets.findIndex((t) => t.id === ticketId);
        if (idx !== -1) {
          state.tickets[idx] = { ...state.tickets[idx], ...liveTicket };
        }
        if (state.selectedTicketId === ticketId) {
          renderTicketWorkspace(liveTicket);
        }
      }
    }
  } catch {
    // mantém dados em memória caso ocorra falha momentânea de rede
  }
}

function showQueueView() {
  state.viewMode = "queue";
  const qPanel = document.getElementById("queue-view-panel");
  const fPanel = document.getElementById("focus-view-panel");
  if (qPanel) qPanel.classList.remove("hidden");
  if (fPanel) fPanel.classList.add("hidden");
  updateFocusNavBar();
}

function showFocusView() {
  state.viewMode = "focus";
  const qPanel = document.getElementById("queue-view-panel");
  const fPanel = document.getElementById("focus-view-panel");
  if (qPanel) qPanel.classList.add("hidden");
  if (fPanel) fPanel.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function updateFocusNavBar() {
  const countEl = document.getElementById("focus-queue-count");
  const posEl = document.getElementById("focus-ticket-pos");
  const prevBtn = document.getElementById("btn-prev-ticket");
  const nextBtn = document.getElementById("btn-next-ticket");
  const total = state.tickets.length;
  if (countEl) countEl.textContent = String(total);
  const idx = state.tickets.findIndex((t) => t.id === state.selectedTicketId);
  if (posEl) posEl.textContent = idx >= 0 ? `${idx + 1} / ${total}` : `0 / ${total}`;
  if (prevBtn) prevBtn.disabled = idx <= 0;
  if (nextBtn) nextBtn.disabled = idx === -1 || idx >= total - 1;
}

function navigateTicket(delta) {
  const idx = state.tickets.findIndex((t) => t.id === state.selectedTicketId);
  if (idx === -1) return;
  const target = state.tickets[idx + delta];
  if (target) selectTicket(target.id);
}

function switchFocusActionTab(tab) {
  state.focusActionTab = tab === "steps" ? "steps" : "reply";
  const btnReply = document.getElementById("focus-tab-btn-reply");
  const btnSteps = document.getElementById("focus-tab-btn-steps");
  const panelReply = document.getElementById("focus-tab-panel-reply");
  const panelSteps = document.getElementById("focus-tab-panel-steps");

  if (state.focusActionTab === "reply") {
    if (panelReply) panelReply.classList.remove("hidden");
    if (panelSteps) panelSteps.classList.add("hidden");
    if (btnReply) {
      btnReply.classList.add("btn-counters-primary", "font-semibold");
      btnReply.style.color = "";
    }
    if (btnSteps) {
      btnSteps.classList.remove("btn-counters-primary", "font-semibold");
      btnSteps.style.color = "var(--text-secondary)";
    }
    requestAnimationFrame(() => {
      autoResizeTextarea(document.getElementById("draft-textarea"), 160);
    });
  } else {
    if (panelReply) panelReply.classList.add("hidden");
    if (panelSteps) panelSteps.classList.remove("hidden");
    if (btnSteps) {
      btnSteps.classList.add("btn-counters-primary", "font-semibold");
      btnSteps.style.color = "";
    }
    if (btnReply) {
      btnReply.classList.remove("btn-counters-primary", "font-semibold");
      btnReply.style.color = "var(--text-secondary)";
    }
  }
}

function toggleOcrExpand() {
  state.ocrExpanded = !state.ocrExpanded;
  const pre = document.getElementById("analysis-ocr-text");
  const lbl = document.getElementById("ocr-expand-label");
  if (pre) {
    if (state.ocrExpanded) {
      pre.classList.remove("max-h-28");
      pre.classList.add("max-h-[480px]");
    } else {
      pre.classList.remove("max-h-[480px]");
      pre.classList.add("max-h-28");
    }
  }
  if (lbl) lbl.textContent = state.ocrExpanded ? "Recolher" : "Expandir";
}

function toggleAiToolsPopover(evt) {
  if (evt) evt.stopPropagation();
  const pop = document.getElementById("ai-tools-popover");
  if (!pop) return;
  pop.classList.toggle("hidden");
}

document.addEventListener("click", (evt) => {
  const wrap = document.getElementById("ai-tools-menu-wrap");
  const pop = document.getElementById("ai-tools-popover");
  if (wrap && pop && !pop.classList.contains("hidden") && !wrap.contains(evt.target)) {
    pop.classList.add("hidden");
  }
});

document.addEventListener("keydown", (evt) => {
  if (evt.key === "Escape") {
    const pop = document.getElementById("ai-tools-popover");
    if (pop && !pop.classList.contains("hidden")) {
      pop.classList.add("hidden");
      return;
    }
    const tag = (document.activeElement?.tagName || "").toUpperCase();
    const anyModalOpen = document.querySelector("#playbook-modal:not(.hidden), #kb-view-modal:not(.hidden), #image-modal:not(.hidden)");
    if (!anyModalOpen && !["INPUT", "TEXTAREA", "SELECT"].includes(tag) && state.viewMode === "focus") {
      showQueueView();
    }
  }
});

function renderTicketWorkspace(ticket) {
  document.getElementById("empty-workspace").classList.add("hidden");
  document.getElementById("active-workspace").classList.remove("hidden");

  document.getElementById("detail-id").textContent = `#${ticket.id}`;
  const stEl = document.getElementById("detail-status");
  stEl.textContent = `• ${ticket.status_label}`;
  stEl.className = `text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${getStatusBadgeClass(
    ticket.status_id
  )}`;

  const urgEl = document.getElementById("detail-urgency");
  urgEl.textContent = `Urgência: ${ticket.urgency_label}`;
  urgEl.className = `text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${getUrgencyBadgeClass(
    ticket.urgency_label
  )}`;

  document.getElementById("detail-group").textContent = ticket.assigned_group;
  document.getElementById("detail-title").textContent = ticket.title;
  document.getElementById("detail-requester").textContent = ticket.requester;
  document.getElementById("detail-dept").textContent = ticket.requester_department
    ? `(${ticket.requester_department})`
    : "";
  document.getElementById("detail-category").textContent = ticket.category;
  document.getElementById("detail-date").textContent = ticket.created_at;
  document.getElementById("detail-content").textContent = ticket.content;

  // Followups
  const fBox = document.getElementById("detail-followups-box");
  const fList = document.getElementById("detail-followups-list");
  if (ticket.followups && ticket.followups.length > 0) {
    fBox.classList.remove("hidden");
    fList.innerHTML = ticket.followups
      .map(
        (f) => `
      <div class="rounded-lg px-3 py-2 text-xs ${
        f.is_private ? "alert-counters-warning" : "surface-sub"
      }">
        <div class="flex items-center justify-between text-[11px] mb-1 opacity-80">
          <span class="inline-flex items-center gap-1 font-semibold">
            <span class="material-symbols-outlined icon-sm">${
              f.is_private ? "lock" : "chat_bubble"
            }</span>
            <span>${f.is_private ? "Nota Privada (T.I.)" : "Público"} • ${escapeHtml(
          f.author
        )}</span>
          </span>
          <span>${escapeHtml(f.date)}</span>
        </div>
        <div class="whitespace-pre-line break-words leading-relaxed">${escapeHtml(f.content)}</div>
      </div>`
      )
      .join("");
  } else {
    fBox.classList.add("hidden");
    fList.innerHTML = "";
  }

  // Anexos e Evidências Visuais
  const aBox = document.getElementById("detail-attachments-box");
  const aList = document.getElementById("detail-attachments-list");
  const aCount = document.getElementById("detail-attachments-count");
  const mBadge = document.getElementById("detail-multimodal-badge");

  const docs = Array.isArray(ticket.documents) ? ticket.documents : [];
  if (aBox && aList) {
    if (docs.length > 0) {
      aBox.classList.remove("hidden");
      if (aCount) aCount.textContent = String(docs.length);

      const hasImages = docs.some((d) => d.is_image);
      if (mBadge) {
        if (hasImages) {
          mBadge.classList.remove("hidden");
          const curAnalysis = state.analyses[String(ticket.id)];
          if (curAnalysis && Number(curAnalysis.ocr_extracted_chars || 0) > 0) {
            mBadge.innerHTML = `<span class="material-symbols-outlined icon-xs">document_scanner</span> OCR Local (${curAnalysis.ocr_extracted_chars} chars)`;
            mBadge.title = curAnalysis.ocr_text_preview
              ? `Texto extraído do(s) print(s) via OCR local:\n${curAnalysis.ocr_text_preview}`
              : "Texto extraído automaticamente do print via OCR local.";
          } else {
            mBadge.innerHTML = `<span class="material-symbols-outlined text-[13px]">visibility</span><span>Anexo Visual (OCR/Visão)</span>`;
            mBadge.title = "Imagem anexada ao chamado";
          }
        } else {
          mBadge.classList.add("hidden");
        }
      }

      aList.innerHTML = docs
        .map((d) => {
          const docUrl = d.data_url || `/api/tickets/${ticket.id}/documents/${d.id}`;
          if (d.is_image) {
            return `
              <div
                class="group relative cursor-pointer surface-sub rounded-xl p-2 border border-white/10 hover:border-emerald-500/50 transition flex flex-col items-center gap-1.5 w-36 shrink-0 shadow-sm"
                onclick="openImageModal('${docUrl}', '${escapeHtml(d.name || d.filename)}')"
                title="Clique para visualizar em tamanho real"
              >
                <div class="w-full h-24 rounded-lg bg-black/25 flex items-center justify-center overflow-hidden border border-white/5">
                  <img src="${docUrl}" alt="${escapeHtml(d.filename)}" class="w-full h-full object-cover group-hover:scale-105 transition duration-200" loading="lazy" />
                </div>
                <div class="w-full text-[11px] truncate text-center font-medium" style="color: var(--text-main);" title="${escapeHtml(d.filename)}">
                  ${escapeHtml(d.filename)}
                </div>
                <div class="text-[9px] opacity-70 font-mono" style="color: var(--text-muted);">
                  ${d.size_bytes ? formatBytes(d.size_bytes) : "Imagem"}
                </div>
              </div>
            `;
          }
          return `
            <a
              href="/api/tickets/${ticket.id}/documents/${d.id}"
              target="_blank"
              class="surface-sub rounded-xl p-2.5 border border-white/10 hover:border-emerald-500/50 transition flex items-center gap-2.5 text-xs shadow-sm"
              title="Baixar anexo"
            >
              <span class="material-symbols-outlined icon-md text-emerald-400">attach_file</span>
              <div class="min-w-0">
                <div class="font-medium truncate max-w-[150px]" style="color: var(--text-main);">${escapeHtml(d.filename)}</div>
                <div class="text-[10px] opacity-70 font-mono" style="color: var(--text-muted);">${d.size_bytes ? formatBytes(d.size_bytes) : "Arquivo"}</div>
              </div>
            </a>
          `;
        })
        .join("");
    } else {
      aBox.classList.add("hidden");
      aList.innerHTML = "";
      if (mBadge) mBadge.classList.add("hidden");
    }
  }
}

function openImageModal(imgSrc, caption) {
  const modal = document.getElementById("image-modal");
  const img = document.getElementById("image-modal-img");
  const cap = document.getElementById("image-modal-caption");
  if (!modal || !img) return;
  img.src = imgSrc;
  if (cap) cap.textContent = caption || "Anexo do Chamado";
  modal.classList.remove("hidden");
}

function closeImageModal() {
  const modal = document.getElementById("image-modal");
  if (modal) modal.classList.add("hidden");
}

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

const BTN_ANALYZE_SINGLE_DEFAULT = `<span class="material-symbols-outlined icon-sm">auto_awesome</span><span>Reanalisar</span>`;
const BTN_ANALYZE_BATCH_DEFAULT = `<span class="material-symbols-outlined icon-sm">auto_awesome</span><span>Analisar Fila</span>`;

async function analyzeCurrentTicket(forceRefresh = false) {
  if (!state.selectedTicketId) return;
  if (state.isAnalyzingSingle) return;
  const ticketId = state.selectedTicketId;
  const customInstruction = document
    .getElementById("custom-instruction-input")
    .value.trim();

  const btn = document.getElementById("btn-analyze-single");
  state.isAnalyzingSingle = true;
  if (btn) {
    btn.innerHTML = `<span class="material-symbols-outlined icon-sm animate-spin-slow">progress_activity</span><span>Analisando...</span>`;
    btn.disabled = true;
  }

  const controller = new AbortController();
  const abortTimer = setTimeout(() => controller.abort(), 180000);
  try {
    const res = await apiFetch(`/api/tickets/${ticketId}/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        force_refresh: forceRefresh,
        custom_instruction: customInstruction || null,
      }),
    });
    const data = await res.json();
    if (data.analysis) {
      state.analyses[String(ticketId)] = data.analysis;
      updateKpiCards();
      renderTicketList();
      if (state.selectedTicketId === ticketId) {
        renderAnalysisBox(data.analysis);
      }
      fetchSystemTelemetry();
      if (forceRefresh) {
        showToast(`Tratativa do chamado #${ticketId} atualizada.`);
      }
    }
  } catch (err) {
    const msg =
      err.name === "AbortError"
        ? "Tempo limite de análise excedido (180s). Tente novamente."
        : err.message;
    showToast("Falha ao analisar chamado: " + msg, "error");
  } finally {
    clearTimeout(abortTimer);
    state.isAnalyzingSingle = false;
    if (btn) {
      btn.innerHTML = BTN_ANALYZE_SINGLE_DEFAULT;
      btn.disabled = false;
    }
  }
}

async function analyzeAllVisible() {
  if (state.tickets.length === 0) return;
  if (state.isAnalyzingBatch) return;
  const btn = document.getElementById("btn-analyze-batch");
  state.isAnalyzingBatch = true;
  if (btn) {
    btn.innerHTML = `<span class="material-symbols-outlined icon-sm animate-spin-slow">progress_activity</span><span>Analisando...</span>`;
    btn.disabled = true;
  }

  try {
    const ids = state.tickets.map((t) => t.id);
    const res = await apiFetch("/api/tickets/analyze-batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ids),
    });
    const data = await res.json();
    state.analyses = { ...state.analyses, ...(data.analyses || {}) };
    updateKpiCards();
    renderTicketList();
    if (state.selectedTicketId && state.analyses[String(state.selectedTicketId)]) {
      renderAnalysisBox(state.analyses[String(state.selectedTicketId)]);
    }
    fetchSystemTelemetry();
    showToast(`${data.analyzed_count} chamados analisados com sucesso.`);
  } catch (err) {
    showToast("Erro ao analisar fila: " + err.message, "error");
  } finally {
    state.isAnalyzingBatch = false;
    if (btn) {
      btn.innerHTML = BTN_ANALYZE_BATCH_DEFAULT;
      btn.disabled = false;
    }
  }
}

function normalizeCatText(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

async function ensureGlpiCategoriesLoaded() {
  if (state.glpiCategories && state.glpiCategories.length > 0) {
    return state.glpiCategories;
  }
  try {
    const res = await apiFetch("/api/glpi/categories");
    if (res.ok) {
      const data = await res.json();
      state.glpiCategories = Array.isArray(data.categories)
        ? data.categories
        : [];
    }
  } catch {
    // fallback silencioso
  }
  return state.glpiCategories;
}

function findBestCategoryMatch(categories, targetText) {
  if (!categories || categories.length === 0 || !targetText) return null;
  const normTarget = normalizeCatText(targetText);
  const targetLastPart = normalizeCatText(
    String(targetText).split(">").slice(-1)[0] || ""
  );

  // 1. Match exato pelo completename
  let found = categories.find(
    (c) => normalizeCatText(c.completename) === normTarget
  );
  if (found) return found;

  // 2. Match pelo nome final da subcategoria
  if (targetLastPart.length >= 4) {
    found = categories.find(
      (c) =>
        normalizeCatText(c.name) === targetLastPart ||
        normalizeCatText(c.completename).endsWith(`> ${targetLastPart}`)
    );
    if (found) return found;
  }

  // 3. Match parcial / inclusão
  if (targetLastPart.length >= 4) {
    found = categories.find((c) =>
      normalizeCatText(c.completename).includes(targetLastPart)
    );
    if (found) return found;
  }

  // 4. Maior sobreposição de tokens
  const targetTokens = normTarget
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && w !== "para" && w !== "com");
  let bestCat = null;
  let bestScore = 0;
  for (const c of categories) {
    const normCand = normalizeCatText(c.completename);
    let hits = 0;
    for (const tok of targetTokens) {
      if (normCand.includes(tok)) hits += 1;
    }
    if (hits > bestScore) {
      bestScore = hits;
      bestCat = c;
    }
  }
  return bestScore > 0 ? bestCat : categories[0];
}

async function setupCategoryReclassUI(ticket, suggestedCat, autoShowIfMismatch = true) {
  const box = document.getElementById("category-reclass-box");
  const select = document.getElementById("reclass-category-select");
  const currentSpan = document.getElementById("category-reclass-current");
  const titleSpan = document.getElementById("category-reclass-title");
  if (!box || !select || !ticket) return;

  const normCurrent = normalizeCatText(ticket.category);
  const normSuggested = normalizeCatText(suggestedCat);
  const isMismatch =
    Boolean(normSuggested) &&
    normSuggested !== "-" &&
    normCurrent !== normSuggested;

  currentSpan.textContent = `Atual no GLPI: ${ticket.category || "Não categorizado"}`;

  if (autoShowIfMismatch) {
    if (isMismatch && !state.dismissedCategoryTickets[String(ticket.id)]) {
      titleSpan.textContent = "Sugestão de Reclassificação de Categoria no GLPI";
      box.classList.remove("hidden");
    } else {
      box.classList.add("hidden");
      return;
    }
  } else {
    titleSpan.textContent = isMismatch
      ? "Sugestão de Reclassificação de Categoria no GLPI"
      : "Alterar Categoria do Chamado no GLPI";
    box.classList.remove("hidden");
  }

  const categories = await ensureGlpiCategoriesLoaded();
  if (!categories || categories.length === 0) {
    select.innerHTML = `<option value="">Não foi possível carregar as categorias do GLPI</option>`;
    return;
  }

  const bestMatch = findBestCategoryMatch(
    categories,
    isMismatch ? suggestedCat : ticket.category
  );

  select.innerHTML = categories
    .map(
      (c) =>
        `<option value="${c.id}" data-completename="${escapeHtml(
          c.completename
        )}" ${bestMatch && bestMatch.id === c.id ? "selected" : ""}>${escapeHtml(
          c.completename
        )}</option>`
    )
    .join("");
}

async function toggleCategoryReclassBox(forceOpen = false) {
  const box = document.getElementById("category-reclass-box");
  if (!box || !state.selectedTicketId) return;
  const ticket = state.tickets.find((t) => t.id === state.selectedTicketId);
  const analysis = state.analyses[String(state.selectedTicketId)];
  if (!ticket) return;

  if (!forceOpen && !box.classList.contains("hidden")) {
    box.classList.add("hidden");
    return;
  }
  await setupCategoryReclassUI(
    ticket,
    analysis?.suggested_category || ticket.category,
    false
  );
}

function dismissCategorySuggestion() {
  if (state.selectedTicketId) {
    state.dismissedCategoryTickets[String(state.selectedTicketId)] = true;
  }
  const box = document.getElementById("category-reclass-box");
  if (box) box.classList.add("hidden");
}

async function applySuggestedCategory() {
  if (!state.selectedTicketId) return;
  const ticketId = state.selectedTicketId;
  const select = document.getElementById("reclass-category-select");
  const btn = document.getElementById("btn-apply-category");
  if (!select || !select.value) {
    showToast("Selecione uma categoria válida do GLPI.", "error");
    return;
  }

  const categoryId = Number(select.value);
  const selectedOpt = select.options[select.selectedIndex];
  const categoryName =
    selectedOpt?.getAttribute("data-completename") ||
    selectedOpt?.textContent ||
    "";

  const originalHtml = btn.innerHTML;
  btn.innerHTML = `<span class="material-symbols-outlined icon-sm animate-spin-slow">progress_activity</span><span>Alterando...</span>`;
  btn.disabled = true;

  try {
    const res = await apiFetch(`/api/tickets/${ticketId}/category`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category_id: categoryId,
        category_name: categoryName,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || "Falha ao atualizar categoria no GLPI.");
    }

    const ticket = state.tickets.find((t) => t.id === ticketId);
    if (ticket) {
      ticket.category = data.category || categoryName;
      if (data.assigned_group) {
        ticket.assigned_group = data.assigned_group;
      }
      document.getElementById("detail-category").textContent = ticket.category;
      document.getElementById("detail-group").textContent = ticket.assigned_group;
    }

    const analysis = state.analyses[String(ticketId)];
    if (analysis) {
      analysis.suggested_category = data.category || categoryName;
      document.getElementById("analysis-suggested-cat").textContent =
        analysis.suggested_category;
    }

    document.getElementById("category-reclass-box")?.classList.add("hidden");
    renderTicketList();
    showToast(
      data.message || `Categoria do chamado #${ticketId} alterada no GLPI!`
    );
  } catch (err) {
    showToast("Erro ao alterar categoria: " + err.message, "error");
  } finally {
    btn.innerHTML = originalHtml;
    btn.disabled = false;
  }
}

function renderAnalysisBox(analysis) {
  document.getElementById("analysis-domain-badge").textContent =
    analysis.detected_domain;
  document.getElementById("analysis-provider-label").textContent =
    analysis.provider_used;

  const mBadge = document.getElementById("detail-multimodal-badge");
  const ocrChars = Number(analysis.ocr_extracted_chars || 0);
  const ocrPreview = String(analysis.ocr_text_preview || "").trim();
  const ocrAlerts = Array.isArray(analysis.ocr_alerts) ? analysis.ocr_alerts : [];

  if (mBadge && ocrChars > 0) {
    mBadge.classList.remove("hidden");
    mBadge.innerHTML = `<span class="material-symbols-outlined icon-xs">document_scanner</span> OCR Local (${ocrChars} chars)`;
    mBadge.title = ocrPreview
      ? `Texto extraído do(s) print(s) via OCR local:\n${ocrPreview}`
      : "Texto extraído automaticamente do print via OCR local.";
  }

  // Bloco fixo de texto extraído dos prints (OCR Local) dentro do card Diagnóstico Técnico
  const ocrBox = document.getElementById("analysis-ocr-box");
  const ocrCharsEl = document.getElementById("analysis-ocr-chars");
  const ocrTextEl = document.getElementById("analysis-ocr-text");
  const ocrAlertsEl = document.getElementById("analysis-ocr-alerts");
  if (ocrBox && ocrTextEl) {
    if (ocrChars > 0 && ocrPreview) {
      ocrBox.classList.remove("hidden");
      if (ocrCharsEl) ocrCharsEl.textContent = `${ocrChars} chars`;
      ocrTextEl.textContent = ocrPreview;
      if (ocrAlertsEl) {
        if (ocrAlerts.length > 0) {
          ocrAlertsEl.classList.remove("hidden");
          ocrAlertsEl.innerHTML = ocrAlerts
            .map((a) => `<div>⚠️ ${escapeHtml(a)}</div>`)
            .join("");
        } else {
          ocrAlertsEl.classList.add("hidden");
          ocrAlertsEl.innerHTML = "";
        }
      }
    } else {
      ocrBox.classList.add("hidden");
      ocrTextEl.textContent = "";
      if (ocrAlertsEl) {
        ocrAlertsEl.classList.add("hidden");
        ocrAlertsEl.innerHTML = "";
      }
    }
  }

  // 0. Atualiza Telemetria & Recursos de Hardware da Inferência
  let tel = analysis.telemetry;
  if (!tel && analysis.analyzed_at) {
    tel = {
      duration_ms: null,
      model: analysis.provider_used || "Análise Prévia (Cache)",
      provider_used: analysis.provider_used || "Análise Prévia (Cache)",
      provider_type: /gemini/i.test(analysis.provider_used || "")
        ? "gemini"
        : /openai/i.test(analysis.provider_used || "")
        ? "openai"
        : "ollama",
      ollama_model_total_mb: null,
      system_ram_used_gb: null,
      tokens: null,
      is_cached_legacy: true,
    };
  }

  const telDurationEl = document.getElementById("telemetry-duration");
  const telModelEl = document.getElementById("telemetry-model-name");
  const telModelMemEl = document.getElementById("telemetry-model-mem");
  const telProcRamEl = document.getElementById("telemetry-process-ram");
  const telHostRamEl = document.getElementById("telemetry-host-ram");

  if (tel) {
    if (telDurationEl) {
      if (tel.is_cached_legacy) {
        telDurationEl.textContent = "Em Cache";
      } else {
        const durText =
          tel.duration_ms >= 1000
            ? `${(tel.duration_ms / 1000).toFixed(2)}s`
            : `${tel.duration_ms || 0}ms`;
        const tokText = tel.tokens?.total_tokens
          ? ` • ${tel.tokens.total_tokens} tk`
          : "";
        telDurationEl.textContent = `${durText}${tokText}`;
      }
    }
    if (telModelEl) {
      if (tel.execution_mode === "heuristic_instant") {
        telModelEl.textContent = `${tel.model || "qwen2.5:3b"} (Instantâneo)`;
        telModelEl.title =
          "Resolvido pelo Copiloto Heurístico local sem necessidade de inferência pesada";
      } else {
        telModelEl.textContent = tel.model || analysis.provider_used || "-";
        telModelEl.title = tel.provider_used || "";
      }
    }
    if (telModelMemEl) {
      if (tel.is_cached_legacy) {
        telModelMemEl.textContent = "Histórico em disco";
      } else if (tel.ollama_model_total_mb) {
        const vram = tel.ollama_model_vram_mb
          ? `${tel.ollama_model_vram_mb}MB VRAM`
          : "";
        const ram = tel.ollama_model_ram_mb
          ? `${tel.ollama_model_ram_mb}MB RAM`
          : "";
        telModelMemEl.textContent =
          [vram, ram].filter(Boolean).join(" + ") ||
          `${tel.ollama_model_total_mb} MB`;
      } else if (tel.execution_mode === "heuristic_instant") {
        telModelMemEl.textContent = "0 MB (Heurístico)";
        telModelMemEl.title =
          "Não consumiu VRAM/RAM da LLM pois a resposta foi resolvida pelo Copiloto Local.";
      } else if (tel.provider_type === "ollama") {
        telModelMemEl.textContent = tel.ollama_loaded
          ? "Ollama Ativo"
          : "0 MB (Ocioso)";
      } else {
        telModelMemEl.textContent = "Nuvem (0 MB local)";
      }
    }
    if (telProcRamEl) {
      if (tel.node_rss_mb) {
        telProcRamEl.textContent = `${tel.node_rss_mb} MB (Processo)`;
        telProcRamEl.title = `Memória física RAM específica alocada para o processo do Ticket Analyst executar esta análise: ${tel.node_rss_mb} MB.`;
      } else if (tel.is_cached_legacy) {
        telProcRamEl.textContent = "Reanalise para aferir";
      } else {
        telProcRamEl.textContent = "-";
      }
    }
    if (telHostRamEl) {
      telHostRamEl.textContent = tel.system_ram_used_gb
        ? `${tel.system_ram_used_gb}/${tel.system_ram_total_gb} GB (${tel.system_ram_pct}%)`
        : tel.is_cached_legacy
        ? "Reanalise para aferir"
        : "-";
      telHostRamEl.title =
        "Memória RAM total em uso por todo o computador (Windows + Chrome + outros aplicativos).";
    }
  } else {
    if (telDurationEl) telDurationEl.textContent = "--";
    if (telModelEl) telModelEl.textContent = analysis.provider_used || "-";
    if (telModelMemEl) telModelMemEl.textContent = "--";
    if (telProcRamEl) telProcRamEl.textContent = "--";
    if (telHostRamEl) telHostRamEl.textContent = "--";
  }

  document.getElementById("analysis-intent").textContent =
    analysis.translated_intent;
  document.getElementById("analysis-suggested-cat").textContent =
    analysis.suggested_category || "-";
  document.getElementById("analysis-urgency-reason").textContent =
    analysis.urgency_reason || "-";

  const currentTicket = state.tickets.find(
    (t) => t.id === state.selectedTicketId
  );
  if (currentTicket) {
    setupCategoryReclassUI(currentTicket, analysis.suggested_category, true);
  }

  const urgBadge = document.getElementById("analysis-real-urgency");
  urgBadge.textContent = `Prioridade Real: ${analysis.real_urgency}`;
  urgBadge.className = `text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${getUrgencyBadgeClass(
    analysis.real_urgency
  )}`;

  // Banner Amarelo de Dados Faltantes (Estilo Counters)
  const suffBox = document.getElementById("sufficiency-box");
  const missingList = document.getElementById("missing-info-list");

  if (analysis.missing_info && analysis.missing_info.length > 0) {
    suffBox.classList.remove("hidden");
    missingList.innerHTML = analysis.missing_info
      .map((item) => `<li>${escapeHtml(item)}</li>`)
      .join("");
    document.getElementById("chk-mark-pending").checked = true;
  } else {
    suffBox.classList.add("hidden");
    document.getElementById("chk-mark-pending").checked = false;
  }

  // Fonte primária e contagem na aba Roteiro & Bases
  document.getElementById("analysis-primary-source").textContent =
    analysis.primary_knowledge_source || "Conhecimento Técnico T.I.";
  const stepsCountEl = document.getElementById("focus-steps-count");
  if (stepsCountEl) {
    const totalItems = (analysis.knowledge_matches || []).length;
    stepsCountEl.textContent = String(totalItems || (analysis.resolution_steps || []).length);
  }

  // Passo a passo de resolução (Checklist)
  const stepsEl = document.getElementById("resolution-steps-list");
  stepsEl.innerHTML = (analysis.resolution_steps || [])
    .map(
      (step, idx) => `
      <label class="flex items-start gap-2.5 py-1.5 px-2.5 rounded-lg hover:opacity-90 cursor-pointer transition surface-sub">
        <input type="checkbox" class="step-checkbox mt-0.5 rounded accent-[#0f4c43]" />
        <span class="text-xs leading-relaxed" style="color: var(--text-main);">
          <strong class="font-mono mr-1.5" style="color: var(--brand-soft-text);">${
            idx + 1
          }.</strong>${escapeHtml(step)}
        </span>
      </label>
    `
    )
    .join("");

  // Fontes das 3 Camadas (Acordeão compacto)
  const matchesEl = document.getElementById("knowledge-matches-list");
  if (analysis.knowledge_matches && analysis.knowledge_matches.length > 0) {
    matchesEl.innerHTML = analysis.knowledge_matches
      .map((m) => {
        let iconName = "library_books";
        let shortLayer = "1ª Camada • KB GLPI";

        if (m.layer === "glpi_history") {
          iconName = "history";
          shortLayer = "2ª Camada • Histórico";
        } else if (m.layer === "local_playbook") {
          iconName = "description";
          shortLayer = "3ª Camada • Playbook";
        } else if (m.layer === "learned_memory") {
          iconName = "psychology_alt";
          shortLayer = "4ª Camada • Memória";
        }

        const memTicketId =
          m.layer === "learned_memory"
            ? String(m.ticket_id || m.source_id || "").replace(/^MEM-#?/i, "").trim()
            : "";
        const curateButtonsHtml =
          memTicketId
            ? `
            <div class="mt-2 flex flex-wrap items-center gap-2 pt-2 border-t" style="border-color: var(--border-color);">
              <span class="text-[10px] font-medium" style="color: var(--text-muted);">Curadoria desta memória:</span>
              <button type="button" onclick="voteMemory('${escapeHtml(memTicketId)}', 'up', false, true)" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 hover:bg-emerald-500/20 transition" title="Confirmar que esta memória ajudou na triagem (aumenta confiança)">
                <span>👍 Útil${Number(m.upvotes || 0) > 0 ? ` (${m.upvotes})` : ""}</span>
              </button>
              <button type="button" onclick="voteMemory('${escapeHtml(memTicketId)}', 'down', true, true)" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/25 hover:bg-rose-500/20 transition" title="Desativar esta memória para que não influencie chamados futuros">
                <span>👎 Desativar Memória</span>
              </button>
            </div>`
            : "";

        return `
          <details class="group surface-sub rounded-lg px-3.5 py-2">
            <summary class="flex flex-wrap items-center justify-between gap-2 cursor-pointer list-none text-xs">
              <div class="flex items-center gap-2 min-w-0">
                <span class="material-symbols-outlined icon-sm" style="color: var(--brand-soft-text);">${iconName}</span>
                <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full pill-brand-soft shrink-0">${shortLayer}</span>
                <span class="font-semibold truncate" style="color: var(--text-main);">${escapeHtml(
                  m.title
                )}</span>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <span class="text-[11px] font-mono" style="color: var(--text-muted);">${Math.round(
                  m.score * 100
                )}%</span>
                <span class="material-symbols-outlined icon-sm group-open:rotate-180 transition-transform" style="color: var(--text-muted);">expand_more</span>
              </div>
            </summary>
            <p class="mt-2 pt-2 border-t text-[11px] leading-relaxed" style="border-color: var(--border-color); color: var(--text-secondary);">
              <strong class="font-mono">${escapeHtml(m.source_id)}:</strong> ${escapeHtml(
          m.summary
        )}
            </p>${curateButtonsHtml}
          </details>
        `;
      })
      .join("");
  } else {
    matchesEl.innerHTML = `
      <div class="text-xs italic" style="color: var(--text-muted);">
        Nenhuma referência direta na KB; passos baseados em boas práticas de T.I.
      </div>`;
  }

  switchDraftMode(state.activeDraftMode);
}

const AI_DISCLAIMER_PREVIEW_HTML =
  '<div style="margin-top:12px;padding-top:8px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;line-height:1.45;">' +
  "<em>Mensagem de triagem inicial assistida por um <strong>Agente de IA local</strong> da T.I. Unimed (processamento interno). " +
  "Por ser gerada automaticamente, pode conter equívocos — caso alguma informação não corresponda à sua solicitação, " +
  "basta responder por aqui para continuidade com um analista da equipe.</em>" +
  "</div>";

const AI_DISCLAIMER_PREVIEW_PLAIN =
  "\n\n---\nMensagem de triagem inicial assistida por um Agente de IA local da T.I. Unimed (processamento interno). " +
  "Por ser gerada automaticamente, pode conter equívocos — caso alguma informação não corresponda à sua solicitação, " +
  "basta responder por aqui para continuidade com um analista da equipe.";

function shouldIncludeAiDisclaimerInActiveDraft() {
  const chk = document.getElementById("chk-include-ai-disclaimer");
  const isPublic = state.activeDraftMode !== "private";
  return Boolean(isPublic && (!chk || chk.checked));
}

function formatDraftPreviewHtml(rawText, includeDisclaimer = false) {
  if (!rawText) return '<p style="color:#64748b;margin:0;">Nenhum texto para pré-visualizar.</p>';
  const esc = (s) =>
    String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  const inline = (line) => {
    const codes = [];
    let out = line.replace(/`([^`\n]+)`/g, (_, c) => {
      const i = codes.length;
      codes.push(
        `<code style="background:#f1f5f9;border:1px solid #d2e3dc;border-radius:4px;padding:1px 5px;font-family:Consolas,monospace;font-size:92%;color:#0f4c43;">${c}</code>`
      );
      return `\u0000C${i}\u0000`;
    });
    const links = [];
    out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/gi, (_, lbl, url) => {
      const i = links.length;
      links.push(`<a href="${url}" target="_blank" rel="noopener" style="color:#007a52;text-decoration:underline;">${lbl}</a>`);
      return `\u0000L${i}\u0000`;
    });
    out = out.replace(/(https?:\/\/[^\s<>"']+?)([.,;:!?)\]]*(?=\s|$))/gi, (_, url, trail) => {
      const i = links.length;
      links.push(`<a href="${url}" target="_blank" rel="noopener" style="color:#007a52;text-decoration:underline;">${url}</a>`);
      return `\u0000L${i}\u0000${trail}`;
    });
    out = out.replace(/\*\*([^*\n]+?)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/(^|[\s(„"'])\*([^*\s][^*\n]*?[^*\s]|[^*\s])\*(?=[\s.,;:!?)"']|$)/g, "$1<em>$2</em>");
    out = out.replace(/\u0000L(\d+)\u0000/g, (_, i) => links[Number(i)] || "");
    out = out.replace(/\u0000C(\d+)\u0000/g, (_, i) => codes[Number(i)] || "");
    return out;
  };

  const fences = [];
  const norm = String(rawText)
    .replace(/\r\n/g, "\n")
    .trim()
    .replace(/```(?:[a-zA-Z0-9_-]+)?\n([\s\S]*?)```/g, (_, c) => {
      const i = fences.length;
      fences.push(
        `<pre style="background:#f4f7f6;border:1px solid #d2e3dc;border-radius:6px;padding:8px 10px;margin:6px 0 10px 0;font-family:Consolas,monospace;font-size:11px;white-space:pre-wrap;"><code>${esc(c.trimEnd())}</code></pre>`
      );
      return `\n\u0000F${i}\u0000\n`;
    });

  const blocks = [];
  let para = [];
  let listType = null;
  let items = [];
  const flushPara = () => {
    if (para.length) {
      blocks.push(`<p style="margin:0 0 8px 0;line-height:1.55;">${para.join("<br>")}</p>`);
      para = [];
    }
  };
  const flushList = () => {
    if (items.length && listType) {
      blocks.push(
        `<${listType} style="margin:4px 0 10px 0;padding-left:20px;list-style-type:${listType === "ol" ? "decimal" : "disc"};">${items
          .map((it) => `<li style="margin-bottom:5px;line-height:1.5;">${it}</li>`)
          .join("")}</${listType}>`
      );
      items = [];
      listType = null;
    }
  };

  for (const rawLine of norm.split("\n")) {
    const t = rawLine.trim();
    if (!t) {
      flushPara();
      flushList();
      continue;
    }
    const fm = t.match(/^\u0000F(\d+)\u0000$/);
    if (fm) {
      flushPara();
      flushList();
      blocks.push(fences[Number(fm[1])] || "");
      continue;
    }
    const ol = t.match(/^\d+\.\s+(.+)$/);
    if (ol) {
      flushPara();
      if (listType && listType !== "ol") flushList();
      listType = "ol";
      items.push(inline(esc(ol[1])));
      continue;
    }
    const ul = t.match(/^[-*•]\s+(.+)$/);
    if (ul) {
      flushPara();
      if (listType && listType !== "ul") flushList();
      listType = "ul";
      items.push(inline(esc(ul[1])));
      continue;
    }
    flushList();
    para.push(inline(esc(t)));
  }
  flushPara();
  flushList();
  const alreadyHas = /agente de ia local/i.test(rawText);
  const footer = includeDisclaimer && !alreadyHas ? AI_DISCLAIMER_PREVIEW_HTML : "";
  return blocks.join("") + footer;
}

function refreshDraftPreviewIfOpen() {
  const ta = document.getElementById("draft-textarea");
  const box = document.getElementById("draft-preview-box");
  if (ta && box && !box.classList.contains("hidden")) {
    box.innerHTML = formatDraftPreviewHtml(ta.value, shouldIncludeAiDisclaimerInActiveDraft());
  }
}

function toggleDraftPreview(forceMode) {
  const ta = document.getElementById("draft-textarea");
  const box = document.getElementById("draft-preview-box");
  const icon = document.getElementById("draft-preview-icon");
  const label = document.getElementById("draft-preview-label");
  if (!ta || !box) return;

  const showPreview = typeof forceMode === "boolean" ? forceMode : box.classList.contains("hidden");
  if (showPreview) {
    box.innerHTML = formatDraftPreviewHtml(ta.value, shouldIncludeAiDisclaimerInActiveDraft());
    ta.classList.add("hidden");
    box.classList.remove("hidden");
    if (icon) icon.textContent = "edit";
    if (label) label.textContent = "Editar Texto";
  } else {
    box.classList.add("hidden");
    ta.classList.remove("hidden");
    if (icon) icon.textContent = "visibility";
    if (label) label.textContent = "Pré-visualizar GLPI";
    requestAnimationFrame(() => autoResizeTextarea(ta, 160));
  }
}

function switchDraftMode(mode) {
  state.activeDraftMode = mode;
  const pubBtn = document.getElementById("draft-tab-public");
  const privBtn = document.getElementById("draft-tab-private");
  const textarea = document.getElementById("draft-textarea");
  const previewBox = document.getElementById("draft-preview-box");

  const analysis = state.analyses[String(state.selectedTicketId)];
  if (!analysis) return;

  if (mode === "public") {
    pubBtn.className =
      "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold btn-counters-primary";
    privBtn.className =
      "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium";
    textarea.value = analysis.public_reply_draft || "";
  } else {
    privBtn.className =
      "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold btn-counters-primary";
    pubBtn.className =
      "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium";
    textarea.value = analysis.private_note_draft || "";
  }
  requestAnimationFrame(() => autoResizeTextarea(textarea, 160));
  if (previewBox && !previewBox.classList.contains("hidden")) {
    previewBox.innerHTML = formatDraftPreviewHtml(
      textarea.value,
      shouldIncludeAiDisclaimerInActiveDraft()
    );
  }
}

async function copyActiveDraft() {
  const text = document.getElementById("draft-textarea").value;
  if (!text) return;
  const includeDisclaimer = shouldIncludeAiDisclaimerInActiveDraft();
  const html = formatDraftPreviewHtml(text, includeDisclaimer);
  const alreadyHas = /agente de ia local/i.test(text);
  const cleanPlain =
    text
      .replace(/\*\*([^*\n]+?)\*\*/g, "$1")
      .replace(/`([^`\n]+)`/g, "$1") +
    (includeDisclaimer && !alreadyHas ? AI_DISCLAIMER_PREVIEW_PLAIN : "");
  try {
    if (navigator.clipboard && window.ClipboardItem && window.isSecureContext) {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([cleanPlain], { type: "text/plain" }),
        }),
      ]);
    } else if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(cleanPlain);
    } else {
      const ta = document.createElement("textarea");
      ta.value = cleanPlain;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    showToast("Texto formatado copiado para a área de transferência!");
  } catch {
    showToast("Não foi possível copiar automaticamente.", "error");
  }
}

async function sendFollowupToGLPI(isPrivate) {
  if (!state.selectedTicketId) return;
  const ticketId = state.selectedTicketId;
  const analysis = state.analyses[String(ticketId)];

  let contentToSend = document.getElementById("draft-textarea").value.trim();
  if (isPrivate && state.activeDraftMode !== "private" && analysis) {
    contentToSend = analysis.private_note_draft || contentToSend;
  } else if (!isPrivate && state.activeDraftMode !== "public" && analysis) {
    contentToSend = analysis.public_reply_draft || contentToSend;
  }

  const markPending = document.getElementById("chk-mark-pending").checked;
  const includeAiDisclaimer =
    !isPrivate && (document.getElementById("chk-include-ai-disclaimer")?.checked ?? true);
  showToast(
    markPending
      ? `Enviando ao GLPI e alterando status do Chamado #${ticketId} para Pendente...`
      : `Enviando acompanhamento ao GLPI no Chamado #${ticketId}...`,
    "info"
  );

  const currentTicket = state.tickets.find((t) => t.id === ticketId) || null;

  try {
    const res = await apiFetch(`/api/tickets/${ticketId}/followup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: contentToSend,
        is_private: isPrivate,
        mark_pending: markPending,
        include_ai_disclaimer: includeAiDisclaimer,
        ticket_meta: currentTicket
          ? {
              title: currentTicket.title,
              category: currentTicket.category,
              requester_first_name:
                currentTicket.requester_first_name || currentTicket.requester,
              content: currentTicket.content,
            }
          : null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || "Falha ao enviar acompanhamento.");
    }

    showToast(data.message, "success");

    const idx = state.tickets.findIndex((t) => t.id === ticketId);
    if (idx !== -1) {
      if (data.ticket) {
        state.tickets[idx] = data.ticket;
      } else {
        if (!Array.isArray(state.tickets[idx].followups)) {
          state.tickets[idx].followups = [];
        }
        if (data.followup) {
          state.tickets[idx].followups.push(data.followup);
        }
        if (data.status_id) {
          state.tickets[idx].status_id = data.status_id;
          state.tickets[idx].status_label = data.status_label || "Pendente";
        }
      }
      renderTicketList();
      renderTicketWorkspace(state.tickets[idx]);
    }
  } catch (err) {
    showToast("Erro ao enviar para o GLPI: " + err.message, "error");
  }
}

// ====================================================================
// TAB 2: BASE EM 4 CAMADAS & PLAYBOOKS LOCAIS (ABAS EM TELA CHEIA)
// ====================================================================
function switchKnowledgeLayerTab(layerKey) {
  const keys = ["layer1", "layer2", "layer3", "layer4"];
  const target = keys.includes(layerKey) ? layerKey : "layer1";
  state.activeKnowledgeLayer = target;

  keys.forEach((k) => {
    const panel = document.getElementById(`kb-panel-${k}`);
    const btn = document.getElementById(`kb-tab-btn-${k}`);
    const countEl = document.getElementById(`kb-${k}-count`);
    const isActive = k === target;

    if (panel) panel.classList.toggle("hidden", !isActive);
    if (btn) {
      btn.classList.toggle("btn-counters-primary", isActive);
      btn.classList.toggle("font-semibold", isActive);
      btn.classList.toggle("btn-counters-outline", !isActive);
      btn.classList.toggle("font-medium", !isActive);
    }
    if (countEl) {
      countEl.classList.toggle("bg-white/15", isActive);
      countEl.classList.toggle("pill-brand-soft", !isActive);
    }
  });
}

function renderKnowledgeLayer1() {
  const l1 = state.knowledge?.layer1_glpi_kb || [];
  const q = (document.getElementById("kb-layer1-search")?.value || "").trim().toLowerCase();
  const el = document.getElementById("kb-layer1-list");
  if (!el) return;

  const filtered = l1
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => {
      if (!q) return true;
      return `${item.id || ""} ${item.title || ""} ${item.category || ""} ${item.summary || ""}`
        .toLowerCase()
        .includes(q);
    });

  if (filtered.length === 0) {
    el.innerHTML = `<div class="col-span-full text-center py-8 text-xs" style="color: var(--text-muted);">Nenhum artigo da KB encontrado para a busca.</div>`;
    return;
  }

  el.innerHTML = filtered
    .map(
      ({ item, idx }) => `
      <div class="surface-sub rounded-xl p-3.5 space-y-1.5 flex flex-col justify-between">
        <div class="space-y-1.5">
          <div class="flex items-center justify-between text-[11px] gap-2">
            <span class="font-mono font-bold" style="color: var(--brand-soft-text);">${escapeHtml(item.id)}</span>
            <div class="flex items-center gap-1.5">
              <span class="truncate max-w-[130px]" style="color: var(--text-muted);">${escapeHtml(item.category || "")}</span>
              <button onclick="viewKbArticle(${idx})" class="btn-counters-outline inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium" title="Ler artigo completo da Base de Conhecimento do GLPI">
                <span class="material-symbols-outlined" style="font-size: 13px;">visibility</span>
                <span>Visualizar</span>
              </button>
            </div>
          </div>
          <h4 class="text-xs font-bold cursor-pointer hover:underline leading-snug" onclick="viewKbArticle(${idx})" style="color: var(--text-main);">${escapeHtml(item.title)}</h4>
          <p class="text-[11px] leading-relaxed line-clamp-3" style="color: var(--text-secondary);">${escapeHtml(item.summary)}</p>
        </div>
      </div>`
    )
    .join("");
}

function renderKnowledgeLayer2() {
  const l2 = state.knowledge?.layer2_glpi_history || [];
  const q = (document.getElementById("kb-layer2-search")?.value || "").trim().toLowerCase();
  const el = document.getElementById("kb-layer2-list");
  if (!el) return;

  const filtered = l2
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => {
      if (!q) return true;
      return `${item.id || ""} ${item.title || ""} ${item.summary || ""} ${item.category || ""}`
        .toLowerCase()
        .includes(q);
    });

  if (filtered.length === 0) {
    el.innerHTML = `<div class="col-span-full text-center py-8 text-xs" style="color: var(--text-muted);">Nenhum chamado resolvido encontrado para a busca.</div>`;
    return;
  }

  el.innerHTML = filtered
    .map(
      ({ item, idx }) => `
      <div class="surface-sub rounded-xl p-3.5 space-y-1.5 flex flex-col justify-between">
        <div class="space-y-1.5">
          <div class="flex items-center justify-between text-[11px] gap-2">
            <span class="font-mono font-bold" style="color: var(--brand-soft-text);">${escapeHtml(item.id)}</span>
            <div class="flex items-center gap-1.5 flex-wrap justify-end">
              <button onclick="viewHistoryItem(${idx})" class="btn-counters-outline inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold" title="Visualizar solução completa do chamado">
                <span class="material-symbols-outlined" style="font-size: 12px;">visibility</span>
                <span>Visualizar</span>
              </button>
              <button onclick="createPlaybookFromHistoryItem(${idx})" class="btn-counters-outline inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold" title="Criar um Playbook a partir desta solução">
                <span class="material-symbols-outlined" style="font-size: 12px;">bookmark_add</span>
                <span>Virar Playbook</span>
              </button>
            </div>
          </div>
          <h4 class="text-xs font-bold cursor-pointer hover:underline leading-snug" onclick="viewHistoryItem(${idx})" style="color: var(--text-main);">${escapeHtml(item.title)}</h4>
          <p class="text-[11px] leading-relaxed line-clamp-3" style="color: var(--text-secondary);">${escapeHtml(item.summary)}</p>
        </div>
      </div>`
    )
    .join("");
}

function renderKnowledgeLayer3() {
  const l3 = state.knowledge?.layer3_local_playbooks || [];
  const q = (document.getElementById("kb-layer3-search")?.value || "").trim().toLowerCase();
  const el = document.getElementById("kb-layer3-list");
  if (!el) return;

  const filtered = l3
    .map((pb, idx) => ({ pb, idx }))
    .filter(({ pb }) => {
      if (!q) return true;
      return `${pb.id || ""} ${pb.title || ""} ${pb.symptoms || ""} ${pb.category || ""}`
        .toLowerCase()
        .includes(q);
    });

  if (filtered.length === 0) {
    el.innerHTML = `<div class="col-span-full text-center py-8 text-xs" style="color: var(--text-muted);">Nenhum playbook encontrado para a busca.</div>`;
    return;
  }

  el.innerHTML = filtered
    .map(
      ({ pb, idx }) => `
      <div class="surface-sub rounded-xl p-3.5 space-y-2 flex flex-col justify-between">
        <div class="space-y-1.5">
          <div class="flex items-center justify-between text-[11px] gap-2">
            <span class="font-mono font-bold" style="color: var(--brand-soft-text);">${escapeHtml(pb.id)}</span>
            <div class="flex items-center gap-1.5 flex-wrap justify-end">
              <button onclick="viewPlaybook(${idx})" class="btn-counters-outline inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium" title="Visualizar detalhes completos do Playbook">
                <span class="material-symbols-outlined" style="font-size: 12px;">visibility</span>
                <span>Visualizar</span>
              </button>
              <button onclick="editPlaybookByIndex(${idx})" class="btn-counters-primary inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium" title="Editar este Playbook">
                <span class="material-symbols-outlined" style="font-size: 12px;">edit</span>
                <span>Editar</span>
              </button>
              <button onclick="deletePlaybook('${escapeHtml(pb.id)}')" class="bg-[#dc2626] hover:bg-red-700 text-white inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium transition" title="Excluir Playbook">
                <span>Excluir</span>
              </button>
            </div>
          </div>
          <h4 class="text-xs font-bold cursor-pointer hover:underline leading-snug" onclick="viewPlaybook(${idx})" style="color: var(--text-main);">${escapeHtml(pb.title)}</h4>
          <p class="text-[11px] leading-relaxed line-clamp-3" style="color: var(--text-secondary);">${escapeHtml(pb.symptoms)}</p>
        </div>
      </div>`
    )
    .join("");
}

async function loadKnowledgeLayers() {
  try {
    const res = await apiFetch("/api/knowledge");
    const data = await res.json();
    state.knowledge = data;

    document.getElementById("kb-layer1-count").textContent = (data.layer1_glpi_kb || []).length;
    document.getElementById("kb-layer2-count").textContent = (data.layer2_glpi_history || []).length;
    document.getElementById("kb-layer3-count").textContent = (data.layer3_local_playbooks || []).length;

    renderKnowledgeLayer1();
    renderKnowledgeLayer2();
    renderKnowledgeLayer3();
    switchKnowledgeLayerTab(state.activeKnowledgeLayer || "layer1");

    loadMemoriesPanel();
    loadPlaybookSuggestions();
  } catch (err) {
    showToast("Erro ao carregar camadas: " + err.message, "error");
  }
}

let currentViewedKbItem = null;

function viewKbArticle(idx) {
  const list = state.knowledge?.layer1_glpi_kb || [];
  const item = list[idx];
  if (!item) return;
  currentViewedKbItem = { layer: 1, item, idx };

  document.getElementById("kb-view-icon").textContent = "library_books";
  document.getElementById("kb-view-header-title").textContent =
    "Base de Conhecimento Oficial do GLPI (1ª Camada)";
  document.getElementById("kb-view-badge").textContent = "1ª Camada • KB GLPI";
  document.getElementById("kb-view-subtitle").textContent =
    "Leitura completa do artigo técnico sincronizado diretamente do GLPI.";

  document.getElementById("kb-view-id").value = item.id || "";
  document.getElementById("kb-view-category").value =
    item.category || "Base de Conhecimento GLPI";

  const metaParts = [];
  if (item.author) metaParts.push(`Autor: ${item.author}`);
  if (item.updated_at) metaParts.push(`Atualizado: ${item.updated_at}`);
  if (item.views) metaParts.push(`${item.views} visualizações`);
  document.getElementById("kb-view-meta").value =
    metaParts.join(" • ") || "Sincronizado via API REST do GLPI";

  document.getElementById("kb-view-title").value = item.title || "";

  const fullPlainText =
    item.full_content ||
    (Array.isArray(item.all_steps) && item.all_steps.length > 0
      ? item.all_steps.join("\n")
      : item.summary || "");
  document.getElementById("kb-view-plain-text").value = fullPlainText;

  const richBody = document.getElementById("kb-view-rich-body");
  if (item.html_content && item.html_content.trim()) {
    richBody.innerHTML = `<div class="kb-rich-article space-y-3">${item.html_content}</div>`;
    richBody.querySelectorAll("img").forEach((img) => {
      img.className = "max-w-full h-auto rounded-xl border my-3 shadow-sm";
      img.style.borderColor = "var(--border-color)";
    });
  } else {
    richBody.innerHTML = `<div class="whitespace-pre-wrap">${escapeHtml(
      fullPlainText
    )}</div>`;
  }

  document.getElementById("kb-viewer-modal").classList.remove("hidden");
}

function viewHistoryItem(idx) {
  const list = state.knowledge?.layer2_glpi_history || [];
  const item = list[idx];
  if (!item) return;
  currentViewedKbItem = { layer: 2, item, idx };

  document.getElementById("kb-view-icon").textContent = "history";
  document.getElementById("kb-view-header-title").textContent =
    "Histórico de Chamado Solucionado pela T.I. (2ª Camada)";
  document.getElementById("kb-view-badge").textContent =
    "2ª Camada • Chamado Resolvido";
  document.getElementById("kb-view-subtitle").textContent =
    "Detalhes da solução registrada no GLPI para chamados atribuídos ao grupo T.I.";

  document.getElementById("kb-view-id").value = item.id || "";
  document.getElementById("kb-view-category").value =
    item.category || "T.I • Chamado Solucionado";
  document.getElementById("kb-view-meta").value = item.ticket_id
    ? `Chamado GLPI #${item.ticket_id} (Grupo T.I)`
    : "Histórico Cumulativo T.I";
  document.getElementById("kb-view-title").value = item.title || "";

  const fullSteps =
    Array.isArray(item.steps) && item.steps.length > 0
      ? item.steps.join("\n\n")
      : item.summary || "";
  document.getElementById("kb-view-plain-text").value = fullSteps;
  document.getElementById("kb-view-rich-body").innerHTML = `<div class="whitespace-pre-wrap leading-relaxed">${escapeHtml(
    fullSteps
  )}</div>`;

  document.getElementById("kb-viewer-modal").classList.remove("hidden");
}

function closeKbViewerModal() {
  document.getElementById("kb-viewer-modal").classList.add("hidden");
}

async function copyKbViewerText() {
  const txt = document.getElementById("kb-view-plain-text")?.value || "";
  if (!txt) return;
  await navigator.clipboard.writeText(txt);
  showToast("Conteúdo copiado para a área de transferência!");
}

function convertViewedKbToPlaybook() {
  if (!currentViewedKbItem) return;
  const { layer, item, idx } = currentViewedKbItem;
  closeKbViewerModal();
  if (layer === 2) {
    createPlaybookFromHistoryItem(idx);
    return;
  }
  const cleanTitle = item.title || "Procedimento da Base de Conhecimento";
  const stepsList =
    Array.isArray(item.all_steps) && item.all_steps.length > 0
      ? item.all_steps
      : [item.full_content || item.summary || ""];
  openPlaybookModal(
    {
      id: nextPlaybookId(),
      domain: "Sistemas Internos / ERP / Sistemas Corporativos",
      title: cleanTitle,
      keywords: extractSuggestedKeywords(
        `${cleanTitle} ${item.full_content || item.summary || ""}`
      ),
      symptoms: `Procedimento baseado no artigo oficial ${item.id} da Base de Conhecimento do GLPI: ${cleanTitle}`,
      required_info: [],
      resolution_steps: stepsList,
      reply_template: `Olá, {solicitante}! Tudo bem?\n\nRecebemos sua solicitação referente a **${cleanTitle}** e já iniciamos o atendimento conforme o procedimento técnico da equipe de T.I.\n\nAssim que concluído, atualizaremos você por aqui!`,
    },
    false
  );
  showToast(`Playbook pré-preenchido a partir do artigo ${item.id}!`, "info");
}

function nextPlaybookId() {
  const existing = state.knowledge?.layer3_local_playbooks || [];
  let maxNum = 11;
  for (const pb of existing) {
    const m = String(pb.id || "").match(/(\d+)/);
    if (m) {
      const n = Number(m[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `PB-UNI-${String(maxNum + 1).padStart(2, "0")}`;
}

function extractSuggestedKeywords(text) {
  const stop = new Set([
    "para", "como", "este", "esta", "isso", "pelo", "pela", "chamado", "solicitacao",
    "suporte", "tecnico", "service", "desk", "unimed", "hospital", "setor", "dados",
    "favor", "realizar", "usuario", "colaborador", "solicita", "problema", "erro"
  ]);
  const words = String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .match(/[a-z0-9_-]{4,}/g) || [];
  const uniq = [];
  for (const w of words) {
    if (!stop.has(w) && !/^\d+$/.test(w) && !uniq.includes(w)) {
      uniq.push(w);
      if (uniq.length >= 6) break;
    }
  }
  return uniq;
}

function createPlaybookFromCurrentTicket() {
  const ticket = state.tickets.find((t) => t.id === state.selectedTicketId);
  if (!ticket) {
    showToast("Selecione um chamado primeiro.", "error");
    return;
  }
  const analysis = state.analyses[String(ticket.id)] || {};
  const cleanTitle = ticket.title.includes(">")
    ? ticket.title.split(">").slice(-2).join(" - ").trim()
    : ticket.title;

  const firstName = String(ticket.requester_name || "")
    .trim()
    .split(/\s+/)[0] || "";

  let replyTemplate =
    document.getElementById("draft-textarea")?.value ||
    analysis.public_reply_draft ||
    `Olá {solicitante}! Recebemos sua solicitação referente a "${cleanTitle}" e já iniciamos a tratativa.`;

  if (firstName && firstName.length >= 2) {
    const regexName = new RegExp(`\\b${firstName}\\b`, "gi");
    replyTemplate = replyTemplate.replace(regexName, "{solicitante}");
  }

  const validDomains = [
    "Suporte Técnico Geral / Service Desk",
    "Acessos, Permissões e Contas",
    "Sistemas Internos / ERP / Sistemas Corporativos",
    "Infraestrutura e Rede",
  ];
  const domain = validDomains.includes(analysis.detected_domain || analysis.domain)
    ? analysis.detected_domain || analysis.domain
    : "Suporte Técnico Geral / Service Desk";

  openPlaybookModal(
    {
      id: nextPlaybookId(),
      domain,
      title: cleanTitle,
      keywords: extractSuggestedKeywords(
        `${cleanTitle} ${analysis.suggested_category || ""} ${
          analysis.translated_intent || analysis.intent_summary || ""
        }`
      ),
      symptoms: analysis.translated_intent || analysis.intent_summary || cleanTitle,
      required_info: analysis.missing_info || [],
      resolution_steps: (analysis.resolution_steps || []).map((s) =>
        String(s).replace(/^\[[^\]]+\]\s*/, "")
      ),
      reply_template: replyTemplate,
    },
    false
  );
  showToast(`Rascunho de Playbook preenchido a partir do Chamado #${ticket.id}! Revise e clique em Salvar.`, "info");
}

function createPlaybookFromHistoryItem(idx) {
  const list = state.knowledge?.layer2_glpi_history || [];
  const item = list[idx];
  if (!item) return;

  const cleanTitle = item.title.includes(">")
    ? item.title.split(">").slice(-2).join(" - ").trim()
    : item.title;

  openPlaybookModal(
    {
      id: nextPlaybookId(),
      domain: "Suporte Técnico Geral / Service Desk",
      title: cleanTitle,
      keywords: extractSuggestedKeywords(`${cleanTitle} ${item.summary || ""}`),
      symptoms: `Chamados similares a ${item.id}: ${cleanTitle}`,
      required_info: [],
      resolution_steps: item.steps && item.steps.length > 0 ? item.steps : [item.summary],
      reply_template: `Olá {solicitante}! Recebemos seu chamado referente a "${cleanTitle}". ${item.summary}`,
    },
    false
  );
  showToast(`Playbook pré-preenchido com a solução de ${item.id}!`, "info");
}

function setPlaybookModalMode(readOnly, isNew = false) {
  const fields = [
    "pb-id",
    "pb-title",
    "pb-keywords",
    "pb-symptoms",
    "pb-req-info",
    "pb-steps",
    "pb-reply",
  ];
  fields.forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.readOnly = Boolean(readOnly);
    }
  });

  const domainEl = document.getElementById("pb-domain");
  if (domainEl) {
    domainEl.disabled = Boolean(readOnly);
  }

  const titleEl = document.getElementById("pb-modal-title");
  const badgeEl = document.getElementById("pb-modal-mode-badge");
  const subtitleEl = document.getElementById("pb-modal-subtitle");
  const iconEl = document.getElementById("pb-modal-icon");
  const btnCancel = document.getElementById("pb-btn-cancel");
  const btnSwitchEdit = document.getElementById("pb-btn-switch-edit");
  const btnSave = document.getElementById("pb-btn-save");

  if (readOnly) {
    if (titleEl) titleEl.textContent = "Visualização de Playbook Local (3ª Camada)";
    if (badgeEl) badgeEl.textContent = "Somente Leitura";
    if (subtitleEl) {
      subtitleEl.textContent =
        "Visualização ampliada de todos os parâmetros, passos técnicos e modelo de resposta do Playbook.";
    }
    if (iconEl) iconEl.textContent = "visibility";
    if (btnCancel) btnCancel.textContent = "Fechar";
    if (btnSwitchEdit) btnSwitchEdit.classList.remove("hidden");
    if (btnSave) btnSave.classList.add("hidden");
  } else {
    if (titleEl) {
      titleEl.textContent = isNew
        ? "Novo Playbook Local (3ª Camada)"
        : "Editar Playbook Local (3ª Camada)";
    }
    if (badgeEl) badgeEl.textContent = isNew ? "Criação" : "Edição";
    if (subtitleEl) {
      subtitleEl.textContent =
        "Preencha ou ajuste os sintomas, informações obrigatórias, roteiro de resolução e modelo de resposta.";
    }
    if (iconEl) iconEl.textContent = isNew ? "post_add" : "edit_note";
    if (btnCancel) btnCancel.textContent = "Cancelar";
    if (btnSwitchEdit) btnSwitchEdit.classList.add("hidden");
    if (btnSave) btnSave.classList.remove("hidden");
  }
}

function enablePlaybookEditMode() {
  setPlaybookModalMode(false, false);
}

function openPlaybookModal(pb = null, readOnly = false) {
  const isNew = !pb || !pb.title;
  document.getElementById("playbook-modal").classList.remove("hidden");
  document.getElementById("pb-id").value =
    pb?.id || nextPlaybookId();
  document.getElementById("pb-domain").value =
    pb?.domain || "Suporte Técnico Geral / Service Desk";
  document.getElementById("pb-title").value = pb?.title || "";
  document.getElementById("pb-keywords").value = (pb?.keywords || []).join(", ");
  document.getElementById("pb-symptoms").value = pb?.symptoms || "";
  document.getElementById("pb-req-info").value = (pb?.required_info || []).join("\n");
  document.getElementById("pb-steps").value = (pb?.resolution_steps || []).join("\n");
  document.getElementById("pb-reply").value = pb?.reply_template || "";
  setPlaybookModalMode(readOnly, isNew);
}

function viewPlaybook(idx) {
  const list = state.knowledge?.layer3_local_playbooks || [];
  const pb = list[idx];
  if (!pb) return;
  openPlaybookModal(pb, true);
}

function editPlaybookByIndex(idx) {
  const list = state.knowledge?.layer3_local_playbooks || [];
  const pb = list[idx];
  if (!pb) return;
  openPlaybookModal(pb, false);
}

function editPlaybook(pb) {
  openPlaybookModal(pb, false);
}

function closePlaybookModal() {
  document.getElementById("playbook-modal").classList.add("hidden");
}

async function savePlaybookModal() {
  const payload = {
    id: document.getElementById("pb-id").value.trim(),
    domain: document.getElementById("pb-domain").value,
    title: document.getElementById("pb-title").value.trim(),
    keywords: document
      .getElementById("pb-keywords")
      .value.split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    symptoms: document.getElementById("pb-symptoms").value.trim(),
    required_info: document
      .getElementById("pb-req-info")
      .value.split("\n")
      .map((s) => s.trim())
      .filter(Boolean),
    resolution_steps: document
      .getElementById("pb-steps")
      .value.split("\n")
      .map((s) => s.trim())
      .filter(Boolean),
    reply_template: document.getElementById("pb-reply").value.trim(),
  };

  if (!payload.id || !payload.title) {
    showToast("Preencha o ID e o Título do Playbook.", "error");
    return;
  }

  const res = await apiFetch("/api/playbooks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (data.ok) {
    showToast(data.message);
    closePlaybookModal();
    loadKnowledgeLayers();
  }
}

async function deletePlaybook(pbId) {
  const res = await apiFetch(`/api/playbooks/${encodeURIComponent(pbId)}`, {
    method: "DELETE",
  });
  const data = await res.json();
  if (data.ok) {
    showToast(data.message, "info");
    loadKnowledgeLayers();
  }
}

// ====================================================================
// TAB 3: CONFIGURAÇÕES (GLPI REST API & PROVEDOR IA)
// ====================================================================
async function loadSettingsData() {
  try {
    const res = await apiFetch("/api/settings");
    const s = await res.json();
    state.settings = s;

    document.getElementById("cfg-demo-mode").checked = Boolean(s.glpi_demo_mode);
    document.getElementById("cfg-glpi-url").value = s.glpi_api_url || "";
    document.getElementById("cfg-glpi-user-token").value = s.glpi_user_token || "";
    document.getElementById("cfg-glpi-app-token").value = s.glpi_app_token || "";

    document.getElementById("cfg-ai-provider").value = s.ai_provider || "gemini";
    document.getElementById("cfg-gemini-model").value = s.gemini_model || "gemini-2.5-flash";
    document.getElementById("cfg-gemini-key").value = s.gemini_api_key || "";
    document.getElementById("cfg-openai-key").value = s.openai_api_key || "";
    document.getElementById("cfg-openai-model").value = s.openai_model || "gpt-4o-mini";
    document.getElementById("cfg-ollama-url").value = s.ollama_base_url || "http://localhost:11434";
    document.getElementById("cfg-ollama-model").value = s.ollama_model || "qwen2.5:3b";
    const visionEl = document.getElementById("cfg-ollama-vision-model");
    if (visionEl) visionEl.value = s.ollama_vision_model || "qwen2.5vl:3b";
    const embedEl = document.getElementById("cfg-ollama-embed-model");
    if (embedEl) embedEl.value = s.ollama_embed_model || "bge-m3";
    document.getElementById("cfg-org-context").value = s.org_context || "";

    const localUserEl = document.getElementById("cfg-auth-local-user");
    const localPassEl = document.getElementById("cfg-auth-local-pass");
    if (localUserEl) localUserEl.value = s.auth_local_user || "admin";
    if (localPassEl) localPassEl.value = s.auth_local_password || "";

    const atEl = document.getElementById("cfg-auto-triage");
    const apnEl = document.getElementById("cfg-auto-private-note");
    const arEl = document.getElementById("cfg-auto-reclassify");
    const arsEl = document.getElementById("cfg-auto-rag-sync");
    if (atEl) atEl.checked = Boolean(s.auto_triage_enabled);
    if (apnEl) apnEl.checked = s.auto_private_note_enabled !== false;
    if (arEl) arEl.checked = Boolean(s.auto_reclassify_enabled);
    if (arsEl) arsEl.checked = s.auto_rag_sync_enabled !== false;

    loadOllamaModelsPanel();
    loadAutonomyPanel();
  } catch (err) {
    console.error("Erro ao carregar configurações:", err);
  }
}

function collectSettingsFromUI() {
  const localUserEl = document.getElementById("cfg-auth-local-user");
  const localPassEl = document.getElementById("cfg-auth-local-pass");
  const visionEl = document.getElementById("cfg-ollama-vision-model");
  const embedEl = document.getElementById("cfg-ollama-embed-model");

  return {
    glpi_demo_mode: document.getElementById("cfg-demo-mode").checked,
    glpi_api_url: document.getElementById("cfg-glpi-url").value.trim(),
    glpi_user_token: document.getElementById("cfg-glpi-user-token").value.trim(),
    glpi_app_token: document.getElementById("cfg-glpi-app-token").value.trim(),
    glpi_default_group: "Todos",
    glpi_verify_ssl: true,
    ai_provider: document.getElementById("cfg-ai-provider").value,
    gemini_model: document.getElementById("cfg-gemini-model").value.trim(),
    gemini_api_key: document.getElementById("cfg-gemini-key").value.trim(),
    openai_api_key: document.getElementById("cfg-openai-key").value.trim(),
    openai_model: document.getElementById("cfg-openai-model").value.trim(),
    openai_base_url: "https://api.openai.com/v1",
    ollama_base_url: document.getElementById("cfg-ollama-url").value.trim(),
    ollama_model: document.getElementById("cfg-ollama-model").value.trim(),
    ollama_vision_model: visionEl ? visionEl.value.trim() : (state.settings?.ollama_vision_model || "qwen2.5vl:3b"),
    ollama_embed_model: embedEl ? embedEl.value.trim() || "bge-m3" : (state.settings?.ollama_embed_model || "bge-m3"),
    auto_triage_enabled: document.getElementById("cfg-auto-triage")
      ? document.getElementById("cfg-auto-triage").checked
      : Boolean(state.settings?.auto_triage_enabled),
    auto_private_note_enabled: document.getElementById("cfg-auto-private-note")
      ? document.getElementById("cfg-auto-private-note").checked
      : state.settings?.auto_private_note_enabled !== false,
    auto_reclassify_enabled: document.getElementById("cfg-auto-reclassify")
      ? document.getElementById("cfg-auto-reclassify").checked
      : Boolean(state.settings?.auto_reclassify_enabled),
    auto_rag_sync_enabled: document.getElementById("cfg-auto-rag-sync")
      ? document.getElementById("cfg-auto-rag-sync").checked
      : state.settings?.auto_rag_sync_enabled !== false,
    org_context: document.getElementById("cfg-org-context").value.trim(),
    auth_local_user: localUserEl ? localUserEl.value.trim() || "admin" : "admin",
    auth_local_password:
      localPassEl && localPassEl.value
        ? localPassEl.value
        : state.settings?.auth_local_password || "admin123",
  };
}

async function testGlpiConnectionUI() {
  const resultEl = document.getElementById("glpi-test-result");
  resultEl.textContent = "Testando conexão com o GLPI...";
  resultEl.className = "text-xs";

  const payload = collectSettingsFromUI();
  if (payload.glpi_user_token) {
    payload.glpi_demo_mode = false;
  }
  const res = await apiFetch("/api/settings/test-glpi", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  resultEl.textContent = data.message;
  resultEl.className = data.ok
    ? "text-xs font-semibold text-emerald-600"
    : "text-xs font-semibold text-rose-600";
}

async function saveSettingsUI() {
  const payload = collectSettingsFromUI();
  const res = await apiFetch("/api/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (data.ok) {
    showToast(data.message);
    if (typeof loadAutonomyPanel === "function") loadAutonomyPanel();
    if (typeof fetchAutoTriageStatus === "function") fetchAutoTriageStatus();
    await loadTickets(true);
  }
}

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/* =========================================================================
 * 10. MLOPS TELEMETRY, MASS INCIDENTS, AUTO-TRIAGE & REGRESSION TESTING
 * ========================================================================= */

// Telemetria em tempo real do sistema (RAM da Máquina, Processo Node e LLM)
async function fetchSystemTelemetry() {
  try {
    const res = await apiFetch("/api/system/telemetry");
    if (!res.ok) return;
    const data = await res.json();
    const badgeEl = document.getElementById("system-telemetry-badge");
    const textEl = document.getElementById("system-telemetry-text");
    if (!badgeEl || !textEl) return;

    const hostMem = data.system_ram || data.host_memory || {};
    const freeGb = hostMem.free_gb != null ? hostMem.free_gb : "--";
    const usedGb = hostMem.used_gb != null ? hostMem.used_gb : "--";
    const totalGb = hostMem.total_gb != null ? hostMem.total_gb : "--";
    const usagePct =
      hostMem.used_pct != null
        ? hostMem.used_pct
        : hostMem.usage_percent != null
        ? hostMem.usage_percent
        : "--";
    const provider = String(
      data.provider || data.active_provider || "ollama"
    ).toUpperCase();

    let llmDetail = "";
    if (data.ollama_model && data.ollama_model.name) {
      const om = data.ollama_model;
      const vram =
        om.size_vram_mb > 0
          ? `${om.size_vram_mb}MB VRAM`
          : `${om.size_mb}MB RAM`;
      llmDetail = ` • ${om.name} (${vram})`;
    } else if (data.ollama && data.ollama.model) {
      const om = data.ollama;
      const vram =
        om.size_vram_mb > 0
          ? `${om.size_vram_mb}MB VRAM`
          : `${om.size_mb}MB RAM`;
      llmDetail = ` • ${om.model} (${vram})`;
    } else if (data.model) {
      llmDetail = ` • ${data.model}`;
    }

    textEl.textContent = `RAM: ${usedGb}/${totalGb}GB (${usagePct}%) • ${provider}${llmDetail}`;
    const miniLbl = document.getElementById("ai-tools-mini-label");
    if (miniLbl) {
      miniLbl.textContent = `Motor IA • ${usagePct}% RAM`;
    }
    badgeEl.title = `Host RAM: ${usedGb} GB usados de ${totalGb} GB (${freeGb} GB livres, ${usagePct}% em uso)\nProcesso Node.js RSS: ${
      data.process_memory?.rss_mb || data.node_process_memory?.rss_mb || "--"
    } MB\nProvedor Ativo: ${provider}\nModelo: ${data.model || "--"}`;
  } catch (e) {
    // Silencioso em caso de erro de rede transiente
  }
}

// Alerta de incidentes em massa (clustering)
async function fetchIncidentClusters() {
  try {
    const res = await apiFetch("/api/tickets/incident-clusters");
    if (!res.ok) return;
    const data = await res.json();
    state.incidentClusters = data.clusters || [];

    const box = document.getElementById("incident-clusters-box");
    const listEl = document.getElementById("incident-clusters-list");
    const titleEl = document.getElementById("incident-clusters-title");
    if (!box || !listEl) return;

    if (!state.incidentClusters || state.incidentClusters.length === 0) {
      box.classList.add("hidden");
      listEl.innerHTML = "";
      return;
    }

    box.classList.remove("hidden");
    const totalImpacted = state.incidentClusters.reduce((acc, c) => acc + (c.count || 0), 0);
    if (titleEl) {
      titleEl.textContent = `Alerta de Incidente em Massa: ${state.incidentClusters.length} padrão(ões) detectado(s) (${totalImpacted} chamados)`;
    }

    listEl.innerHTML = state.incidentClusters.map((cluster) => {
      const isFiltered = Array.isArray(state.clusterFilterTicketIds) &&
        state.clusterFilterTicketIds.length === cluster.ticket_ids.length &&
        cluster.ticket_ids.every((id) => state.clusterFilterTicketIds.includes(id));

      const filterBtnLabel = isFiltered ? "Remover Filtro" : `Filtrar (${cluster.count} chamados)`;
      const filterBtnClass = isFiltered
        ? "bg-amber-600 text-white font-bold"
        : "bg-amber-500/20 text-amber-800 dark:text-amber-200 hover:bg-amber-500/30";

      return `
        <div class="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-white/40 dark:bg-black/20 border border-amber-500/20 text-xs">
          <div class="flex items-center gap-2 min-w-0">
            <span class="px-2 py-0.5 rounded-full font-bold text-[10px] bg-amber-500 text-white uppercase tracking-wider shrink-0">${escapeHtml(cluster.label)}</span>
            <span class="font-medium truncate" style="color: var(--text-main);">${escapeHtml(cluster.description)}</span>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <span class="text-[11px] font-mono opacity-80" style="color: var(--text-secondary);">IDs: #${cluster.ticket_ids.slice(0, 5).join(", #")}${cluster.ticket_ids.length > 5 ? "..." : ""}</span>
            <button onclick="toggleClusterFilter('${cluster.id}')" class="px-2.5 py-1 rounded text-[11px] font-semibold transition ${filterBtnClass}">
              ${filterBtnLabel}
            </button>
          </div>
        </div>
      `;
    }).join("");
  } catch (e) {
    console.error("Erro ao verificar clusters de incidentes:", e);
  }
}

function toggleClusterFilter(clusterId) {
  const cluster = (state.incidentClusters || []).find((c) => c.id === clusterId);
  if (!cluster) return;

  const isCurrentFilter = Array.isArray(state.clusterFilterTicketIds) &&
    state.clusterFilterTicketIds.length === cluster.ticket_ids.length &&
    cluster.ticket_ids.every((id) => state.clusterFilterTicketIds.includes(id));

  if (isCurrentFilter) {
    state.clusterFilterTicketIds = null;
    showToast("Filtro de incidente em massa desativado.");
  } else {
    state.clusterFilterTicketIds = [...cluster.ticket_ids];
    showToast(`Filtrando ${cluster.ticket_ids.length} chamados do cluster "${cluster.label}".`, "info");
  }

  loadTickets(false);
  fetchIncidentClusters();
}

function dismissIncidentClusters() {
  const box = document.getElementById("incident-clusters-box");
  if (box) box.classList.add("hidden");
  if (state.clusterFilterTicketIds) {
    state.clusterFilterTicketIds = null;
    loadTickets(false);
  }
}

// Auto-Triagem em Segundo Plano
async function checkAutoTriageStatus() {
  try {
    const res = await apiFetch("/api/system/auto-triage/status");
    if (!res.ok) return;
    const data = await res.json();
    state.autoTriage = data;
    updateAutoTriageUI(data.enabled, data);
  } catch (e) {
    // Silencioso
  }
}

async function toggleAutoTriage() {
  try {
    const res = await apiFetch("/api/system/auto-triage/toggle", { method: "POST" });
    if (!res.ok) return;
    const data = await res.json();
    state.autoTriage = data;
    updateAutoTriageUI(data.enabled, data);
    showToast(data.message, data.enabled ? "success" : "info");
  } catch (e) {
    showToast("Erro ao alternar auto-triagem: " + e.message, "error");
  }
}

function updateAutoTriageUI(enabled, details) {
  const btn = document.getElementById("btn-toggle-autotriage");
  const icon = document.getElementById("autotriage-icon");
  const label = document.getElementById("autotriage-label");
  if (!btn || !icon || !label) return;

  if (enabled) {
    btn.className = "btn-counters-outline inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold shadow-sm border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
    icon.className = "material-symbols-outlined icon-sm text-emerald-500 animate-pulse";
    icon.textContent = "bolt";
    label.textContent = "Auto-Triagem: ON";
    btn.title = `Auto-triagem ativa a cada 3 min. Total analisado: ${details?.analyzed_count || 0}. Clique para desativar.`;
  } else {
    btn.className = "btn-counters-outline inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium shadow-sm";
    icon.className = "material-symbols-outlined icon-sm text-amber-500";
    icon.textContent = "bolt";
    label.textContent = "Auto-Triagem: OFF";
    btn.title = "Clique para ativar a triagem periódica automática de novos chamados em segundo plano";
  }
}

// Teste de Regressão Heurístico dos Playbooks da Unimed
async function runSystemRegressionTests() {
  const btn = event?.currentTarget || document.querySelector("button[onclick='runSystemRegressionTests()']");
  const originalHtml = btn ? btn.innerHTML : null;
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<span class="material-symbols-outlined icon-sm animate-spin text-teal-600">progress_activity</span> <span>Testando...</span>`;
  }

  showToast("Executando suíte de testes de regressão dos Playbooks...", "info");

  try {
    const res = await apiFetch("/api/system/test-regressions");
    const data = await res.json();

    if (data.passed) {
      showToast(`Sucesso! ${data.total}/${data.total} Playbooks testados passaram sem colisão em ${data.duration_ms}ms!`, "success");
    } else {
      showToast(`Atenção: ${data.failed}/${data.total} teste(s) falharam na suíte de regressão.`, "error");
    }
  } catch (e) {
    showToast("Erro ao executar teste de regressão: " + e.message, "error");
  } finally {
    if (btn && originalHtml) {
      btn.disabled = false;
      btn.innerHTML = originalHtml;
    }
  }
}

// ====================================================================
// RAG VETORIAL LOCAL (OLLAMA EMBEDDINGS) — STATUS & RE-INDEXAÇÃO
// ====================================================================
async function refreshRagStatusBadge() {
  const label = document.getElementById("rag-status-label");
  const btn = document.getElementById("btn-sync-rag");
  if (!label || !btn) return;
  try {
    const res = await apiFetch("/api/rag/status");
    if (!res.ok) return;
    const data = await res.json();
    if (data.is_indexing) {
      label.textContent = "Indexando RAG...";
    } else if (data.total_vectors > 0 && data.ollama_available) {
      label.textContent = `RAG (${data.total_vectors})`;
      btn.title = `RAG Semântico ATIVO (${data.embed_model}) • KBs: ${data.counts?.glpi_kb || 0} | Playbooks: ${data.counts?.local_playbook || 0} | Histórico: ${data.counts?.glpi_history || 0} | Memórias: ${data.counts?.learned_memory || 0}. Clique para sincronizar novidades.`;
    } else if (data.ollama_available) {
      label.textContent = "Indexar RAG";
      btn.title = `Modelo ${data.embed_model} pronto no Ollama! Clique para indexar KBs do GLPI, Playbooks e Histórico.`;
    } else {
      label.textContent = "RAG IA";
      btn.title = `${data.reason || "Embeddings offline"} • Usando busca lexical + playbooks.`;
    }
  } catch {
    // silencioso
  }
}

async function triggerRagReindex() {
  const btn = document.getElementById("btn-sync-rag");
  const label = document.getElementById("rag-status-label");
  if (btn) btn.disabled = true;
  if (label) label.textContent = "Indexando...";
  showToast("Indexando Base de Conhecimento GLPI, Playbooks e Histórico no RAG local...", "info");
  try {
    const res = await apiFetch("/api/rag/reindex", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ force_full: false }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.detail || "Não foi possível indexar o RAG local.", "error");
    } else {
      showToast(data.message || `RAG atualizado (${data.total_vectors} vetores)!`, "success");
    }
  } catch (e) {
    showToast("Erro ao indexar RAG: " + e.message, "error");
  } finally {
    if (btn) btn.disabled = false;
    refreshRagStatusBadge();
  }
}

async function copyOcrText() {
  const el = document.getElementById("analysis-ocr-text");
  const text = (el?.textContent || "").trim();
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    showToast("Texto OCR copiado para a área de transferência!", "success");
  } catch {
    showToast("Não foi possível copiar o texto OCR.", "error");
  }
}

// ====================================================================
// FASE 3: CURADORIA DE MEMÓRIAS APRENDIDAS (👍 / 👎) & BENCHMARK OLLAMA
// ====================================================================
async function loadMemoriesPanel() {
  const listEl = document.getElementById("kb-layer4-memories-list");
  const statsEl = document.getElementById("kb-layer4-stats");
  if (!listEl) return;
  try {
    const res = await apiFetch("/api/memories");
    if (!res.ok) return;
    const data = await res.json();
    state.memories = data.memories || [];
    const st = data.stats || {};
    const tabCountEl = document.getElementById("kb-layer4-count");
    if (tabCountEl) tabCountEl.textContent = String(st.total ?? state.memories.length);
    if (statsEl) {
      statsEl.textContent = `${st.active ?? 0} ativas • ${st.disabled ?? 0} desativadas • 👍 ${st.upvotes_total ?? 0} • 👎 ${st.downvotes_total ?? 0}`;
    }
    renderMemoriesList();
  } catch {
    // silencioso
  }
}

function renderMemoriesList() {
  const listEl = document.getElementById("kb-layer4-memories-list");
  if (!listEl) return;
  const q = (document.getElementById("memories-search-input")?.value || "").trim().toLowerCase();
  const statusFilter = document.getElementById("memories-status-filter")?.value || "all";

  const items = (state.memories || []).filter((m) => {
    const isEnabled = m.enabled !== false;
    if (statusFilter === "active" && !isEnabled) return false;
    if (statusFilter === "disabled" && isEnabled) return false;
    if (!q) return true;
    const hay = `${m.ticket_id || ""} ${m.title || ""} ${m.category || ""} ${m.custom_instruction || ""} ${m.problem_summary || ""}`.toLowerCase();
    return hay.includes(q);
  });

  if (items.length === 0) {
    listEl.innerHTML = `<div class="col-span-full text-center py-6 text-xs" style="color: var(--text-muted);">Nenhuma memória encontrada para o filtro selecionado.</div>`;
    return;
  }

  listEl.innerHTML = items
    .map((m) => {
      const tid = String(m.ticket_id || "");
      const isEnabled = m.enabled !== false;
      const up = Number(m.upvotes || 0);
      const down = Number(m.downvotes || 0);
      const summaryTxt = m.custom_instruction || m.problem_summary || m.reply_template || "Sem resumo registrado.";
      return `
      <div class="surface-sub rounded-xl p-3.5 space-y-2 border ${isEnabled ? "border-white/10" : "border-rose-500/30 opacity-65"}">
        <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div class="flex items-center gap-1.5">
            <span class="font-mono font-bold" style="color: var(--brand-soft-text);">MEM-#${escapeHtml(tid)}</span>
            <span class="text-[10px] px-2 py-0.5 rounded-full font-semibold ${isEnabled ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-rose-500/10 text-rose-600 dark:text-rose-400"}">
              ${isEnabled ? "Ativa" : "Desativada"}
            </span>
          </div>
          <div class="flex items-center gap-1 flex-wrap">
            <button type="button" onclick="voteMemory('${escapeHtml(tid)}', 'up', false)" class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 transition" title="Confirmar memória (aumenta relevância)">👍 ${up}</button>
            <button type="button" onclick="voteMemory('${escapeHtml(tid)}', 'down', false)" class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 transition" title="Reduzir relevância desta memória">👎 ${down}</button>
            <button type="button" onclick="toggleMemoryEnabled('${escapeHtml(tid)}', ${!isEnabled})" class="btn-counters-outline px-2 py-0.5 rounded-full text-[10px] font-semibold" title="${isEnabled ? "Desativar memória" : "Reativar memória"}">${isEnabled ? "Desativar" : "Reativar"}</button>
            <button type="button" onclick="deleteMemory('${escapeHtml(tid)}')" class="bg-[#dc2626] hover:bg-red-700 text-white px-2 py-0.5 rounded-full text-[10px] font-semibold transition" title="Excluir memória permanentemente">Excluir</button>
          </div>
        </div>
        <div class="text-xs font-bold leading-snug" style="color: var(--text-main);">${escapeHtml(m.title || `Chamado #${tid}`)}</div>
        <div class="text-[10px]" style="color: var(--text-muted);">${escapeHtml(m.category || "Sem categoria")}${m.curated_by ? ` • Curada por ${escapeHtml(m.curated_by)}` : ""}</div>
        <p class="text-[11px] leading-relaxed line-clamp-3" style="color: var(--text-secondary);">${escapeHtml(summaryTxt.slice(0, 280))}</p>
      </div>`;
    })
    .join("");
}

async function voteMemory(ticketId, vote, disable = false, offerReanalyze = false) {
  try {
    const res = await apiFetch(`/api/memories/${encodeURIComponent(ticketId)}/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vote, disable }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.detail || "Falha ao registrar curadoria da memória.", "error");
      return;
    }
    showToast(data.message || "Curadoria salva!", "success");
    loadMemoriesPanel();
    refreshRagStatusBadge();
    if (offerReanalyze && disable && state.selectedTicketId) {
      await analyzeCurrentTicket(true);
    }
  } catch (err) {
    showToast("Erro ao votar na memória: " + err.message, "error");
  }
}

async function toggleMemoryEnabled(ticketId, nextEnabled) {
  try {
    const res = await apiFetch(`/api/memories/${encodeURIComponent(ticketId)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: Boolean(nextEnabled) }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.detail || "Erro ao atualizar memória.", "error");
      return;
    }
    showToast(data.message || "Memória atualizada!", "success");
    loadMemoriesPanel();
    refreshRagStatusBadge();
  } catch (err) {
    showToast("Erro ao atualizar memória: " + err.message, "error");
  }
}

async function deleteMemory(ticketId) {
  if (!confirm(`Excluir permanentemente a memória MEM-#${ticketId}?`)) return;
  try {
    const res = await apiFetch(`/api/memories/${encodeURIComponent(ticketId)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.detail || "Erro ao excluir memória.", "error");
      return;
    }
    showToast(data.message || "Memória excluída!", "success");
    loadMemoriesPanel();
    refreshRagStatusBadge();
  } catch (err) {
    showToast("Erro ao excluir memória: " + err.message, "error");
  }
}

async function copySimpleText(text, msg = "Comando copiado!") {
  try {
    await navigator.clipboard.writeText(text);
    showToast(msg, "success");
  } catch {
    showToast("Não foi possível copiar.", "error");
  }
}

async function loadOllamaModelsPanel() {
  const ramEl = document.getElementById("ollama-ram-summary");
  const instEl = document.getElementById("ollama-installed-list");
  const recEl = document.getElementById("ollama-recommendations-list");
  if (!instEl || !recEl) return;

  try {
    const res = await apiFetch("/api/ollama/models");
    const data = await res.json();
    if (ramEl) {
      ramEl.textContent = data.ok
        ? `Servidor: ${data.host_ram_free_gb} GB livres de ${data.host_ram_total_gb} GB RAM • Chat ativo: ${data.active_chat_model} • Embeddings: ${data.active_embed_model}`
        : `Ollama indisponível (${data.error || "offline"}) • Servidor: ${data.host_ram_free_gb}/${data.host_ram_total_gb} GB RAM`;
    }

    const installed = data.installed || [];
    if (installed.length === 0) {
      instEl.innerHTML = `<div class="text-[11px] italic" style="color: var(--text-muted);">Nenhum modelo listado no Ollama no momento.</div>`;
    } else {
      instEl.innerHTML = installed
        .map((m) => {
          const roleBadge = m.is_embedding
            ? `<span class="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-300 font-semibold">Embeddings (RAG)</span>`
            : m.is_vision
            ? `<span class="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-300 font-semibold">Visão</span>`
            : m.is_active_chat
            ? `<span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-semibold">Chat Ativo</span>`
            : `<span class="text-[10px] px-2 py-0.5 rounded-full pill-brand-soft font-semibold">Chat LLM</span>`;
          const actions = m.is_embedding
            ? ""
            : `
            <div class="flex items-center gap-1.5">
              <button type="button" onclick="runOllamaBenchmark('${escapeHtml(m.name)}')" class="btn-counters-outline px-2.5 py-1 rounded-lg text-[11px] font-medium">Testar (Benchmark)</button>
              ${
                m.is_active_chat
                  ? ""
                  : `<button type="button" onclick="activateOllamaModel('${escapeHtml(m.name)}')" class="btn-counters-primary px-2.5 py-1 rounded-lg text-[11px] font-semibold">Ativar</button>`
              }
            </div>`;
          return `
          <div class="surface-card rounded-lg px-3 py-2 border border-white/5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex flex-wrap items-center gap-2">
              <span class="font-mono font-bold" style="color: var(--text-main);">${escapeHtml(m.name)}</span>
              ${roleBadge}
              <span class="text-[11px] font-mono" style="color: var(--text-muted);">${m.size_gb} GB${m.parameter_size ? ` • ${escapeHtml(m.parameter_size)}` : ""}${m.quantization ? ` • ${escapeHtml(m.quantization)}` : ""}</span>
            </div>
            ${actions}
          </div>`;
        })
        .join("");
    }

    const recs = data.recommendations || [];
    recEl.innerHTML = recs
      .map((r) => {
        const actionBtn = r.installed
          ? `<button type="button" onclick="runOllamaBenchmark('${escapeHtml(r.name)}')" class="btn-counters-outline w-full mt-2 px-2 py-1 rounded-lg text-[11px] font-medium">Rodar Benchmark</button>`
          : `<button type="button" onclick="copySimpleText('${escapeHtml(r.pull_cmd)}', 'Comando docker pull copiado! Execute no servidor.')" class="btn-counters-outline w-full mt-2 px-2 py-1 rounded-lg text-[11px] font-medium" title="${escapeHtml(r.pull_cmd)}">Copiar comando de download</button>`;
        return `
        <div class="surface-card rounded-lg p-2.5 border border-white/5 flex flex-col justify-between text-[11px]">
          <div class="space-y-1">
            <div class="flex items-center justify-between gap-1">
              <span class="font-mono font-bold text-xs" style="color: var(--text-main);">${escapeHtml(r.name)}</span>
              <span class="text-[10px] font-mono px-1.5 py-0.5 rounded ${r.installed ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" : "surface-sub"}" style="${r.installed ? "" : "color: var(--text-muted);"}">${r.installed ? "Instalado" : `~${r.ram_needed_gb}GB RAM`}</span>
            </div>
            <div class="font-semibold" style="color: var(--brand-soft-text);">${escapeHtml(r.label)}</div>
            <p class="leading-snug" style="color: var(--text-muted);">${escapeHtml(r.notes)}</p>
          </div>
          ${actionBtn}
        </div>`;
      })
      .join("");
  } catch (err) {
    if (ramEl) ramEl.textContent = "Erro ao consultar Ollama: " + err.message;
  }
}

async function activateOllamaModel(modelName) {
  const input = document.getElementById("cfg-ollama-model");
  if (input) input.value = modelName;
  const prov = document.getElementById("cfg-ai-provider");
  if (prov) prov.value = "ollama";
  await saveSettingsUI();
  loadOllamaModelsPanel();
}

async function runOllamaBenchmark(modelName) {
  const box = document.getElementById("ollama-benchmark-result");
  if (box) {
    box.classList.remove("hidden");
    box.innerHTML = `<div class="flex items-center gap-2 font-medium" style="color: var(--brand-soft-text);"><span class="material-symbols-outlined icon-sm animate-spin">progress_activity</span><span>Executando benchmark real de triagem no modelo <code>${escapeHtml(modelName)}</code> (aguarde alguns segundos em CPU)...</span></div>`;
  }
  try {
    const res = await apiFetch("/api/ollama/benchmark", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: modelName }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      if (box) {
        box.innerHTML = `<div class="text-rose-500 font-semibold">⚠️ ${escapeHtml(data.detail || "Falha no benchmark.")}</div>`;
      }
      return;
    }
    if (box) {
      box.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="font-bold text-emerald-600 dark:text-emerald-400">✅ Benchmark concluído: <code>${escapeHtml(data.model)}</code></div>
          <div class="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
            <span class="px-2 py-0.5 rounded-full surface-sub">${data.duration_sec}s total</span>
            <span class="px-2 py-0.5 rounded-full surface-sub">${data.tokens_per_sec} tok/s</span>
            ${data.ram_mb ? `<span class="px-2 py-0.5 rounded-full surface-sub">${data.ram_mb} MB RAM</span>` : ""}
            <span class="px-2 py-0.5 rounded-full ${data.json_valid ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" : "bg-rose-500/15 text-rose-500"}">${data.json_valid ? "JSON Válido" : "JSON Inválido"}</span>
          </div>
        </div>
        <div class="text-[11px]" style="color: var(--text-secondary);"><strong>Diagnóstico gerado:</strong> ${escapeHtml(data.sample_intent || "-")}</div>
        ${data.sample_reply ? `<div class="text-[11px] p-2 rounded surface-sub" style="color: var(--text-main);"><strong>Amostra de resposta PT-BR:</strong> ${escapeHtml(data.sample_reply)}</div>` : ""}
      `;
    }
  } catch (err) {
    if (box) {
      box.innerHTML = `<div class="text-rose-500 font-semibold">⚠️ Erro ao executar benchmark: ${escapeHtml(err.message)}</div>`;
    }
  }
}

setTimeout(() => {
  if (typeof refreshRagStatusBadge === "function") refreshRagStatusBadge();
}, 2500);

// ====================================================================
// FASE 4: AUTONOMIA SILENCIOSA (PAINEL, AUDITORIA & SUGESTÕES PLAYBOOK)
// ====================================================================
async function loadAutonomyPanel() {
  const statsEl = document.getElementById("autonomy-stats-line");
  const listEl = document.getElementById("autonomy-audit-list");
  if (!statsEl && !listEl) return;

  try {
    const res = await apiFetch("/api/autonomy/status");
    if (!res.ok) return;
    const d = await res.json();
    if (statsEl) {
      const lastRunStr = d.last_run
        ? new Date(d.last_run).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
        : "nunca";
      statsEl.textContent = `${d.enabled ? "🟢 ATIVA" : "⚪ PAUSADA"} • Notas Privadas: ${d.total_private_notes_sent || 0} • Reclassificados: ${d.total_reclassified || 0} • Último ciclo: ${lastRunStr}`;
    }
    if (listEl) {
      const events = d.recent_events || [];
      if (events.length === 0) {
        listEl.innerHTML = `<div class="italic py-2" style="color: var(--text-muted);">Nenhuma ação autônoma registrada ainda. Clique em "Executar Ciclo Agora" para testar em modo seguro.</div>`;
      } else {
        listEl.innerHTML = events
          .slice(0, 12)
          .map((ev) => {
            const ts = ev.at
              ? new Date(ev.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
              : "";
            const badgeCls =
              ev.status === "error"
                ? "text-rose-500"
                : ev.type === "auto_reclassify"
                ? "text-amber-500"
                : "text-emerald-500";
            const typeLabel =
              ev.type === "auto_private_note"
                ? "Nota Privada"
                : ev.type === "auto_reclassify"
                ? "Reclassificação"
                : "Auto-RAG";
            return `
            <div class="surface-sub rounded-lg px-2.5 py-1.5 flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="font-semibold ${badgeCls}">${escapeHtml(typeLabel)}${ev.ticket_id ? ` • #${ev.ticket_id}` : ""}</div>
                <div class="truncate" style="color: var(--text-secondary);" title="${escapeHtml(ev.details || "")}">${escapeHtml(ev.details || ev.title || "")}</div>
              </div>
              <span class="font-mono text-[10px] shrink-0" style="color: var(--text-muted);">${escapeHtml(ts)}</span>
            </div>`;
          })
          .join("");
      }
    }
  } catch {
    // silencioso
  }
}

async function runAutonomyCycleNow() {
  const btn = document.getElementById("btn-run-autonomy-now");
  if (btn) btn.disabled = true;
  showToast("Executando ciclo silencioso (análise + Nota Privada interna no GLPI)...", "info");
  try {
    const res = await apiFetch("/api/autonomy/run-now", { method: "POST" });
    const data = await res.json();
    if (!res.ok || data.ok === false) {
      showToast(data.detail || "Falha ao executar ciclo autônomo.", "error");
    } else {
      showToast(data.message || "Ciclo silencioso concluído!", "success");
    }
    loadAutonomyPanel();
    loadTickets();
  } catch (err) {
    showToast("Erro no ciclo autônomo: " + err.message, "error");
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function runAutonomyRagSyncNow() {
  const btn = document.getElementById("btn-run-autonomy-rag");
  if (btn) btn.disabled = true;
  showToast("Sincronizando novos chamados resolvidos no RAG local (bge-m3)...", "info");
  try {
    const res = await apiFetch("/api/autonomy/sync-rag", { method: "POST" });
    const data = await res.json();
    if (!res.ok || data.ok === false) {
      showToast(data.detail || data.message || "Falha ao sincronizar RAG.", "error");
    } else {
      showToast(data.message || "RAG atualizado com sucesso!", "success");
    }
    loadAutonomyPanel();
    refreshRagStatusBadge();
  } catch (err) {
    showToast("Erro ao sincronizar RAG: " + err.message, "error");
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function loadPlaybookSuggestions() {
  const box = document.getElementById("playbook-suggestions-box");
  const listEl = document.getElementById("playbook-suggestions-list");
  const countEl = document.getElementById("playbook-suggestions-count");
  if (!box || !listEl) return;

  try {
    const res = await apiFetch("/api/autonomy/suggestions");
    if (!res.ok) return;
    const data = await res.json();
    const items = data.suggestions || [];
    state.playbookSuggestions = items;

    if (items.length === 0) {
      box.classList.add("hidden");
      return;
    }

    box.classList.remove("hidden");
    if (countEl) countEl.textContent = `${items.length} padrão(ões)`;
    listEl.innerHTML = items
      .map(
        (s, idx) => `
      <div class="surface-card rounded-xl p-3 border border-white/10 flex flex-col justify-between gap-2">
        <div class="space-y-1">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold truncate" style="color: var(--text-main);" title="${escapeHtml(s.topic)}">${escapeHtml(s.topic)}</span>
            <span class="text-[10px] font-mono px-2 py-0.5 rounded-full pill-brand-soft shrink-0">${s.occurrences}x</span>
          </div>
          <div class="text-[10px] truncate" style="color: var(--text-muted);">${escapeHtml(s.category)}</div>
          <div class="text-[10px] font-mono" style="color: var(--brand-soft-text);">Exemplos: ${escapeHtml((s.sample_tickets || []).join(", "))}</div>
        </div>
        <button type="button" onclick="createPlaybookFromSuggestion(${idx})" class="btn-counters-primary w-full py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1">
          <span class="material-symbols-outlined" style="font-size: 14px;">bookmark_add</span>
          <span>Criar Playbook</span>
        </button>
      </div>`
      )
      .join("");
  } catch {
    // silencioso
  }
}

function createPlaybookFromSuggestion(idx) {
  const s = (state.playbookSuggestions || [])[idx];
  if (!s) return;
  openPlaybookModal(
    {
      id: nextPlaybookId(),
      domain: s.category || "Suporte Técnico Geral / Service Desk",
      title: s.topic,
      keywords: s.suggested_keywords || extractSuggestedKeywords(s.topic),
      symptoms: `Demanda recorrente detectada em ${s.occurrences} chamados resolvidos (${(s.sample_tickets || []).join(", ")}): ${s.topic}`,
      required_info: [],
      resolution_steps:
        Array.isArray(s.sample_solutions) && s.sample_solutions.length > 0
          ? s.sample_solutions
          : [`Executar tratativa padrão para "${s.topic}" conforme histórico da equipe de T.I.`],
      reply_template: `Olá, {solicitante}! Tudo bem?\n\nRecebemos sua solicitação referente a **${s.topic}** e nossa equipe de T.I. já iniciou o atendimento.\n\nAssim que concluído, confirmaremos por aqui!\n\nPermanecemos à disposição!`,
    },
    false
  );
  showToast(`Rascunho de Playbook pré-preenchido para "${s.topic}"!`, "info");
}
