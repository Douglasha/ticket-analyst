import fs from "fs";
import path from "path";
import { loadSettings } from "../src/config.js";
import { GLPIClient } from "../src/glpiClient.js";

function loadDataUri(filePath, mime = "image/png") {
  const buf = fs.readFileSync(filePath);
  return `data:${mime};base64,${buf.toString("base64")}`;
}

async function createKb() {
  const settings = loadSettings();
  const client = new GLPIClient(settings);
  const sessionToken = await client._initSession();
  const headers = client._authHeaders(sessionToken);
  headers["Content-Type"] = "application/json";

  // Garantir perfil Super-Admin para vincular categoria e chamado de qualquer setor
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
  const img1 = loadDataUri(path.join(artDir, "smartfilters_tela_1.png"), "image/png");
  const img2 = loadDataUri(path.join(artDir, "smartfilters_tela_2_v120.jpg"), "image/jpeg");
  const img3 = loadDataUri(path.join(artDir, "smartfilters_tela_3.png"), "image/png");

  try {
    const answerHtml = `<h2 style="color: #123b31;">GLPI — Como Usar o Painel "Filtros por Formulário" (Organização Visual de Chamados por Classe)</h2>
<p><strong>Identificador Técnico:</strong> KB-GLPI-SMARTFILTERS-01 / Chamado #45365<br>
<strong>Ferramenta / Plugin:</strong> <strong>Filtros por Formulário</strong> (<code>smartfilters</code> v1.2.0 — desenvolvido pela T.I. da Unimed Sudoeste de Minas)<br>
<strong>Público-Alvo:</strong> Todos os setores que atendem chamados no GLPI (Faturamento, Financeiro, Contabilidade, Auditoria, Regulação, RH, Compras, T.I., entre outros)<br>
<strong>Onde Acessar:</strong> Menu lateral esquerdo do GLPI → <strong><code>Aplicações Unimed &gt; Filtros por Formulário</code></strong></p>
<hr>
<h3 style="color: #007a52;">1. Para que serve o "Filtros por Formulário"?</h3>
<p>O painel <strong>Filtros por Formulário</strong> foi criado para facilitar a organização visual e o acompanhamento diário das demandas do seu setor. Em vez de exibir todos os chamados misturados em uma única lista, a ferramenta <strong>agrupa automaticamente os chamados do(s) seu(s) grupo(s) em cards separados por tipo de formulário/assunto</strong> (por exemplo: <em>Valor de Coparticipação</em>, <em>Nota Avulsa</em>, <em>Compra de Serviço</em>, <em>Auditoria Médica</em>, <em>Cancelamento de Título</em>, <em>Desenvolvimento e Qualidade</em>, <em>Suporte Técnico</em>, etc.), exibindo a quantidade exata em cada grupo sem necessidade de classificação manual.</p>
<p>Cada colaborador visualiza automaticamente apenas os chamados atribuídos ao(s) seu(s) grupo(s) técnico(s). Caso você participe de mais de um grupo no GLPI, um seletor no topo permite alternar facilmente entre eles.</p>
<hr>
<h3 style="color: #007a52;">2. Como Acessar e Conhecer o Modo "Cards Home" (Padrão)</h3>
<ol>
  <li>No menu lateral esquerdo do GLPI, clique em <strong>Aplicações Unimed</strong>;</li>
  <li>Clique em <strong>Filtros por Formulário</strong>;</li>
  <li>A tela abrirá no modo <strong>Cards Home</strong> (semelhante à visão inicial do GLPI, porém com os chamados separados em blocos por formulário).</li>
</ol>
<p>Em cada card você visualiza:</p>
<ul>
  <li><strong>Cabeçalho com o nome do formulário e volume total</strong> (com alerta vermelho quando houver chamados com SLA vencida);</li>
  <li><strong>Subcontadores rápidos:</strong> quantos estão <em>em atendimento</em>, <em>pendentes</em> e <em>sem técnico</em>;</li>
  <li><strong>Lista de chamados:</strong> cor da prioridade + <strong>#ID</strong>, tempo de abertura, <strong>Requerente</strong>, <strong>Situação / Técnico</strong>, <strong>Descrição clicável</strong> (com contagem de acompanhamentos e tarefas) e <strong>indicador de SLA</strong> (verde = no prazo, laranja = atenção, vermelho = vencido, cinza = pausada).</li>
</ul>
<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="${img1}" alt="Menu Aplicações Unimed > Filtros por Formulário no modo Cards Home" width="820"></p>
<hr>
<h3 style="color: #007a52;">3. Alternando para o Modo "Catálogo" e Expandindo os Chamados</h3>
<p>Para setores que lidam com muitos tipos de formulários ao mesmo tempo, clique no botão <strong>Catálogo</strong> no canto superior direito da tela:</p>
<ul>
  <li>Os formulários passam a ser exibidos em uma <strong>grade compacta de cards resumidos</strong>, destacando em vermelho os cards que possuem chamados com SLA vencida e exibindo badges coloridos (<code>atend.</code>, <code>pend.</code>, <code>s/ téc.</code>, <code>venc.</code>).</li>
</ul>
<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="${img2}" alt="Modo Catálogo v1.2.0 exibindo o card dedicado Chamados Observados (destaque roxo) e o alternador Formulário | Categoria" width="820"></p>
<p><strong>Para expandir todos os chamados de um card:</strong> clique sobre o card desejado (ou em <strong>Abrir &gt;</strong> / <strong>Ver todos</strong>). Uma janela ampliada será aberta contendo:</p>
<ul>
  <li>Todos os chamados daquele formulário com <strong>ID, Requerente, Descrição/Título, Status, Técnico, Abertura e SLA</strong>;</li>
  <li>Uma barra de pesquisa exclusiva (<strong>"Filtrar nesta lista..."</strong>) para localizar rapidamente qualquer chamado dentro daquele grupo;</li>
  <li>Clique no <strong>#ID</strong>, no <strong>Título</strong> ou no botão <strong>Abrir</strong> para abrir o chamado completo em uma nova aba do navegador.</li>
</ul>
<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="${img3}" alt="Modal ampliado com a lista completa de chamados de um formulário e filtro interno" width="820"></p>
<hr>
<h3 style="color: #007a52;">4. Abas de Visão, Indicadores (KPIs) e Card "Chamados Observados"</h3>
<h4>4.1. Abas Superiores (Filtros de Fila em 1 Clique)</h4>
<ul>
  <li><strong>Todos em aberto:</strong> Exibe Novos, Em atendimento, Planejados e Pendentes;</li>
  <li><strong>A serem processados:</strong> Exibe apenas os chamados ativos (Novos, Em atendimento e Planejados);</li>
  <li><strong>Pendentes:</strong> Isola chamados aguardando retorno ou ação externa;</li>
  <li><strong>Sem técnico:</strong> Mostra rapidamente a fila de chamados que ainda não têm responsável atribuído;</li>
  <li><strong>Meus chamados:</strong> Filtra exclusivamente os chamados atribuídos ao seu usuário;</li>
  <li><strong>Resolvidos / Fechados:</strong> Consulta rápida aos chamados concluídos recentemente.</li>
</ul>
<h4>4.2. Card Dedicado "Chamados Observados"</h4>
<p>Quando o seu setor é incluído como <strong>Observador</strong> em chamados atribuídos a outra área, o painel exibe automaticamente um card destacado (com <strong>ícone de olho</strong> e destaque roxo) chamado <strong>Chamados Observados</strong>. Ele mostra inclusive qual grupo é o atual responsável pelo atendimento, sem misturar nem duplicar esses chamados com a fila principal do seu setor.</p>
<hr>
<h3 style="color: #007a52;">5. Barra de Busca, Ordenação e Controles Rápidos</h3>
<ul>
  <li><strong>Pesquisa Instantânea:</strong> No campo <em>"Pesquisar formulário, #ID, título, requerente ou técnico..."</em>, digite qualquer termo para filtrar todos os cards em tempo real, sem recarregar a página;</li>
  <li><strong>Filtro de Categoria &amp; Ordenação:</strong> Filtre por categoria do catálogo de serviços e ordene os cards por <strong>Maior volume</strong>, <strong>SLA mais urgente</strong> ou ordem alfabética (<strong>A–Z</strong>);</li>
  <li><strong>Chave <code>Incluir "Geral"</code>:</strong> Ative ou desative a exibição do card <em>Sem Formulário (Geral)</em>, que agrupa chamados abertos diretamente no GLPI, por e-mail ou telefone sem vínculo a formulário;</li>
  <li><strong>Auto-Atualização e Modo Escuro:</strong> No canto superior direito, o painel mostra o contador regressivo de atualização automática, com botões para <strong>Pausar (<code>⏸</code>)</strong>, <strong>Atualizar agora (<code>↻</code>)</strong> e alternar entre <strong>Tema Claro / Escuro (<code>☾</code>)</strong>.</li>
</ul>
<hr>
<h3 style="color: #007a52;">6. Recursos Avançados (Conforme Permissão do Perfil)</h3>
<ul>
  <li><strong>Alternador <code>Formulário | Categoria</code> (Modo Híbrido):</strong> Setores configurados para trabalhar por árvore de categorias ITIL (como a <strong>T.I.</strong> — <code>BD</code>, <code>DV</code>, <code>IR</code>, <code>SI</code>, <code>ST</code>, <code>TR</code>) podem alternar rapidamente entre o agrupamento por <em>Formulário</em> e por <em>Categoria ITIL</em> no topo da tela;</li>
  <li><strong>Troca Rápida de Categoria (<code>⇄</code>):</strong> Perfis com a permissão <em>Trocar categoria (⇄)</em> habilitada podem reclassificar a categoria de um chamado diretamente pela linha do card ou pelo modal, movendo o chamado de card imediatamente e registrando a alteração no histórico oficial do GLPI.</li>
</ul>
<hr>
<h3 style="color: #007a52;">7. Não Visualiza o Menu? (Permissões de Acesso)</h3>
<p>Caso o item <strong><code>Aplicações Unimed &gt; Filtros por Formulário</code></strong> não apareça no seu menu lateral do GLPI, abra um chamado para a T.I. na categoria <code>T.I &gt; ST &gt; Acesso e Permissões</code> solicitando a liberação da permissão <strong>Visualizar</strong> na aba <em>Filtros por Formulário</em> do seu perfil em <em>Administração &gt; Perfis</em>.</p>
<hr>
<h3>8. Referências e Rastreabilidade</h3>
<ul>
  <li><strong>Chamado de Origem no GLPI:</strong> Chamado #45365 (Frederico Roosevelt — Faturamento)</li>
  <li><strong>Plugin Instalado:</strong> <code>smartfilters</code> — <em>Filtros por Formulário</em> (v1.2.0 — Douglas Amaral &amp; Gemini)</li>
  <li><strong>Categoria na Base de Conhecimento:</strong> <code>GLPI</code> (ID 21)</li>
</ul>`;

    const payload = {
      input: {
        name: 'GLPI - Como Usar o Painel "Filtros por Formulário" (Organização Visual de Chamados por Classe)',
        description:
          '<p>Guia ilustrado passo a passo ensinando os colaboradores a utilizarem o novo painel <strong>Filtros por Formulário</strong> (<code>Aplicações Unimed &gt; Filtros por Formulário</code> — plugin <code>smartfilters</code>) para visualizar chamados agrupados por formulário, alternar entre <em>Cards Home</em> e <em>Catálogo</em>, acompanhar <em>Chamados Observados</em> e usar filtros instantâneos.</p>',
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

      // Vincular ao chamado #45365
      const resLink = await fetch(client.baseUrl + "/KnowbaseItem_Item", {
        method: "POST",
        headers,
        body: JSON.stringify({
          input: {
            knowbaseitems_id: data.id,
            itemtype: "Ticket",
            items_id: 45365,
          },
        }),
      });
      console.log("Link to Ticket #45365:", resLink.status, await resLink.json());
    }
  } catch (err) {
    console.error("Error creating KB:", err);
    process.exitCode = 1;
  } finally {
    await client._killSession(sessionToken);
  }
}

createKb();
