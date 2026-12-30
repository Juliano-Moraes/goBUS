import { semAcento } from './busca.ts';

const ART = '(?:o|a|os|as)?';
const ORIGEM = '(?:estou |to |tou |vou |quero |irei )?(?:saindo|sair|saio|partindo|partir|vindo|embarcar|embarco|embarcando) (?:aqui |la )?(?:de|do|da|dos|das|em|no|na|nos|nas)'
  + '|(?:estou|to|tou|moro|fico) (?:aqui |la )?(?:perto )?(?:em|no|na|nos|nas|de|do|da)|(?:ir|vou|viajar) (?:de|do|da)(?! onibus)|a partir d[eoa]|desde';
const DESTINO = `(?:quero |queria |preciso |gostaria de |desejo |vou )?(?:(?:ir|vou|chegar|descer|desembarcar|desembarco|descendo) )?(?:la )?(?:ate|para|pra|pro|pras|pros) ?${ART}`
  + '|(?:quero |queria |preciso |gostaria de |desejo |vou )?(?:ir|vou|chegar|descer|desembarcar|desembarco) (?:em|no|na|nos|nas|ao|aos)';
const MARCAS = new RegExp(`(?<o>\\b(?:${ORIGEM})(?= ))|(?<d>\\b(?:${DESTINO})(?= ))`, 'g');
const limpar = (s: string) => {
  let t = s.trim(), a;
  do { a = t; t = t.replace(/^(?:e|eu|ai|entao|o|a|bairro|que|quero|ir)(?: |$)/, '').replace(/(?:^| )(?:e|eu|agora|entao|ai|por favor|por gentileza|obrigado|obrigada|quero|hoje|ok|e quero|que)$/, '').trim(); } while (t !== a);
  return t;
};
const AQUI = /^(?:(?:estou |to )?aqui|daqui|onde (?:eu )?(?:estou|to)|minha localizacao|meu local|casa|minha casa)$/;

export interface Pedido { de: string | null; para: string | null }
/** "Quero ir para o estádio, estou saindo do Desvio Rizzo" → { de: 'desvio rizzo', para: 'estadio' }. `de` nulo = onde a pessoa está. */
export function entender(frase: string): Pedido {
  let t = semAcento(frase).replace(/[^a-z0-9]+/g, ' ').trim().replace(/\bdaqui\b/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/^(?:eu )?(?:quero ir |vou |ir )?(d[eoa]) (?=.* (?:ate|para|pra|pro) )/, 'saindo $1 ');
  const marcas = [...t.matchAll(MARCAS)], r: Pedido = { de: null, para: null };
  if (!marcas.length) return { de: null, para: limpar(t) || null };
  marcas.forEach((m, i) => {
    const trecho = limpar(t.slice(m.index + m[0].length, marcas[i + 1]?.index ?? t.length)), k = m.groups!.o ? 'de' : 'para';
    if (trecho && !AQUI.test(trecho) && !r[k]) r[k] = trecho;
  });
  const antes = limpar(t.slice(0, marcas[0]!.index));
  if (antes && !AQUI.test(antes)) { if (!r.de && marcas[0]!.groups!.d) r.de = antes; else if (!r.para && marcas[0]!.groups!.o) r.para = antes; }
  return r;
}
