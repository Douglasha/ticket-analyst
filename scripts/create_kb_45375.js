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
  const headers = client._authHeaders(sessionToken);
  headers["Content-Type"] = "application/json";

  const artDir = "C:/Users/damaral/.gemini/antigravity/brain/442a766a-3276-4a4b-a8c8-d25f63c276ea";
  const img1 = loadDataUri(path.join(artDir, "vpn_scpiumhi_passo_1.jpg"), "image/jpeg");
  const img2 = loadDataUri(path.join(artDir, "vpn_scpiumhi_passo_2.jpg"), "image/jpeg");
  const img3 = loadDataUri(path.join(artDir, "vpn_scpiumhi_passo_3.png"), "image/png");
  const img4 = loadDataUri(path.join(artDir, "vpn_scpiumhi_passo_4.jpg"), "image/jpeg");

  try {
    const answerHtml = `<h2 style="color: #123b31;">Configuração da VPN de Acesso à Rede Interna da Santa Casa de Piumhi (SCPIUMHI — Windows)</h2>
<p><strong>Identificador Técnico:</strong> KB-REDES-VPN-SCPIUMHI-01 / Chamado #45375<br>
<strong>Finalidade:</strong> Configurar ou reinstalar a conexão VPN nativa do Windows para acesso da equipe de <strong>Auditoria</strong> à rede interna e ao sistema do prestador <strong>Santa Casa de Piumhi</strong> (ex.: após formatação ou migração para o novo domínio <code>unimed256</code>).<br>
<strong>Categoria de Chamado Recomendada:</strong> <code>T.I &gt; IR &gt; Administração de Redes &gt; VPN e Acesso Remoto</code> (ID 87)<br>
<strong>Artigo Relacionado:</strong> KB #104 (<em>Firewall FortiGate / EverSafe — Diagnóstico e Liberação de VPN Externa</em>)</p>
<hr>
<h3 style="color: #007a52;">1. Parâmetros Oficiais da Conexão VPN (SCPIUMHI)</h3>
<table style="width: 100%; border-collapse: collapse; font-size: 13px;" border="1">
  <thead>
    <tr style="background-color: #f2f4f7;">
      <th style="padding: 8px; text-align: left;">Campo</th>
      <th style="padding: 8px; text-align: left;">Valor a Configurar</th>
    </tr>
  </thead>
  <tbody>
    <tr><td style="padding: 8px;"><strong>Provedor VPN</strong></td><td style="padding: 8px;"><code>Windows (interno)</code></td></tr>
    <tr><td style="padding: 8px;"><strong>Nome da conexão</strong></td><td style="padding: 8px;"><code>SCPIUMHI</code></td></tr>
    <tr><td style="padding: 8px;"><strong>Nome ou endereço do servidor</strong></td><td style="padding: 8px;"><code>187.94.253.247</code></td></tr>
    <tr><td style="padding: 8px;"><strong>Tipo de VPN</strong></td><td style="padding: 8px;"><code>Protocolo PPTP</code></td></tr>
    <tr><td style="padding: 8px;"><strong>Tipo de informações de entrada</strong></td><td style="padding: 8px;"><code>Nome de usuário e senha</code></td></tr>
    <tr><td style="padding: 8px;"><strong>Logins Cadastrados (Auditoria)</strong></td><td style="padding: 8px;"><code>tatiane.unimed</code> | <code>priscila.unimed</code> | <code>gabriel.unimed</code><br><em>(A senha é individual e de posse de cada colaborador.)</em></td></tr>
    <tr><td style="padding: 8px;"><strong>Endereço do Sistema (após conectar na VPN)</strong></td><td style="padding: 8px;"><a href="http://192.168.1.242:7051" target="_blank" rel="noopener"><code>http://192.168.1.242:7051</code></a></td></tr>
  </tbody>
</table>
<hr>
<h3 style="color: #007a52;">2. Passo a Passo para Configuração no Windows</h3>
<h4>Passo 1 — Abrir as Configurações de VPN do Windows</h4>
<ol>
  <li>Clique no <strong>Menu Iniciar</strong> (ou na barra de pesquisa do Windows) e digite <strong><code>vpn</code></strong>;</li>
  <li>Clique em <strong>Configurações de VPN</strong> (<em>Configurações do sistema</em>) → <strong>Abrir</strong>.</li>
</ol>
<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="${img1}" alt="Pesquisa no Menu Iniciar por vpn abrindo Configurações de VPN" width="680"></p>
<h4>Passo 2 — Adicionar uma Nova Conexão VPN</h4>
<ol>
  <li>Na tela <strong>Rede e Internet &gt; VPN</strong>, localize o bloco <strong>Conexões VPN</strong>;</li>
  <li>Clique no botão azul <strong>Adicionar VPN</strong> no canto superior direito.</li>
</ol>
<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="${img2}" alt="Tela Rede e Internet > VPN com o botão Adicionar VPN destacado" width="680"></p>
<h4>Passo 3 — Preencher os Dados do Servidor da Santa Casa de Piumhi</h4>
<p>Na janela <strong>Adicionar uma conexão VPN</strong>, preencha os campos exatamente conforme abaixo:</p>
<ul>
  <li><strong>Provedor VPN:</strong> <code>Windows (interno)</code></li>
  <li><strong>Nome da conexão:</strong> <code>SCPIUMHI</code></li>
  <li><strong>Nome ou endereço do servidor:</strong> <code>187.94.253.247</code></li>
  <li><strong>Tipo de VPN:</strong> <code>Protocolo PPTP</code></li>
  <li><strong>Tipo de informações de entrada:</strong> <code>Nome de usuário e senha</code></li>
</ul>
<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="${img3}" alt="Formulário Adicionar uma conexão VPN preenchido com SCPIUMHI, 187.94.253.247 e Protocolo PPTP" width="360"></p>
<h4>Passo 4 — Informar o Login do Usuário, Senha e Salvar</h4>
<ol>
  <li>Em <strong>Nome de usuário (opcional)</strong>, informe o login correspondente ao colaborador (<code>tatiane.unimed</code>, <code>priscila.unimed</code> ou <code>gabriel.unimed</code>);</li>
  <li>Em <strong>Senha (opcional)</strong>, digite a senha individual fornecida pela T.I. da Santa Casa de Piumhi;</li>
  <li>Marque a opção <strong>Lembrar minhas informações de entrada</strong> (para facilitar os próximos acessos) e clique em <strong>Salvar</strong>.</li>
</ol>
<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="${img4}" alt="Preenchimento de usuário priscila.unimed, senha, Lembrar minhas informações de entrada e botão Salvar" width="360"></p>
<hr>
<h3 style="color: #007a52;">3. Conexão e Acesso ao Sistema da Santa Casa de Piumhi</h3>
<ol>
  <li>Ainda na tela <strong>Rede e Internet &gt; VPN</strong> (ou pelo ícone de rede/globo próximo ao relógio do Windows &gt; <strong>VPN</strong>), selecione a conexão <strong><code>SCPIUMHI</code></strong> e clique em <strong>Conectar</strong>;</li>
  <li>Aguarde o status mudar para <strong>Conectado</strong>;</li>
  <li>Abra o navegador (Chrome/Edge) e acesse o sistema interno do prestador no endereço:<br>
    <pre style="background-color: #f4f6f8; border: 1px solid #dcdfe6; padding: 10px; border-radius: 4px; font-family: Consolas, monospace; font-size: 14px; color: #123b31;"><code>http://192.168.1.242:7051</code></pre>
  </li>
  <li><em>(Recomendação)</em> Salve o endereço acima nos favoritos do navegador para facilitar os acessos diários da Auditoria.</li>
</ol>
<hr>
<h3 style="color: #007a52;">4. Boas Práticas e Solução de Problemas</h3>
<ul>
  <li><strong>Desconectar após o uso:</strong> Ao concluir a auditoria remota na Santa Casa de Piumhi, clique em <strong>Desconectar</strong> na VPN <code>SCPIUMHI</code> para evitar que o tráfego da rede interna da Unimed fique lento ou roteado pelo gateway remoto do prestador;</li>
  <li><strong>Migração de Domínio (<code>unimedti</code> → <code>unimed256</code>):</strong> Como conexões VPN nativas do Windows são salvas no perfil do usuário, esta configuração precisa ser refeita sempre que a estação for formatada ou migrada de domínio;</li>
  <li><strong>Se a VPN não conectar na rede da Unimed:</strong> Como o protocolo <strong>PPTP</strong> utiliza a porta <code>TCP 1723</code> e o protocolo IP <code>GRE (47)</code>, caso a conexão falhe mesmo com usuário e senha válidos, siga o diagnóstico de firewall FortiGate / EverSafe documentado na <strong>KB #104</strong> (<em>Firewall FortiGate / EverSafe — Diagnóstico e Liberação de VPN Externa</em>), verificando logs de saída, <em>Application Control</em> e eventual <em>whitelist</em> de IP fixo junto à T.I. da Santa Casa de Piumhi;</li>
  <li><strong>Esquecimento ou bloqueio de senha:</strong> A gestão das credenciais (<code>tatiane.unimed</code>, <code>priscila.unimed</code>, <code>gabriel.unimed</code>) é de responsabilidade exclusiva da equipe de T.I. da Santa Casa de Piumhi.</li>
</ul>
<hr>
<h3>5. Referências e Rastreabilidade</h3>
<ul>
  <li><strong>Chamado de Origem no GLPI:</strong> Chamado #45375 (Priscila Campolina Santos — Auditoria)</li>
  <li><strong>Categoria na Base de Conhecimento:</strong> <code>REDES</code> (ID 25)</li>
  <li><strong>Servidor VPN / Sistema:</strong> <code>187.94.253.247</code> (PPTP — <code>SCPIUMHI</code>) → <code>http://192.168.1.242:7051</code></li>
</ul>`;

    const payload = {
      input: {
        name: "VPN Santa Casa de Piumhi (SCPIUMHI) - Passo a Passo de Configuração no Windows e Acesso ao Sistema",
        description:
          "<p>Guia ilustrado passo a passo para configurar ou reinstalar a conexão VPN nativa do Windows (<strong>SCPIUMHI</strong>, servidor <code>187.94.253.247</code>, protocolo <strong>PPTP</strong>) para acesso da equipe de Auditoria ao sistema interno da <strong>Santa Casa de Piumhi</strong> (<code>192.168.1.242:7051</code>).</p>",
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

      // Vincular à categoria REDES (ID 25)
      const resCat = await fetch(client.baseUrl + "/KnowbaseItem_KnowbaseItemCategory", {
        method: "POST",
        headers,
        body: JSON.stringify({
          input: {
            knowbaseitems_id: data.id,
            knowbaseitemcategories_id: 25,
          },
        }),
      });
      console.log("Link to Category REDES (25):", resCat.status, await resCat.json());

      // Vincular ao chamado #45375
      const resLink = await fetch(client.baseUrl + "/KnowbaseItem_Item", {
        method: "POST",
        headers,
        body: JSON.stringify({
          input: {
            knowbaseitems_id: data.id,
            itemtype: "Ticket",
            items_id: 45375,
          },
        }),
      });
      console.log("Link to Ticket #45375:", resLink.status, await resLink.json());
    }
  } catch (err) {
    console.error("Error creating KB:", err);
    process.exitCode = 1;
  } finally {
    await client._killSession(sessionToken);
  }
}

createKb();
