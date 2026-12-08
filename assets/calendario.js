/* Calendário litúrgico: principais celebrações fixas e móveis (Brasil) */
'use strict';
// [mes, dia, nome, tipo]  tipo: S = Solenidade, F = Festa, M = Memória
const FIXAS = [
  [1, 1, 'Santa Maria, Mãe de Deus', 'S'], [1, 2, 'São Basílio Magno e São Gregório Nazianzeno', 'M'], [1, 17, 'Santo Antão', 'M'], [1, 20, 'São Sebastião', 'M'], [1, 21, 'Santa Inês', 'M'], [1, 24, 'São Francisco de Sales', 'M'], [1, 25, 'Conversão de São Paulo', 'F'], [1, 28, 'Santo Tomás de Aquino', 'M'], [1, 31, 'São João Bosco', 'M'],
  [2, 2, 'Apresentação do Senhor', 'F'], [2, 3, 'São Brás', 'M'], [2, 5, 'Santa Águeda', 'M'], [2, 11, 'Nossa Senhora de Lourdes', 'M'], [2, 22, 'Cátedra de São Pedro', 'F'],
  [3, 19, 'São José, Esposo de Maria', 'S'], [3, 25, 'Anunciação do Senhor', 'S'],
  [4, 23, 'São Jorge', 'M'], [4, 25, 'São Marcos Evangelista', 'F'], [4, 29, 'Santa Catarina de Sena', 'M'],
  [5, 1, 'São José Operário', 'M'], [5, 3, 'São Filipe e São Tiago', 'F'], [5, 13, 'Nossa Senhora de Fátima', 'M'], [5, 14, 'São Matias', 'F'], [5, 22, 'Santa Rita de Cássia', 'M'], [5, 31, 'Visitação de Nossa Senhora', 'F'],
  [6, 13, 'Santo Antônio de Pádua', 'M'], [6, 24, 'Nascimento de São João Batista', 'S'], [6, 29, 'São Pedro e São Paulo', 'S'],
  [7, 3, 'São Tomé', 'F'], [7, 11, 'São Bento', 'M'], [7, 16, 'Nossa Senhora do Carmo', 'M'], [7, 22, 'Santa Maria Madalena', 'F'], [7, 25, 'São Tiago Maior', 'F'], [7, 26, 'São Joaquim e Sant’Ana', 'M'], [7, 31, 'Santo Inácio de Loyola', 'M'],
  [8, 1, 'Santo Afonso Maria de Ligório', 'M'], [8, 4, 'São João Maria Vianney', 'M'], [8, 6, 'Transfiguração do Senhor', 'F'], [8, 8, 'São Domingos de Gusmão', 'M'], [8, 10, 'São Lourenço, diácono', 'F'], [8, 11, 'Santa Clara de Assis', 'M'], [8, 14, 'São Maximiliano Kolbe', 'M'], [8, 15, 'Assunção de Nossa Senhora', 'S'], [8, 20, 'São Bernardo de Claraval', 'M'], [8, 22, 'Nossa Senhora Rainha', 'M'], [8, 24, 'São Bartolomeu', 'F'], [8, 27, 'Santa Mônica', 'M'], [8, 28, 'Santo Agostinho', 'M'], [8, 29, 'Martírio de São João Batista', 'M'],
  [9, 8, 'Natividade de Nossa Senhora', 'F'], [9, 14, 'Exaltação da Santa Cruz', 'F'], [9, 15, 'Nossa Senhora das Dores', 'M'], [9, 21, 'São Mateus', 'F'], [9, 23, 'São Pio de Pietrelcina', 'M'], [9, 27, 'São Vicente de Paulo', 'M'], [9, 29, 'São Miguel, São Gabriel e São Rafael', 'F'], [9, 30, 'São Jerônimo', 'M'],
  [10, 1, 'Santa Teresinha do Menino Jesus', 'M'], [10, 2, 'Santos Anjos da Guarda', 'M'], [10, 4, 'São Francisco de Assis', 'M'], [10, 7, 'Nossa Senhora do Rosário', 'M'], [10, 12, 'Nossa Senhora Aparecida, Padroeira do Brasil', 'S'], [10, 15, 'Santa Teresa de Ávila', 'M'], [10, 18, 'São Lucas', 'F'], [10, 28, 'São Simão e São Judas Tadeu', 'F'],
  [11, 2, 'Todos os Fiéis Defuntos (Finados)', 'S'], [11, 9, 'Dedicação da Basílica de Latrão', 'F'], [11, 11, 'São Martinho de Tours', 'M'], [11, 15, 'Nossa Senhora do Rocio — Padroeira da Paróquia', 'S'], [11, 21, 'Apresentação de Nossa Senhora', 'M'], [11, 22, 'Santa Cecília', 'M'], [11, 30, 'Santo André', 'F'],
  [12, 3, 'São Francisco Xavier', 'M'], [12, 8, 'Imaculada Conceição de Nossa Senhora', 'S'], [12, 12, 'Nossa Senhora de Guadalupe', 'F'], [12, 13, 'Santa Luzia', 'M'], [12, 14, 'São João da Cruz', 'M'], [12, 25, 'Natal do Senhor', 'S'], [12, 26, 'Santo Estêvão', 'F'], [12, 27, 'São João Evangelista', 'F'], [12, 28, 'Santos Inocentes', 'F'],
];
const TIPO_CAL = { S: ['Solenidade', 'b-azul'], F: ['Festa', 'b-verde'], M: ['Memória', 'b-amar'] };
function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia);
}
const somaDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
function moveis(ano) {
  const p = pascoa(ano);
  const natal = new Date(ano, 11, 25);
  const advento1 = somaDias(natal, -(natal.getDay() || 7) - 21);
  return [
    [somaDias(p, -46), 'Quarta-feira de Cinzas', 'S'], [somaDias(p, -7), 'Domingo de Ramos', 'S'], [somaDias(p, -3), 'Quinta-feira Santa', 'S'],
    [somaDias(p, -2), 'Sexta-feira da Paixão', 'S'], [p, 'Páscoa do Senhor', 'S'], [somaDias(p, 7), 'Domingo da Divina Misericórdia', 'S'],
    [somaDias(p, 42), 'Ascensão do Senhor', 'S'], [somaDias(p, 49), 'Pentecostes', 'S'], [somaDias(p, 56), 'Santíssima Trindade', 'S'],
    [somaDias(p, 60), 'Corpus Christi', 'S'], [somaDias(p, 68), 'Sagrado Coração de Jesus', 'S'], [somaDias(advento1, -7), 'Cristo Rei do Universo', 'S'],
    [advento1, '1º Domingo do Advento', 'S'], [somaDias(advento1, 7), '2º Domingo do Advento', 'S'], [somaDias(advento1, 14), '3º Domingo do Advento', 'S'], [somaDias(advento1, 21), '4º Domingo do Advento', 'S'],
  ].map(([d, n, t]) => [d.getMonth() + 1, d.getDate(), n, t]);
}
let EXTRAS_CAL = [];
async function carregarCalendarioParoquia() {
  try {
    const { data } = await sb.from('rocio_calendario').select('*');
    EXTRAS_CAL = (data || []).map((c) => { const [m, d] = c.mmdd.split('-').map(Number); return [m, d, c.nome, c.tipo]; });
  } catch (e) { EXTRAS_CAL = []; }
}
function celebracoesDoAno(ano) { return [...FIXAS, ...moveis(ano), ...EXTRAS_CAL].sort((a, b) => a[0] - b[0] || a[1] - b[1]); }
function tempoLiturgico(d) {
  const ano = d.getFullYear(), p = pascoa(ano), t = d.getTime();
  const cinzas = somaDias(p, -46), pent = somaDias(p, 49);
  const natal = new Date(ano, 11, 25), adv = somaDias(natal, -(natal.getDay() || 7) - 21);
  if (t >= adv.getTime() && t < natal.getTime()) return ['Advento', 'roxo'];
  if (t >= natal.getTime() || t <= new Date(ano, 0, 12).getTime()) return ['Tempo do Natal', 'branco'];
  if (t >= cinzas.getTime() && t < somaDias(p, -3).getTime()) return ['Quaresma', 'roxo'];
  if (t >= somaDias(p, -3).getTime() && t < p.getTime()) return ['Tríduo Pascal', 'vermelho e branco'];
  if (t >= p.getTime() && t <= pent.getTime()) return ['Tempo Pascal', 'branco'];
  return ['Tempo Comum', 'verde'];
}
