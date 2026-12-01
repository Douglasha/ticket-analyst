import { loadSettings } from "../src/config.js";
import { GLPIClient } from "../src/glpiClient.js";

async function createKb() {
  const settings = loadSettings();
  const client = new GLPIClient(settings);
  const sessionToken = await client._initSession();
  const headers = client._authHeaders(sessionToken);
  headers["Content-Type"] = "application/json";

  const answerHtml = `<h2>Rotina para Alteração de CBO do Prestador Executante em Guias de um Lote via Banco de Dados (IDE Engine - HRP Unimed)</h2>
<p><strong>Identificador Técnico:</strong> KB-HRP-SGUIA-SCBOS-01 / Chamado #44870<br>
<strong>Sistema:</strong> ERP HRP Unimed (Módulo de Processamento de Guias e Faturamento / Engine 82.0.19)<br>
<strong>Setor Solicitante:</strong> Núcleo Passos (Viviane Souza / Obs.: Gabriela Silva Reis)<br>
<strong>Tabela Envolvida:</strong> <code>sguia</code> (Campos: <code>chave</code>, <code>versao</code>, <code>scbos</code>, <code>numerolote</code>)<br>
<strong>Ferramenta Utilizada:</strong> IDE Engine (Console SQL <code>iDBC s[Q]</code> / <code>Executing iDBCSql</code>)</p>
<hr>
<h3>1. Cenário e Justificativa Operacional</h3>
<p>No processamento de guias e fechamento de lotes no <strong>HRP Unimed</strong>, pode ocorrer a necessidade de retificar ou preencher em massa o <strong>CBO (Classificação Brasileira de Ocupações)</strong> no campo do <strong>prestador executante</strong> de todas as guias pertencentes a um determinado lote (por exemplo, alteração de <code>2251.25 - Médico clínico</code> para <code>2251.70 - Médico generalista</code> no lote <code>211589943</code>).</p>
<p>Como a edição manual guia a guia pela interface web é inviável quando o lote possui múltiplas guias ou já se encontra em estágio avançado de processamento, a equipe de Banco de Dados de T.I. realiza a consulta filtrada e atualização do campo <code>scbos</code> diretamente na tabela <code>sguia</code> utilizando o console SQL da <strong>IDE Engine do HRP Unimed</strong>.</p>
<hr>
<h3>2. Parâmetros e Mapeamento de Chave CBO</h3>
<ul>
  <li><strong>Número do Lote:</strong> <code>211589943</code>;</li>
  <li><strong>CBO Anterior (Exemplo Registrado em Auditoria):</strong> <code>2251.25 - Médico clínico</code>;</li>
  <li><strong>Novo CBO Solicitado (Prestador Executante):</strong> <code>2251.70 - Médico generalista</code> (código <code>225170</code>);</li>
  <li><strong>Chave do CBO no Banco (<code>scbos</code>):</strong> <code>-1895913772</code> (correspondente a <em>2251.70 - Médico generalista</em>).</li>
</ul>
<hr>
<h3>3. Passo a Passo da Execução Técnica na IDE Engine</h3>
<ol>
  <li>Abrir a aplicação <strong>IDE Engine</strong> do HRP Unimed (ambiente <code>UNI256:80 - Engine 82.0.19</code>);</li>
  <li>Acessar a aba de consulta e execução SQL: <strong><code>iDBC s[Q]</code></strong>;</li>
  <li>Executar a query de consulta para trazer exclusivamente as guias do lote cujo campo <code>scbos</code> ainda está diferente da chave de destino (<code>-1895913772</code>):
    <pre style="background-color: #f4f6f8; border: 1px solid #dcdfe6; padding: 12px; border-radius: 4px; font-family: Consolas, monospace; font-size: 13px; color: #2c3e50;"><code>select chave,versao,scbos,numerolote from sguia where numerolote =('211589943') and scbos &lt;&gt; -1895913772</code></pre>
  </li>
  <li><strong>Conferência das Colunas na Grid de Dados:</strong>
    <ul>
      <li><code>chave</code>: Chave primária identificadora única da guia no banco de dados;</li>
      <li><code>versao</code>: Versão de concorrência / lock otimista do registro (ex.: <code>81.681.042</code>);</li>
      <li><code>scbos</code>: Chave do CBO vinculada ao prestador executante na guia;</li>
      <li><code>numerolote</code>: Número do lote ao qual a guia pertence (<code>211589943</code>).</li>
    </ul>
  </li>
  <li><strong>Atualização do Campo <code>scbos</code>:</strong>
    <ul>
      <li>Na grid de dados da ferramenta <code>iDBC s[Q]</code>, alterar o valor da coluna <strong><code>scbos</code></strong> para a chave correspondente ao CBO <em>2251.70 - Médico generalista</em>: <strong><code>-1895913772</code></strong>;</li>
      <li>Salvar as alterações na IDE (ou executar o comando SQL UPDATE com controle transacional e incremento de versão):
        <pre style="background-color: #f4f6f8; border: 1px solid #dcdfe6; padding: 12px; border-radius: 4px; font-family: Consolas, monospace; font-size: 13px; color: #2c3e50;"><code>-- Comando SQL equivalente:
update sguia 
set scbos = -1895913772, versao = versao + 1 
where numerolote = ('211589943') and scbos &lt;&gt; -1895913772;
commit;</code></pre>
      </li>
      <li><em>Dica Operacional:</em> Reexecutar o <code>SELECT</code> inicial ao final da operação; o retorno vazio (0 linhas) confirma que 100% das guias daquele lote já estão com o CBO <code>2251.70 - Médico generalista</code> preenchido.</li>
    </ul>
  </li>
</ol>
<hr>
<h3>4. Trilha de Auditoria e Conformidade (Tabela ILOG)</h3>
<p>As alterações realizadas via IDE Engine são automaticamente registradas na tabela de auditoria <code>ILOG</code> do HRP Unimed:</p>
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
      <th style="padding: 8px; text-align: left;">Tabela</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="padding: 8px;">01/12/2026 08:03:05</td>
      <td style="padding: 8px;"><strong>damaral</strong></td>
      <td style="padding: 8px;">Registro alterado</td>
      <td style="padding: 8px;"><code>2251.25 - Médico clínico</code></td>
      <td style="padding: 8px;"><code>2251.70 - Médico generalista</code></td>
      <td style="padding: 8px;">81.681.042</td>
      <td style="padding: 8px;">Executing iDBCSql</td>
      <td style="padding: 8px;">ILOG</td>
    </tr>
  </tbody>
</table>
<hr>
<h3>5. Validação e Conclusão do Atendimento</h3>
<ol>
  <li>Reexecutar a consulta <code>select chave,versao,scbos,numerolote from sguia where numerolote =('211589943') and scbos &lt;&gt; -1895913772</code> para garantir que não restam guias divergentes no lote;</li>
  <li>Conferir por amostragem uma guia do lote <code>211589943</code> no <strong>HRP Unimed</strong> validando que o campo CBO do prestador executante exibe <strong><code>2251.70 - Médico generalista</code></strong>;</li>
  <li>Notificar a solicitante no chamado do GLPI confirmando a atualização do CBO em todas as guias do lote.</li>
</ol>
<hr>
<h3>6. Referências e Rastreabilidade</h3>
<ul>
  <li><strong>Chamado de Origem no GLPI:</strong> Chamado #44870 (Viviane Souza — Núcleo Passos / Obs.: Gabriela Silva Reis)</li>
  <li><strong>Tabela de Banco de Dados:</strong> <code>sguia</code> (Campos: <code>chave</code>, <code>versao</code>, <code>scbos</code>, <code>numerolote</code>)</li>
  <li><strong>Chave CBO Utilizada:</strong> <code>-1895913772</code> (<code>2251.70 - Médico generalista</code>)</li>
  <li><strong>Ferramenta:</strong> IDE Engine HRP Unimed (Console <code>iDBC s[Q]</code> / <code>Executing iDBCSql</code>)</li>
</ul>`;

  const payload = {
    input: {
      name: "HRP - Alteração de CBO do Prestador Executante em Guias de Lote via Banco de Dados (IDE Engine - Tabela sguia)",
      description:
        "<p>Procedimento técnico realizado via <strong>IDE Engine</strong> na tabela <code>sguia</code> para atualização em lote do campo <code>scbos</code> (CBO do prestador executante, ex.: alteração para <em>2251.70 - Médico generalista</em>, chave <code>-1895913772</code>, no lote <code>211589943</code>), garantindo conformidade no faturamento das guias.</p>",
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

      // Link to ticket 44870 via KnowbaseItem_Item
      const linkPayload = {
        input: {
          knowbaseitems_id: data.id,
          itemtype: "Ticket",
          items_id: 44870,
        },
      };
      const resLink = await fetch(client.baseUrl + "/KnowbaseItem_Item", {
        method: "POST",
        headers,
        body: JSON.stringify(linkPayload),
      });
      console.log("Link to Ticket #44870 status:", resLink.status, await resLink.json());
    }
  } catch (err) {
    console.error("Error creating KB:", err);
  } finally {
    await client._killSession(sessionToken);
  }
}

createKb();
