# WFCUSTOM – loja de camisetas no atacado (v20 · "estúdio 3D")

Site estático (HTML, CSS e JavaScript puros). Não precisa de servidor, banco de dados nem instalação.
O pedido é montado no site e finalizado pelo WhatsApp.

## O que o site faz
- **Camisa 3D realista** no topo e no configurador: gira com o dedo/mouse (ou setas do teclado), tem inércia, o tecido balança, mostra costuras, ribana da gola, barra dobrada e textura de malha. A cor muda com transição suave.
- **Sua logo na camisa 3D**: o cliente envia PNG, SVG ou JPG (até 2 MB) ou **arrasta o arquivo** para a prévia. Fundo branco/liso é removido sozinho. Dá para ajustar o tamanho da logo e ver frente, costas e de perto (lupa).
- **Modelo Feminina** muda o corte da camisa 3D (cintura marcada e corpo um pouco mais curto).
- **Catálogo com as 18 cores renderizadas em 3D**; tocar numa cor já leva ao configurador com ela.
- **Grade de tamanhos**: quantidades de P, M e G de uma vez, com atalhos "+5 em cada", "+10 em cada" e "Completar o mínimo".
- **Carrinho agrupado por cor/modelo/personalização**, com edição de cada tamanho sem a página pular, remover com "Desfazer" e barra de progresso até o mínimo e as faixas de desconto.
- **Checkout** com CEP que preenche o endereço sozinho (ViaCEP), rascunho guardado enquanto a aba está aberta, forma de pagamento preferida e data em que precisa receber.
- **Mensagem do WhatsApp** com código do pedido (ex.: `WF-K3J9QZ`), itens agrupados por tamanho, descontos e frete. Depois de enviar, aparecem os botões "Abrir WhatsApp de novo" e "Copiar mensagem".
- Animações: títulos que sobem, faixa dupla animada, contadores, cartões com inclinação 3D, botões magnéticos, peça "voando" para o carrinho e confete ao atingir o mínimo.
- **Acessível e leve**: com "reduzir movimento" ativado no aparelho, tudo fica parado. Aparelhos sem WebGL veem a camisa em 2D. A camisa 3D só é desenhada quando está na tela, e a malha 3D é calculada em segundo plano (Web Worker).

## Arquivos
- `index.html` – estrutura, SEO e metadados (inclui a imagem de compartilhamento).
- `css/style.css` – todo o visual. Organizado em seções numeradas (1 tokens … 21 ajustes de celular).
- `js/config.js` – **o que você edita**: WhatsApp, Instagram, preços, mínimo, cores, fotos, destaques, medidas, descontos, faixa e números.
- `js/app.js` – lógica (configurador, carrinho, checkout, WhatsApp, recorte da logo, animações).
- `js/shirt3d.js` – motor da camisa 3D (WebGL2, feito do zero para este site).
- `js/vendor/delaunator.min.js` – biblioteca pequena (licença ISC) usada pelo motor 3D para montar a malha.
- `img/og.jpg` – imagem que aparece quando o link é compartilhado no WhatsApp/Instagram.

## Publicar no GitHub Pages
1. Envie todos os arquivos mantendo as pastas `css/`, `js/` (com `js/vendor/`) e `img/`.
2. Em **Settings → Pages**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`.
3. O site fica em `https://SEU-USUARIO.github.io/NOME-DO-REPO/` em alguns minutos.
4. **Imagem de compartilhamento**: no `index.html`, a linha `og:image` aponta para `https://wendell544.github.io/Wfcustomize/img/og.jpg`. Se o endereço do site for outro (ou domínio próprio), troque por `https://SEU-ENDERECO/img/og.jpg`.

## Testar no computador
Rode `python3 -m http.server` na pasta e acesse `http://localhost:8000`. (Abrir o `index.html` direto também funciona, mas a malha 3D é calculada na página em vez de em segundo plano.)
Se o navegador mostrar a versão antiga, use Ctrl+F5. O `?v=20` no `index.html` já força o carregamento novo; aumente esse número quando mudar arquivos.

## Editar (`js/config.js`)
- **Preços por peça** em `personalizacoes` (hoje: sem logo R$ 22, logo no peito R$ 30, frente e costas R$ 36). Depois de mudar preços, atualize também `lowPrice`/`highPrice` no bloco JSON-LD do `index.html` (só afeta o Google).
- **Pedido mínimo**: `min: 15` (soma de todas as cores, tamanhos e modelos).
- **Descontos por volume**: `PRODUTO.descontos` (sobre o total do pedido). Aparecem na escada de descontos, no carrinho e na mensagem.
- **WhatsApp**: `whats` (55 + DDD + número). **Instagram**: `instagram` (sem @). **Frete**: `frete: null` mostra "A combinar"; ou um número, ex.: `25`.
- **Cores**: `{nome:"Preta",hex:"#161616",foto:"",fotoCostas:""}`. A camisa 3D usa o `hex`. Nomes com "mescla" ganham o efeito mesclado; para forçar em outra cor, adicione `textura:"mescla"`.
- **Destaques** (4 cartões "Por que WFCUSTOM"): `titulo`, `texto` e `foto`. Sem foto, o site usa uma imagem 3D gerada na hora.
- **Faixa animada**: `FAIXA` (lista de textos).
- **Números em destaque**: `NUMEROS`. Hoje mostram fatos do catálogo (cores, mínimo, algodão, desconto máximo). Quando tiver números reais (clientes, peças entregues), troque ali — use só números verdadeiros.
- **Tabela de medidas**: `MEDIDAS` (cm). Aparece na seção de medidas, no desenho interativo e em cada tamanho do configurador.
- **Depoimentos**: `DEPOIMENTOS` (vazio = a seção não aparece). Ex.: `{nome:"Ana",empresa:"Loja X",cidade:"João Pessoa",texto:"..."}`.

## Fotos reais (opcional)
1. Envie a foto no imgbb.com (ou na pasta `img/`) e copie o **link direto**.
2. `heroFoto` troca a camisa 3D do topo por uma foto. `fotos:[...]` cria a galeria "Fotos reais" (amplia ao tocar).
3. Em cada cor, `foto` (frente) e `fotoCostas` (costas) fazem aparecer o botão **Foto** na prévia, com a logo do cliente posicionada sobre a foto.
Dica: fotos quadradas, fundo liso, até 400 KB. No GitHub Pages maiúsculas e minúsculas importam: `Foto-01.JPG` não é `foto-01.jpg`.

## Posição da logo
`PRODUTO.ancoras` guarda a posição da logo em frações da camisa (`cx`, `cy` = centro; `w`, `h` = tamanho; `rot` = giro em graus). Vale para a camisa 3D, para a 2D e para as fotos. Ajuste em passos de 0,01 e recarregue.

## Como a camisa 3D é feita (resumo técnico)
Não há modelo 3D baixado: a camisa nasce do molde (frente e costas, em centímetros), é "inflada" como uma membrana (equação de Poisson por elementos finitos), recebe dobras de caimento, vincos de embalagem, ribana e barras dobradas. O shader imita algodão (luz difusa suave + brilho aveludado "sheen"), com mapa de malha, pespontos e a estampa aplicada no próprio tecido. Tudo em `js/shirt3d.js`.

## Privacidade
- Os dados do checkout vão só na mensagem do WhatsApp; o rascunho fica no navegador apenas enquanto a aba está aberta.
- O CEP é consultado no serviço público ViaCEP para preencher o endereço.
- A logo é processada no aparelho do cliente e não é enviada nem salva pelo site.

## Testes recomendados (após cada atualização)
- Celular (iPhone SE e um Android): girar a camisa com o dedo e rolar a página por cima dela (rolagem vertical continua funcionando).
- Logos: PNG transparente, SVG, JPG com fundo branco (recorta) e JPG com foto de fundo (avisa e mantém).
- Trocar Preta, Branca e Cinza mescla; Masculina/Feminina; Frente/Costas/lupa.
- Carrinho (+/−, remover e desfazer), checkout com CEP e a mensagem do WhatsApp.
- "Reduzir movimento" ligado no sistema e um navegador sem WebGL (camisa 2D).

## O que o site não faz
- Não tem painel com login: a edição é feita no `js/config.js`.
- Não guarda pedidos nem processa pagamentos: o pedido existe só na conversa do WhatsApp.
- A logo de exemplo ("LOGO") é ilustrativa; a arte do cliente vem pelo WhatsApp.
