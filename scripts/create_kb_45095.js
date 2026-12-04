import { loadSettings } from "../src/config.js";
import { GLPIClient } from "../src/glpiClient.js";

async function run() {
  const settings = loadSettings();
  const client = new GLPIClient(settings);
  const sessionToken = await client._initSession();
  const headers = client._authHeaders(sessionToken);
  headers["Content-Type"] = "application/json";

  try {
    // =========================================================================
    // 1. CRIAR NOVA KB: Firewall FortiGate / EverSafe - Diagnóstico e Liberação de VPN Externa (Chamado #45095)
    // =========================================================================
    const vpnAnswerHtml = `<h2 style="color: #123b31;">Firewall FortiGate / EverSafe — Diagnóstico e Liberação de VPN Externa na Rede Corporativa</h2>
<p><strong>Identificador Técnico:</strong> KB-REDES-VPN-EVERSAFE-01 / Chamado #45095<br>
<strong>Infraestrutura Envolvida:</strong> Firewall de Borda FortiGate (NGFW) / Balanceamento de Links WAN / Contrato de Segurança <strong>EverSafe</strong><br>
<strong>Categoria de Chamado Recomendada:</strong> <code>T.I &gt; IR &gt; Administração de Redes &gt; VPN e Acesso Remoto</code> (ID 87)<br>
<strong>Artigos Relacionados:</strong> KB #47 (<em>Procedimentos Relacionados a FireWall - EverSafe</em>) | KB #46 (<em>Controle Operacional e Procedimento de Backup - EverSafe</em>)</p>
<hr>
<h3 style="color: #007a52;">1. Cenário e Sintoma</h3>
<p>Colaborador de setor interno (por exemplo, Auditoria — <em>Tatiane Marisa de Carvalho</em> no chamado <strong>#45095</strong>) relata que um cliente de <strong>VPN externa</strong> (como a <strong>VPN de Piumhi</strong>, Santa Casa, prestador credenciado ou outra operadora) <strong>não consegue estabelecer conexão a partir da rede corporativa da Unimed Sudoeste de Minas</strong>, mesmo após a equipe de T.I. do destino confirmar que as credenciais e o aplicativo VPN estão atualizados e ativos.</p>
<hr>
<h3 style="color: #007a52;">2. Causas Técnicas Prováveis (Segurança de Borda FortiGate + EverSafe)</h3>
<p>A infraestrutura de borda da Unimed Sudoeste de Minas opera com dispositivos <strong>FortiGate NGFW</strong> sob gestão conjunta e monitoramento de segurança contratado com a empresa <strong>EverSafe</strong> (conforme diretrizes da <strong>KB #47</strong>), mantendo ativas camadas avançadas de proteção: <strong>IPS</strong>, <strong>Application Control</strong>, <strong>Web Filtering</strong>, <strong>Antivírus de Borda</strong> e <strong>EDR/XDR</strong> nas estações.</p>
<p>Quando uma VPN de terceiros falha dentro da rede corporativa, as causas mais frequentes são:</p>
<ul>
  <li><strong>Bloqueio de Portas ou Protocolos de Saída (Firewall Policy):</strong> Portas utilizadas por túneis VPN (ex.: IPsec UDP <code>500</code> / <code>4500</code> e protocolo ESP <code>50</code>; OpenVPN UDP/TCP <code>1194</code>; SSL-VPN TCP <code>443</code> / <code>10443</code> / <code>4433</code>; L2TP UDP <code>1701</code>) bloqueadas nas regras de saída da VLAN do setor;</li>
  <li><strong>Bloqueio por Application Control / IPS (NGFW):</strong> O motor FortiGuard/NGFW identifica tráfego de túnel criptografado externo na categoria <code>Proxy / VPN</code> e bloqueia automaticamente a sessão por política padrão de segurança;</li>
  <li><strong>Inspeção SSL (Deep SSL Inspection):</strong> Quebra de handshake TLS em clientes SSL-VPN que validam certificado raiz/pinning do servidor remoto;</li>
  <li><strong>Alternância de IP Público de Saída (Dual-WAN / Load Balance):</strong> Caso o firewall do destino (ex.: T.I. de Piumhi) faça restrição por <em>whitelist</em> de IP fixo ou <em>session pinning</em>, a alternância entre os links WAN públicos da cooperativa (<code>177.43.124.18</code> e <code>138.59.236.187</code>) derruba ou recusa o túnel;</li>
  <li><strong>Bloqueio Local de Endpoint (EDR/XDR):</strong> Bloqueio do executável/serviço do cliente VPN ou adaptador virtual (TAP/TUN) pelo agente EDR/XDR gerenciado na estação.</li>
</ul>
<hr>
<h3 style="color: #007a52;">3. Passo a Passo de Diagnóstico e Solução</h3>
<h4>Etapa 1 — Coleta de Informações Essenciais (Service Desk N1 / Solicitante)</h4>
<ol>
  <li>Identificar qual <strong>software/cliente VPN</strong> está instalado na estação (ex.: FortiClient, OpenVPN, SonicWall NetExtender, Cisco AnyConnect, GlobalProtect, VPN nativa Windows);</li>
  <li>Obter o <strong>endereço IP ou FQDN de destino</strong> e a <strong>porta/protocolo</strong> configurados no perfil da VPN (ex.: servidor de Piumhi);</li>
  <li>Registrar o <strong>IP interno da estação</strong> (ou ID do HopToDesk), o <strong>print da mensagem de erro</strong> e o <strong>horário exato</strong> de uma tentativa de conexão;</li>
  <li><em>(Se aplicável)</em> Confirmar com a T.I. de destino (ex.: Piumhi) se eles exigem liberação (<em>whitelist</em>) do IP público de saída da Unimed Sudoeste de Minas.</li>
</ol>
<h4>Etapa 2 — Teste de Isolamento (Rede Corporativa vs. Rede Externa)</h4>
<ol>
  <li>Sempre que viável em ambiente controlado, validar se o mesmo cliente/credencial conecta fora da rede corporativa (ex.: roteamento móvel 4G/5G);</li>
  <li>Se conectar fora da rede e falhar na rede interna, fica confirmado o bloqueio/roteamento em nível de firewall de borda (FortiGate) ou política de rede da VLAN.</li>
</ol>
<h4>Etapa 3 — Análise de Logs no FortiGate (Infraestrutura e Redes — T.I &gt; IR)</h4>
<ol>
  <li>Acessar o console do firewall <strong>FortiGate</strong> em <code>Log &amp; Report &gt; Forward Traffic</code>, <code>Application Control</code> e <code>Intrusion Prevention</code>;</li>
  <li>Filtrar pelo <strong>IP interno da estação</strong> e pelo <strong>IP/FQDN de destino</strong> no horário exato do teste;</li>
  <li>Identificar se o tráfego recebeu ação <code>Deny</code>, <code>Blocked by Application Control</code>, <code>UTM Block</code> ou falha de retorno por alternância de link WAN;</li>
  <li>Caso o destino exija IP público fixo, planejar regra de <strong>Policy-Based Routing (PBR) / SD-WAN</strong> fixando o destino da VPN em um único link WAN de saída.</li>
</ol>
<h4>Etapa 4 — Acionamento da Equipe de Segurança EverSafe</h4>
<p>Por se tratar de alteração em políticas de borda NGFW, exceção de <em>Application Control / IPS / SSL Inspection</em> ou validação de bloqueio em <strong>EDR/XDR</strong>, abrir/acionar o atendimento junto ao <strong>Suporte EverSafe</strong> (conforme contrato de segurança de infraestrutura) fornecendo o pacote completo:</p>
<ul>
  <li><strong>IP interno de origem</strong> (ou grupo/VLAN autorizada — ex.: Auditoria);</li>
  <li><strong>IP público / FQDN e portas/protocolos</strong> do servidor VPN de destino (ex.: Piumhi);</li>
  <li><strong>Aplicativo cliente VPN</strong> e <strong>evidência de log/horário do bloqueio</strong>;</li>
  <li><strong>Justificativa de negócio</strong> e solicitação de regra restrita (princípio do menor privilégio — liberando apenas o destino e portas estritamente necessários, sem desabilitar proteções globais do NGFW).</li>
</ul>
<h4>Etapa 5 — Validação e Encerramento</h4>
<ol>
  <li>Após aplicação da regra/exceção no FortiGate (e eventual cadastro de IP fixo pela T.I. de destino), realizar novo teste de conexão junto ao solicitante;</li>
  <li>Validar acesso aos recursos remotos (ex.: sistemas/pastas de Piumhi) e registrar as evidências no chamado;</li>
  <li>Garantir que o chamado no GLPI esteja categorizado em <code>T.I &gt; IR &gt; Administração de Redes &gt; VPN e Acesso Remoto</code> (ID 87).</li>
</ol>
<hr>
<h3>4. Referências e Rastreabilidade</h3>
<ul>
  <li><strong>Chamado de Origem no GLPI:</strong> Chamado #45095 (Tatiane Marisa de Carvalho — Auditoria / Obs.: Priscila Campolina Santos, Ludmila Andrade Silveira Acorinti)</li>
  <li><strong>Parceiro de Segurança de Infraestrutura:</strong> EverSafe (Firewall FortiGate NGFW, EDR/XDR, Backup Veeam)</li>
  <li><strong>Artigos Vinculados na Base de Conhecimento:</strong> KB #47 (Firewall FortiGate - EverSafe) e KB #46 (Controle Operacional de Backup - EverSafe)</li>
</ul>`;

    const createPayload = {
      input: {
        name: "Firewall FortiGate / EverSafe - Diagnóstico e Liberação de VPN Externa (ex.: VPN de Piumhi / Terceiros)",
        description:
          "<p>Procedimento técnico de diagnóstico, inspeção de logs NGFW (IPS, Application Control, SSL Inspection, Dual-WAN) e acionamento da equipe de segurança <strong>EverSafe</strong> para liberação controlada de conexões VPN externas (como VPN de Piumhi) na rede corporativa da Unimed Sudoeste de Minas.</p>",
        answer: vpnAnswerHtml,
        is_faq: 1,
        show_in_service_catalog: 1,
        entities_id: 0,
        is_recursive: 1,
      },
    };

    const resCreate = await fetch(client.baseUrl + "/KnowbaseItem", {
      method: "POST",
      headers,
      body: JSON.stringify(createPayload),
    });
    console.log("POST /KnowbaseItem (VPN/EverSafe) status:", resCreate.status);
    const createdKb = await resCreate.json();
    console.log("Created KB result:", createdKb);

    if (createdKb.id) {
      // Vincular à categoria REDES (ID 25), mesma categoria da KB #47 (Firewall EverSafe)
      const resCat = await fetch(client.baseUrl + "/KnowbaseItem_KnowbaseItemCategory", {
        method: "POST",
        headers,
        body: JSON.stringify({
          input: {
            knowbaseitems_id: createdKb.id,
            knowbaseitemcategories_id: 25,
          },
        }),
      });
      console.log("Link KB to Category REDES (25):", resCat.status, await resCat.json());

      // Vincular ao chamado #45095
      const resLink = await fetch(client.baseUrl + "/KnowbaseItem_Item", {
        method: "POST",
        headers,
        body: JSON.stringify({
          input: {
            knowbaseitems_id: createdKb.id,
            itemtype: "Ticket",
            items_id: 45095,
          },
        }),
      });
      console.log("Link KB to Ticket #45095:", resLink.status, await resLink.json());
    }

    // =========================================================================
    // 2. ATUALIZAR KB #46: Controle Operacional e Procedimento de Backup - EverSafe
    // =========================================================================
    const backupAnswerHtml = `<h2 style="color: #123b31;">Controle Operacional e Procedimento de Backup — EverSafe (Veeam / Backblaze B2)</h2>
<p><strong>Documento de Referência:</strong> Controle Operacional de Backup — Versão 1.0 (Última Atualização: 12/11/2025)<br>
<strong>Cliente:</strong> Unimed Sudoeste de Minas<br>
<strong>Administrador de Backup (Interno):</strong> Lucas de Souza Silva<br>
<strong>Operadores de Backup:</strong> Equipe de Suporte <strong>EverSafe</strong><br>
<strong>Escopo:</strong> Aplicações críticas, infraestrutura de backup, questionário de segurança e configuração do Veeam Backup &amp; Replication</p>
<hr>
<h3 style="color: #007a52;">1. Aplicações Críticas, Tiers, RTO e RPO</h3>
<table style="width: 100%; border-collapse: collapse; font-size: 13px;" border="1">
  <thead>
    <tr style="background-color: #f2f4f7;">
      <th style="padding: 8px; text-align: left;">Tier</th>
      <th style="padding: 8px; text-align: left;">Aplicação</th>
      <th style="padding: 8px; text-align: left;">RTO</th>
      <th style="padding: 8px; text-align: left;">RPO</th>
      <th style="padding: 8px; text-align: left;">Infraestrutura</th>
      <th style="padding: 8px; text-align: left;">Banco de Dados / Armazenamento</th>
    </tr>
  </thead>
  <tbody>
    <tr><td style="padding: 8px;"><strong>Tier 1</strong></td><td style="padding: 8px;"><strong>SGH</strong></td><td style="padding: 8px;">&lt; 0 (Contínuo / CDP)</td><td style="padding: 8px;">&lt; 0 (Contínuo / CDP)</td><td style="padding: 8px;">VMware</td><td style="padding: 8px;">Firebird</td></tr>
    <tr><td style="padding: 8px;"><strong>Tier 2</strong></td><td style="padding: 8px;"><strong>Nextcloud</strong></td><td style="padding: 8px;">2h</td><td style="padding: 8px;">1h</td><td style="padding: 8px;">VMware</td><td style="padding: 8px;">File Share</td></tr>
    <tr><td style="padding: 8px;"><strong>Tier 2</strong></td><td style="padding: 8px;"><strong>Benner</strong></td><td style="padding: 8px;">2h</td><td style="padding: 8px;">1h</td><td style="padding: 8px;">VMware</td><td style="padding: 8px;">SQL Server</td></tr>
    <tr><td style="padding: 8px;"><strong>Tier 2</strong></td><td style="padding: 8px;"><strong>GLPI</strong></td><td style="padding: 8px;">2h</td><td style="padding: 8px;">1h</td><td style="padding: 8px;">VMware</td><td style="padding: 8px;">MySQL</td></tr>
    <tr><td style="padding: 8px;"><strong>Tier 3</strong></td><td style="padding: 8px;"><strong>MySQL (Legado)</strong></td><td style="padding: 8px;">6h</td><td style="padding: 8px;">3h</td><td style="padding: 8px;">VMware</td><td style="padding: 8px;">MySQL</td></tr>
  </tbody>
</table>
<hr>
<h3 style="color: #007a52;">2. Repositórios de Backup (Estratégia de Imutabilidade e Offsite)</h3>
<table style="width: 100%; border-collapse: collapse; font-size: 13px;" border="1">
  <thead>
    <tr style="background-color: #f2f4f7;">
      <th style="padding: 8px; text-align: left;">Cópia</th>
      <th style="padding: 8px; text-align: left;">Repositório</th>
      <th style="padding: 8px; text-align: left;">Localização</th>
      <th style="padding: 8px; text-align: left;">Tipo de Mídia</th>
      <th style="padding: 8px; text-align: left;">Capacidade</th>
      <th style="padding: 8px; text-align: left;">Conectividade</th>
      <th style="padding: 8px; text-align: left;">Imutável</th>
      <th style="padding: 8px; text-align: left;">Air-Gapped</th>
      <th style="padding: 8px; text-align: left;">Offline</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="padding: 8px;"><strong>1</strong></td>
      <td style="padding: 8px;">Servidor Local</td>
      <td style="padding: 8px;">Unimed Sudoeste Minas</td>
      <td style="padding: 8px;">Disco (Hardened)</td>
      <td style="padding: 8px;">10TB</td>
      <td style="padding: 8px;">1Gbit</td>
      <td style="padding: 8px;"><strong>Sim</strong></td>
      <td style="padding: 8px;">Não</td>
      <td style="padding: 8px;">Não</td>
    </tr>
    <tr>
      <td style="padding: 8px;"><strong>2</strong></td>
      <td style="padding: 8px;">Object Storage</td>
      <td style="padding: 8px;"><strong>Backblaze B2</strong> (Offsite)</td>
      <td style="padding: 8px;">Object Storage</td>
      <td style="padding: 8px;">Sob demanda (inf)</td>
      <td style="padding: 8px;">1Gbit</td>
      <td style="padding: 8px;"><strong>Sim</strong></td>
      <td style="padding: 8px;"><strong>Sim</strong></td>
      <td style="padding: 8px;"><strong>Sim</strong></td>
    </tr>
  </tbody>
</table>
<hr>
<h3 style="color: #007a52;">3. Servidores e Proxies da Infraestrutura Veeam</h3>
<table style="width: 100%; border-collapse: collapse; font-size: 13px;" border="1">
  <thead>
    <tr style="background-color: #f2f4f7;">
      <th style="padding: 8px; text-align: left;">Servidor</th>
      <th style="padding: 8px; text-align: left;">Tipo</th>
      <th style="padding: 8px; text-align: left;">Endereço IP</th>
      <th style="padding: 8px; text-align: left;">S.O.</th>
      <th style="padding: 8px; text-align: left;">Armazenamento</th>
      <th style="padding: 8px; text-align: left;">vCPU</th>
      <th style="padding: 8px; text-align: left;">RAM</th>
      <th style="padding: 8px; text-align: left;">Observações</th>
    </tr>
  </thead>
  <tbody>
    <tr><td style="padding: 8px;"><strong>Backup Server</strong></td><td style="padding: 8px;">Virtual</td><td style="padding: 8px;"><code>192.168.41.245</code></td><td style="padding: 8px;">Linux</td><td style="padding: 8px;">2x HD 240GB</td><td style="padding: 8px;">12</td><td style="padding: 8px;">24 GB</td><td style="padding: 8px;">Configuration Backup: PostgreSQL (Local)</td></tr>
    <tr><td style="padding: 8px;"><strong>VMware Proxy01</strong></td><td style="padding: 8px;">Virtual</td><td style="padding: 8px;"><code>192.168.41.226</code></td><td style="padding: 8px;">Linux</td><td style="padding: 8px;">10 GB</td><td style="padding: 8px;">4</td><td style="padding: 8px;">8 GB</td><td style="padding: 8px;">Proxy VMware</td></tr>
    <tr><td style="padding: 8px;"><strong>VMware Proxy02</strong></td><td style="padding: 8px;">Virtual</td><td style="padding: 8px;"><code>192.168.41.227</code></td><td style="padding: 8px;">Linux</td><td style="padding: 8px;">10 GB</td><td style="padding: 8px;">4</td><td style="padding: 8px;">8 GB</td><td style="padding: 8px;">Proxy VMware</td></tr>
    <tr><td style="padding: 8px;"><strong>Proxmox Proxy01</strong></td><td style="padding: 8px;">Virtual</td><td style="padding: 8px;"><code>192.158.41.225</code>*</td><td style="padding: 8px;">Linux</td><td style="padding: 8px;">100 GB</td><td style="padding: 8px;">4</td><td style="padding: 8px;">4 GB</td><td style="padding: 8px;">*Conforme planilha (validar se <code>192.168.41.225</code>)</td></tr>
    <tr><td style="padding: 8px;"><strong>CDP Proxy01</strong></td><td style="padding: 8px;">Virtual</td><td style="padding: 8px;"><code>192.168.41.228</code></td><td style="padding: 8px;">Linux</td><td style="padding: 8px;">—</td><td style="padding: 8px;">—</td><td style="padding: 8px;">—</td><td style="padding: 8px;">Continuous Data Protection (SGH)</td></tr>
    <tr><td style="padding: 8px;"><strong>CDP Proxy02</strong></td><td style="padding: 8px;">Virtual</td><td style="padding: 8px;"><code>192.168.41.229</code></td><td style="padding: 8px;">Linux</td><td style="padding: 8px;">—</td><td style="padding: 8px;">—</td><td style="padding: 8px;">—</td><td style="padding: 8px;">Continuous Data Protection (SGH)</td></tr>
  </tbody>
</table>
<hr>
<h3 style="color: #007a52;">4. Jobs de Backup Configurados (Operação e Validação: Equipe EverSafe)</h3>
<table style="width: 100%; border-collapse: collapse; font-size: 13px;" border="1">
  <thead>
    <tr style="background-color: #f2f4f7;">
      <th style="padding: 8px; text-align: left;">Job</th>
      <th style="padding: 8px; text-align: left;">Tipo / Extensão</th>
      <th style="padding: 8px; text-align: left;">Frequência</th>
      <th style="padding: 8px; text-align: left;">Escopo</th>
      <th style="padding: 8px; text-align: left;">Janela</th>
      <th style="padding: 8px; text-align: left;">Retenção (Curto / Longo)</th>
      <th style="padding: 8px; text-align: left;">Compressão / Bloco / Cripto</th>
    </tr>
  </thead>
  <tbody>
    <tr><td style="padding: 8px;"><code>unmsm-benner</code></td><td style="padding: 8px;">Incremental + Sintético</td><td style="padding: 8px;">A cada hora</td><td style="padding: 8px;">VMs da aplicação Benner</td><td style="padding: 8px;">24 horas</td><td style="padding: 8px;">7 dias / 30 dias</td><td style="padding: 8px;">Alto / 1MB / Cripto: Sim</td></tr>
    <tr><td style="padding: 8px;"><code>unmsm-glpi</code></td><td style="padding: 8px;">Incremental + Sintético</td><td style="padding: 8px;">A cada hora</td><td style="padding: 8px;">VMs da aplicação GLPI</td><td style="padding: 8px;">24 horas</td><td style="padding: 8px;">7 dias / 30 dias</td><td style="padding: 8px;">Alto / 1MB / Cripto: Sim</td></tr>
    <tr><td style="padding: 8px;"><code>unmsm-sgh</code></td><td style="padding: 8px;">Incremental + Sintético</td><td style="padding: 8px;">Diário às 21:00h</td><td style="padding: 8px;">VMs da aplicação SGH</td><td style="padding: 8px;">8 horas</td><td style="padding: 8px;">7 dias / 30 dias</td><td style="padding: 8px;">Alto / 1MB / Cripto: Sim</td></tr>
    <tr><td style="padding: 8px;"><code>unmsm-mysql</code></td><td style="padding: 8px;">Incremental + Sintético</td><td style="padding: 8px;">A cada 3 horas</td><td style="padding: 8px;">VMs do banco legado MySQL</td><td style="padding: 8px;">24 horas</td><td style="padding: 8px;">7 dias / 30 dias</td><td style="padding: 8px;">Alto / 1MB / Cripto: Sim</td></tr>
    <tr><td style="padding: 8px;"><code>unmsm-nextcloud</code></td><td style="padding: 8px;">Incremental + Sintético</td><td style="padding: 8px;">A cada hora</td><td style="padding: 8px;">VM do Nextcloud</td><td style="padding: 8px;">24 horas</td><td style="padding: 8px;">7 dias / 30 dias</td><td style="padding: 8px;">Alto / 1MB / Cripto: Sim</td></tr>
    <tr><td style="padding: 8px;"><code>unmsm-vmware-r620</code></td><td style="padding: 8px;">Incremental + Sintético</td><td style="padding: 8px;">Diário às 22:00h</td><td style="padding: 8px;">Todas as VMs do VMware R620</td><td style="padding: 8px;">8 horas</td><td style="padding: 8px;">7 dias / 30 dias</td><td style="padding: 8px;">Alto / 1MB / Cripto: Sim</td></tr>
    <tr><td style="padding: 8px;"><code>unmsm-cpd-sgh</code></td><td style="padding: 8px;">CDP</td><td style="padding: 8px;">Contínuo</td><td style="padding: 8px;">VM do SGH</td><td style="padding: 8px;">24 horas</td><td style="padding: 8px;">7 dias / 30 dias</td><td style="padding: 8px;">Replicação Contínua (CDP)</td></tr>
  </tbody>
</table>
<p><em>Nota Operacional:</em> Em todos os jobs acima, a validação diária é realizada pela <strong>Equipe EverSafe</strong>. Atualmente <em>Health Check</em>, <em>Manutenção do Arquivo</em>, <em>Password Loss Protection</em> e <em>Guest File Indexing &amp; Malware Detection</em> constam como <strong>Não</strong> habilitados (itens mapeados para evolução contínua).</p>
<hr>
<h3 style="color: #007a52;">5. Controles de Segurança da Infraestrutura de Backup (Avaliação EverSafe)</h3>
<h4>5.1. Segurança Física do Data Center</h4>
<ul>
  <li><strong>Triagem prévia de acesso:</strong> Sim | <strong>RBAC físico:</strong> Sim | <strong>Prevenção contra Tailgating:</strong> Sim;</li>
  <li><strong>Vigilância interna/externa:</strong> Sim | <strong>MFA nas instalações:</strong> Sim | <strong>Trancas físicas nos racks:</strong> Sim.</li>
</ul>
<h4>5.2. Resiliência, Detecção de Ameaças e Regra 3-2-1-1-0</h4>
<ul>
  <li><strong>Estratégia de recuperação definida e testada:</strong> Sim | <strong>Aplicações críticas definidas:</strong> Sim;</li>
  <li><strong>EDR/XDR implantado:</strong> Sim | <strong>Veeam Threat Center em uso:</strong> Sim | <strong>Honeypots:</strong> Parcial | <strong>Veeam One:</strong> Não;</li>
  <li><strong>2 Mídias diferentes:</strong> Sim | <strong>1 Cópia Offsite (Backblaze B2):</strong> Sim | <strong>1 Cópia Imutável / Air-Gapped:</strong> Sim;</li>
  <li><strong>3 Cópias distintas:</strong> Parcial | <strong>Infraestrutura dedicada para recuperação:</strong> Parcial | <strong>0 Erros / Testes regulares de restauração:</strong> Parcial.</li>
</ul>
<h4>5.3. Identidade, Criptografia e Endurecimento (Hardening)</h4>
<ul>
  <li><strong>MFA para login na infra e segmento de backup:</strong> Sim | <strong>RBAC por contas específicas:</strong> Sim | <strong>Política de troca de senhas e bloqueio por inatividade:</strong> Sim;</li>
  <li><strong>Criptografia em Repouso (At Rest) e em Trânsito (In Transit):</strong> Sim;</li>
  <li><strong>Repositório Imutável e Endurecido (Hardened):</strong> Sim | <strong>Banco de Dados Veeam restrito:</strong> Sim | <strong>gMSA para guest interaction:</strong> Sim;</li>
  <li><strong>Limpeza de componentes desnecessários e remoção de gerenciamento remoto:</strong> Sim | <strong>Conta Domain Admin fora do Veeam:</strong> Sim (Não armazenada);</li>
  <li><strong>Pontos de Evolução Mapeados:</strong> Segmentação específica de rede (<em>Não</em>), Patching regular dos servidores (<em>Parcial</em>), Contas Honeypot (<em>Não</em>) e formalização do cronograma na tabela de Testes de Restauração.</li>
</ul>`;

    const resUpdate46 = await fetch(client.baseUrl + "/KnowbaseItem/46", {
      method: "PUT",
      headers,
      body: JSON.stringify({
        input: {
          id: 46,
          name: "Controle Operacional e Procedimento de Backup - EverSafe (Veeam / Backblaze B2)",
          answer: backupAnswerHtml,
          is_faq: 1,
          show_in_service_catalog: 1,
        },
      }),
    });
    console.log("PUT /KnowbaseItem/46 status:", resUpdate46.status, await resUpdate46.json());
  } catch (err) {
    console.error("Error:", err);
    process.exitCode = 1;
  } finally {
    await client._killSession(sessionToken);
  }
}

run();
