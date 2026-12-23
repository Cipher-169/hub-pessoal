# NEXUS / ANIMES — Etapa 1: Estrutura PWA

Versão do Hub: 24.16

## O que foi incluído
- `manifest.webmanifest`: identidade e configurações de instalação do PWA.
- `service-worker.js`: cache inicial dos arquivos estáticos do aplicativo e fallback offline da página principal.
- `index.html`: metadados para instalação e registro automático do Service Worker.
- `js/core.js`: versão atualizada para 24.16.

## Como testar
1. Publique os arquivos desta versão no mesmo caminho do site atual no GitHub Pages.
2. Abra o endereço HTTPS do Hub no Chrome do Android.
3. Aguarde o carregamento completo e recarregue a página uma vez para ativar o Service Worker.
4. No Chrome, abra o menu e procure `Instalar app` ou `Adicionar à tela inicial`.
5. Abra o NEXUS pelo ícone instalado.
6. Depois de abrir online pelo menos uma vez e aguardar o cache inicial, ative o modo avião e tente abrir o Hub novamente.

## Limites desta etapa
Esta é a fundação instalável e o cache do shell estático. Ainda não representa o modo offline completo:
- O módulo Firebase e as bibliotecas externas ainda dependem de conexão para inicialização em determinadas operações.
- Dados completos da coleção, imagens remotas e páginas com dados dinâmicos serão tratados nas etapas de armazenamento e sincronização offline.
- Progresso local permanente e comentários offline ainda não foram implementados.
- O Service Worker só consegue manter o cache atualizado enquanto o aplicativo está em uso/recebe eventos; o navegador Android não garante sincronização contínua com o app totalmente fechado.

## Observações
- O escopo do manifest e do Service Worker é relativo ao diretório do projeto, adequado ao GitHub Pages em `/hub-pessoal/`.
- O Service Worker não intercepta requisições externas, OAuth ou operações POST.
- Não houve alteração no Firebase, Firestore ou Cloudflare Worker.
