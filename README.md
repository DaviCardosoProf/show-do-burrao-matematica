<p align="center">
<a href="https://show-do-burrao-matematica.vercel.app/"><picture>
  <source media="(max-width: 600px)" srcset="docs/capa-mob.png">
  <img src="docs/capa.png" alt="Show do Burrão · Edição Matemática · Davi Cardoso · Abrir jogo" width="100%">
</picture></a>
</p>

<p align="center">
  <a href="https://show-do-burrao-matematica.vercel.app/"><strong>Jogar agora</strong></a> ·
  <a href="https://davicardosoprof.github.io/show-do-burrao/matematica/#como-jogar">Guia visual</a> ·
  <a href="https://davicardosoprof.github.io/show-do-burrao/matematica/">Apresentação</a>
</p>

## Qual número aumenta quando você apaga uma letra?

Escreva **IV, VI, XI e XV** no quadro. Cada equipe escolhe um número e decide qual letra vai apagar. Antes de revelar a resposta, peça que mostrem o valor que tinham e o que sobrou.

<picture>
  <source media="(max-width: 600px)" srcset="docs/rodada-mob.png">
  <img src="docs/rodada.png" alt="Quatro números romanos em uma rodada da edição Matemática." width="100%">
</picture>

<details>
<summary><strong>Conferir a resposta e testar outra hipótese</strong></summary>

Ao apagar o I de **IV**, o número passa de **4 para 5**. Na escrita romana, o I antes do V indica uma subtração. Em VI, o mesmo I acrescenta uma unidade. Ao retirá-lo, o número cai de 6 para 5.

<picture>
  <source media="(max-width: 600px)" srcset="docs/explicacao-mob.png">
  <img src="docs/explicacao.png" alt="O jogo mostra a passagem de IV para V e explica por que o valor aumenta." width="100%">
</picture>

Experimente com **IX**. Qual letra deve sair para o número passar de 9 para 10? Alguém consegue encontrar outro caso com uma diferença maior?

</details>

A **edição Matemática do Show do Burrão** reúne **66 questões** com quatro alternativas e explicações. As categorias são **Pegadinha** (37), **Matemática** (16) e **Curiosidades** (13). A turma pode jogar com uma única tela, sem celulares ou cadastros individuais.

## Uma rodada para ouvir o raciocínio

1. Em **Preparar partida**, escolha de duas a cinco equipes. Toque em cada nome para personalizar a cor e escolher entre 20 personagens inspirados em matemáticos e cientistas.
2. Mantenha a categoria **Misturadas**. Em **Escolher pergunta de abertura**, busque **números romanos**. Para ouvir as justificativas sem pressa, selecione **Sem limite**.
3. Antes de registrar a alternativa, peça que outro grupo tente refutar a escolha. Marque a resposta e compare o argumento com a explicação do jogo. Cada equipe responde uma vez por rodada, sem repetir perguntas. O erro não desconta pontos.

<picture>
  <source media="(max-width: 600px)" srcset="docs/equipes-mob.png">
  <img src="docs/equipes.png" alt="Seis personagens inspirados em Einstein, Curie, Newton, Lovelace, Galileu e Pitágoras." width="100%">
</picture>

**Outro desafio.** Na próxima partida, busque **irmão** em **Escolher pergunta de abertura**. Se um tem 10 anos e o outro tem 5, quantos anos terá o mais novo quando o mais velho completar 40? Use **Placas** para comparar os votos. Quem manteve a diferença de cinco anos chegou a 35. Quem manteve a proporção chegou a 20. Qual dessas relações se conserva com o tempo?

## Quatro ajudas, uma vez por equipe

| Ajuda | Como usar |
| --- | --- |
| **Pular** | Troque a pergunta. A mesma equipe continua com a vez. |
| **Placas** | Peça à turma que mostre os votos e registre cada um na alternativa correspondente. |
| **Cartas** | A equipe vira uma carta e elimina de zero a três opções incorretas. |
| **Galera** | Abra a conversa para a turma e deixe a decisão final com a equipe da vez. |

Ao final, use **Revisar erros** para retomar as questões sem alterar o resultado. Peça a cada equipe que explique por que uma das alternativas incorretas pareceu convincente. **Exportar CSV** salva o resumo das equipes e o registro das respostas.

<details>
<summary><strong>Ver as cartas e o pódio</strong></summary>

| Escolha da equipe | Classificação final |
| --- | --- |
| ![Quatro cartas disponíveis para a equipe](public/guia/mate-cards.webp) | ![Pódio com os pontos de cada equipe](public/guia/mate-final.webp) |

</details>

## No computador do professor

**Projeção.** Use **Abrir telão** e leve a nova janela para a tela estendida. Os controles e o som ficam no computador do professor. Também é possível jogar em uma única janela.

**Música e efeitos.** No alto-falante, use **Ouvir trilha** para testar abertura, rodada, suspense e vitória. Ajuste música e efeitos separadamente. Se preferir, desative o suspense dos dez segundos finais.

**Sem internet.** Abra o jogo com conexão antes da aula. Aguarde o carregamento e teste a reabertura sem rede no mesmo navegador. Exporte o CSV antes de iniciar outra partida ou limpar os dados do site.

<details>
<summary><strong>Atalhos de teclado</strong></summary>

| Tecla | Ação |
| --- | --- |
| <kbd>1</kbd> a <kbd>4</kbd> | Escolher a resposta ou carta, ou registrar um voto em Placas. |
| <kbd>Espaço</kbd> | Pausar ou retomar a rodada. |
| <kbd>Enter</kbd> | Avançar após a explicação. |
| <kbd>M</kbd> | Desligar ou religar o som. |

Quando um botão está em foco, Espaço e Enter acionam esse botão.

</details>

<details>
<summary><strong>Como funciona o código e como testar localmente</strong></summary>

A interface usa **Svelte 5** e **TypeScript**, com compilação pelo **Vite**. O [banco de questões](perguntas.json) guarda as alternativas, o índice da resposta e a explicação. O [motor da partida](src/game.ts) cuida do sorteio, do relógio, das ajudas e da pontuação. A [tela de jogo](src/Stage.svelte) também apresenta a rodada no telão.

Use Node.js 24 e npm. Na raiz do projeto, execute

```sh
npm ci
npm run check
npm test
npm run dev
```

Para testar a versão de produção, encerre o servidor de desenvolvimento e execute

```sh
npm run build
npm run preview
```

O [script de uso offline](offline.mjs) prepara o cache na pasta `dist`. Abra o endereço da prévia, aguarde a primeira carga, desconecte a rede e recarregue a página.

[Testes da partida](tests/show.test.ts) · [Áudio](src/audio.ts) · [Armazenamento local](src/kit/io.ts)

Ícones [Lucide](https://lucide.dev/license) e fontes [Outfit](public/outfit-OFL.txt) e [Montserrat](public/montserrat-OFL.txt). As quatro trilhas e os cinco efeitos foram criados para o jogo com o Sound e são reproduzidos com Web Audio.

</details>

## Autoria e uso em aula

**[Davi Cardoso](https://github.com/DaviCardosoProf)** · Professor de Matemática em Campinas, SP<br>
[Portfólio](https://davicardosoprof.github.io/) · [Projetos](https://davicardosoprof.github.io/projetos/) · [Currículo](https://davicardosoprof.github.io/sobre/) · [Currículo em PDF](https://davicardosoprof.github.io/curriculo.pdf)

Você pode jogar, projetar a versão oficial em aula e compartilhar o link com outros professores. Para publicar uma adaptação ou reutilizar materiais protegidos, consulte os [termos de uso](public/direitos.txt). Os componentes de terceiros mantêm suas próprias licenças.

© 2026 Davi Cardoso. Todos os direitos reservados. [Licença](LICENSE) · [Como citar](CITATION.cff)

**Conheça também** &nbsp; [Show do Burrão](https://davicardosoprof.github.io/show-do-burrao/) &nbsp; · &nbsp; [Stop Algébrico](https://davicardosoprof.github.io/stop-algebrico/)
