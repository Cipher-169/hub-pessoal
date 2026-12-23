NEXUS / ANIMES — ETAPA 2: EXPERIÊNCIA MOBILE
Versão: 24.17

O QUE MUDOU
- A navegação mobile agora usa uma barra inferior fixa com Agora, Painel, Top, Stats e Mais.
- O botão Mais abre um menu compacto para Hall da fama OP e ED, Ranking musical, Biblioteca de estilo e Configurações.
- A barra lateral do desktop foi convertida, em telas pequenas, em uma faixa superior compacta com a marca e o link do AniList.
- A navegação desktop permanece disponível sem alteração estrutural.
- A página individual do anime continua usando a tela inteira; a barra inferior é ocultada enquanto ela está aberta.
- Foram considerados os espaços seguros do Android (safe areas) para não sobrepor a barra de gestos.

ARQUIVOS ALTERADOS
- index.html
- css/style.css
- js/app.js
- js/core.js (HUB_VERSION 24.17)
- service-worker.js (cache version 24.17)

COMO TESTAR
1. Substitua os arquivos do projeto pelos arquivos deste ZIP, preservando a estrutura de pastas.
2. Publique no GitHub Pages.
3. No Android, feche completamente a PWA e abra novamente. Se o layout antigo persistir, feche e reabra o Chrome/PWA para permitir a ativação do novo Service Worker.
4. Verifique a barra inferior, o menu Mais e cada uma das seções.
5. Abra um anime, navegue pelas abas internas e feche a página; confirme que a navegação principal reaparece.
6. Em desktop, confirme que a sidebar original continua funcionando.

VALIDAÇÕES REALIZADAS NESTA ENTREGA
- Sintaxe JavaScript de js/app.js, js/core.js e service-worker.js.
- Validação estrutural do HTML.
- Integridade do ZIP.
- Conferência dos caminhos dos arquivos alterados.

LIMITAÇÃO
Não foi realizado teste visual em navegador real nem no Samsung S25 Ultra. O teste final de toque, dimensões e comportamento deve ser feito no aparelho.
