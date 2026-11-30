import { loadSettings } from "../src/config.js";
import { GLPIClient } from "../src/glpiClient.js";

async function createKb() {
  const settings = loadSettings();
  const client = new GLPIClient(settings);
  const sessionToken = await client._initSession();
  const headers = client._authHeaders(sessionToken);
  headers["Content-Type"] = "application/json";

  const answerHtml = `<h2>Rotina para Alteração de Contrato de Beneficiário em Guia via Banco de Dados (IDE Engine - HRP Unimed)</h2>
<p><strong>Identificador Técnico:</strong> KB-HRP-SGUIA-01 / Chamado #44827<br>
<strong>Sistema:</strong> ERP HRP Unimed (Módulo de Faturamento e Processamento de Guias / Engine 82.0.19)<br>
<strong>Setor Solicitante:</strong> Faturamento / Contas Médicas<br>
<strong>Tabela Envolvida:</strong> <code>sguia</code> (Campo: <code>CONTRATODEBENEFICIARIO</code>)<br>
<strong>Ferramenta Utilizada:</strong> IDE Engine (Console SQL <code>iDBC s[Q]</code> / <code>Executing iDBCSql</code>)</p>
<hr>
<h3>1. Cenário e Justificativa Operacional</h3>
<p>Em rotinas de faturamento e auditoria de contas de intercâmbio no <strong>HRP Unimed</strong>, uma guia de prestador pode ser gerada ou vinculada inicialmente a uma operadora/contrato incorreto (por exemplo, <em>9972 - FED DO EST DO RIO DE JANEIRO / Unimed FERJ</em>) quando o atendimento efetivo pertence a outra cooperativa de destino (por exemplo, <em>9517 - Unimed do Brasil Confederação Nacional das Cooperativas Médicas</em>).</p>
<p>Quando a interface web do sistema bloqueia a alteração do contrato de beneficiário na guia ou o prazo de fechamento da competência exige correção imediata para transmissão, a equipe de Banco de Dados de T.I. realiza a retificação pontual do campo <code>CONTRATODEBENEFICIARIO</code> diretamente na tabela <code>sguia</code> utilizando o console SQL da <strong>IDE Engine do HRP Unimed</strong>.</p>
<hr>
<h3>2. Identificação da Guia e Parâmetros de Substituição</h3>
<ul>
  <li><strong>Número da Guia do Prestador:</strong> Informado pelo Faturamento (exemplo do chamado #44827: <code>210929509</code>);</li>
  <li><strong>Contrato/Operadora Anterior:</strong> <code>9972 - FED DO EST DO RIO DE JANEIRO</code> (Unimed FERJ);</li>
  <li><strong>Novo Contrato Solicitado:</strong> <code>9517 - Unimed do Brasil Confederação Nacional das Cooperativas Médicas</code>;</li>
  <li><strong>Chave do Novo Contrato no Banco:</strong> <code>193568141</code> (correspondente ao código 9517 da Unimed do Brasil).</li>
</ul>
<hr>
<h3>3. Passo a Passo da Execução Técnica na IDE Engine</h3>
<ol>
  <li>Abrir a aplicação <strong>IDE Engine</strong> do HRP Unimed (ambiente <code>UNI256:80 - Engine 82.0.19</code>);</li>
  <li>Acessar a aba de consulta e execução SQL: <strong><code>iDBC s[Q]</code></strong>;</li>
  <li>Executar o comando de consulta (SELECT) para localizar o registro da guia, conferindo a chave primária, a versão de concorrência e o contrato atual:
    <pre style="background-color: #f4f6f8; border: 1px solid #dcdfe6; padding: 12px; border-radius: 4px; font-family: Consolas, monospace; font-size: 13px; color: #2c3e50;"><code>select chave, versao, classe, CONTRATODEBENEFICIARIO from sguia where NUMEROGUIAPRESTADOR in ('210929509');</code></pre>
  </li>
  <li><strong>Conferência do Retorno na Grid da IDE:</strong>
    <ul>
      <li><code>chave</code>: Chave identificadora única da guia no banco de dados;</li>
      <li><code>versao</code>: Versão de concorrência / lock otimista do registro (ex.: <code>81.633.071</code>);</li>
      <li><code>classe</code>: Classe de beneficiário associada;</li>
      <li><code>CONTRATODEBENEFICIARIO</code>: Chave do contrato atual a ser substituída.</li>
    </ul>
  </li>
  <li><strong>Atualização do Contrato de Beneficiário:</strong>
    <ul>
      <li>Na grid de dados da ferramenta <code>iDBC s[Q]</code>, alterar o valor da coluna <strong><code>CONTRATODEBENEFICIARIO</code></strong> informando a chave correta da Unimed do Brasil: <strong><code>193568141</code></strong>;</li>
      <li>Salvar a alteração no menu da IDE (ou executar o comando UPDATE com controle transacional e incremento de versão):
        <pre style="background-color: #f4f6f8; border: 1px solid #dcdfe6; padding: 12px; border-radius: 4px; font-family: Consolas, monospace; font-size: 13px; color: #2c3e50;"><code>-- Comando SQL equivalente:
update sguia 
set CONTRATODEBENEFICIARIO = '193568141', versao = versao + 1 
where NUMEROGUIAPRESTADOR in ('210929509');
commit;</code></pre>
      </li>
    </ul>
  </li>
</ol>
<hr>
<h3>4. Trilha de Auditoria (Tabela Ilog)</h3>
<p>A alteração realizada via IDE Engine é devidamente registrada na trilha de auditoria e conformidade do HRP Unimed:</p>
<table style="width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 13px;" border="1">
  <thead>
    <tr style="background-color: #f2f4f7;">
      <th style="padding: 8px; text-align: left;">Data / Hora</th>
      <th style="padding: 8px; text-align: left;">Usuário</th>
      <th style="padding: 8px; text-align: left;">Operação</th>
      <th style="padding: 8px; text-align: left;">Valor Anterior</th>
      <th style="padding: 8px; text-align: left;">Novo Valor</th>
      <th style="padding: 8px; text-align: left;">Versão</th>
      <th style="padding: 8px; text-align: left;">Referência</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="padding: 8px;">30/11/2026 10:00:17</td>
      <td style="padding: 8px;"><strong>damaral</strong></td>
      <td style="padding: 8px;">Registro alterado</td>
      <td style="padding: 8px;"><code>9972 - FED DO EST DO RIO DE JANEIRO</code></td>
      <td style="padding: 8px;"><code>9517 - Unimed do Brasil Confederação Nacional das Cooperativas Médicas</code></td>
      <td style="padding: 8px;">81.633.071</td>
      <td style="padding: 8px;">Executing iDBCSql</td>
    </tr>
  </tbody>
</table>
<hr>
<h3>5. Validação e Conclusão do Atendimento</h3>
<ol>
  <li>Acessar o sistema <strong>HRP Unimed</strong> no módulo de pesquisa e processamento de guias;</li>
  <li>Localizar a guia pelo número do prestador (<code>210929509</code>) e certificar-se de que o campo <strong>Contrato</strong> agora exibe <strong><code>9517 - Unimed do Brasil</code></strong>;</li>
  <li>Notificar a solicitante do Faturamento no chamado do GLPI confirmando a alteração para viabilizar a transmissão da fatura dentro da competência.</li>
</ol>
<hr>
<h3>6. Referências e Rastreabilidade</h3>
<ul>
  <li><strong>Chamado de Origem no GLPI:</strong> Chamado #44827 (Ana Paula Silva Braga — Faturamento / Obs.: Frederico Roosevelt)</li>
  <li><strong>Tabela de Banco de Dados:</strong> <code>sguia</code> (Campos: <code>chave</code>, <code>versao</code>, <code>classe</code>, <code>CONTRATODEBENEFICIARIO</code>, <code>NUMEROGUIAPRESTADOR</code>)</li>
  <li><strong>Chave Cadastrada:</strong> <code>193568141</code> (Unimed do Brasil — 9517)</li>
  <li><strong>Ferramenta:</strong> IDE Engine HRP Unimed (Console iDBC s[Q])</li>
</ul>`;

  const payload = {
    input: {
      name: "HRP - Alteração de Contrato de Beneficiário em Guia via Banco de Dados (IDE Engine - Tabela sguia)",
      description:
        "<p>Procedimento técnico realizado via <strong>IDE Engine</strong> na tabela <code>sguia</code> para alteração do campo <code>CONTRATODEBENEFICIARIO</code> (ex.: retificação de <em>9972 - Unimed FERJ</em> para <em>9517 - Unimed do Brasil</em>, chave <code>193568141</code>), garantindo a transmissão do faturamento de intercâmbio dentro da competência.</p>",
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

      // Link to ticket 44827 via KnowbaseItem_Item
      const linkPayload = {
        input: {
          knowbaseitems_id: data.id,
          itemtype: "Ticket",
          items_id: 44827,
        },
      };
      const resLink = await fetch(client.baseUrl + "/KnowbaseItem_Item", {
        method: "POST",
        headers,
        body: JSON.stringify(linkPayload),
      });
      console.log("Link to Ticket #44827 status:", resLink.status, await resLink.json());
    }
  } catch (err) {
    console.error("Error creating KB:", err);
  } finally {
    await client._killSession(sessionToken);
  }
}

createKb();
