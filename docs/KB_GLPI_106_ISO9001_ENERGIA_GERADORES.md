# Base de Conhecimento GLPI — Artigo #106

> [!NOTE]
> **Artigo Registrado no GLPI com Sucesso:** ID **#106**  
> **Link Direto do Artigo no GLPI:** [Base de Conhecimento #106](http://192.168.41.125/front/knowbaseitem.form.php?id=106)  
> **Chamado de Referência Vinculado:** [#45316](http://192.168.41.125/front/ticket.form.php?id=45316) (vínculo `KnowbaseItem_Item` ID **#46**)  
> **Categoria no GLPI:** `Manuais T.I` (ID **19**, vínculo `KnowbaseItem_KnowbaseItemCategory` ID **#122**)  
> **Modelo de Solução Vinculado:** [Modelo de Solução #17 — Queda de Energia / Acionamento do Gerador (T.I.)](http://192.168.41.125/front/solutiontemplate.form.php?id=17)  
> **Visibilidade:** Publicado na Base de Conhecimento, FAQ e Catálogo de Serviços (`is_faq: 1`, `show_in_service_catalog: 1`)

---

## 1. Identificação e Enquadramento ISO 9001:2015

| Parâmetro | Detalhe |
| :--- | :--- |
| **Título do Artigo** | Energia e Geradores - Registro de Queda de Energia e Acionamento do Gerador no GLPI (Conformidade ISO 9001) |
| **Identificador Técnico** | `KB-IR-ENERGIA-ISO9001-01` |
| **Área Responsável** | Infraestrutura e Redes (`T.I > IR`) |
| **Norma de Referência** | ABNT NBR ISO 9001:2015 (Requisitos `6.1`, `7.1.3`, `8.5.1` e `10.2`) |

---

## 2. Categorização Oficial no GLPI

- **Evento padrão (monitoramento):** `T.I > IR > Energia e Geradores > Monitoramento de Geradores`
- **Falha de redundância / chaveamento (QTA):** `T.I > IR > Energia e Geradores > Manutenção em Sistemas de Redundância`
- **Falha em nobreak / UPS:** `T.I > IR > Energia e Geradores > Teste/Manutenção de Nobreaks/UPS`

---

## 3. Resumo do Fluxo Operacional

1. **Abrir o chamado e vincular obrigatoriamente o ativo `Gerador`:** no formulário *Infraestrutura e Redes* (`Monitoramento de Geradores`), preencher Localização `Unimed > Gerador` e selecionar obrigatoriamente o ativo **`Gerador`** (Ativo de Infraestrutura, conforme [Chamado #45316](http://192.168.41.125/front/ticket.form.php?id=45316)), garantindo a consolidação no histórico do ativo para auditorias ISO 9001 (item 7.1.3).
2. **Validar a infraestrutura de T.I.:** anotar horários de queda/retorno, tempo em gerador, atuação dos nobreaks/UPS, estabilidade de servidores, switches, firewall, links e sistemas críticos (SGH, HRP Unimed, GLPI, VoIP).
3. **Registrar intercorrências (requisito 10.2):** caso haja qualquer falha, abrir chamado corretivo vinculado e acionar os responsáveis.
4. **Encerrar usando o Modelo de Solução `#17`:** confirmar que o ativo **`Gerador`** consta na aba **Itens**, selecionar `Queda de Energia / Acionamento do Gerador (T.I.)` na aba **Solução** do GLPI (não confundir com o modelo `#3 - Gerador` da Manutenção Predial) e preencher data, horários e tempo total em gerador.
