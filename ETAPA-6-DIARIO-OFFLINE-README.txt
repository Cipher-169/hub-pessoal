ETAPA 6 — DIÁRIO E COMENTÁRIOS OFFLINE (24.21)

IMPLEMENTADO
- Diário de episódios com gravação local-first no IndexedDB.
- Banco próprio `hub-animes-diary-offline-v1`, separado do cache público e do banco do contador local.
- Armazenamento local de registros com ID estável gerado no cliente.
- Fila persistente com operação, registro, anime, episódio, data, comentário, data de criação, estado e revisão.
- Criação, edição e exclusão offline.
- Edição de criação ainda pendente atualiza a operação existente.
- Exclusão de criação ainda pendente cancela a criação, exceto quando já está em envio; nesse caso a fila converte a intenção em exclusão.
- Exclusão de registro sincronizado gera operação de exclusão.
- Sincronização retomada na autenticação, ao abrir o app com sessão restaurada e no evento `online`.
- Gravações idempotentes no Firestore com ID de documento definido pelo cliente (`setDoc`), evitando duplicação em tentativas repetidas.
- A fila só é removida depois que a chamada do Firestore é concluída; falhas preservam a operação.
- Registros locais e remotos são mesclados pelo ID do documento.
- Indicadores visuais de sincronização no histórico do diário.
- O contador local continua avançando até o episódio registrado, sem regredir.
- O progresso AniList não é alterado.

COMENTÁRIOS DE OP/ED
- Permanecem online nesta etapa.
- A implementação atual grava comentários dentro do mapa `themeComments` do documento `animeNotes`, que também contém outros dados pessoais do anime.
- Para evitar risco de uma fila offline sobrescrever campos ou comentários alterados remotamente, não foi feita uma gravação offline parcial/incompleta desses comentários.
- A extensão exige uma estratégia de atualização granular e reconciliação própria para o documento compartilhado; fica documentada como limitação.

ARQUIVOS ALTERADOS
- `js/firebase.js` — banco IndexedDB do diário, fila, operações local-first e sincronização idempotente.
- `js/details.js` — exibição do estado de sincronização e integração do formulário.
- `css/style.css` — estilos discretos dos estados do diário.
- `js/core.js` — versão 24.21.
- `service-worker.js` — cache shell 24.21.
- `README.md` — versão e resumo da etapa.

ARQUITETURA
1. O formulário valida os dados e chama `hubFB.addLog`.
2. `addLog` exige a conta proprietária autenticada, cria um UUID estável e grava registro + operação em uma transação IndexedDB.
3. A interface lê registros remotos/cacheados e os mescla com registros locais usando o ID como chave.
4. A fila mantém uma operação por registro. Atualizações incrementam `revision`, para que uma resposta de envio antiga não apague uma alteração mais recente.
5. A sincronização cria/atualiza o documento `users/{OWNER_UID}/episodeLogs/{id}` com `setDoc`, ou remove o mesmo ID com `deleteDoc`.
6. Depois da confirmação da chamada do Firestore, uma transação local marca o registro como sincronizado e remove a operação somente se sua revisão ainda for a mesma.
7. Se a rede cair ou o Firestore falhar, a operação permanece no IndexedDB para nova tentativa.

LIMITAÇÕES E CUIDADOS
- A gravação offline exige que a sessão da conta proprietária continue autenticada no Firebase. A autenticação não é contornada.
- A leitura de registros remotos antigos offline depende de cache local previamente disponível; os registros criados/editados neste dispositivo ficam persistidos no banco do diário.
- Comentários de OP/ED ainda exigem conexão.
- Não havia sessão autenticada do Firebase nem dispositivo Android/PWA real disponível para validar a sincronização ponta a ponta. A tentativa de executar um harness IndexedDB em Chromium headless não concluiu no ambiente. Portanto, os testes de reconexão, confirmação remota, interrupção de rede, persistência após reinicialização e ausência de duplicações ainda precisam ser executados no dispositivo seguindo o roteiro abaixo.
- Foi executada validação estática de sintaxe com Node.js em todos os arquivos JavaScript; isso não substitui os testes funcionais no Firebase e no Android.
- Não limpar os dados do site/PWA nem desinstalar o app durante os testes; o IndexedDB é armazenamento local do navegador.

ROTEIRO DE TESTE MANUAL
1. Com internet e conta proprietária conectada, abra um anime e crie um registro. Confirme que aparece como sincronizado após a sincronização.
2. Abra o mesmo anime, ative modo avião e crie um registro.
3. Feche completamente a PWA e abra novamente ainda offline. Confirme que o registro continua no histórico.
4. Edite o registro offline e confira o texto/episódio/data.
5. Crie outro registro offline e exclua-o antes de reconectar; ele deve desaparecer e não deve ser enviado.
6. Exclua offline um registro que já estava sincronizado; ele deve continuar ausente localmente e aparecer como exclusão pendente até reconectar.
7. Crie vários registros offline e feche/reabra a PWA.
8. Reconecte. Aguarde a sincronização e confira os registros no diário e no Firestore.
9. Atualize/reabra o anime e confirme que não existem duplicações.
10. Durante uma sincronização, desligue a rede. Reconecte e confirme que a fila retoma sem perder registros.
11. Use +1/-1 no contador local e registre um episódio maior; confirme que o contador não regride.
12. Confira no AniList que o progresso oficial permaneceu inalterado.
