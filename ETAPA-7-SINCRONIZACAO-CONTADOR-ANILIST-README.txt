ETAPA 7 — SINCRONIZAÇÃO DO CONTADOR LOCAL COM ANILIST (24.22)

OBJETIVO
Sincronizar automaticamente com o AniList os aumentos do contador local do Hub, preservando a autonomia do contador e sem expor o token OAuth no navegador.

IMPLEMENTAÇÃO
- O banco IndexedDB `nexus-animes-local-progress` foi atualizado da versão 1 para a 2. Os registros existentes em `episodes` são preservados; uma nova store `anilist-outbox` mantém a fila de sincronização.
- Toda alteração manual do contador é salva localmente e gera/atualiza uma intenção pendente na fila. A inicialização do contador com o progresso público do AniList não gera uma operação de escrita.
- A fila é retomada após autenticação Firebase da conta proprietária e quando a conexão retorna.
- A sincronização usa a rota autenticada `/anilist/progress` do Cloudflare Worker existente. O frontend envia apenas o Firebase ID Token temporário e os campos animeId/progress.
- O token AniList é lido do KV no Worker, descriptografado em memória e usado exclusivamente na chamada GraphQL do AniList.
- O Worker consulta o progresso remoto e só grava quando o valor solicitado é maior que o remoto. Uma redução local nunca reduz o progresso oficial.
- O Worker envia apenas `progress` na mutação SaveMediaListEntry; não envia status, nota ou outros campos da entrada.
- A fila local só é removida após resposta válida do Worker. Falhas mantêm a operação no IndexedDB, registram tentativa/erro e serão retomadas no próximo evento de conexão/autenticação ou nova alteração local.
- Operações repetidas são seguras: se o AniList já tiver alcançado o valor, o Worker responde sem gravar novamente.

LIMITES E COMPORTAMENTO
- A sincronização não é uma sincronização bidirecional: o contador local continua sendo a referência do Hub. Progresso remoto maior é preservado e nunca é reduzido.
- Se o anime não estiver mais na lista AniList, a operação permanece pendente; o Hub não readiciona automaticamente uma obra removida.
- A fila precisa de internet, sessão Firebase da conta proprietária e conexão AniList ativa/não expirada. O progresso local continua funcionando sem essas condições.
- O Worker atualizado precisa ser publicado no Cloudflare antes que o frontend 24.22 consiga sincronizar. Não foi feito deploy nesta entrega.

ARQUIVOS ALTERADOS NO HUB
- `js/core.js`: IndexedDB v2, outbox persistente e funções de leitura/baixa/tentativa da fila; versão 24.22.
- `js/firebase.js`: chamada autenticada ao Worker e sincronizador serial da fila.
- `js/app.js`: retomada após alterações locais e feedback visual.
- `js/details.js`: estado de sincronização no contador.
- `service-worker.js`: cache shell 24.22.
- `README.md`: documentação da versão.

ARQUIVO DO WORKER
`worker.js` acompanha este pacote como versão atualizada do código enviado pelo usuário. Preserve as variáveis e bindings existentes. A rota nova exige os mesmos bindings/segredos já usados pelo OAuth: `HUB_TOKENS` e `ANILIST_TOKEN_ENCRYPTION_KEY`.

TESTES RECOMENDADOS
1. Publique primeiro o Worker atualizado e confirme GET /health.
2. Entre no Hub com a conta Google proprietária e confirme a conexão AniList.
3. Abra um anime que já esteja na sua lista e aumente o contador local em 1.
4. Confirme no AniList que somente o progresso mudou; nota e status devem permanecer.
5. Desconecte a internet, aumente o contador, feche/reabra o Hub e confirme que o valor local permanece.
6. Reconecte a internet e confirme que a fila é enviada sem duplicar operações.
7. Diminua o contador local e confirme que o progresso oficial no AniList não diminui.
8. Repita com o AniList desconectado/expirado; a fila deve permanecer pendente até reconectar.

IMPORTANTE
Nenhum commit, push, publicação do site ou deploy do Worker foi realizado.
