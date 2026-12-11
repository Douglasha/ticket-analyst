# Base de Conhecimento GLPI — Artigo #107

> [!NOTE]
> **Artigo Registrado no GLPI:** **[ID #107](http://192.168.41.125/front/knowbaseitem.form.php?id=107)**  
> **Chamado Vinculado:** **[#45375](http://192.168.41.125/front/ticket.form.php?id=45375)** (Priscila Campolina Santos — Auditoria)  
> **Categoria no GLPI:** `REDES` (ID **25**) | **Vínculo:** `KnowbaseItem_Item` ID **#47**  
> **Artigo Relacionado:** KB #104 (*Firewall FortiGate / EverSafe — Diagnóstico e Liberação de VPN Externa*)

## Parâmetros Oficiais (`SCPIUMHI`)

- **Provedor VPN:** `Windows (interno)`
- **Nome da conexão:** `SCPIUMHI`
- **Servidor:** `187.94.253.247`
- **Tipo de VPN:** `Protocolo PPTP` (`TCP 1723` + `GRE 47`)
- **Informações de entrada:** `Nome de usuário e senha`
- **Logins cadastrados (Auditoria):** `tatiane.unimed`, `priscila.unimed`, `gabriel.unimed` *(senha individual de cada usuário)*
- **Endereço do sistema após conectar:** `http://192.168.1.242:7051`

## Resumo do Procedimento
1. Menu Iniciar → digitar `vpn` → **Configurações de VPN**;
2. **Rede e Internet > VPN** → clicar em **Adicionar VPN**;
3. Preencher `Windows (interno)`, `SCPIUMHI`, `187.94.253.247`, `Protocolo PPTP` e `Nome de usuário e senha`;
4. Inserir login e senha individual, marcar **Lembrar minhas informações de entrada** e clicar em **Salvar**;
5. Conectar em `SCPIUMHI`, acessar `http://192.168.1.242:7051` no navegador e desconectar a VPN ao concluir a auditoria.
