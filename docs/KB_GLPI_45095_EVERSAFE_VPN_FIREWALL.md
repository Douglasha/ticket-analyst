# Base de Conhecimento GLPI — Artigo #104 (Chamado #45095)

> [!NOTE]
> **Artigo Registrado no GLPI:** **[ID #104](http://192.168.41.125/front/knowbaseitem.form.php?id=104)**  
> **Chamado Vinculado:** **[#45095](http://192.168.41.125/front/ticket.form.php?id=45095)** (Tatiane Marisa de Carvalho — Auditoria)  
> **Categoria no GLPI:** `REDES` (ID **25**) | **Vínculo:** `KnowbaseItem_Item` ID **#45**  
> **Artigos Relacionados:** KB #47 (*Procedimentos Relacionados a FireWall - EverSafe*) e KB #46 (*Controle Operacional e Procedimento de Backup - EverSafe*)

## Resumo Técnico

Documenta o diagnóstico e a tratativa de falhas de conexão de **VPNs externas** (ex.: **VPN de Piumhi**, Santa Casa ou terceiros) originadas a partir da rede corporativa da Unimed Sudoeste de Minas, considerando a arquitetura de segurança de borda **FortiGate NGFW** e **EDR/XDR** operada sob contrato com a **EverSafe**:

1. **Categoria Oficial do Chamado:** `T.I > IR > Administração de Redes > VPN e Acesso Remoto` (**ID 87**);
2. **Coleta Inicial:** Cliente VPN utilizado, IP/FQDN e portas de destino, IP interno da estação / HopToDesk, print do erro e horário exato do teste;
3. **Diagnóstico FortiGate (`T.I > IR`):** Análise de `Forward Traffic`, `Application Control` (`Proxy/VPN`), `IPS`, `SSL Inspection` e verificação de exigência de IP público fixo (*whitelist* / regra PBR-SD-WAN entre os links `177.43.124.18` e `138.59.236.187`);
4. **Acionamento EverSafe:** Envio de origem, destino, portas, logs e justificativa para liberação controlada sob princípio do menor privilégio;
5. **Validação:** Teste de conexão e acesso aos recursos remotos junto ao solicitante.
