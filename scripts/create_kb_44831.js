import { loadSettings } from "../src/config.js";
import { GLPIClient } from "../src/glpiClient.js";

async function createKb() {
  const settings = loadSettings();
  const client = new GLPIClient(settings);
  const sessionToken = await client._initSession();
  const headers = client._authHeaders(sessionToken);
  headers["Content-Type"] = "application/json";

  const answerHtml = `<h2>Rotina para Alteração de Corpo Clínico e Ordem em Contrato de Prestador via Banco de Dados (IDE Engine - HRP Unimed)</h2>
<p><strong>Identificador Técnico:</strong> KB-HRP-CONTRATO-01 / Chamado #44831<br>
<strong>Sistema:</strong> ERP HRP Unimed (Módulo de Cadastro de Prestadores de Serviço / Contratos / Engine 82.0.19)<br>
<strong>Setor Solicitante:</strong> Faturamento / Contas Médicas<br>
<strong>Tabela Envolvida:</strong> <code>contrato</code> (Campos: <code>scorpoclinico</code>, <code>ordem</code>, <code>chave</code>, <code>versao</code>)<br>
<strong>Ferramenta Utilizada:</strong> IDE Engine (Console SQL <code>iDBC s[Q]</code> / <code>Executing iDBCSql</code>)</p>
<hr>
<h3>1. Cenário e Justificativa Operacional</h3>
<p>No <strong>HRP Unimed</strong>, no cadastro de <strong>Prestadores de Serviço &gt; Cadastro &gt; Contratos</strong>, as regras contratuais e priorizações de prestadores (por exemplo, <em>16000035 - Salubela Serviços Médicos Especializados Ltda</em>) definem o direcionamento de cobranças, rateios e parametrizações de corpo clínico nas rotinas de faturamento e produção médica.</p>
<p>Quando ocorrem divergências na parametrização contratual (como ordem com prioridade residual <code>99</code> ou corpo clínico indevidamente parametrizado como <em>Aberto</em> em vez de <em>Fechado</em>) e as alterações precisam de retificação direta ou com efeito retroativo sem recriação do contrato, a equipe de Banco de Dados de T.I. realiza a retificação dos campos diretamente na tabela <code>contrato</code> através da <strong>IDE Engine do HRP Unimed</strong>.</p>
<hr>
<h3>2. Localização no Sistema e Parâmetros da Solicitação</h3>
<ul>
  <li><strong>Caminho no HRP Unimed:</strong> <code>Prestadores de Serviço &gt; Pesquisa Prestador &gt; Cadastro &gt; Contratos</code>;</li>
  <li><strong>Prestador Alvo:</strong> <code>16000035 - Salubela Serviços Medicos Especializados Ltda</code>;</li>
  <li><strong>Chave do Contrato no Banco:</strong> <code>194211223</code>;</li>
  <li><strong>Ajustes Solicitados:</strong>
    <ul>
      <li><strong>Ordem:</strong> Alterar de <code>99</code> para <code>10</code>;</li>
      <li><strong>Corpo Clínico (<code>scorpoclinico</code>):</strong> Alterar de <em>Aberto</em> (<code>"A"</code>) para <em>Fechado</em> (<code>"F"</code>).</li>
    </ul>
  </li>
</ul>
<hr>
<h3>3. Passo a Passo da Execução Técnica na IDE Engine</h3>
<ol>
  <li>Abrir a aplicação <strong>IDE Engine</strong> do HRP Unimed (ambiente <code>UNI256:80 - Engine 82.0.19</code>);</li>
  <li>Acessar a aba de consulta e execução SQL: <strong><code>iDBC s[Q]</code></strong>;</li>
  <li>Executar a query de consulta para carregar o registro do contrato pelo identificador da chave primária:
    <pre style="background-color: #f4f6f8; border: 1px solid #dcdfe6; padding: 12px; border-radius: 4px; font-family: Consolas, monospace; font-size: 13px; color: #2c3e50;"><code>select chave,versao,codigo,nome,scorpoclinico,inicio,ordem,fim from contrato where chave in ('194211223')</code></pre>
  </li>
  <li><strong>Conferência das Colunas na Grid de Dados:</strong>
    <ul>
      <li><code>chave</code>: <code>194211223</code> (identificador primário do registro de contrato);</li>
      <li><code>versao</code>: Versão de concorrência / lock otimista do registro;</li>
      <li><code>codigo</code> / <code>nome</code>: Identificação do contrato / modalidade;</li>
      <li><code>scorpoclinico</code>: Status do corpo clínico (<code>"A"</code> = Aberto / <code>"F"</code> = Fechado);</li>
      <li><code>ordem</code>: Prioridade do contrato na ordenação (<code>99</code> = menor prioridade, <code>10</code> = prioridade principal);</li>
      <li><code>inicio</code> / <code>fim</code>: Vigência do contrato.</li>
    </ul>
  </li>
  <li><strong>Aplicação das Alterações:</strong>
    <ul>
      <li>Na coluna <strong><code>scorpoclinico</code></strong>, substituir <code>"A"</code> por <strong><code>"F"</code></strong>;</li>
      <li>Na coluna <strong><code>ordem</code></strong>, substituir <code>99</code> por <strong><code>10</code></strong>;</li>
      <li>Salvar a grid na IDE (ou executar comando SQL com incremento de versão e commit):
        <pre style="background-color: #f4f6f8; border: 1px solid #dcdfe6; padding: 12px; border-radius: 4px; font-family: Consolas, monospace; font-size: 13px; color: #2c3e50;"><code>-- Comando SQL equivalente:
update contrato 
set scorpoclinico = 'F', ordem = 10, versao = versao + 1 
where chave in ('194211223');
commit;</code></pre>
      </li>
    </ul>
  </li>
</ol>
<hr>
<h3>4. Trilha de Auditoria e Conformidade (Tabela Ilog)</h3>
<p>As modificações executadas no console da IDE Engine geraram registros automáticos na tabela de auditoria <code>ILOG</code> do HRP Unimed:</p>
<table style="width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 13px;" border="1">
  <thead>
    <tr style="background-color: #f2f4f7;">
      <th style="padding: 8px; text-align: left;">Data / Hora</th>
      <th style="padding: 8px; text-align: left;">Usuário</th>
      <th style="padding: 8px; text-align: left;">Campo</th>
      <th style="padding: 8px; text-align: left;">Operação</th>
      <th style="padding: 8px; text-align: left;">Valor Anterior</th>
      <th style="padding: 8px; text-align: left;">Novo Valor</th>
      <th style="padding: 8px; text-align: left;">Versão</th>
      <th style="padding: 8px; text-align: left;">Referência</th>
      <th style="padding: 8px; text-align: left;">Tabela</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="padding: 8px;">30/11/2026 10:52:45</td>
      <td style="padding: 8px;"><strong>damaral</strong></td>
      <td style="padding: 8px;">Corpo Clínico</td>
      <td style="padding: 8px;">Registro alterado</td>
      <td style="padding: 8px;"><code>Aberto</code></td>
      <td style="padding: 8px;"><code>Fechado</code></td>
      <td style="padding: 8px;">81.636.205</td>
      <td style="padding: 8px;">Executing iDBCSql</td>
      <td style="padding: 8px;">ILOG</td>
    </tr>
    <tr>
      <td style="padding: 8px;">30/11/2026 10:49:39</td>
      <td style="padding: 8px;"><strong>damaral</strong></td>
      <td style="padding: 8px;">Ordem</td>
      <td style="padding: 8px;">Registro alterado</td>
      <td style="padding: 8px;"><code>99</code></td>
      <td style="padding: 8px;"><code>10</code></td>
      <td style="padding: 8px;">81.635.318</td>
      <td style="padding: 8px;">Executing iDBCSql</td>
      <td style="padding: 8px;">ILOG</td>
    </tr>
  </tbody>
</table>
<hr>
<h3>5. Validação no Sistema Web</h3>
<ol>
  <li>Acessar o <strong>HRP Unimed Web</strong>: <code>Prestadores de Serviço &gt; Pesquisa Prestador</code>;</li>
  <li>Filtrar pelo prestador <code>16000035 - Salubela Serviços Medicos Especializados Ltda</code>;</li>
  <li>Abrir a aba <strong>Contratos</strong> e verificar se a ordem do contrato está como <code>10</code> e o corpo clínico consta como <code>Fechado</code>;</li>
  <li>Concluir o chamado no GLPI confirmando o atendimento ao solicitante do Faturamento.</li>
</ol>
<hr>
<h3>6. Referências e Rastreabilidade</h3>
<ul>
  <li><strong>Chamado de Origem no GLPI:</strong> Chamado #44831 (Frederico Roosevelt — Faturamento)</li>
  <li><strong>Tabela de Banco de Dados:</strong> <code>contrato</code> (Campos: <code>chave</code>, <code>versao</code>, <code>codigo</code>, <code>nome</code>, <code>scorpoclinico</code>, <code>inicio</code>, <code>ordem</code>, <code>fim</code>)</li>
  <li><strong>Chave do Contrato:</strong> <code>194211223</code></li>
  <li><strong>Ferramenta:</strong> IDE Engine HRP Unimed (Console <code>iDBC s[Q]</code> / <code>Executing iDBCSql</code>)</li>
</ul>`;

  const payload = {
    input: {
      name: "HRP - Alteração de Corpo Clínico e Ordem em Contrato de Prestador via Banco de Dados (IDE Engine - Tabela contrato)",
      description:
        "<p>Procedimento técnico realizado via <strong>IDE Engine</strong> na tabela <code>contrato</code> para alteração dos campos <code>scorpoclinico</code> (de <em>Aberto</em> para <em>Fechado</em>) e <code>ordem</code> (de <code>99</code> para <code>10</code>) em contrato de prestador (chave <code>194211223</code> / Salubela Serviços Médicos), garantindo a correta priorização e parametrização de faturamento.</p>",
      answer: answerHtml,
      knowbaseitemcategories_id: 17,
      is_faq: 1,
      show_in_service_catalog: 1,
      entities_id: 0,
      is_recursive: 1,
    },
  };

  try {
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

      // Link to ticket 44831 via KnowbaseItem_Item
      const linkPayload = {
        input: {
          knowbaseitems_id: data.id,
          itemtype: "Ticket",
          items_id: 44831,
        },
      };
      const resLink = await fetch(client.baseUrl + "/KnowbaseItem_Item", {
        method: "POST",
        headers,
        body: JSON.stringify(linkPayload),
      });
      console.log("Link to Ticket #44831 status:", resLink.status, await resLink.json());
    }
  } catch (err) {
    console.error("Error creating KB:", err);
  } finally {
    await client._killSession(sessionToken);
  }
}

createKb();
