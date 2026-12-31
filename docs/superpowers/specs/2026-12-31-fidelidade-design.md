# Plano de fidelidade: desenho inicial

Pedido do Juliano, 31/12/2026: cada viagem completada com o acompanhamento gera pontos; a cada X pontos, a pessoa ganha uma ou mais passagens. Tudo configurado no backoffice.

**Situação:** previsto, não construído. O que está marcado **[proposta]** ainda não foi confirmado por ele.

## 1. Como a pessoa vê

- Ao terminar a viagem: "Você ganhou 10 pontos. Faltam 90 para uma passagem."
- Tela "Meus pontos": saldo, quanto falta, histórico e o botão "Trocar".
- Quem não quiser participar usa o app inteiro sem cadastro. **[proposta]**

## 2. O que é uma viagem completada (aprovado pelo Juliano, 31/12)

Quem confere é o servidor, nunca só o celular:

1. A pessoa iniciou o acompanhamento e a localização dela estava na parada de embarque.
2. Durante o trajeto, a posição dela acompanhou a do ônibus daquela saída (o app já recebe o GPS do ônibus).
3. Ela desceu perto da parada de desembarque prevista.

- Passo avançado só pelo botão ("Já entrei", "Já desci") não pontua: seria ponto sem andar de ônibus.
- Ônibus sem GPS naquela volta: a viagem fica "em análise" e segue a regra escolhida no backoffice.
- Viagem com baldeação conta como uma.

## 3. O que se configura no backoffice

| Configuração | Exemplo |
|---|---|
| Programa ligado ou desligado, com início e fim | ligado até 30/06 |
| Pontos por viagem | 10 |
| Bônus por linha, horário ou dia | em dobro fora do pico |
| Trocas: tantos pontos, tantas passagens | 100 = 1; 180 = 2 |
| Limite de viagens que pontuam por pessoa | 4 por dia |
| Validade dos pontos | 12 meses |
| Teto de passagens por mês | 200 |
| Troca automática ou com aprovação | com aprovação |

O backoffice também mostra: pedidos de troca, extrato por pessoa, viagens recusadas e o motivo, bloqueio de conta e custo do mês. Toda mudança de regra fica registrada com quem fez e quando.

## 4. Regras que protegem o programa

- Pontos ficam no servidor, nunca só no celular (aprovado). São um extrato (ganhou, trocou, venceu, estornou), nunca só um saldo. Mudar a regra não mexe nos pontos já ganhos.
- Atingido o teto do mês, o app avisa antes da troca.
- A mesma viagem não pontua duas vezes; duas viagens ao mesmo tempo na mesma conta não pontuam.

## 5. Dados pessoais (LGPD)

- Hoje o servidor não recebe nem guarda a posição de ninguém. O programa muda isso, só para quem aceitar participar.
- Cadastro mínimo: celular confirmado por código. Número do cartão só na hora da troca. **[proposta]**
- A posição serve para conferir a viagem e é apagada em seguida; fica só o resultado: linha, dia e pontos. **[proposta]**
- A pessoa pode sair do programa e apagar os dados.

## 6. Dados a guardar

- pessoa(id, celular, aceite_em, bloqueada)
- viagem_feita(id, pessoa, linha, saida, dia, situacao, motivo)
- extrato(id, pessoa, tipo, pontos, viagem_feita ou troca, regra, em)
- concessionaria(id, nome, cartao): o programa, as regras e o teto são de cada uma
- regra(id, concessionaria, vale_de, vale_ate, valores, criada_por)
- troca(id, pessoa, pontos, passagens, situacao, entregue_em)
- operador(id, nome, permissao) e registro de mudanças

## 7. Em aberto

1. **Acordo com a concessionária.** Decidido (Juliano, 31/12): a JMTech não paga nada; o interesse, e o crédito, são da concessionária do cartão que o cliente usa. Falta definir como ela confirma e entrega a passagem.
2. Regulamento e regras legais do programa: conferir com advogado ou contador antes de lançar.
3. Valores iniciais: pontos por viagem e por passagem.

## 8. Ordem

Depende de servidor na internet e do aplicativo instalado (no navegador, a viagem para de ser acompanhada com o celular bloqueado). Depois: cadastro, conferência da viagem, extrato, backoffice e, por último, a troca.
