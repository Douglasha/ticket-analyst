# Base de Conhecimento GLPI — Artigo #99

> [!NOTE]
> **Artigo Registrado no GLPI com Sucesso:** ID **#99**  
> **Chamado Vinculado:** [#44827](http://192.168.41.125/front/ticket.form.php?id=44827) (Ana Paula Silva Braga — Faturamento / Obs.: Frederico Roosevelt)  
> **Categoria no GLPI:** `HRP Unimed > Querys` (ID 17) & `T.I > BD > Administração de Banco de Dados > Alteração de Dados / Ajustes SQL Pontuais` (ID 148)  
> **Vínculo do Item:** `KnowbaseItem_Item` ID **#40**

---

## 1. Identificação e Metadados Técnicos

| Parâmetro | Detalhe |
| :--- | :--- |
| **Título do Artigo** | HRP - Alteração de Contrato de Beneficiário em Guia via Banco de Dados (IDE Engine - Tabela sguia) |
| **Identificador Técnico** | `KB-HRP-SGUIA-01` / `PB-UNI-79` |
| **Sistema / Versão** | ERP HRP Unimed (Módulo de Faturamento e Processamento de Guias / Engine 82.0.19) |
| **Tabela do Banco** | `sguia` (Campos: `chave`, `versao`, `classe`, `CONTRATODEBENEFICIARIO`, `NUMEROGUIAPRESTADOR`) |
| **Ambiente de IDE** | `UNI256:80 - Engine 82.0.19` (Console SQL `iDBC s[Q]` / `Executing iDBCSql`) |
| **Solicitante / Setor** | Ana Paula Silva Braga — Faturamento |
| **Status no GLPI** | Publicado na Base de Conhecimento e Vinculado ao Chamado #44827 |

---

## 2. Cenário e Justificativa Operacional

Em rotinas de faturamento e auditoria de contas de intercâmbio no **HRP Unimed**, uma guia de prestador pode ser gerada ou vinculada inicialmente a uma operadora/contrato incorreto (por exemplo, `9972 - FED DO EST DO RIO DE JANEIRO` / Unimed FERJ) quando o atendimento efetivo pertence a outra cooperativa de destino (por exemplo, `9517 - Unimed do Brasil Confederação Nacional das Cooperativas Médicas`).

Quando a interface web do sistema bloqueia a alteração do contrato de beneficiário na guia ou o prazo de fechamento da competência exige correção imediata para transmissão, a equipe de Banco de Dados de T.I. realiza a retificação pontual do campo `CONTRATODEBENEFICIARIO` diretamente na tabela `sguia` utilizando o console SQL da **IDE Engine do HRP Unimed**.

---

## 3. Identificação da Guia e Mapeamento de Contratos

- **Número da Guia do Prestador:** `210929509`
- **Contrato / Operadora Anterior:** `9972 - FED DO EST DO RIO DE JANEIRO` (Unimed FERJ)
- **Novo Contrato Solicitado:** `9517 - Unimed do Brasil Confederação Nacional das Cooperativas Médicas`
- **Chave do Novo Contrato no Banco de Dados:** `193568141`

---

## 4. Passo a Passo da Execução Técnica

### Etapa 1: Acesso à IDE Engine e Consulta SQL na Tabela `sguia`
1. Abrir a aplicação **IDE Engine** do HRP Unimed (servidor `UNI256:80 - Engine 82.0.19`);
2. Acessar a aba de consulta e execução SQL: **`iDBC s[Q]`**;
3. Executar o comando de consulta (SELECT) para localizar o registro da guia, conferindo a chave primária, a versão de concorrência e o contrato atual:

```sql
select chave, versao, classe, CONTRATODEBENEFICIARIO 
from sguia 
where NUMEROGUIAPRESTADOR in ('210929509');
```

4. **Conferência das Colunas Retornadas:**
   - **`chave`:** Identificador único primário da guia no banco;
   - **`versao`:** Versão de concorrência / lock otimista do registro (ex.: `81.633.071`);
   - **`classe`:** Classe de beneficiário associada;
   - **`CONTRATODEBENEFICIARIO`:** Chave do contrato atual (`9972 - FED DO EST DO RIO DE JANEIRO`).

---

### Etapa 2: Atualização do Campo `CONTRATODEBENEFICIARIO`
1. Na grid de dados da ferramenta `iDBC s[Q]`, selecionar a célula da coluna **`CONTRATODEBENEFICIARIO`** na linha da guia consultada;
2. Informar a nova chave correspondente à Unimed do Brasil: **`193568141`** (Código `9517`);
3. Salvar a modificação diretamente na ferramenta da IDE (ou executar o comando equivalente via comando UPDATE com controle transacional e incremento de versão):

```sql
-- Exemplo de comando equivalente via SQL:
update sguia 
set CONTRATODEBENEFICIARIO = '193568141', versao = versao + 1 
where NUMEROGUIAPRESTADOR in ('210929509');

commit;
```

---

## 5. Trilha de Auditoria e Conformidade (Tabela Ilog)

A alteração realizada via IDE Engine é devidamente registrada na trilha de auditoria e conformidade do HRP Unimed:

| Data / Hora | Usuário | Operação | Valor Anterior | Novo Valor | Versão | Referência |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **30/11/2026 10:00:17** | **damaral** | Registro alterado | `9972 - FED DO EST DO RIO DE JANEIRO` | `9517 - Unimed do Brasil Confederação Nacional das Cooperativas Médicas` | 81.633.071 | Executing iDBCSql |

---

## 6. Validação e Conclusão do Atendimento

1. Acessar o sistema **HRP Unimed** no módulo de pesquisa e processamento de guias;
2. Localizar a guia pelo número do prestador (`210929509`) e certificar-se de que o campo **Contrato** agora exibe **`9517 - Unimed do Brasil`**;
3. Notificar a solicitante do Faturamento no chamado do GLPI confirmando a alteração para viabilizar a transmissão da fatura dentro da competência.

---

> [!TIP]
> **Rastreabilidade e Segurança:** Sempre utilize a cláusula `where NUMEROGUIAPRESTADOR in ('...')` especificando a guia exata demandada, validando a chave antes e após a alteração.
