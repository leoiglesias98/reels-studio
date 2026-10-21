# Modelos e persistência local

## Uso

1. Importe/analise vídeos e monte a composição no Estúdio. Em **Meus modelos**, clique **Salvar modelo**, escolha um nome (1–80 caracteres) e confirme. A configuração atualmente exibida (Em edição ou Aplicado) é a fonte da gravação.
2. **Abrir modelos** permite buscar pelo nome, listar em páginas de 12, renomear, duplicar ou excluir. Não há modelos genéricos obrigatórios nem limite de 50 modelos/vídeos. Nomes iguais são permitidos; ID/revisão distinguem registros.
3. **Pré-visualizar no editor** carrega o modelo no rascunho, sem alterar as composições aplicadas. Importe um novo lote, confira a prévia real em cada vídeo e use **Aplicar a … selecionados**. Sem vídeo analisado, a interface pede importação/análise e não inventa uma prévia de mídia.
4. **Atualizar modelo existente** exige confirmação e revisão correspondente. **Salvar como novo modelo** cria outro registro e preserva o anterior. Duplicar também preserva o registro de origem. Excluir exige confirmação; não remove vídeos, arquivos originais ou uma composição já carregada.
5. A sessão é gravada após 700 ms sem alterações persistentes, com escrita serializada. **Salvar sessão agora** confirma imediatamente a gravação. Observe o status: uma alteração aguardando gravação não é anunciada como salva.
6. Ao reabrir, escolha **Restaurar última sessão** ou **Continuar sem restaurar** antes de editar/importar. A escolha evita substituir silenciosamente o estado anterior. Rascunho, composições aplicadas, seleção, vídeo ativo e referências do lote são restaurados. Metadados não são reutilizados: use **Analisar todos** na Biblioteca para revalidá-los com FFprobe.
7. Vídeos ausentes/alterados são informados e não autorizados; importe novamente a nova localização. Configuração e imagens continuam disponíveis. O histórico de desfazer, posição de reprodução, filtros de busca e identificação do modelo em uso não são persistidos.

## Arquivos e recursos

O host resolve `app_local_data_dir()/studio.sqlite3`. No Windows, normalmente `%LOCALAPPDATA%\com.reelsstudio.desktop\studio.sqlite3` (resolução efetiva pelo Tauri). WAL/SHM ficam ao lado do banco. Dados de desenvolvimento usam o mesmo identificador; execute instâncias com cuidado. Nenhum caminho de banco é aceito do frontend.

Não existe sincronização, serviço pago ou envio externo. O SQLite é incluído via `rusqlite`/feature `bundled`, sem exigir instalação ou serviço de banco no Windows. O build precisa do compilador C já exigido pelos Build Tools.

Vídeos não são copiados nem armazenados como BLOB. O banco contém nomes/textos de modelos, composições JSON, cópias PNG/JPEG usadas e referências privadas de vídeos autorizados (path canônico, ID e snapshot de tamanho/mtime). Banco e sidecars são privados e ignorados pelo Git; não os anexe ao PR. O armazenamento não é criptografado; depende da conta/ACL do sistema operacional.

Ao salvar um modelo, imagens são lidas novamente do catálogo autorizado, revalidadas e copiadas como BLOB na mesma transação. Mover/apagar o logo original depois de salvar não quebra o modelo. Ao carregar, todos os BLOBs referenciados são validados novamente antes de registrar IDs da sessão; IDs antigos são remapeados. Nenhum JSON de modelo pode conter paths, URLs, fontes externas ou comandos. Fontes são as Liberation incluídas no aplicativo.

Até 8 imagens de 8 MiB/4096 por lado/4 MP por composição; configuração/referências de sessão até 16 MiB cada, recursos até 128 MiB por documento/operação. Esses limites protegem memória e gravação, não impõem uma quantidade fixa de vídeos. Recursos iguais carregados são reutilizados no catálogo em memória. Recursos já autorizados permanecem durante a sessão para permitir desfazer; o catálogo é liberado ao fechar.

## Esquema e transações

```mermaid
erDiagram
  documents ||--o{ images : possui
  documents {
    INTEGER id PK
    TEXT name
    INTEGER revision
    TEXT body
    TEXT videos
    INTEGER updated
  }
  images {
    INTEGER document_id FK
    TEXT key PK
    BLOB data
  }
```

ID positivo = modelo; 0 = última sessão confirmada; -1 = checkpoint anterior à primeira gravação de sessão desta abertura. `images` tem chave composta `(document_id,key)` e cascade de exclusão. Modelos não armazenam referências de vídeos. Não há miniaturas de mídia no banco; os cartões têm um símbolo ilustrativo, não uma miniatura fictícia.

`PRAGMA user_version`: versão 1 cria documentos; versão 2 adiciona recursos. Migrações e avanço de versão ocorrem numa transação. Versão futura recusa abertura; falha de migração reverte mudanças; banco corrupto não é recriado. Composition v1 e Session v1 também têm validação de versão e formato, separada do esquema SQLite. Não existe conversão especulativa de composição antiga desconhecida.

`foreign_keys=ON`, `journal_mode=WAL`, `synchronous=FULL`, timeout de bloqueio de 5 s. SQL parametrizado para dados. Salvar documento e todos os recursos é atômico. Atualização/renomeação/exclusão usam revisão otimista; conflito não sobrescreve outro registro. A cópia de sessão anterior e sua lista de recursos são gravadas na mesma transação da primeira atualização; autosaves seguintes preservam esse checkpoint até fechar.

```mermaid
sequenceDiagram
  participant UI as React
  participant Host as Tauri controlado
  participant DB as SQLite privado
  UI->>Host: storage_command (operação tipada, dados/IDs)
  Host->>Host: validar Composition e recursos autorizados
  Host->>DB: BEGIN / revisão / documento + BLOBs
  DB-->>Host: COMMIT ou rollback
  Host-->>UI: sucesso real ou diagnóstico
  Note over UI,DB: Ao fechar normalmente, aguardar gravação pendente antes de destruir a janela
```

O fechamento normal usa evento de janela e aguarda a gravação antes de destruir a janela. Falha mantém a janela aberta e mostra diagnóstico. Se a proteção ao fechar não puder ser registrada, o erro orienta salvar manualmente. Force kill, crash, queda de energia ou falha de disco podem perder alterações ainda não confirmadas; não há promessa de persistência de dados que nunca chegaram ao banco. SQLite protege a última transação concluída dentro das garantias do sistema de arquivos/hardware.

## Recuperação

- Se gravação falhar, mantenha o app aberto, libere espaço/verifique permissões/feche outra instância e tente **Salvar sessão agora**. A composição em memória não é descartada.
- Se a última sessão estiver incompatível ou com recurso ausente, **Tentar cópia anterior da sessão** fica disponível após o erro de restauração. A tentativa não apaga o registro inválido. O checkpoint retém uma abertura anterior, não um histórico ilimitado ou backup externo.
- Banco criado por versão mais recente: atualize o app. Banco corrompido/erro de migração: preserve os arquivos e procure recuperação; não apague/renomeie para forçar reset. Se a abertura do armazenamento falhou, corrija a causa e reinicie para tentar novamente.
- Para cópia de segurança manual, feche todas as instâncias normalmente e copie a pasta de dados inteira; não copie só o `.sqlite3` enquanto há WAL ativo. Não existe importador/restaurador de bancos externos nem botão de reset nesta missão. Não abra banco recebido de terceiros. Exclusão de um modelo não é apagamento forense e recursos referenciados pela sessão podem continuar nela.

Testes Rust usam bancos temporários isolados e exercitam SQL real, migração, reabertura, rollback, bloqueio, corrupção, recursos ausentes e checkpoint. React usa cliente simulado. Playwright mantém o adaptador IPC em Node entre recargas e compara pixels reais do compositor; não executa SQLite/WebView2/seletor nativo. Build Windows no CI e validação manual do fluxo completo são verificações diferentes.

## Compatibilidade da Missão 5

Novas gravações usam Composition v2 (wrap, peso, padding, leading e fonte Mono).
O validador nativo aceita v1 e v2 estritamente; o frontend converte v1 em memória
para v2 **legacy**, com os mesmos padrões visuais antigos. Listagem/carga não
reescrevem o documento; Salvar/Atualizar modelo e autosave de sessão restaurada
persistem a configuração v2 validada. Revisões/checkpoint/transações continuam.

Não há mudança nas tabelas: studio schema v2, Session v1 e queue schema v1.
O versionamento JSON é independente do SQL. Teste nativo mistura modelos antigos
com novos, salva sessão v2, reabre banco e confere igualdade exata/rollback de
atualização inválida. Apps anteriores podem recusar Composition v2; preserve
backup da pasta privada inteira com app fechado antes de alternar versões.
Dados antigos não são apagados para converter e não se importam bancos externos.

## Compatibilidade da Missão 6

Novas gravações usam Composition v3, incluindo enquadramento, ordem, bloqueios,
visibilidade e retângulos das faixas. v1/v2 continuam validados/carregados sem
reformatar ou regravar o modelo original; conversão ocorre em memória. Não há
mudança de studio.sqlite3 v2, Session v1, queue.sqlite3 v1, checkpoints, BLOBs ou
revisões otimistas. Testes isolados salvam as três versões e sessão v3, fecham e
reabrem o banco e comparam todos os dados.

O aplicativo M5 antigo recusa novos documentos v3; não há promessa de downgrade.
Preserve seus bancos/backups privados ao trocar de versão. Não apague a pasta
de dados para testar. A nova versão não apaga modelos anteriores e só atualiza
um modelo mediante a confirmação já existente.

## Missão 7: documentos v4 sem migração destrutiva

Composition v4 distingue fontes adicionais e vídeo fora do canvas. Validadores
TS/Rust leem v1/v2/v3; gravações novas usam v4. Não há alteração de schema
studio.sqlite3 v2, Session v1 ou queue.sqlite3 v1. Um aplicativo anterior pode
recusar documentos v4 com mensagem de incompatibilidade; preserve backup antes
de alternar versões. Testes usam banco temporário para coexistência de presets
antigos/v4 e reabertura da sessão. Nomes e índices de saída são snapshots da
fila, não recalculados ao reabrir/reiniciar. Área segura guarda somente dois
campos de preferência em localStorage; perda deles não remove dados SQLite.
