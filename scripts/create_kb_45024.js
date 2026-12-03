import { loadSettings } from "../src/config.js";
import { GLPIClient } from "../src/glpiClient.js";

async function createKb() {
  const settings = loadSettings();
  const client = new GLPIClient(settings);
  const sessionToken = await client._initSession();
  const headers = client._authHeaders(sessionToken);
  headers["Content-Type"] = "application/json";

  try {
    // Obter a imagem anexa do chamado #45024 (Document ID 32848 - pasta.png)
    const doc = await client.downloadDocument(32848, sessionToken);
    let imgHtml = "";
    if (doc && doc.buffer) {
      const b64 = doc.buffer.toString("base64");
      const mime = doc.mime || "image/png";
      imgHtml = `<p><img style="max-width: 100%; height: auto; border: 1px solid #d2e3dc; border-radius: 4px;" src="data:${mime};base64,${b64}" alt="Erro no Windows Explorer: O local não está disponível - O provedor do arquivo de nuvem não está em execução" width="700"></p>`;
      console.log(`Imagem anexa #32848 carregada (${doc.buffer.length} bytes).`);
    }

    const answerHtml = `<h2 style="color: #123b31;">Nextcloud: Pasta Compartilhada Não Abre — Erro "O provedor do arquivo de nuvem não está em execução"</h2>
<p><strong>Identificador Técnico:</strong> KB-NEXTCLOUD-VFS-01 / Chamado #45024<br>
<strong>Sistema:</strong> Nextcloud Desktop Client (Windows — Arquivos Virtuais / VFS)<br>
<strong>Público-Alvo:</strong> Colaboradores da Unimed Sudoeste de Minas / Hospital Unimed e Equipe de Service Desk (N1)<br>
<strong>Categoria de Chamado Recomendada:</strong> <code>T.I &gt; ST &gt; Instalação/Configuração &gt; Aplicativos</code> ou <code>T.I &gt; ST &gt; Resolução de Problemas &gt; Erros de Sistema</code></p>
<hr>
<h3 style="color: #007a52;">1. Sintoma e Mensagem de Erro</h3>
<p>Ao tentar abrir uma pasta sincronizada do <strong>Nextcloud</strong> pelo Explorador de Arquivos do Windows (por exemplo, <code>C:\\Users\\&lt;usuario&gt;\\Nextcloud\\AUDITORIA</code>), o Windows impede o acesso e exibe a janela de alerta:</p>
<blockquote style="background-color: #fff6f6; border-left: 4px solid #d9534f; padding: 10px 14px; margin: 12px 0;">
  <strong>O local não está disponível</strong><br>
  <code>C:\\Users\\&lt;usuario&gt;\\Nextcloud\\&lt;PASTA&gt;</code> não está acessível.<br>
  <strong>O provedor do arquivo de nuvem não está em execução.</strong>
</blockquote>
${imgHtml}
<hr>
<h3 style="color: #007a52;">2. Causa Raiz</h3>
<p>O <strong>Nextcloud Desktop Client</strong> nas estações Windows utiliza o recurso de <strong>Arquivos Virtuais (Virtual Files / VFS)</strong>. Pastas e arquivos exibidos com o ícone de nuvem azul são carregados sob demanda diretamente do servidor corporativo.</p>
<p>Quando o <strong>aplicativo local do Nextcloud está fechado</strong> no computador (não iniciou automaticamente com o Windows, foi encerrado acidentalmente ou fechou após atualização), o provedor de nuvem do Windows para de responder e bloqueia a abertura das pastas sincronizadas até que o aplicativo seja reaberto.</p>
<hr>
<h3 style="color: #007a52;">3. Solução Imediata (Passo a Passo)</h3>
<ol>
  <li><strong>Verifique a bandeja do sistema (canto inferior direito da tela):</strong> Clique na setinha <strong><code>^</code></strong> (<em>Mostrar ícones ocultos</em>) ao lado do relógio do Windows e observe se o ícone azul do <strong>Nextcloud</strong> não está aparecendo;</li>
  <li><strong>Reabra o aplicativo Nextcloud:</strong>
    <ul>
      <li>Pressione a tecla <strong>Windows</strong> (ou clique no <strong>Menu Iniciar</strong>);</li>
      <li>Digite <strong><code>Nextcloud</code></strong> na barra de pesquisa;</li>
      <li>Clique sobre o aplicativo <strong>Nextcloud</strong> para executá-lo.</li>
    </ul>
  </li>
  <li><strong>Aguarde a reconexão (alguns segundos):</strong> O ícone do Nextcloud voltará a aparecer na bandeja do sistema (próximo ao relógio) com o selo <strong>azul</strong> (sincronizando) e, em seguida, <strong>verde</strong> (sincronizado);</li>
  <li><strong>Abra a pasta normalmente:</strong> Retorne ao Explorador de Arquivos do Windows e acesse a pasta compartilhada novamente. O erro desaparecerá imediatamente.</li>
</ol>
<hr>
<h3 style="color: #007a52;">4. Prevenção — Configurar Inicialização Automática com o Windows</h3>
<p>Para evitar que o aplicativo fique fechado ao ligar ou reiniciar o computador:</p>
<ol>
  <li>Clique no ícone do <strong>Nextcloud</strong> na bandeja do sistema (próximo ao relógio);</li>
  <li>Clique no ícone do perfil/engrenagem no topo e abra <strong>Configurações</strong> (<em>Settings</em>);</li>
  <li>Na aba <strong>Geral</strong> (<em>General</em>), certifique-se de que a opção <strong>"Iniciar ao inicializar o sistema"</strong> (<em>Launch on System Startup</em>) esteja marcada;</li>
  <li><em>(Opcional — Verificação Técnica)</em> Abra o <strong>Gerenciador de Tarefas</strong> (<code>Ctrl + Shift + Esc</code>) &gt; aba <strong>Aplicativos de inicialização</strong> e confirme que <strong>Nextcloud</strong> está definido como <strong>Habilitado</strong>.</li>
</ol>
<hr>
<h3 style="color: #007a52;">5. Quando Acionar o Suporte Técnico de T.I.</h3>
<p>Caso você tenha reaberto o Nextcloud e o problema persista, verifique as situações abaixo ao acionar a T.I.:</p>
<ul>
  <li>O aplicativo <strong>Nextcloud não aparece</strong> na busca do Menu Iniciar (necessidade de reinstalação do cliente desktop);</li>
  <li>O ícone do Nextcloud fica com <strong>alerta vermelho/amarelo</strong> solicitando novo login ou exibindo erro de conexão (verificar sessão expirada ou possível bloqueio de IP por força bruta — consultar <em>KB #84</em>);</li>
  <li>A pasta abre, mas exibe mensagem de <em>"Acesso negado"</em> (necessidade de revisão de permissões de grupo no servidor Nextcloud).</li>
</ul>
<hr>
<h3>6. Referências e Rastreabilidade</h3>
<ul>
  <li><strong>Chamado de Origem no GLPI:</strong> Chamado #45024 (Mayra Morais — Hospital &gt; Auditoria)</li>
  <li><strong>Categoria na Base de Conhecimento:</strong> <code>Nextcloud</code> (ID 35)</li>
  <li><strong>Causa Identificada:</strong> Cliente desktop local do Nextcloud fechado na estação de trabalho</li>
</ul>`;

    const payload = {
      input: {
        name: 'Nextcloud - Pasta Não Abre: "O provedor do arquivo de nuvem não está em execução" (Aplicação Local Fechada)',
        description:
          "<p>Guia rápido de diagnóstico e solução para o erro do Windows Explorer <em>\"O local não está disponível — O provedor do arquivo de nuvem não está em execução\"</em> ao acessar pastas sincronizadas do <strong>Nextcloud</strong>, causado pelo cliente desktop do Nextcloud estar fechado localmente na estação.</p>",
        answer: answerHtml,
        knowbaseitemcategories_id: 35,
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

      const linkPayload = {
        input: {
          knowbaseitems_id: data.id,
          itemtype: "Ticket",
          items_id: 45024,
        },
      };
      const resLink = await fetch(client.baseUrl + "/KnowbaseItem_Item", {
        method: "POST",
        headers,
        body: JSON.stringify(linkPayload),
      });
      console.log("Link to Ticket #45024 status:", resLink.status, await resLink.json());
    }
  } catch (err) {
    console.error("Error creating KB:", err);
    process.exitCode = 1;
  } finally {
    await client._killSession(sessionToken);
  }
}

createKb();
