# Etapa 1: dados — Plano de implementação

> **Para quem executar:** usar superpowers:executing-plans, tarefa por tarefa. O Juliano autorizou seguir direto ("vai fazendo", 28/12/2026).

**Goal:** ter todas as linhas de Caxias num arquivo conferido, com sentido bairro/centro e horário por parada, e medir qual horário da fonte acerta mais.

**Architecture:** um coletor guarda as respostas brutas em disco; um montador puro transforma o bruto no pacote; as regras são funções puras com teste. Nada de tela nesta etapa.

**Tech Stack:** Node 24 (roda TypeScript direto), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-28-app-onibus-caxias-design.md`

## Global Constraints
- 1 segundo entre chamadas à fonte. Nenhum dado pessoal nas chamadas.
- Textos do usuário: só "Saída bairro" e "Saída centro".
- Fuso: America/Sao_Paulo. Domingo é o dia 0.
- Pacote incompleto nunca substitui o anterior.
- Sem commit: a pasta ainda não é repositório git.

## Review Focus
- Resposta com formato mudado ou erro 404: linha entra em `falhas`, não some calada (Tarefa 1).
- Viagem que passa da meia-noite: hora na parada continua crescendo, sem voltar a 00:00 do mesmo dia (Tarefa 3).
- Feriado/exceção e serviço fora da validade: não listar (Tarefa 3).
- Parada que aparece duas vezes na mesma viagem (circular): duas passagens (Tarefa 3).
- Linha que nunca chega perto do Centro: ainda recebe um sentido (Tarefa 2).

### Tarefa 1: coletor e pacote
**Files:** `src/dados/tipos.ts`, `src/dados/fonte.ts`, `src/dados/montar.ts`, `scripts/coletar.ts`, `scripts/montar.ts`, `src/dados/montar.test.ts`
**Produces:** `montarPacote(bruto: Bruto): { pacote: Pacote; falhas: string[] }`; `buscar(caminho: string): Promise<unknown>`
- [ ] Coletar bruto em `dados/bruto/` (retoma de onde parou).
- [ ] Teste: linha sem horários vai para `falhas`; partida liga à viagem pelo `seq`; viagem sem detalhe vai para `falhas`.
- [ ] Implementar; gerar `dados/pacote.json`; se faltar mais de 5% das viagens, não gravar.

### Tarefa 2: sentido
**Files:** `src/regras/sentido.ts`, `src/regras/sentido.test.ts`
**Produces:** `sentidoNaParada(linha: string, descSaida: string, paradas: Parada[], indice: number): 'bairro' | 'centro'`; `avisoEpi(descSaida: string): string | null`
- [ ] Testes: L09 "Saída do bairro" é bairro; AL04 "Saída da EPI Imigrante" é centro com aviso "sai da EPI Imigrante"; L02 para Ana Rech é bairro antes da Praça Dante e centro depois.
- [ ] Implementar com a Praça Dante Alighieri: ponto da viagem mais perto da praça divide os sentidos.

### Tarefa 3: passagens por parada
**Files:** `src/regras/passagens.ts`, `src/regras/passagens.test.ts`
**Produces:** `passagens(pacote: Pacote, paradaId: string, agora: Date, horas: number): Passagem[]`
- [ ] Testes: soma saída + tempo; respeita dia da semana e validade; meia-noite; circular.
- [ ] Implementar.

### Tarefa 4: conferência e medição
**Files:** `scripts/conferir.ts`, `scripts/medir.ts`
- [ ] Conferir passagens calculadas com a consulta por parada da fonte.
- [ ] Medir: registrar a posição ao vivo, achar a hora em que o ônibus passou e comparar com os dois horários.
