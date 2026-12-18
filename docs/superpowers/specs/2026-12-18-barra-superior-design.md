# Barra superior do FAQ

Desenho curto. A navegação deixa a coluna da esquerda e passa para uma faixa fixa no topo. O que a pessoa vê já foi combinado; este texto é o que um builder precisa para planejar.

## Por quê

A área de trabalho (tabelas, PCP, Power BI) divide a largura com a coluna. A faixa no topo devolve essa largura e faz o FAQ se ler como um produto, com as seções em palavras, no arranjo da referência, com as cores do Empório.

## Objetivos

- Faixa marrom fixa no topo, no computador e no celular.
- Menus que abrem para baixo, no bege da página, com um traço marrom à esquerda de cada opção.
- A página embaixo da faixa usa a largura toda.
- Os mesmos destinos de hoje, para as mesmas pessoas.

## Fora disto

- Campo de busca na faixa. A referência tem um; esta mudança não adiciona.
- Fundir ou remover a barra própria do PCP EB (Dashboard, Ordens, Oficina). Ela continua só naquelas páginas, embaixo da faixa.
- Mudar quem vê cada item, os nomes dos destinos, ou o formulário de editar perfil.
- Redesenhar o conteúdo das páginas.

## O que seria um fracasso

- Faixa clara com traço amarelo.
- Cada destino virando uma palavra solta na faixa.
- A palavra Sair permanente na faixa.
- Voltar a retrair a navegação para uma coluna de ícones.

## Restrições

- A navegação atual já carrega categorias, acessos (Power BI, formulários, compras, SAC, reservas de mesas, bolão) e o diálogo de perfil. Isso permanece.
- Conhecimento lista categorias e a lista cresce. O painel rola por dentro quando não cabe.
- Agenda, Conhecimento e Operações continuam sempre na faixa. Gestão só aparece quando a pessoa tem ao menos um item, como hoje.
- Operações e Gestão continuam filtrando por papel e por acesso. Itens de hoje: PCP EB, Planejamento, Contagem de estoque, Preenchimentos, Modelos de formulário, Pedidos de compra, Reclamações do SAC, Reclamações da loja, Central de Reservas, Power BI, Ranking do Bolão, Painel de conteúdo, Configurações.
- O celular já quebra em 720px. Esse limite permanece.
- Cores já usadas: faixa `#3f2418`; menu `#f4eee7`; linha sob o mouse `#fffaf5`; texto `#42281d`; ícone `#73574b`; traço da opção e da seção atual usam o marrom da faixa e o bege do menu, respectivamente.
- O shell, os avisos do sistema, o banner de instalação e a página de compras hoje se posicionam em função da coluna. Isso precisa passar a considerar a faixa no topo.

## Caminhos

1. **Reaproveitar a navegação atual.** A peça que já decide os acessos e abre o perfil deixa de ser coluna e vira faixa. Escolhido. As regras que funcionam ficam no mesmo lugar.
2. **Barra nova, e só então apagar a coluna.** Separa o nome, e copia as regras de acesso. Descartado: um item some para quem deveria vê-lo.
3. **Só visual, sem mudar a estrutura.** Descartado. A coluna abre as seções para baixo, dentro dela. O menu que desce da palavra e o menu da pessoa pedem outra estrutura.

## O que foi decidido

No computador, da esquerda para a direita: marca Empório Brownie / FAQ (leva ao início), Início, Browninho, Agenda, Conhecimento, Operações, Gestão, sino, pessoa. Início e Browninho abrem a página. Os quatro grupos abrem menu. A seção da página atual leva um traço bege sob o nome.

Cada opção do menu: traço marrom à esquerda, ícone na cor do texto, nome. A opção sob o mouse clareia para o bege dos cartões. Conhecimento sem categoria mostra o aviso de hoje.

O avatar abre um menu bege com Editar perfil e Sair, com o mesmo traço. Editar perfil abre o diálogo atual. Sair encerra a sessão como hoje. A faixa não mostra a palavra Sair.

Um menu por vez, inclusive o da pessoa. Clique fora ou Escape fecha.

No celular, a faixa mostra a marca, o sino, a pessoa e um botão. O botão abre os grupos no painel bege, com o mesmo traço. O avatar continua abrindo Editar perfil e Sair. Fechar ao navegar, ao clicar fora e no Escape, e devolver o foco ao botão, como o menu do celular já faz.

A faixa fica fixa. O conteúdo rola embaixo. A retratação para ícones acaba, também no Power BI.

## Chamadas do builder

- Nomes de arquivo e de classe, desde que a coluna deixe de existir para a pessoa.
- Altura máxima do painel antes de rolar, desde que a lista longa role dentro dele.
- Teclado além de Escape e do foco que o celular já devolve: o menu precisa ser alcançável e fechável pelo teclado.
- A ordem de ajustar o shell, os avisos, o banner de instalação e as páginas que hoje compensam a largura da coluna.
