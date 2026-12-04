# Base de Conhecimento GLPI — Artigo #46 (Atualizado)

> [!NOTE]
> **Artigo Atualizado no GLPI:** **[ID #46](http://192.168.41.125/front/knowbaseitem.form.php?id=46)**  
> **Título:** *Controle Operacional e Procedimento de Backup - EverSafe (Veeam / Backblaze B2)*  
> **Documento Base:** Controle Operacional de Backup — Versão `1.0` (`2025-11-12`) | Admin: Lucas de Souza Silva | Operadores: Equipe de Suporte **EverSafe**

## Resumo da Infraestrutura Documentada

- **Aplicações Críticas:** Tier 1: `SGH` (RTO/RPO `<0` CDP, VMware/Firebird); Tier 2: `Nextcloud`, `Benner`, `GLPI` (RTO `2h`, RPO `1h`); Tier 3: `MySQL` (RTO `6h`, RPO `3h`).
- **Repositórios:** Cópia 1 Local (`10TB`, Disco Hardened, Imutável: Sim); Cópia 2 Offsite **Backblaze B2** (`Object Storage`, Imutável/Air-Gapped/Offline: Sim).
- **Servidores Veeam (Linux):** `Backup Server` (`192.168.41.245`, 12 vCPU, 24GB RAM, PostgreSQL Local), `VMware Proxy01` (`192.168.41.226`), `VMware Proxy02` (`192.168.41.227`), `Proxmox Proxy01` (`192.158.41.225` — conferir se `192.168.41.225`), `CDP Proxy01` (`192.168.41.228`), `CDP Proxy02` (`192.168.41.229`).
- **Jobs Ativos (Retenção 7d/30d, validados pela EverSafe):** `unmsm-benner`, `unmsm-glpi`, `unmsm-nextcloud` (1h), `unmsm-mysql` (3h), `unmsm-sgh` (21h), `unmsm-vmware-r620` (22h), `unmsm-cpd-sgh` (CDP contínuo).
- **Controles de Segurança:** Física/Data Center, MFA, RBAC, EDR/XDR, Veeam Threat Center, Criptografia At Rest/In Transit, Repositório Imutável/Hardened e gMSA ativos; evolução contínua mapeada em segmentação de rede, Veeam One, 3ª cópia, patching, Health Check/Malware Detection nos jobs e cronograma de Testes de Restauração.
