# Base de Conhecimento GLPI — Artigo #117 (`KB-GLPI-KBPREVIEW-01`)

> [!NOTE]
> **Artigo Registrado no GLPI:** **[ID #117](http://192.168.41.125/front/knowbaseitem.form.php?id=117)**  
> **Categoria no GLPI:** `GLPI` (ID **21**) | **Vínculo Categoria:** ID **#133**  
> **Alvo (Visibilidade):** Entidade Raiz recursiva (`Entity_KnowbaseItem` ID **#51**) | **FAQ:** Sim (`is_faq = 1`)

## Resumo do Artigo Publicado

Documenta o diagnóstico, a solução corretiva e a regra permanente de prevenção para o bug do GLPI 11 em que artigos da Base de Conhecimento aparecem na busca de acompanhamentos/soluções **sem os botões `✓` (*Usar esta entrada*) e `👁` (*Pré-visualização*)**:

1. **Causa Raiz:** O conversor HTML → texto do GLPI usado na prévia `.knowbaseitem-content-preview` converte espaços dentro de tags `<blockquote>` em espaços inquebráveis (`&gt;&nbsp;...`), esticando a coluna Flexbox `.col` (sem `min-width: 0`) e empurrando `<div class="col-auto">` (`✓` e `👁`) para fora da janela;
2. **Diagnóstico Rápido (`F12`):** Confirmar que `button.use-knowbaseitem` e `button.view-knowbaseitem` existem no HTML da linha e que há sequências `&gt;&nbsp;...` na prévia;
3. **Correção Definitiva nos Artigos:** Substituir `<blockquote style="...">...</blockquote>` por `<div style="...">...</div>` mantendo 100% da aparência visual (9 artigos corrigidos em lote em 30/12/2026: `#91, #92, #94, #103, #105, #106, #112, #115 e #116`);
4. **Prevenção Permanente (Padrão Unimed):** Nunca usar `<blockquote>` em novos artigos da Base de Conhecimento — utilizar exclusivamente `<div style="...">` para caixas de destaque (Verde Unimed `#007a52`, Âmbar `#d99b00` ou Vermelho `#dc3545`), além da opção de blindagem global via CSS personalizado no GLPI.
