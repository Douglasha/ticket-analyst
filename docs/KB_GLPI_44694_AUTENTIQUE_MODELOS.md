# Base de Conhecimento GLPI — Artigo #102

> [!NOTE]
> **Artigo Registrado no GLPI com Sucesso:** ID **#102**  
> **Chamado Vinculado:** [#44694](http://192.168.41.125/front/ticket.form.php?id=44694) (Rosy Ellen Freire Viana — Laboratório Unimed)  
> **Link Direto do Artigo no GLPI:** [Base de Conhecimento #102](http://192.168.41.125/front/knowbaseitem.form.php?id=102)  
> **Categoria no GLPI:** `Apps Externos > Autentique` (**ID 38** — subcategoria criada abaixo de `Apps Externos` ID 10)  
> **Vínculo do Item:** `KnowbaseItem_Item` ID **#43**  
> **Visibilidade:** Publicado na Base de Conhecimento, FAQ e Catálogo de Serviços (`is_faq: 1`, `show_in_service_catalog: 1`)

---

## 1. Identificação e Metadados

| Parâmetro | Detalhe |
| :--- | :--- |
| **Título do Artigo** | Autentique - Como Criar e Editar Modelos Dinâmicos de Documentos (TCLE, Termos e Contratos) |
| **Identificador Técnico** | `KB-AUTENTIQUE-MODELOS-01` / `PB-UNI-82` |
| **Sistema** | Autentique — Plataforma de Assinatura Digital ([painel.autentique.com.br/documentos/novo](https://painel.autentique.com.br/documentos/novo)) |
| **Chamado de Origem** | [#44694](http://192.168.41.125/front/ticket.form.php?id=44694) — *Novos Termos de Consentimento (TCLE)* |
| **Solicitante / Setor** | Rosy Ellen Freire Viana — Laboratório Unimed |
| **Documentação Técnica Original** | Luiz Fernando Moura Piantino (`lpiantino`) |

---

## 2. Passo a Passo — Criação e Edição de Modelos Dinâmicos no Autentique

Use este procedimento para transformar um arquivo aprovado do Microsoft Word (como Termos de Consentimento Livre e Esclarecido — TCLE, contratos e declarações) em um **Modelo Dinâmico reutilizável** para envio e assinatura eletrônica. *(No GLPI, o Artigo #102 contém as 6 capturas de tela oficiais destacadas em cada etapa.)*

1. **Acesse a área da sua organização e inicie um novo documento:** Na tela **Documentos**, selecione o grupo do seu setor em **Organização** (ex.: *Laboratório Unimed*) e clique em **Novo documento**.
2. **Abra o editor de modelos:** Na tela `/documentos/novo`, clique na aba **Modelos de documento** e depois em **Novo modelo** (*Beta*).
3. **Selecione e copie o texto no Word:** Abra a versão aprovada do documento no Microsoft Word, selecione do título até a última linha e pressione **`Ctrl + C`** (ou clique em **Copiar**).
4. **Cole e revise no Autentique:** Clique na área central do editor de **Modelos dinâmicos** e pressione **`Ctrl + V`**. Revise título, parágrafos, listas e espaçamentos; se o cabeçalho, logo ou tabela perderem a formatação, ajuste pela barra superior do editor.
5. **Insira e configure os campos dinâmicos:**
   - Em **Campos de texto**, arraste um campo padrão (ex.: *Nome completo*, *CPF*, *Data de nascimento*) até o ponto exato do texto, ou clique em **`{} Criar campo`** para criar um campo personalizado;
   - Clique no campo inserido para abrir **Opções do campo** e defina **Preenchido por** (*Criador do documento* ou *Signatário*), **Nome do campo**, **Tipo de campo** e ative **Obrigatório** quando necessário.
6. **Revise e salve o modelo:** Revise o texto e a posição dos campos, clique em **Salvar** no canto superior esquerdo e confirme que o modelo aparece listado em **Modelos de documento**.

---

## 3. Dicas e Boas Práticas

- **Autonomia dos Setores:** As equipes com acesso à organização do setor no Autentique podem criar e editar modelos (como novos TCLEs) de forma autônoma.
- **Organização Correta:** Sempre confirme a seleção da **Organização** antes de criar um novo modelo para que toda a equipe o visualize.
- **Permissões de Acesso:** Se o colaborador não visualizar a aba *Modelos de documento* ou sua organização, abrir chamado em `T.I > ST > Acesso e Permissões` informando o e-mail cadastrado no Autentique.
