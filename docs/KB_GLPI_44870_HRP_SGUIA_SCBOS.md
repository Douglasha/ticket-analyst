# Base de Conhecimento GLPI — Artigo #101

> [!NOTE]
> **Artigo Registrado no GLPI com Sucesso:** ID **#101**  
> **Chamado Vinculado:** [#44870](http://192.168.41.125/front/ticket.form.php?id=44870) (Viviane Souza — Núcleo Passos / Obs.: Gabriela Silva Reis)  
> **Link Direto do Artigo no GLPI:** [Base de Conhecimento #101](http://192.168.41.125/front/knowbaseitem.form.php?id=101)  
> **Categoria no GLPI:** `HRP Unimed > Querys` (ID 17) & `T.I > BD > Administração de Banco de Dados > Alteração de Dados / Ajustes SQL Pontuais` (ID 148)  
> **Vínculo do Item:** `KnowbaseItem_Item` ID **#42**

---

## 1. Identificação e Metadados Técnicos

| Parâmetro | Detalhe |
| :--- | :--- |
| **Título do Artigo** | HRP - Alteração de CBO do Prestador Executante em Guias de Lote via Banco de Dados (IDE Engine - Tabela sguia) |
| **Identificador Técnico** | `KB-HRP-SGUIA-SCBOS-01` / `PB-UNI-81` |
| **Sistema / Versão** | ERP HRP Unimed (Módulo de Processamento de Guias e Faturamento / Engine 82.0.19) |
| **Tabela do Banco** | `sguia` (Campos: `chave`, `versao`, `scbos`, `numerolote`) |
| **Ambiente de IDE** | `UNI256:80 - Engine 82.0.19` (Console SQL `iDBC s[Q]` / `Executing iDBCSql`) |
| **Solicitante / Setor** | Viviane Souza — Núcleo Passos (Obs.: Gabriela Silva Reis) |
| **Lote Alvo** | `211589943` |
| **CBO / Chave Aplicada** | `2251.70 - Médico generalista` (`225170`) → Chave **`-1895913772`** |
| **Status no GLPI** | Publicado na Base de Conhecimento e Vinculado ao Chamado #44870 |

---

## 2. Cenário e Justificativa Operacional

No processamento de guias e fechamento de lotes no **HRP Unimed**, pode surgir a necessidade de preencher ou corrigir em massa o **CBO (Classificação Brasileira de Ocupações)** no campo do **prestador executante** de todas as guias vinculadas a um lote específico (por exemplo, alteração de `2251.25 - Médico clínico` para `2251.70 - Médico generalista` no lote `211589943`).

Como a correção individual via interface web demanda esforço manual repetitivo em lotes volumosos ou pode encontrar bloqueios operacionais, a equipe de Banco de Dados de T.I. realiza a consulta filtrada e atualização do campo `scbos` diretamente na tabela `sguia` através da **IDE Engine do HRP Unimed**.

---

## 3. Parâmetros e Mapeamento de Chave CBO

- **Número do Lote:** `211589943`
- **CBO Anterior (Exemplo Registrado em Auditoria):** `2251.25 - Médico clínico`
- **Novo CBO Solicitado (Prestador Executante):** `2251.70 - Médico generalista` (código `225170`)
- **Chave do CBO no Banco (`scbos`):** **`-1895913772`**

---

## 4. Passo a Passo da Execução Técnica na IDE Engine

### Etapa 1: Acesso à IDE Engine e Consulta Filtrada na Tabela `sguia`
1. Abrir a aplicação **IDE Engine** do HRP Unimed (servidor `UNI256:80 - Engine 82.0.19`);
2. Acessar a aba de consulta e execução SQL: **`iDBC s[Q]`**;
3. Executar a query de consulta para listar apenas as guias do lote cujo campo `scbos` ainda está diferente da chave de destino (`-1895913772`):

```sql
select chave,versao,scbos,numerolote 
from sguia 
where numerolote =('211589943') and scbos <> -1895913772;
```

4. **Conferência das Colunas Retornadas na Grid:**
   - **`chave`:** Identificador primário único da guia no banco de dados;
   - **`versao`:** Versão de concorrência / lock otimista do registro (ex.: `81.681.042`);
   - **`scbos`:** Chave do CBO vinculada ao prestador executante na guia;
   - **`numerolote`:** Número do lote (`211589943`).

---

### Etapa 2: Atualização do Campo `scbos`
1. Na grid de dados da ferramenta `iDBC s[Q]`, alterar o valor da coluna **`scbos`** para **`-1895913772`** (*2251.70 - Médico generalista*);
2. Salvar as alterações na IDE (ou executar o comando `UPDATE` equivalente com controle transacional e incremento de versão):

```sql
-- Exemplo de comando equivalente via SQL:
update sguia 
set scbos = -1895913772, versao = versao + 1 
where numerolote = ('211589943') and scbos <> -1895913772;

commit;
```

---

## 5. Trilha de Auditoria e Conformidade (Tabela ILOG)

As modificações executadas no console da IDE Engine geram registros automáticos na tabela de auditoria `ILOG` do HRP Unimed:

| Data / Hora | Usuário | Operação | Valor Anterior | Novo Valor | Versão | Referência | Tabela |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **01/12/2026 08:03:05** | **damaral** | Registro alterado | `2251.25 - Médico clínico` | `2251.70 - Médico generalista` | 81.681.042 | Executing iDBCSql | ILOG |

---

## 6. Validação e Conclusão do Atendimento

1. Reexecutar a consulta inicial (`select chave,versao,scbos,numerolote from sguia where numerolote =('211589943') and scbos <> -1895913772`); o retorno com **0 registros** confirma que todas as guias do lote já possuem o CBO `-1895913772` aplicado;
2. Validar por amostragem no **HRP Unimed** se o campo de CBO do prestador executante nas guias do lote `211589943` exibe **`2251.70 - Médico generalista`**;
3. Notificar a solicitante (**Viviane Souza — Núcleo Passos**) no chamado do GLPI confirmando a conclusão do ajuste.

---

> [!TIP]
> **Boas Práticas de Banco de Dados:** A cláusula `and scbos <> -1895913772` é essencial tanto para isolar apenas as guias pendentes de correção dentro do lote quanto para servir como query de verificação final (0 linhas = 100% concluído).
