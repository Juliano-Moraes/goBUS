# Projeto: app de ônibus de Caxias do Sul

Data: 28/12/2026 · Dono: Juliano (JMTech) · Situação: aprovado em 28/12/2026
Referência visual: `exemplos/tela-v4.html` (vale como modelo das telas)

Itens marcados com **[proposta]** foram decididos por quem escreveu, não pelo Juliano. Podem ser trocados.

## 1. Para que serve

Quem anda de ônibus em Caxias abre o app e, sem digitar nada, vê as paradas perto dele, qual ônibus passa, em quantos minutos e se dá tempo de chegar.

O site oficial mostra paradas numeradas, sem horário em cada uma. O Google Maps já faz origem e destino em Caxias. O nosso diferencial é a parada próxima, o ônibus ao vivo e o custo com integração.

**Público:** pessoa leiga, com pressa, no celular. Se ela precisar de explicação para usar, a tela está errada.

## 2. Objetivos

1. Funcionar em app Android, app iPhone e site, com foco no app.
2. Cobrir todas as linhas urbanas (as distritais ficam para depois).
3. Mostrar a informação principal na primeira tela, sem cadastro.
4. Planejar viagem com previsto, real e custo.

**Fora da primeira versão:** cálculo de tarifa das linhas distritais (LI), compra de crédito, login, avisos no celular (push), propaganda.

**O que faria o app fracassar, mesmo funcionando:**
- mostrar horário errado como se fosse certo;
- mandar a pessoa para o lado errado da rua ou para o sentido errado;
- usar nome técnico que o passageiro não conhece;
- demorar para abrir.

## 3. Telas

Três abas fixas: **Perto de mim**, **Horários**, **Planejar**. (Trocado em 28/12: o Juliano não achava onde ver o horário de uma linha qualquer.)

### 3.1 Perto de mim (abre o app)
- Mapa com a posição da pessoa, círculo de 500 m e até 5 paradas.
- Cada parada tem cor e número iguais no mapa e na lista.
- Botões "Todos", "Saída bairro" e "Saída centro". Ao filtrar, somem as paradas sem ônibus naquele sentido.
- Por parada: os 5 próximos ônibus, todas as linhas juntas, por ordem de chegada. "Ver mais" abre todos até 3 horas.
- Até 20 minutos: mostra os minutos e "dá tempo", "corra!" ou "não dá tempo". Acima disso: só o horário.
- Sem parada em 500 m: mostra as mais próximas, com a distância em destaque.
- "Abrir mapa" mostra também as paradas mais longe.
- Tocar numa parada não tira nada do mapa: o círculo, a posição da pessoa e as outras paradas continuam, e o mapa só se move se a parada estiver fora da vista. A escolhida fica maior e com o nome.
- Lugar escolhido ("Trocar lugar" ou arrastando o mapa): pino e círculo de 500 m laranja. O lugar da pessoa continua em azul, com "Você" e o próprio círculo.
- Arrastar o mapa com uma parada aberta também muda o lugar: fecha a parada e lista as do lugar novo (esbarrão de menos de 40 px não conta).
- O lugar é digitado ali mesmo, no alto do Perto de mim, com sugestões, voz e o botão "Trocar"; não abre outra tela (Juliano, 31/12).
- Botão "Voltar para o meu local" sobre o mapa, quando há lugar escolhido ou a pessoa saiu da vista. (30/12)

### 3.2 Horários
**Pedidos do Juliano, 30/12, segunda leva (feito):**
- Linha + rua: "29 sinimbu" na busca, ou o campo "Que horas passa perto de…" na página da linha. Mostra, para cada sentido, "Parada mais próxima do local informado", com distância, horários nela e, no mapa, o local, as paradas e a posição da pessoa.
- Tela da linha inteira numa tela só, sem rolar (Juliano, 30/12), no computador e no celular. Sem legenda de cores: duas fileiras com o nome na frente, "Sai do ponto inicial" e "Ponto informado". Começa no próximo ônibus (amarelo); "Antes" e "Depois" trocam os horários no lugar. No celular e em janela baixa, um sentido por vez, com botões. Sem ponto informado, só a hora de saída, o dia inteiro. Tocar na hora abre o trajeto com todas as paradas.
- Tocar numa parada do mapa (tela Horários) abre um cartão com os 3 próximos horários da linha nela, sem sair da tela.
- Ônibus sem GPS: aparece tracejado, "previsto", onde deveria estar pela tabela; a posição real entra sozinha. O GPS só é ligado à volta alguns minutos depois da saída.
- Avisos do Caxias Urbano (`/api/avisos`): os da linha na página dela, todos na aba Horários.
- No computador, a rodinha sobre o mapa dá zoom (substitui a regra de 28/12). Em tela estreita ela rola a página.
- 30/12, 15:04: as 76 linhas conferidas com o que o site publica, 8.301 saídas iguais.
**Pedidos do Juliano, 30/12 (feito):**
- Legenda das cores (próximo, na rua agora, mais tarde, já saiu). Toda hora é clicável e abre trajeto, paradas com a hora e, se estiver na rua, o ônibus.
- Escolheu uma parada: título "Hora em que o ônibus passa em ..." e mapa com ela. A lista de paradas já traz a hora ao lado e diz de qual saída é.
- "Hoje" é o primeiro botão e usa a tabela da data (ex.: Véspera de Ano-Novo); os tipos de dia ficam ao lado.
- A parada ou o ônibus aberto no Perto de mim continua lá quando a pessoa troca de tela e volta, pela aba ou pelo "Voltar" (Juliano, 31/12). Sai ao tocar em "Voltar" nele, na aba já aberta, ao escolher outro lugar, ou meia hora depois do fim da volta do ônibus. Viagem em andamento no Planejar: a aba abre direto nela.
- "Voltar ao início" leva sempre a Perto de mim, e o menu fica visível. Passo a passo é o voltar do navegador ou do celular.
- Ônibus sem posição na fonte (30/12, 14:49: 13 de 49 voltas): dizer que é do sistema da empresa e mostrar as horas previstas, sem marcar parada como "passou".
- Todas as linhas da cidade, sem depender de onde a pessoa está. Busca por número, nome, rua, bairro ou lugar, digitando ou falando. Enter abre a primeira.
- Favoritas em cima. A busca continua lá ao voltar da tabela.
- Na tabela de hoje: próximo horário em destaque, os que já saíram apagados, botão "Que horas passa perto de mim" e a hora em qualquer outra parada do trajeto.
- O antigo "Por linha" (3 próximos horários de cada linha) virou o botão "Juntar os horários por linha" em Perto de mim.

### 3.3 Detalhe da parada
- Nome da parada (muitas têm só o endereço), distância e tempo a pé, linhas, sentido, destino, prefixo do ônibus quando houver, minutos e se dá tempo.

### 3.4 Ônibus no mapa
- Trajeto com todas as paradas; as que já passaram ficam cinza.
- "Chega em X min", "Faltam N paradas até você" e a lista delas.
- Se a posição tiver mais de 2 minutos, avisar "posição de X min atrás". **[proposta]**

### 3.5 Planejar
- De onde você sai (posição atual por padrão), para onde vai e o horário de partida (já vem "agora"). Não há "chegar até": a pessoa não sabe quanto vai demorar (Juliano, 31/12).
- Até 4 opções, com no máximo 3 ônibus, cada uma com o tempo total, a hora em que sai, a hora em que chega e o custo.
- O pagamento não trava o resultado: sem escolher, mostra a faixa de valores; escolhendo, o valor exato, que fica lembrado.
- Cada etapa com previsto e real. Etapa de ônibus que ainda não saiu aparece como estimativa.
- Busca por nome de parada, endereço ou toque no mapa.

**Pedido do Juliano, 28/12 (feito):**
- Texto de cada parada na cor dela.
- "Onde estou" completa enquanto digita, aceita voz, e depois o ponto é arrastado ou tocado no mapa, com as paradas e horários já na tela.
- Planejar por voz: "quero ir para o Alfredo Jaconi, estou saindo do Desvio Rizzo". Vale bairro, rua, parada ou ponto conhecido (OpenStreetMap; apelidos em `dados/apelidos.json`).
- Opções: chega primeiro, mais barato e menos caminhada. A pessoa escolhe.
- Acompanhamento passo a passo, com aviso falado e vibração para descer. No navegador só funciona com a tela aberta; em segundo plano, só no app instalado (etapa 5).

**Ônibus da volta atual (Juliano, 28/12, feito):** ao tocar numa linha ou horário cuja volta está acontecendo agora, abre direto o mapa com o ônibus andando. Fora da volta, abre a tabela.

### 3.6 Tabela de horários (pedido do Juliano, 28/12)
- Tabela completa de cada linha, separada por "Saída bairro" e "Saída centro" e por dias.
- Pode mostrar a hora de saída ou **a hora na parada escolhida**.
- Exportar em PDF e planilha. **[proposta]**
- Botões: Dias úteis, Sábado, Domingo e Feriado. **Feriado usa o horário de domingo** (confirmado: a tabela de Natal é igual à de domingo nas 75 linhas).
- Mostra o trajeto, parada por parada.
- Traz a data da consulta, porque a fonte só descreve a semana atual.
- Entra pela aba "Horários".
- **Escolha (pedido do Juliano, 28/12):** a linha e a parada são digitadas em texto, e a parada também pode ser tocada no mapa. Dá para começar pela linha ou pela parada.
- **Sempre filtrado pelo tipo do dia:** parada em que a linha não passa naquele dia não aparece na busca. No mapa fica vazada e não pode ser escolhida. Dia em que não passa fica desativado.

### 3.7 Regras gerais
- **Favoritas (★):** a próxima passagem de cada favorita vem primeiro. Ficam salvas no aparelho.
- **Localização negada:** pedir endereço ou toque no mapa, com texto simples. Nunca tela vazia.
- **Sem internet:** usar os horários salvos e avisar "sem internet: horários de tabela". **[proposta]**
- Letra mínima de 14 px, botão com no mínimo 44 px, bom contraste, leitor de tela. **[proposta]**
- Avisos oficiais (mudança de linha, frota de verão) aparecem numa faixa curta. A fonte já fornece. **[proposta]**

## 4. Regras de negócio

### 4.1 Sentido
Sempre "Saída bairro" (vai para o Centro) ou "Saída centro" (vai para o bairro). Nunca o nome oficial.

| Grupo | Quantas | Regra |
|---|---|---|
| Fonte já diz bairro/centro | 45 | usar direto |
| Alimentadoras (AL) | 17 | saída da EPI vira "Saída centro", com o aviso "sai da EPI Imigrante" ou "sai da EPI Floresta" |
| Atravessam a cidade ou têm outro nome (L02, LC71 a LC74, LC86, LC88, LI103, S1 a S3, T1, T2, TR01) | 14 | pela parada: se o ônibus ainda vai chegar ao Centro, "Saída bairro"; se já passou, "Saída centro" |

- Alimentadora no sentido bairro vai até a EPI, não até o Centro: mostrar "vai para a EPI Imigrante" (ou Floresta).
- O ponto de referência do Centro é a Praça Dante Alighieri. **[proposta]**
- Linha que não passa pelo Centro (LC71, LC72, LC88, T1, T2 e parte da S2): mostrar **origem → destino** e o trajeto (Juliano, 28/12). É detectada pela distância: nenhuma parada a menos de 1 km da praça.
- Na tabela geral, linha que atravessa a cidade (L02, TR01...) também usa origem → destino.

### 4.2 Dá tempo?
- Tempo a pé = distância em linha reta × 1,3, a 75 m por minuto, arredondado para cima. **[proposta]** Caminho exato pelas ruas fica para uma versão seguinte.
- Ônibus chega antes da pessoa: "não dá tempo". Folga menor que 2 min: "corra!". Senão: "dá tempo". **[proposta]**

### 4.3 Previsto e real
- **Previsto:** horário de tabela. **Real:** estimativa com o ônibus na rua.
- **Pendência técnica:** no Centro, a fonte dá dois valores para a mesma passagem. Exemplo: L02 das 10:30 na Guia Lopes, 10:45 pela soma (saída + tempo até a parada) e 10:49 pela consulta da parada. A etapa 1 mede qual acerta mais, comparando com ônibus ao vivo.
- **Medido em 28/12 (35 passagens, 10 linhas, perto do meio-dia, região central):** a consulta da parada errou 158 s em média e a tabela, 251 s; a consulta foi melhor em 30 das 35. As listas usam a consulta quando existe e a tabela no resto. Amostra de um dia só: repetir em horário de pico e nos bairros.

### Trocar de lugar pelo mapa (Juliano, 28/12)

- No topo da tela: o lugar que está sendo visto e o botão verde "Trocar lugar".
- Todas as paradas do dia ficam sempre no mapa. Ao arrastar e soltar, a lista passa a ser a das paradas do meio do mapa, com o nome do bairro mais próximo. Movimento de menos de 80 m não troca o lugar.
- Vendo outro lugar, a posição real continua em azul e aparece "Voltar para onde estou".
- O Planejar sai da posição real da pessoa, não do lugar que ela está olhando.

### Ver o ônibus no mapa (Juliano, 28/12)

- Toda viagem que já está na rua tem botão largo: cheio, com "ônibus previsto" e o número (sempre "previsto", porque pode mudar), quando a fonte confirma a posição; só contorno ("Ver no mapa") quando sabemos pela tabela.
- Lista de paradas viva (Juliano, 28/12): as que passaram riscadas com ✓ (só as 3 últimas, o resto atrás de um botão), a próxima em destaque, as outras com hora prevista.
- Tocar numa parada do mapa grifa ela na lista e mostra o nome no mapa; tocar na lista mostra ela no mapa (Juliano, 28/12). Tocar de novo na lista desmarca. No celular o mapa fica preso em cima enquanto houver parada marcada.
- No mapa: ônibus, trecho dele até a parada em destaque (o resto da linha apagado), paradas do trecho, "Você" no ponto azul, caminho a pé e a parada marcada "Embarque". "Ver tudo" reenquadra.

### Escolha das rotas e mapa limpo (Juliano, 28/12)

- A primeira opção é a "Melhor opção": pesa hora de chegada, caminhada, preço e trocas. As outras só aparecem se ganharem dela: 5 min antes, mais barata ou 300 m a menos a pé.
- A busca também roda sem os seletivos e sem cada linha usada, para o caminho integrado não ficar escondido.
- Com rota definida, o mapa mostra só o trajeto, onde pegar cada ônibus e onde descer.
- Posição do ônibus: hora exata e há quanto tempo. Medido em 28/12: a fonte atualiza a cada 60 s (amostra de 3 ônibus).

### Computador (Juliano, 28/12)

A partir de 900 px: menu em cima, mapa parado à esquerda, lista rolando à direita. A rodinha sobre o mapa dá zoom; sobre a lista, rola a página. Testar sempre celular e computador.

### L109 Circular Rodoviária/Fórum

Em 28/12/2026 não está na lista da fonte nem na matriz. Planilha de 01/09/2026: terça a sexta, sai do Fórum de hora em hora das 7h às 19h; passa na Rua Coronel Flores, 470 (perto da Estação Cel. Flores do TR01) e na Rua Ernesto Alves, 1402 (180 m do Jaconi). Parada, confirmado pelo Juliano em 28/12. Não colocar com dado antigo; se voltar à fonte, entra sozinha. Falta saber se integra.

### 4.4 Tarifas (site oficial, Decreto 24.025 de 29/12/2025)

**O app pergunta como a pessoa vai pagar** (Juliano, 28/12), porque o valor muda. Sem opção pré-marcada; a escolha fica guardada no aparelho e pode ser trocada. O passo a passo mostra o preço em cada forma. Distrital: só a soma dos valores, sem calcular integração, até ele trazer a regra correta.

| Forma | Urbana |
|---|---|
| Cartão Caxias Urbano com crédito | R$ 6,50 |
| Vale-transporte | R$ 9,00 (o site diz 8,30; a diferença é imposto, Juliano 31/12) |
| Estudante | R$ 4,50 |
| Dinheiro, cartão do banco ou Pix | R$ 9,00 |

Distritais (caxiasurbano.com.br/tarifas-descontos): cartão e vale-transporte R$ 12,00; estudante R$ 9,00. Em dinheiro, crédito ou débito: Loreto e Fazenda Souza R$ 18,00; Santa Lúcia do Piaí R$ 21,80; Vila Oliva R$ 27,00; São Jorge da Mulada R$ 31,50. Integração de urbana com distrital: **em aberto**. O Juliano vai confirmar a regra; até lá o app só mostra o valor de cada passagem, sem descontar integração.

Seletivo (S1, S2, S3): R$ 9,00, sem integração. Valores ficam em arquivo com data de validade, porque costumam mudar na virada do ano.

### 4.5 Integração (matriz oficial, 12/2026)
Só com o cartão, até 3 ônibus pagando uma tarifa.

- **Em 60 minutos:** integração com integração (não na mesma linha); comum com integração; alimentadora com integração (exceto TR01); AL66 com L98; catraca da EPI com integração (exceto LC88 e TR01); catraca da EPI com comum.
- **Em 120 minutos:** L52 com L29, L57 e L02; distritais com todas (segunda fase).
- **Não integra:** comum com alimentadora.
- **Grupo integração:** TR01, L02, LC20, LC71, LC72, LC73, LC74, LC86, LC88.

**Dentro da EPI a troca não tem cobrança** (Juliano, 28/12): vale para qualquer forma de pagamento.

**Catraca da EPI:** quem entra a pé na EPI passa o cartão na catraca. A catraca integra com as comuns e com o grupo integração (exceto LC88 e TR01), mas não com alimentadora.

**O que não está na lista não integra** (matriz enviada pelo Juliano em 28/12): comum com comum, alimentadora com alimentadora e T1/T2, salvo com distrital. Depois de uma troca dentro da EPI, vale o último lugar onde o cartão foi passado (Juliano, 28/12).

O prazo é contado do primeiro embarque (Juliano, 28/12: AL46 às 13:08 vale até 14:08).

### 4.6 Tudo muda (Juliano, 28/12)
Trajetos, horários, linhas e feriados mudam por determinação. Por isso:
- a coleta roda todo dia e compara com a anterior;
- a lista de mudanças diz o que entrou e saiu, por linha: horário, trajeto, linha nova ou retirada;
- as mudanças das linhas favoritas aparecem para a pessoa. **[proposta]**
- feriados com horário de domingo: nacionais, Sexta-feira Santa, Páscoa, Corpus Christi, Caravaggio (26/05) e 20 de Setembro (Juliano, 28/12);
- a tabela feita para uma data específica tem prioridade sobre a regra geral;
- nenhuma linha, parada ou regra de sentido fica escrita à mão no app.

## 5. Caminhos considerados

| Caminho | Prós e contras |
|---|---|
| **1. Um projeto que vira site e app (escolhido pelo Juliano)** | um ajuste vale para todos; mapa um pouco menos fluido |
| 2. App nativo em Flutter + site | mais fluido; mais trabalho e site pesado |
| 3. Só site instalável | mais rápido; difícil de instalar para o público leigo |

## 6. Como será construído

Tecnologias **[proposta]**: TypeScript, React com Vite, MapLibre com mapa OpenFreeMap, Capacitor para Android e iPhone, testes com Vitest.

```
Fonte (Bus2) ──► Coletor (1x por dia) ──► Pacote de dados ──► App e site
      └────────► Servidor (ao vivo, com cache) ─────────────────►┘
```

- **Coletor:** baixa linhas, horários, paradas e trajetos com 1 segundo entre chamadas. Confere o resultado e só então publica. Se vier incompleto, mantém o pacote anterior e avisa.
- **Pacote de dados:** linhas, viagens, paradas, tempos, dias da semana, validade e exceções. Fica salvo no aparelho, para abrir rápido e funcionar sem internet.
- **Servidor:** repassa passagens por parada (cache de 30 s), veículos (15 s) e avisos (5 min). Muitas pessoas na mesma parada geram uma chamada só à fonte.
- **Planejador:** roda no aparelho com o pacote de dados e busca o ao vivo só das opções mostradas.
- **Regras:** sentido, "dá tempo" e tarifa ficam em módulos separados das telas, cada um com testes.

Cuidados com a fonte:
- **a tabela vale só para a semana atual.** Em 28/12 a "sexta-feira" era a tabela de Natal, com validade falsa de um ano. O coletor roda todo dia e o pacote vence em 2 dias. Vencido, o app avisa que o horário pode ter mudado;
- a consulta por parada devolve no máximo 6 horários por viagem; completar com a tabela para fechar 3 horas;
- LI103 veio sem horários;
- L109, do primeiro exemplo, não está na lista atual;
- a cada consulta, a fonte pode mudar o formato: validar tudo que chega.

Endereços: `https://cdn.bus2.studio/api/` com `routes?project_hash=230tf`, `timetable?v=2&route_hash=`, `trip-details?v=2&trip_hash=`, `departures?origin=web&stop_hash=`, `vehicles?origin=web&trip_hash=`, `alerts?project_hash=230tf`.

**Privacidade:** a posição da pessoa não é guardada nem enviada ao nosso servidor. O app escolhe as paradas no próprio aparelho e pede só os horários delas. A busca de endereço envia apenas o texto digitado.

## 7. Etapas

Cada etapa termina com algo para o Juliano testar no celular. Um teste por vez.

1. **Dados:** coletor, pacote com todas as linhas, regra de sentido e medição do previsto x real.
2. **Por parada e Por linha:** telas funcionando com a posição real da pessoa.
3. **Ônibus no mapa.**
4. **Planejar**, com custo e integração.
5. **Apps:** Android e iPhone, ícone, nome, publicação.

## 7.1 Só Caxias do Sul, e celular numa tela só (31/12/2026)

- O mapa não sai da área do município de Caxias do Sul; os municípios vizinhos ficam em cinza. O limite está em `src/regras/limite.json`, gerado por `scripts/limite.ts`.
- A busca só traz lugares do município com parada a até 2 km. Ruas de mesmo nome aparecem separadas, com o bairro ao lado, e a mais perto do Centro vem antes.
- Distrito sem parada na fonte (hoje Criúva, Vila Cristina e Vila Seca) não aparece na busca.
- Quem está a mais de 5 km de qualquer parada vê o Centro, com aviso.
- No celular, Perto de mim, ônibus no mapa, Horários e o resultado do Planejar cabem numa tela, com "Antes" e "Depois" no lugar da rolagem. No computador o desenho não mudou.

## 7.2 Versão simples e versão detalhada, no celular (31/12/2026)

- **Simples** (como o app abre): uma parada, para onde vai o ônibus e a hora em letra grande. Tocar no ônibus mostra ele andando no mapa. Sem filtros nem favoritas.
- **Detalhada**: as cinco paradas, filtros, favoritas, "Juntar por linha", hora da posição do GPS e tabela completa. A escolha fica guardada no aparelho.
- "Aumentar mapa" e "Diminuir mapa" no Perto de mim e no ônibus. Com o ônibus, o mapa grande mantém quanto falta e a hora.
- No ônibus, a lista de paradas só aparece em "Mostrar paradas". Tocar numa parada do mapa mostra o nome e a hora nela e grifa a mesma parada na lista aberta.

## 7.3 Voltar, legenda e viagem programada (31/12/2026)

- "Voltar" em todas as telas, menos no início do Perto de mim. Ônibus aberto pela tabela volta para a tabela; a tabela volta para a lista de linhas, ou para o Perto de mim se a pessoa veio de lá.
- A aba Horários reabre a linha, o sentido e o dia que a pessoa estava vendo. O Planejar guarda o trajeto digitado.
- Tabela da linha: vazado = já passou, verde = rodando, amarelo = próximo, preto = mais tarde, com legenda.
- Aberto pela tabela, o mapa mostra todas as paradas da linha. A parada tocada mostra nome, hora e sentido.
- Botão "i" no círculo do mapa explica os 500 metros, as 5 paradas e a ordem dos horários.
- "Programar viagem": avisos 15 e 5 minutos antes e na hora de sair; "Iniciar viagem" abre o passo a passo. No navegador, só com o app aberto. No aplicativo instalado, os três avisos ficam marcados no relógio do celular e tocam com a tela bloqueada e o app fechado (`src/app/celular.ts`).

## 7.4 Aviso de que o ônibus começou a viagem (31/12/2026)

- Vale para o próximo ônibus que a pessoa vai pegar, na viagem em andamento e na programada; na baldeação, para o segundo ônibus enquanto ela está no primeiro.
- Só diz que saiu quando o GPS passou do ponto inicial. Sem GPS 3 minutos depois da hora: "devia ter saído às X. Ainda não vi o GPS dele."
- Avisa uma vez por ônibus, com voz e vibração, e diz a que horas chega na parada dela.
- Com o aplicativo fechado, este aviso precisa vir do servidor (push), porque depende do GPS do momento. Fazer junto com a hospedagem.

## 8. Como saber que ficou pronto

- Todas as linhas com horário na fonte aparecem no app, ou estão numa lista de exceções explicada.
- 20 passagens conferidas com o site oficial, sem divergência sem explicação.
- Sentido conferido pelo Juliano nas 14 linhas especiais.
- Todos os pares da matriz de integração cobertos por teste.
- 5 pessoas que não conhecem o app descobrem sozinhas o próximo ônibus em até 10 segundos. **[proposta]**

## 9. Antes de publicar

- Autorização da Visate/Bus2 para usar os dados.
- Nome e marca próprios, sem parecer o app oficial.
- Contas de desenvolvedor na Google Play e na App Store. O iPhone exige um Mac ou serviço de compilação na nuvem.
- Hospedagem do servidor (a escolher na etapa 5; antes disso tudo roda localmente).
- Gerar os aplicativos (Capacitor, `capacitor.config.json`): instalar Java e Android SDK; `npx cap add android`; compilar com `VITE_SERVIDOR=https://endereco-do-servidor`, porque no aplicativo os dados vêm do servidor.
- No Android, pedir no manifesto: localização, notificações e `SCHEDULE_EXACT_ALARM` (aviso na hora exata).
- O `appId` (`br.com.jmtech.onibuscaxias`) é provisório e não muda depois de publicado: decidir junto com o nome.
- Testar no aplicativo: aviso com a tela bloqueada, localização e fala (o reconhecimento de voz do navegador pode não existir ali).
