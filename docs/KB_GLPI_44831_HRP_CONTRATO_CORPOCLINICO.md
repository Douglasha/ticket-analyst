# Base de Conhecimento GLPI — Artigo #100

> [!NOTE]
> **Artigo Registrado no GLPI com Sucesso:** ID **#100**  
> **Chamado Vinculado:** [#44831](http://192.168.41.125/front/ticket.form.php?id=44831) (Frederico Roosevelt — Faturamento)  
> **Link Direto do Artigo no GLPI:** [Base de Conhecimento #100](http://192.168.41.125/front/knowbaseitem.form.php?id=100)  
> **Categoria no GLPI:** `HRP Unimed > Querys` (ID 17) & `T.I > BD > Administração de Banco de Dados > Alteração de Dados / Ajustes SQL Pontuais` (ID 148)  
> **Vínculo do Item:** `KnowbaseItem_Item` ID **#41**

---

## 1. Identificação e Metadados Técnicos

| Parâmetro | Detalhe |
| :--- | :--- |
| **Título do Artigo** | HRP - Alteração de Corpo Clínico e Ordem em Contrato de Prestador via Banco de Dados (IDE Engine - Tabela contrato) |
| **Identificador Técnico** | `KB-HRP-CONTRATO-01` / `PB-UNI-80` |
| **Sistema / Versão** | ERP HRP Unimed (Módulo de Cadastro de Prestadores de Serviço / Contratos / Engine 82.0.19) |
| **Tabela do Banco** | `contrato` (Campos: `chave`, `versao`, `codigo`, `nome`, `scorpoclinico`, `inicio`, `ordem`, `fim`) |
| **Ambiente de IDE** | `UNI256:80 - Engine 82.0.19` (Console SQL `iDBC s[Q]` / `Executing iDBCSql`) |
| **Solicitante / Setor** | Frederico Roosevelt — Faturamento |
| **Prestador Envolvido** | `16000035 - Salubela Serviços Medicos Especializados Ltda` |
| **Chave do Contrato** | `194211223` |
| **Status no GLPI** | Publicado na Base de Conhecimento e Vinculado ao Chamado #44831 |

---

## 2. Cenário e Justificativa Operacional

No **HRP Unimed**, no cadastro de **Prestadores de Serviço > Cadastro > Contratos**, as regras contratuais e priorizações de prestadores (como `16000035 - Salubela Serviços Medicos Especializados Ltda`) definem o direcionamento de cobranças, rateios e parametrizações de corpo clínico nas rotinas de faturamento e produção médica.

Quando ocorrem divergências na parametrização contratual (como ordem com prioridade residual `99` ou corpo clínico indevidamente parametrizado como *Aberto* em vez de *Fechado*) e as alterações precisam de retificação direta ou com efeito retroativo sem recriação do contrato, a equipe de Banco de Dados de T.I. realiza a retificação dos campos diretamente na tabela `contrato` através da **IDE Engine do HRP Unimed**.

---

## 3. Identificação do Registro e Mapeamento dos Ajustes

- **Caminho no HRP Unimed:** `Prestadores de Serviço > Pesquisa Prestador > Cadastro > Contratos`
- **Prestador de Serviço:** `16000035 - Salubela Serviços Medicos Especializados Ltda (63.720.8...)`
- **Chave Primária do Contrato:** `194211223`
- **Ajustes Realizados:**
  1. **Coluna `scorpoclinico` (Corpo Clínico):** Alterado de `"A"` (*Aberto*) para **`"F"`** (*Fechado*);
  2. **Coluna `ordem` (Prioridade de Ordenação):** Alterado de `99` para **`10`**.

---

## 4. Passo a Passo da Execução Técnica na IDE Engine

### Etapa 1: Acesso à IDE Engine e Consulta SQL na Tabela `contrato`
1. Abrir a aplicação **IDE Engine** do HRP Unimed (servidor `UNI256:80 - Engine 82.0.19`);
2. Acessar a aba de consulta e execução SQL: **`iDBC s[Q]`**;
3. Executar o comando de consulta (SELECT) para localizar o registro exato do contrato pela chave primária informada:

```sql
select chave,versao,codigo,nome,scorpoclinico,inicio,ordem,fim 
from contrato 
where chave in ('194211223');
```

4. **Conferência das Colunas Retornadas na Grid:**
   - **`chave`:** `194211223` (identificador primário único do contrato no banco);
   - **`versao`:** Versão de concorrência / lock otimista do registro;
   - **`codigo` / `nome`:** Identificação do contrato / modalidade de credenciamento;
   - **`scorpoclinico`:** Status do corpo clínico (`"A"` = Aberto / `"F"` = Fechado);
   - **`ordem`:** Prioridade de ordenação do contrato (`99` = residual, `10` = prioritário);
   - **`inicio` / `fim`:** Período de vigência contratual.

---

### Etapa 2: Atualização dos Campos `scorpoclinico` e `ordem`
1. Na grid de dados da ferramenta `iDBC s[Q]`, selecionar a linha do contrato correspondente à chave `194211223`;
2. Na coluna **`scorpoclinico`**, alterar o valor de `"A"` para **`"F"`**;
3. Na coluna **`ordem`**, alterar o valor de `99` para **`10`**;
4. Salvar a modificação diretamente na ferramenta da IDE (ou executar o comando UPDATE equivalente com controle transacional e incremento de versão):

```sql
-- Exemplo de comando equivalente via SQL:
update contrato 
set scorpoclinico = 'F', ordem = 10, versao = versao + 1 
where chave in ('194211223');

commit;
```

---

## 5. Trilha de Auditoria e Conformidade (Tabela Ilog)

As modificações executadas no console da IDE Engine geraram registros automáticos na tabela de auditoria `ILOG` do HRP Unimed, garantindo total rastreabilidade das operações de banco:

| Data / Hora | Usuário | Campo | Operação | Valor Anterior | Novo Valor | Versão | Referência | Tabela |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **30/11/2026 10:52:45** | **damaral** | Corpo Clínico | Registro alterado | `Aberto` | `Fechado` | 81.636.205 | Executing iDBCSql | ILOG |
| **30/11/2026 10:49:39** | **damaral** | Ordem | Registro alterado | `99` | `10` | 81.635.318 | Executing iDBCSql | ILOG |

---

## 6. Validação e Conclusão do Atendimento

1. Acessar o sistema **HRP Unimed Web**: menu `Prestadores de Serviço > Pesquisa Prestador`;
2. Localizar o prestador `16000035 - Salubela Serviços Medicos Especializados Ltda`;
3. Acessar a aba **Contratos** e certificar-se de que o campo **Ordem** exibe `10` e a coluna/parâmetro **Corpo Clínico** consta como `Fechado`;
4. Notificar o solicitante do Faturamento (**Frederico Roosevelt**) no chamado do GLPI confirmando a conclusão dos ajustes no contrato para continuidade das rotinas operacionais.

---

> [!TIP]
> **Boas Práticas de Banco de Dados:** Sempre execute a consulta filtrando pela chave primária exata (`where chave in ('194211223')`) para validar os dados antes da edição na grid ou execução de comando SQL, prevenindo impactos em outros contratos do prestador ou de outras unidades.
