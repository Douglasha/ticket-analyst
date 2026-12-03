# Base de Conhecimento GLPI — Artigo #103

> [!NOTE]
> **Artigo Registrado no GLPI com Sucesso:** ID **#103**  
> **Chamado Vinculado:** [#45024](http://192.168.41.125/front/ticket.form.php?id=45024) (Mayra Morais — Hospital > Auditoria)  
> **Link Direto do Artigo no GLPI:** [Base de Conhecimento #103](http://192.168.41.125/front/knowbaseitem.form.php?id=103)  
> **Categoria no GLPI:** `Nextcloud` (ID **35**)  
> **Vínculo do Item:** `KnowbaseItem_Item` ID **#44**  
> **Visibilidade:** Publicado na Base de Conhecimento, FAQ e Catálogo de Serviços (`is_faq: 1`, `show_in_service_catalog: 1`)

---

## 1. Identificação e Metadados

| Parâmetro | Detalhe |
| :--- | :--- |
| **Título do Artigo** | Nextcloud - Pasta Não Abre: "O provedor do arquivo de nuvem não está em execução" (Aplicação Local Fechada) |
| **Identificador Técnico** | `KB-NEXTCLOUD-VFS-01` / `PB-UNI-02` |
| **Sistema** | Nextcloud Desktop Client (Windows — Arquivos Virtuais / VFS) |
| **Chamado de Origem** | [#45024](http://192.168.41.125/front/ticket.form.php?id=45024) (Mayra Morais — Hospital > Auditoria) |
| **Causa Raiz** | Aplicativo desktop local do Nextcloud fechado / não iniciado na estação Windows |

---

## 2. Sintoma e Causa Raiz

Ao tentar abrir uma pasta compartilhada sincronizada do **Nextcloud** no Windows Explorer (ex.: `C:\Users\mmorais\Nextcloud\AUDITORIA`), o Windows exibe:

> **O local não está disponível**  
> `C:\Users\<usuario>\Nextcloud\<PASTA>` não está acessível.  
> **O provedor do arquivo de nuvem não está em execução.**

O cliente desktop do Nextcloud usa **Arquivos Virtuais (Virtual Files / VFS)**. Quando o aplicativo está fechado localmente na estação de trabalho, o provedor de arquivos em nuvem do Windows para de responder e bloqueia o acesso às pastas até que o aplicativo seja reaberto.

---

## 3. Solução Imediata e Prevenção

1. Verificar na bandeja do sistema (canto inferior direito, setinha `^` *Mostrar ícones ocultos*) se o ícone do **Nextcloud** está ausente;
2. Abrir o **Menu Iniciar**, digitar **`Nextcloud`** e clicar no aplicativo para executá-lo;
3. Aguardar o ícone aparecer próximo ao relógio com status **verde (sincronizado)** e abrir a pasta novamente;
4. **Prevenção:** Em **Configurações > Geral** do Nextcloud Desktop, ativar **"Iniciar ao inicializar o sistema"** (*Launch on System Startup*) e conferir no Gerenciador de Tarefas (*Aplicativos de inicialização*) se está **Habilitado**.
