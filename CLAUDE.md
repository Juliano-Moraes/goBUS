# Roteirizador — Transporte Coletivo de Caxias do Sul

Projeto JMTech: app roteirizador para ajudar os clientes do transporte coletivo
de Caxias do Sul (RS) a saber qual ônibus pegar e a que horas ele passa em cada parada.

## Problema
O site oficial (https://www.caxiasurbano.com.br/linhas-horarios) é pobre e confuso:
no mapa aparecem só as paradas numeradas, sem o horário de passagem em cada uma.
Não dá para olhar o mapa e saber "que horas o ônibus passa aqui".

## Objetivo
1. Cobrir TODAS as linhas de Caxias do Sul (não só a L109).
2. Mostrar no mapa cada parada com o horário de passagem calculado.
3. Roteirizador de verdade: dado origem e destino, sugerir linha(s), baldeação,
   horário de saída e de chegada.

## Fonte dos dados
- O Caxias Urbano embute o app Bus2 (https://bus2.info/2you/#/230tf), que consome a API do Mobilibus.
- Horários de partida: `https://mobilibus.com/api/timetable?origin=web&v=2&project_id=259&route_id=<ID>`
  (retorna as viagens/sentidos da linha: tripId, tripDesc, directionId).
- Paradas e tempos: `https://mobilibus.com/api/trip-details?origin=web&v=2&trip_id=<TRIP_ID>`
  (retorna paradas com stopId, lat, lng, name e `int` = segundos desde a saída).
- Lista de linhas: `.../api/routes?origin=web&v=2&project_id=259` vem CRIPTOGRAFADA
  (formato `iv:tag:cipher`). Alternativa: obter as linhas pela busca do próprio site/app,
  ou descobrir como o app decifra.
- As chamadas funcionaram via fetch dentro da página bus2.info (mesma origem/CORS);
  de fora do navegador pode ser preciso testar cabeçalhos.

## Regra de cálculo
Horário na parada = horário de partida + `int` (segundos). Ex.: saída 06:50,
parada com int=26 passa às 06:50:26.

## Dias da semana
Cada horário vale para certos dias (ex.: L109 roda Ter/Qua/Qui/Sex). Sempre guardar os dias.
Horários têm validade (L109: até 26/08/2027) — guardar a data de validade.

## Modelo de dados sugerido
- linha(id, codigo, nome)
- viagem(trip_id, linha_id, descricao, sentido)
- parada(stop_id, nome, lat, lng)
- viagem_parada(trip_id, ordem, stop_id, offset_s)
- partida(trip_id, hora, dias_semana, valido_ate)

## Estado atual
- [x] L109 (Circular Rodoviária/Fórum) extraída: `exemplo_L109_Caxias_Urbano.xlsx`
      (abas Ida e Volta, paradas + lat/lng + horários por fórmula + dias da semana).
- [ ] Descobrir a lista completa de linhas e seus route_id.
- [ ] Extrair todas as linhas para JSON/SQLite.
- [ ] Mapa com horários por parada.
- [ ] Roteirização origem→destino (com baldeação).

## Combinados com o dono do projeto (Juliano)
- Dúvida de visual/layout: mostrar um exemplo na tela para validar antes de construir.
- Quando ele passar ajustes, perguntar se tem mais algo e entregar uma versão única com tudo.
- Telas de senha: senha mascarada (só mostra no "olho"), indicar se confere, força e Caps Lock.
- Em testes/validações: um teste por vez, esperar o resultado antes do próximo.
- Idioma: português.
