import fs from "fs";
import path from "path";
import { loadSettings } from "../src/config.js";
import { GLPIClient } from "../src/glpiClient.js";

function loadDataUri(filePath, mime) {
  const buf = fs.readFileSync(filePath);
  return `data:${mime};base64,${buf.toString("base64")}`;
}

async function createKb() {
  const settings = loadSettings();
  const client = new GLPIClient(settings);
  const sessionToken = await client._initSession();
  const headers = { ...client._authHeaders(sessionToken), "Content-Type": "application/json" };

  await fetch(client.baseUrl + "/changeActiveProfile", {
    method: "POST",
    headers,
    body: JSON.stringify({ profiles_id: 4 }),
  });
  await fetch(client.baseUrl + "/changeActiveEntities", {
    method: "POST",
    headers,
    body: JSON.stringify({ entities_id: 0, is_recursive: true }),
  });

  const artDir = "C:/Users/damaral/.gemini/antigravity/brain/442a766a-3276-4a4b-a8c8-d25f63c276ea";
  const img1 = loadDataUri(path.join(artDir, "tecmonitor_tela_1_cards_gamif.jpg"), "image/jpeg");
  const img2 = loadDataUri(path.join(artDir, "tecmonitor_tela_2_cards_clean.png"), "image/png");
  const img3 = loadDataUri(path.join(artDir, "tecmonitor_tela_3_tabela.jpg"), "image/jpeg");
  const img4 = loadDataUri(path.join(artDir, "tecmonitor_tela_4_modo_tv_dark.png"), "image/png");
  const img5 = loadDataUri(path.join(artDir, "tecmonitor_tela_5_config.jpg"), "image/jpeg");

  try {
    const answerHtml = `<h2 style="color: #123b31;">GLPI — Manual de Uso do Painel "Monitor dos Técnicos" (Gestão à Vista)</h2>
<p><strong>Identificador Técnico:</strong> KB-GLPI-TECMONITOR-01<br>
<strong>Ferramenta / Plugin:</strong> <strong>Monitor dos Técnicos</strong> (<code>tecmonitor</code> v1.0.4 — desenvolvido pela T.I. da Unimed Sudoeste de Minas)<br>
<strong>Público-Alvo:</strong> Equipes de atendimento, analistas, supervisores e gestores que utilizam o GLPI<br>
<strong>Onde Acessar:</strong> Menu lateral esquerdo do GLPI → <strong><code>Aplicações Unimed &gt; Monitor dos Técnicos</code></strong></p>
<hr>
<h3 style="color: #007a52;">1. Para que serve o "Monitor dos Técnicos"?</h3>
<p>O <strong>Monitor dos Técnicos</strong> é um painel operacional de <strong>Gestão à Vista em Tempo Real</strong>, projetado tanto para acompanhamento diário no computador quanto para exibição contínua em <strong>televisores e monitores de parede (Modo TV)</strong>. Ele consolida a carga de trabalho, o ritmo de entregas e os alertas de SLA de cada técnico do(s) grupo(s) do colaborador logado — atualizando os dados automaticamente em segundo plano sem recarregar a página.</p>
<hr>
<h3 style="color: #007a52;">2. Como Acessar e Ler os Indicadores (Visão Cards + Gamificação)</h3>
<ol>
  <li>No menu lateral esquerdo do GLPI, abra <strong>Aplicações Unimed</strong> e clique em <strong>Monitor dos Técnicos</strong>;</li>
  <li>No topo da tela, você visualiza <strong>6 cards de resumo (KPIs)</strong> da equipe em tempo real:
    <ul>
      <li><strong>Fila Sem Técnico:</strong> Quantidade de chamados abertos que ainda estão sem responsável atribuído;</li>
      <li><strong>Em Atendimento:</strong> Total geral de chamados atualmente abertos na equipe;</li>
      <li><strong>SLA Vencido:</strong> Total de chamados fora do prazo (destacado em vermelho quando maior que zero);</li>
      <li><strong>Resolvidos (Hoje / Esta Semana / Este Mês):</strong> Quantidade concluída no período selecionado no seletor <em>Período</em>;</li>
      <li><strong>Cumprimento SLA (%):</strong> Percentual de chamados concluídos dentro do prazo;</li>
      <li><strong>Tempo Médio (MTTR):</strong> Duração média de resolução no período.</li>
    </ul>
  </li>
</ol>
<h4>Entendendo o Card de Cada Técnico</h4>
<ul>
  <li><strong>WIP (Work in Progress — canto superior direito do card):</strong> Total de chamados em aberto com o técnico, detalhado por status logo abaixo: <strong><code>N</code></strong> (Novos), <strong><code>A</code></strong> (Em Atendimento) e <strong><code>P</code></strong> (Pendentes);</li>
  <li><strong>Resolvidos / SLA % / Tempo Médio:</strong> Desempenho individual no período selecionado (<em>Hoje</em>, <em>Esta Semana</em> ou <em>Este Mês</em>);</li>
  <li><strong>Rodapé Esquerdo (Ícone de relógio):</strong> Idade do <strong>chamado mais antigo</strong> em aberto com o técnico;</li>
  <li><strong>Rodapé Direito (Situação de SLA — Interativo!):</strong> Exibe <strong><code>Tudo em dia</code></strong> (verde), alerta de risco (amarelo) ou <strong><code>X vencidos 🔍</code></strong> (vermelho). <strong>Clique sobre a badge de vencidos ou críticos</strong> para abrir uma janela com a lista exata desses chamados (ID, título, prazo, atraso e botão direto para abrir o chamado no GLPI).</li>
</ul>
<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="${img1}" alt="Monitor dos Técnicos em modo Cards com Gamificação ON" width="840"></p>
<hr>
<h3 style="color: #007a52;">3. Modo Gamificação (ON / OFF)</h3>
<p>O painel conta com um botão <strong><code>Gamificação: ON / OFF</code></strong> no canto superior direito (a escolha fica salva no seu navegador):</p>
<ul>
  <li><strong>Gamificação ON (Padrão):</strong> Exibe elementos visuais leves e motivacionais:
    <ul>
      <li><strong>Coroa dourada (Top 1):</strong> Destaque sobre o avatar do técnico com maior volume de resoluções no período;</li>
      <li><strong>Foguetinho &amp; Estrelas:</strong> Indicador ao lado de <em>Tudo em dia</em> para quem mantém 100% dos chamados dentro do prazo;</li>
      <li><strong>Alerta visual de SLA estourado (Barco SOS + pulsar suave):</strong> Destaque imediato em cards com chamados vencidos.</li>
    </ul>
  </li>
  <li><strong>Gamificação OFF:</strong> Desativa todas as ilustrações e animações em 1 clique, deixando o painel em visual <strong>100% corporativo tradicional</strong> (ideal para reuniões gerenciais ou apresentações).</li>
</ul>
<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="${img2}" alt="Monitor dos Técnicos em modo Cards com Gamificação OFF (visual corporativo limpo)" width="840"></p>
<hr>
<h3 style="color: #007a52;">4. Visão Tabela e Filtro de Período (Hoje / Esta Semana / Este Mês)</h3>
<p>Clique no botão <strong><code>Tabela</code></strong> (ou <strong><code>Cards</code></strong> para voltar) no cabeçalho para alternar para o formato tabular compacto, ideal para comparar rapidamente toda a equipe lado a lado:</p>
<ul>
  <li>Utilize o seletor <strong><code>Período</code></strong> (<em>Hoje</em>, <em>Esta Semana</em> ou <em>Este Mês</em>) para acompanhar desde a operação do dia até o consolidado mensal de entregas (<code>Resolvidos</code>, <code>% Cumprimento de SLA</code> e <code>Tempo Médio</code>);</li>
  <li>Linhas com SLA vencido recebem destaque em fundo vermelho claro e mantêm a badge clicável (<strong><code>X vencidos 🔍</code></strong>) para consulta imediata dos chamados atrasados.</li>
</ul>
<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="${img3}" alt="Monitor dos Técnicos em modo Tabela no período Este Mês" width="840"></p>
<hr>
<h3 style="color: #007a52;">5. Modo TV (Tela Cheia), Tema Escuro e Auto-Atualização</h3>
<p>Os controles no canto superior direito foram desenhados para operação contínua em televisores do setor:</p>
<ul>
  <li><strong><code>Modo TV</code>:</strong> Oculta automaticamente os menus e barras laterais do GLPI, ativando tela cheia limpa com tipografia otimizada para leitura à distância (3 a 5 metros). Pressione <code>ESC</code> ou clique novamente em <em>Sair do Modo TV</em> para retornar;</li>
  <li><strong>Tema Claro / Escuro (<code>☾</code> / <code>☀</code>):</strong> Alterna instantaneamente para o <strong>Dark Mode</strong>, reduzindo cansaço visual em TVs ligadas o dia todo e realçando alertas vermelhos/verdes;</li>
  <li><strong>Auto-Refresh (<code>Atualiza em XXs</code> + <code>⏸</code> + <code>↻</code>):</strong> Atualiza os números automaticamente em segundo plano sem piscar a tela; você pode <strong>pausar</strong> o contador enquanto analisa um indicador ou clicar em <strong>atualizar agora</strong>.</li>
</ul>
<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="${img4}" alt="Monitor dos Técnicos em Modo TV com Tema Escuro ativado" width="840"></p>
<hr>
<h3 style="color: #007a52;">6. Configurações do Painel (Administradores / Supervisores)</h3>
<p>Usuários com permissão <strong>Configurar</strong> visualizam o ícone de engrenagem (<strong><code>⚙</code></strong>) no canto superior direito, onde podem ajustar o comportamento do monitor:</p>
<ul>
  <li><strong>Intervalo de Atualização da TV (segundos):</strong> Frequência de busca automática de dados (padrão 30s; ajustável conforme a necessidade, ex.: <code>120s</code>);</li>
  <li><strong>Alerta de Atenção de SLA (minutos):</strong> Tempo restante a partir do qual o chamado entra em estado <em>Atenção</em> (Amarelo — ex.: <code>120 min</code>);</li>
  <li><strong>Alerta Crítico de SLA (minutos):</strong> Tempo restante a partir do qual o chamado entra em estado <em>Crítico</em> (Laranja/Vermelho — ex.: <code>60 min</code>);</li>
  <li><strong>Tema Escuro no Modo TV:</strong> Ativa automaticamente o Dark Mode ao entrar em Modo TV / Tela Cheia;</li>
  <li><strong>Card de Chamados Não Atribuídos:</strong> Exibe/oculta o destaque no topo para chamados da fila geral sem técnico;</li>
  <li><strong>Pausar SLA em Chamados Pendentes:</strong> Quando ativado, chamados com status <em>Pendente</em> (aguardando retorno do cliente/terceiro) não são contabilizados como SLA vencido;</li>
  <li><strong>Usuários Desconsiderados no Painel:</strong> Permite selecionar (segurando <code>Ctrl</code>) contas de serviço, robôs ou dashboards — como <strong><code>Agente de TI (@TI-agent)</code></strong> — para que não apareçam nos cards e tabelas do monitor.</li>
</ul>
<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="${img5}" alt="Tela de Configurações do Monitor dos Técnicos" width="840"></p>
<hr>
<h3 style="color: #007a52;">7. Permissões de Acesso e Visibilidade por Grupo</h3>
<ul>
  <li><strong>Filtro Automático de Grupos:</strong> Cada colaborador visualiza automaticamente apenas os técnicos vinculados ao(s) seu(s) grupo(s) no GLPI (perfis <em>Super-Admin</em> podem alternar entre todos os grupos);</li>
  <li><strong>Liberação de Acesso:</strong> Caso o menu <code>Aplicações Unimed &gt; Monitor dos Técnicos</code> não apareça para um colaborador ou gestor, a T.I. pode habilitar os direitos <strong>Visualizar</strong> e/ou <strong>Configurar</strong> em <em>Administração &gt; Perfis &gt; aba Monitor dos Técnicos</em>.</li>
</ul>
<hr>
<h3>8. Referências</h3>
<ul>
  <li><strong>Plugin Instalado:</strong> <code>tecmonitor</code> — <em>Monitor dos Técnicos</em> (v1.0.4)</li>
  <li><strong>Categoria na Base de Conhecimento:</strong> <code>GLPI</code> (ID 21)</li>
  <li><strong>Artigo Relacionado:</strong> KB #108 (<em>GLPI — Como Usar o Painel "Filtros por Formulário"</em>)</li>
</ul>`;

    const payload = {
      input: {
        name: 'GLPI - Manual de Uso do Painel "Monitor dos Técnicos" (Gestão à Vista e Modo TV)',
        description:
          '<p>Manual ilustrado passo a passo explicando como utilizar o painel <strong>Monitor dos Técnicos</strong> (<code>Aplicações Unimed &gt; Monitor dos Técnicos</code> — plugin <code>tecmonitor</code> v1.0.4): leitura de KPIs e WIP, alertas clicáveis de SLA, Gamificação ON/OFF, visão Tabela/Cards, Modo TV com Tema Escuro e tela de Configurações.</p>',
        answer: answerHtml,
        is_faq: 1,
        show_in_service_catalog: 1,
        entities_id: 0,
        is_recursive: 1,
      },
    };

    const res = await fetch(client.baseUrl + "/KnowbaseItem", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    console.log("POST /KnowbaseItem status:", res.status);
    const data = await res.json();
    console.log("Result:", data);

    if (data.id) {
      console.log(`✅ Base de Conhecimento criada com sucesso no GLPI com ID #${data.id}!`);

      // Vincular à categoria GLPI (ID 21)
      const resCat = await fetch(client.baseUrl + "/KnowbaseItem_KnowbaseItemCategory", {
        method: "POST",
        headers,
        body: JSON.stringify({
          input: {
            knowbaseitems_id: data.id,
            knowbaseitemcategories_id: 21,
          },
        }),
      });
      console.log("Link to Category GLPI (21):", resCat.status, await resCat.json());
    }
  } catch (err) {
    console.error("Error creating KB:", err);
    process.exitCode = 1;
  } finally {
    await client._killSession(sessionToken);
  }
}

createKb();
