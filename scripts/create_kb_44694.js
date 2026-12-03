import { loadSettings } from "../src/config.js";
import { GLPIClient } from "../src/glpiClient.js";

async function ensureAutentiqueCategory(client, headers) {
  const catRes = await fetch(client.baseUrl + "/KnowbaseItemCategory?range=0-200", { headers });
  if (catRes.ok) {
    const cats = await catRes.json();
    if (Array.isArray(cats)) {
      const existing = cats.find((c) => /autentique/i.test(c.completename || c.name || ""));
      if (existing) {
        console.log(`Categoria existente encontrada: ID ${existing.id} (${existing.completename || existing.name})`);
        return existing.id;
      }
    }
  }

  // Criar subcategoria "Autentique" dentro de "Apps Externos" (ID 10), seguindo o padrão de "Apps Externos > DocuSign" (ID 36)
  const createRes = await fetch(client.baseUrl + "/KnowbaseItemCategory", {
    method: "POST",
    headers,
    body: JSON.stringify({
      input: {
        name: "Autentique",
        knowbaseitemcategories_id: 10,
        entities_id: 0,
        is_recursive: 1,
        comment: "Guias e procedimentos operacionais da plataforma de assinatura digital Autentique.",
      },
    }),
  });

  if (createRes.ok) {
    const created = await createRes.json();
    if (created.id) {
      console.log(`✅ Subcategoria 'Apps Externos > Autentique' criada com ID #${created.id}`);
      return created.id;
    }
  }

  console.warn("Não foi possível criar subcategoria Autentique; utilizando categoria pai 'Apps Externos' (ID 10).");
  return 10;
}

async function createKb() {
  const settings = loadSettings();
  const client = new GLPIClient(settings);
  const sessionToken = await client._initSession();
  const headers = client._authHeaders(sessionToken);
  headers["Content-Type"] = "application/json";

  try {
    // 1. Extrair as 6 imagens oficiais em base64 da solução original do chamado #44694
    const solRes = await fetch(client.baseUrl + "/Ticket/44694/ITILSolution", { headers });
    const solutions = solRes.ok ? await solRes.json() : [];
    const rawHtml = Array.isArray(solutions) && solutions[0] ? solutions[0].content : "";
    const imgMatches = [...rawHtml.matchAll(/<img[^>]+src="(data:image\/[^"]+)"[^>]*>/gi)];
    const imgs = imgMatches.map((m) => m[1]);
    console.log(`Imagens extraídas da solução original do chamado #44694: ${imgs.length}`);

    if (imgs.length < 6) {
      throw new Error(`Esperado 6 imagens na solução do chamado #44694, encontrado apenas ${imgs.length}.`);
    }

    // 2. Garantir categoria Apps Externos > Autentique
    const categoryId = await ensureAutentiqueCategory(client, headers);

    // 3. Montar HTML institucional completo para a Base de Conhecimento do GLPI
    const answerHtml = `<h2 style="color: #123b31;">Como Criar e Editar Modelos Dinâmicos de Documentos no Autentique</h2>
<p><strong>Identificador Técnico:</strong> KB-AUTENTIQUE-MODELOS-01 / Chamado #44694<br>
<strong>Sistema:</strong> Autentique — Plataforma de Assinatura Digital (<a href="https://painel.autentique.com.br/documentos/novo" target="_blank" rel="noopener">painel.autentique.com.br</a>)<br>
<strong>Público-Alvo:</strong> Setores da Unimed Sudoeste de Minas / Hospital Unimed (ex.: Laboratório Unimed, Recepção Hospitalar, Faturamento, RH, Jurídico)<br>
<strong>Finalidade:</strong> Transformar arquivos aprovados do Microsoft Word (como Termos de Consentimento Livre e Esclarecido — TCLE, contratos e formulários) em <strong>Modelos Dinâmicos reutilizáveis</strong> para envio e assinatura eletrônica.</p>
<hr>
<h3 style="color: #007a52;">1. Acesse a área da sua organização e inicie um novo documento</h3>
<ol>
  <li>Acesse o painel do Autentique (<a href="https://painel.autentique.com.br" target="_blank" rel="noopener">painel.autentique.com.br</a>) com seu usuário corporativo;</li>
  <li>No menu lateral esquerdo da tela <strong>Documentos</strong>, localize a seção <strong>Organização</strong> e selecione o grupo do seu setor (no exemplo ilustrativo abaixo: <strong>Laboratório Unimed</strong>);</li>
  <li>Clique no botão azul <strong>Novo documento</strong> no topo do menu lateral.</li>
</ol>
<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="${imgs[0]}" alt="Menu Documentos com Organização (Laboratório Unimed) e botão Novo documento destacados" width="270"></p>
<hr>
<h3 style="color: #007a52;">2. Abra o editor de Modelos de documento</h3>
<ol>
  <li>Na tela de criação de documento (<code>/documentos/novo</code>), clique na aba superior <strong>Modelos de documento</strong>;</li>
  <li>Em seguida, clique no botão <strong>Novo modelo</strong> (<em>Beta</em>) para abrir o editor de modelos dinâmicos.</li>
</ol>
<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="${imgs[1]}" alt="Aba Modelos de documento e botão Novo modelo destacados" width="575"></p>
<hr>
<h3 style="color: #007a52;">3. Selecione e copie o texto aprovado no Microsoft Word</h3>
<ol>
  <li>Abra no Microsoft Word a versão oficial e aprovada do documento (ex.: TCLE de exames laboratoriais);</li>
  <li>Selecione todo o trecho que deve compor o modelo, do título até a última linha;</li>
  <li>Pressione <strong>Ctrl + C</strong> ou clique no botão <strong>Copiar</strong> na faixa de opções do Word.</li>
</ol>
<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="${imgs[2]}" alt="Texto selecionado no Word e botão Copiar destacado" width="620"></p>
<hr>
<h3 style="color: #007a52;">4. Cole o conteúdo e revise a formatação no Autentique</h3>
<ol>
  <li>Clique na área central do editor de <strong>Modelos dinâmicos</strong> no Autentique e pressione <strong>Ctrl + V</strong>;</li>
  <li>Revise com atenção o título, parágrafos, listas com marcadores e espaçamentos;</li>
  <li><strong>Atenção à formatação:</strong> Caso o cabeçalho, o logotipo institucional ou alguma tabela percam o alinhamento ao colar do Word, utilize a barra superior do editor (<em>Editar, Inserir, Visualizar, Formatar</em>, imagens e tabelas) para ajustar o layout.</li>
</ol>
<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="${imgs[3]}" alt="Área de edição de Modelos dinâmicos e barra de formatação" width="620"></p>
<hr>
<h3 style="color: #007a52;">5. Insira e configure os campos dinâmicos</h3>
<ol>
  <li>No painel lateral esquerdo, na seção <strong>Campos de texto</strong>, arraste um campo pronto (como <strong>Nome completo</strong>, <strong>CPF</strong>, <strong>Data de nascimento</strong>, <strong>Endereço</strong>, etc.) até o ponto exato do texto onde o dado deverá aparecer;</li>
  <li>Caso precise de um campo personalizado que não conste na lista padrão, clique em <strong><code>{} Criar campo</code></strong> e posicione o novo campo no documento;</li>
</ol>
<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="${imgs[4]}" alt="Painel Campos de texto com Nome completo, Criar campo e Salvar destacados" width="338"></p>
<ol start="3">
  <li>Clique sobre o campo inserido no texto para abrir o painel <strong>Opções do campo</strong> e configure:
    <ul>
      <li><strong>Preenchido por:</strong> Defina se o campo será preenchido pelo <strong>Criador do documento</strong> (antes do envio para assinatura) ou pelo <strong>Signatário</strong> (no momento de assinar);</li>
      <li><strong>Nome do campo:</strong> Identificador claro da informação (ex.: <code>Nome do Paciente</code>, <code>HIV</code>, <code>Data do Exame</code>);</li>
      <li><strong>Tipo de campo:</strong> Escolha o formato adequado (ex.: <em>Campo de texto curto</em>);</li>
      <li><strong>Validação personalizada / Texto de ajuda:</strong> Opcionais, úteis para orientar ou restringir o formato preenchido;</li>
      <li><strong>Obrigatório:</strong> Ative a chave sempre que o preenchimento do campo for indispensável antes da assinatura.</li>
    </ul>
  </li>
</ol>
<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="${imgs[5]}" alt="Painel Opções do campo com Preenchido por, Nome do campo, Tipo de campo e Obrigatório destacados" width="351"></p>
<hr>
<h3 style="color: #007a52;">6. Revise e salve o modelo</h3>
<ol>
  <li>Faça uma revisão completa do texto, do cabeçalho/logo e da posição de cada campo inserido (você pode alternar a visualização entre desktop e celular nos ícones do canto superior direito do editor);</li>
  <li>Clique no botão azul <strong>Salvar</strong>, no canto superior esquerdo da tela;</li>
  <li>Volte à tela de criação de documentos e confirme que o novo modelo aparece listado na aba <strong>Modelos de documento</strong>, pronto para uso recorrente pela equipe.</li>
</ol>
<hr>
<h3>7. Dicas e Boas Práticas</h3>
<ul>
  <li><strong>Autonomia dos Setores:</strong> Os setores com acesso à sua organização no Autentique podem criar, editar e manter seus próprios modelos (como novos TCLEs) diretamente pela interface web, sem necessidade de intervenção técnica da T.I. a cada novo termo;</li>
  <li><strong>Organização Correta:</strong> Antes de clicar em <em>Novo documento</em>, sempre verifique se o grupo correto da sua área está selecionado em <strong>Organização</strong>, garantindo que toda a equipe visualize e compartilhe o modelo salvo;</li>
  <li><strong>Dúvidas ou Permissões:</strong> Caso um colaborador não visualize a aba <em>Modelos de documento</em> ou a organização do seu setor, abra um chamado na categoria <code>T.I &gt; ST &gt; Acesso e Permissões</code> informando o e-mail cadastrado no Autentique.</li>
</ul>
<hr>
<h3>8. Referências e Rastreabilidade</h3>
<ul>
  <li><strong>Chamado de Origem no GLPI:</strong> Chamado #44694 (Rosy Ellen Freire Viana — Laboratório Unimed)</li>
  <li><strong>Responsável Técnico pela Documentação Original:</strong> Luiz Fernando Moura Piantino (<code>lpiantino</code>)</li>
  <li><strong>URL de Acesso Direto:</strong> <a href="https://painel.autentique.com.br/documentos/novo" target="_blank" rel="noopener">https://painel.autentique.com.br/documentos/novo</a></li>
</ul>`;

    const payload = {
      input: {
        name: "Autentique - Como Criar e Editar Modelos Dinâmicos de Documentos (TCLE, Termos e Contratos)",
        description:
          "<p>Guia visual passo a passo para transformar documentos aprovados do Microsoft Word (como TCLEs, termos e contratos) em <strong>Modelos Dinâmicos reutilizáveis</strong> na plataforma de assinatura digital <strong>Autentique</strong>, com configuração de campos personalizados, responsável pelo preenchimento e obrigatoriedade.</p>",
        answer: answerHtml,
        knowbaseitemcategories_id: categoryId,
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
      console.log(`✅ Base de Conhecimento criada com sucesso no GLPI com ID #${data.id} (Categoria ID ${categoryId})!`);

      const linkPayload = {
        input: {
          knowbaseitems_id: data.id,
          itemtype: "Ticket",
          items_id: 44694,
        },
      };
      const resLink = await fetch(client.baseUrl + "/KnowbaseItem_Item", {
        method: "POST",
        headers,
        body: JSON.stringify(linkPayload),
      });
      console.log("Link to Ticket #44694 status:", resLink.status, await resLink.json());
    }
  } catch (err) {
    console.error("Error creating KB:", err);
    process.exitCode = 1;
  } finally {
    await client._killSession(sessionToken);
  }
}

createKb();
