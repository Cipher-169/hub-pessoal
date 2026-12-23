NEXUS / ANIMES — ETAPA 3: BASE DE DADOS OFFLINE
Versão: 24.18

OBJETIVO
Ampliar a persistência local já existente para manter o catálogo e as imagens
principais disponíveis quando o dispositivo ficar sem conexão.

O QUE FOI IMPLEMENTADO
- Aproveita o cache IndexedDB existente para salvar o catálogo completo do AniList.
- Solicita ao navegador armazenamento persistente (quando suportado).
- Ao carregar ou atualizar o catálogo, envia capas e banners do AniList para
  o Service Worker armazenar no Cache Storage.
- O Service Worker baixa imagens em lotes pequenos, evita baixar novamente
  imagens já armazenadas e limita o cache de imagens a 2.000 itens.
- Imagens do CDN do AniList passam a ser servidas do cache quando disponíveis.
- A página de anime não tenta buscar uma sinopse na internet quando o aparelho
  está offline; usa a sinopse local ou informa que ela ainda não foi salva.
- Ao autenticar a conta proprietária enquanto online, aquece o cache local com
  todas as notas, registros do diário e notas musicais já existentes no Firestore.
- Agrupa os registros do diário por anime no IndexedDB para consulta posterior.
- Mantém os caches persistentes do Firestore e o cache IndexedDB, sem alterar
  o schema do Firebase/Firestore.

COMO ATUALIZAR
1. Faça backup do projeto atual.
2. Substitua os arquivos pelos correspondentes deste ZIP.
3. Publique no GitHub Pages.
4. Abra o Hub online e carregue/sincronize a coleção para iniciar o salvamento
   das capas e banners. Deixe a página aberta até a conclusão do cache.
5. Entre com a conta proprietária enquanto online e aguarde a preparação dos
   dados pessoais (notas, diário e avaliações musicais) terminar.
6. Depois, teste em modo avião: abra o Hub e algumas páginas de animes.

LIMITAÇÕES DESTA ETAPA
- Ainda não implementa o indicador Online/Offline/Sincronizando; isso pertence
  à etapa de sincronização automática.
- Ainda não implementa contador local nem gravação offline de comentários.
- Dados de OP/ED dependem do catálogo já salvo em notas/Firestore; vídeos de
  OP/ED não são baixados.
- O armazenamento persistente é uma solicitação ao navegador, não uma garantia
  absoluta contra remoção pelo sistema operacional ou falta de espaço.
- O Hub não baixa nem armazena arquivos de episódios.
- A sincronização de alterações pendentes será implementada em etapas futuras.

VALIDAÇÃO
Foi feita validação estática de sintaxe JavaScript, JSON/manifest, caminhos e
integridade do ZIP. Teste real em Android/modo avião deve ser feito pelo usuário.
