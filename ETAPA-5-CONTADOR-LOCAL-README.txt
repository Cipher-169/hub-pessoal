ETAPA 5 — CONTADOR LOCAL DE EPISÓDIOS (24.20)

O QUE FOI IMPLEMENTADO
- Contador local independente do progresso oficial do AniList.
- Armazenamento persistente em IndexedDB, separado do cache do catálogo.
- Na primeira abertura de cada anime, o contador local é inicializado com o progresso atual do AniList.
- Depois da inicialização, alterações locais não modificam nem sobrescrevem o progresso oficial.
- Controles -1 e +1 na página individual do anime.
- O próximo episódio sugerido no formulário do diário usa o contador local.
- Ao salvar um registro no diário enquanto online, o contador local avança até o episódio registrado, sem regredir.

IMPORTANTE
- Esta etapa ainda não sincroniza o contador local de volta ao AniList. Isso está planejado para a Etapa 7.
- O registro de comentários offline será implementado na Etapa 6.
- O contador local funciona online e offline, desde que a página do anime já tenha sido carregada no dispositivo.
- Os dados são armazenados no IndexedDB do navegador/PWA. Desinstalar a PWA ou limpar os dados do site pode apagá-los; mantenha backups.

ARQUIVOS ALTERADOS
- js/core.js
- js/details.js
- js/app.js
- css/style.css
- service-worker.js

TESTES RECOMENDADOS
1. Abra um anime que tenha progresso no AniList. O Hub inicializa o contador local com esse valor.
2. Use +1 episódio e confirme que o número local aumenta.
3. Confira que o número AniList permanece igual.
4. Feche e reabra a página do anime; o número local deve permanecer.
5. Teste -1 e confirme que o contador nunca fica negativo.
6. Ative o modo avião e repita +1/-1 em um anime já carregado.
7. Registre um comentário enquanto online e confira que o contador local não fica abaixo do episódio registrado.
