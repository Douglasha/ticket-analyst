# Base de Conhecimento GLPI — Artigo #105

> [!NOTE]
> **Artigo Registrado no GLPI com Sucesso:** ID **#105**  
> **Link Direto do Artigo no GLPI:** [Base de Conhecimento #105](http://192.168.41.125/front/knowbaseitem.form.php?id=105)  
> **Categoria no GLPI:** `HRP Unimed` (ID **11**, vínculo `KnowbaseItem_KnowbaseItemCategory` ID **#120**)  
> **Visibilidade:** Publicado na Base de Conhecimento, FAQ e Catálogo de Serviços (`is_faq: 1`, `show_in_service_catalog: 1`)  
> **Imagens Embutidas:** 3 capturas de tela oficiais do HRP Unimed (menu, filtro *Tipo de mensagem* e tela de consulta/status)

---

## 1. Identificação e Metadados

| Parâmetro | Detalhe |
| :--- | :--- |
| **Título do Artigo** | HRP Unimed - Verificação do Portal da Transparência (Relatório de Transações de Protocolos Pagos - PTU e TISS) |
| **Identificador Técnico** | `KB-HRP-TRANSPARENCIA-01` |
| **Sistema** | ERP HRP Unimed (`UNI256`) |
| **Alinhamento Externo** | Federação Minas — Chamado nº `536217` (GTI - Sistemas - HRP Unimed - Sustentação - Assistencial) |
| **Referência Unimed do Brasil** | Comunicado *"Novo Transparência: mudanças importantes a partir de outubro"* (enviado em 28/09/2026; vigência em 08/10/2026) |

---

## 2. Contexto e Atualização da Rotina

A partir de **08/10/2026**, a Unimed do Brasil deixou de realizar a transação *"Solicitação de Demonstrativo de Retorno"* via padrão TISS, passando a utilizar o **PTU de Protocolos Pagos** para esse processo.

Dessa forma, a rotina recorrente de verificação do **Portal da Transparência** no HRP Unimed passou a ter como consulta principal o **Relatório de Transações de Protocolos Pagos**, ficando o **Relatório de Transações do TISS** como verificação complementar apenas para prestadores que eventualmente continuem utilizando o padrão TISS.

---

## 3. Passo a Passo Resumido

### 3.1. Verificação Principal — Relatório de Transações de Protocolos Pagos (PTU)
1. Acessar o **HRP Unimed** (`UNI256`) com usuário e senha.
2. Navegar em: `Menu > Administração do sistema > Web Services > Relatório de transações de Protocolos Pagos`.
3. Preencher os filtros:
   - **Tipo de mensagem:** `Recebimento de Pedido de Lista de Protocolos Pagos` (`pedidoProtocolo`) e/ou `Recebimento de Pedido de Detalhes de Protocolos Pagos` (`pedidoDetalheProtocolo`);
   - **Data Inicial:** início do mês corrente;
   - **Data Final:** data do dia.
4. Clicar em **Buscar** e validar o resumo superior e a coluna **Status** (verde = sucesso; vermelho = erro).

### 3.2. Verificação Complementar — Relatório de Transações do TISS
1. Navegar em: `HRP Unimed > Atendimento > Solicitação de Procedimentos > Relatórios > Relatório de Transações do TISS`.
2. Filtrar **Tipo de mensagem:** `Solicitação de Demonstrativo de Retorno`, **Data Inicial:** início do mês corrente e **Data Final:** data do dia.
3. Clicar em **Buscar** e conferir o **Status** apenas caso haja transações enviadas por prestadores via TISS (ausência de registros é comportamento esperado).

### 3.3. Abertura de Chamado para a Federação Minas (em caso de erro)
1. Acessar `https://servicedesk.unimedmg.coop.br/index.x` (login *Usuário Local* para Singulares).
2. Navegar em `Service Desk > Chamado > Novo Chamado`.
3. Classificação: `Gestão de Tecnologia da Informação > Sistemas de informação > HRP Unimed > Atendimento - HRP Unimed > Assistencial > Sustentação Assistencial > Atendimento - SLA (até 15 dias úteis)`.
4. Preencher os campos obrigatórios (incluindo *Campos Personalizados*) e anexar o print da tela de erro / detalhes da transação.
