NEXUS / ANIMES — ETAPA 4: SINCRONIZAÇÃO AUTOMÁTICA
Versão: 24.19

OBJETIVO
Exibir o estado de conexão e manter a coleção atualizada automaticamente
enquanto o Hub estiver aberto e houver conexão.

O QUE FOI IMPLEMENTADO
- Indicador Online / Offline / Sincronizando no cabeçalho, visível no celular
  e no desktop.
- Detecção dos eventos online e offline do navegador.
- Ao recuperar a conexão, o Hub tenta atualizar a coleção do AniList e
  preparar novamente os dados pessoais armazenados no Firebase.
- Ao abrir/retornar ao Hub, verifica se o cache do catálogo está vencido.
- Verificação periódica enquanto a página está visível (a cada 30 minutos);
  o catálogo só é baixado novamente quando ultrapassa a validade atual de
  24 horas, ou quando a conexão é recuperada.
- Se estiver offline, carrega a coleção local e não tenta buscar o AniList.
- A preparação das imagens informa o estado de sincronização e seu progresso.
- Atualização da versão do cache do Service Worker para 24.19.

COMO TESTAR
1. Substitua os arquivos do projeto pelos correspondentes deste ZIP e publique.
2. Abra o Hub conectado à internet. O indicador deve mostrar Online.
3. Desative Wi-Fi/dados ou ative o modo avião. O indicador deve mostrar Offline.
4. Navegue pelo catálogo já armazenado. O Hub não deve tentar atualizar o AniList
   enquanto estiver offline.
5. Reative a conexão. O indicador deve passar para Sincronizando e depois Online.
6. Aguarde a preparação das imagens e confira o texto de progresso.
7. Feche e reabra o Hub conectado. Ele deve verificar se o cache precisa de
   atualização sem exigir que você clique em Sincronizar AniList.

OBSERVAÇÕES IMPORTANTES
- O navegador fornece navigator.onLine como indicação de conectividade; em
  algumas redes, ele pode indicar Online mesmo que a internet esteja sem acesso.
- A sincronização automática funciona enquanto o Hub está aberto ou quando
  você retorna a ele. Uma PWA não garante execução contínua quando totalmente
  encerrada ou suspensa pelo Android.
- A validade do cache da coleção continua em 24 horas. Ao recuperar conexão,
  uma sincronização é solicitada imediatamente.
- Esta etapa não cria ainda uma fila de alterações offline. O contador local
  e os comentários offline continuam nas etapas posteriores.
- Nenhuma alteração foi feita no schema do Firestore ou no Worker.

VALIDAÇÃO ESTÁTICA
Validar sintaxe JavaScript, manifest, caminhos do Service Worker e integridade
do ZIP. O teste real de conectividade deve ser realizado no navegador/Android.
