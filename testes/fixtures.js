// Município fictício para os testes automáticos, no mesmo layout das planilhas exportadas do SICOM.
// Nenhum dado de cliente: os valores foram escolhidos para que cada resultado possa ser conferido à mão
// (veja os comentários em rodar.js). Os totais dos relatórios são calculados a partir das linhas,
// então qualquer alteração continua consistente, a menos que o teste quebre um total de propósito.

const NOMES = {
  '1.500.000': 'Recursos não Vinculados de Impostos',
  '1.501.000': 'Outros Recursos não Vinculados',
  '1.540.000': 'Transferências do FUNDEB - Impostos e Transferências de Impostos',
  '1.600.000': 'Transferências Fundo a Fundo de Recursos do SUS provenientes do Governo Federal',
  '1.700.000': 'Outras Transferências de Convênios ou Instrumentos Congêneres da União',
  '2.500.000': 'Recursos não Vinculados de Impostos',
  '2.600.000': 'Transferências Fundo a Fundo de Recursos do SUS provenientes do Governo Federal',
};
const nomeF = f => `${f} - ${NOMES[f] || 'Fonte de teste'}`;
const soma = (l, k) => l.reduce((a, x) => a + (x[k] || 0), 0);

// Decretos. acr/red: valor por fonte. Entradas com o mesmo número = decreto com duas origens.
const DECRETOS = [
  { num: '1', data: '05/01/2026', tipo: '1 - Decreto de Crédito Suplementar', lei: 'LOA', leinum: '0099 - 20/12/2025', origem: '2-Excesso de Arrecadação', acr: { '1.600.000': 50000, '1.540.000': 30000 } },
  { num: '007002', data: '01/03/2026', tipo: '1 - Decreto de Crédito Suplementar', lei: 'LAO', leinum: '0100 - 01/03/2026', origem: '2-Excesso de Arrecadação', acr: { '1.600.000': 30000, '1.700.000': 20000 } },
  { num: '007003', data: '10/03/2026', tipo: '1 - Decreto de Crédito Suplementar', lei: 'LOA', leinum: '0099 - 20/12/2025', origem: '1-Superávit Financeiro', acr: { '2.500.000': 20000, '2.600.000': 15000 } },
  { num: '007003', segunda: true, origem: '3-Anulação de Dotações', acr: { '1.500.000': 10000 }, red: { '1.500.000': 10000 } },
  { num: '8', data: '02/04/2026', tipo: '1 - Decreto de Crédito Suplementar', lei: 'LOA', leinum: '0099 - 20/12/2025', origem: '3-Anulação de Dotações', acr: { '1.500.000': 25000 }, red: { '1.501.000': 25000 } },
  { num: '007005', data: '05/04/2026', tipo: '2 - Decreto de Crédito Especial', lei: 'LAO', leinum: '0101 - 05/04/2026', origem: '3-Anulação de Dotações', acr: { '1.500.000': 12000 }, red: { '1.500.000': 12000 } },
  { num: '007006', data: '06/04/2026', tipo: '2 - Decreto de Crédito Especial', lei: 'LOA', leinum: '0099 - 20/12/2025', origem: '3-Anulação de Dotações', acr: { '1.500.000': 3000 }, red: { '1.500.000': 3000 } },
  { num: '12', data: '07/05/2026', tipo: '12 - Ato administrativo de alteração do elemento de despesa', lei: 'LOA', leinum: '0099 - 20/12/2025', origem: '98-Não se aplica', acr: { '1.600.000': 4000 }, red: { '1.600.000': 4000 } },
];
// Receita por natureza: prev (previsão inicial), real (arrecadado até o período). A previsão atualizada
// é calculada: previsão inicial + créditos por excesso da fonte (como manda a boa prática).
const RECEITAS = [
  { nat: '1.1.1.2.50.0.1 - Imposto sobre a Propriedade Predial e Territorial Urbana - Principal', f: '1.500.000', prev: 300000, real: 250000 },
  { nat: '1.7.1.1.51.1.1 - Cota-Parte do Fundo de Participação dos Municípios - Principal', f: '1.500.000', prev: 700000, real: 450000 },
  { nat: '1.3.2.1.01.1.1 - Remuneração de Depósitos Bancários - Principal', f: '1.501.000', prev: 40000, real: 30000 },
  { nat: '1.7.5.1.50.0.1 - Transferências de Recursos do FUNDEB - Principal', f: '1.540.000', prev: 50000, real: 90000 },
  { nat: '1.7.1.3.50.1.1 - Transferências do SUS - Atenção Primária - Principal', f: '1.600.000', prev: 60000, real: 80000 },
  { nat: '1.7.1.3.50.2.1 - Transferências do SUS - Atenção Especializada - Principal', f: '1.600.000', prev: 40000, real: 50000 },
  { nat: '2.4.1.4.99.0.1 - Outras Transferências de Convênios da União - Principal', f: '1.700.000', prev: 0, real: 0 },
];
// Despesa por dotação (ficha): FX fixado, AC acréscimo, RD redução, E empenhado, LQ liquidado.
const FICHAS = [
  { acao: '2001 - MANUTENÇÃO DA ADMINISTRAÇÃO', nat: '3.3.90.00.00 - Aplicações Diretas', f: '1.500.000', FX: 600000, AC: 50000, RD: 25000, E: 630000, LQ: 600000 },
  { acao: '2002 - MANUTENÇÃO DAS ESTRADAS', nat: '3.3.90.00.00 - Aplicações Diretas', f: '1.500.000', FX: 400000, AC: 0, RD: 0, E: 100000, LQ: 90000 },
  { acao: '2003 - ENCARGOS GERAIS', nat: '3.3.90.00.00 - Aplicações Diretas', f: '1.501.000', FX: 40000, AC: 0, RD: 25000, E: 18000, LQ: 18000 },
  { acao: '2004 - MANUTENÇÃO DO ENSINO FUNDAMENTAL', nat: '3.1.90.00.00 - Aplicações Diretas', f: '1.540.000', FX: 50000, AC: 30000, RD: 0, E: 60000, LQ: 50000 },
  { acao: '2005 - ATENÇÃO BÁSICA', nat: '3.3.90.00.00 - Aplicações Diretas', f: '1.600.000', FX: 60000, AC: 84000, RD: 0, E: 140000, LQ: 120000 },
  { acao: '2006 - MÉDIA E ALTA COMPLEXIDADE', nat: '3.3.90.00.00 - Aplicações Diretas', f: '1.600.000', FX: 40000, AC: 0, RD: 4000, E: 30000, LQ: 30000 },
  { acao: '1001 - CONSTRUÇÃO DE PONTE (CONVÊNIO)', nat: '4.4.90.00.00 - Aplicações Diretas', f: '1.700.000', FX: 0, AC: 20000, RD: 0, E: 0, LQ: 0 },
  { acao: '2007 - MANUTENÇÃO DA ADMINISTRAÇÃO', nat: '3.3.90.00.00 - Aplicações Diretas', f: '2.500.000', FX: 0, AC: 20000, RD: 0, E: 5000, LQ: 5000 },
  { acao: '2008 - ATENÇÃO BÁSICA', nat: '3.3.90.00.00 - Aplicações Diretas', f: '2.600.000', FX: 0, AC: 15000, RD: 0, E: 15000, LQ: 10000 },
];
// Quadro do Superávit/Déficit Financeiro do exercício anterior (código sem o dígito do exercício)
const SUPERAVIT = [['500.000', 30000], ['540.000', 1000], ['600.000', 5000]];

function cabecalho(o, titulo, ex) {
  return [
    [`Município: ${o.mun}`, `Exercício: ${ex || o.ex}`, 'Data e Hora de Geração: 01/01/2027 08:00:00'],
    [`Histórico das Remessas: ${o.hist}`, `Período: ${o.per}`],
    ['Critérios de Seleção: Coordenadoria: Teste'],
    [titulo],
  ];
}

// opções: mun, ex, per, hist, decretos, receitas, fichas, superavit, totalDecretos (sobrescreve o total impresso),
// semAtualizarPrevisao (fontes em que a previsão atualizada não acompanha os créditos por excesso)
function municipio(op = {}) {
  const o = { mun: '3199999 - Cidade Teste', ex: '2026', per: 'Janeiro à Junho', hist: '10/07/2026',
    decretos: DECRETOS, receitas: RECEITAS, fichas: FICHAS, superavit: SUPERAVIT, semAtualizarPrevisao: [], ...op };

  // ---- UC08 Decretos
  const tot = o.decretos.reduce((a, d) => a + soma(Object.entries(d.acr).map(([, v]) => ({ v })), 'v'), 0);
  const dec = [...cabecalho(o, 'Decretos de Alterações Orçamentárias'),
    ['Nº do Decreto', 'Data do Decreto', 'Tipo de Decreto', 'Tipo Lei', 'Nº /  Data das Leis Vinculadas', 'Origem do Recurso', 'Valor Aberto', 'Tipo', 'Fonte Recurso', 'Valor Alteração Fonte']];
  let ult = null;
  for (const d of o.decretos) {
    const val = Object.values(d.acr).reduce((a, x) => a + x, 0), acr = Object.entries(d.acr);
    if (d.segunda) dec.push([d.origem, val, 'Acréscimo', acr[0][0], acr[0][1]]);
    else { ult = d; dec.push([d.num, d.data, d.tipo, d.lei, d.leinum, d.origem, val, 'Acréscimo', acr[0][0], acr[0][1]]); }
    for (const [f, v] of acr.slice(1)) dec.push([f, v]);
    dec.push(['Total', val]);
    const red = Object.entries(d.red || {});
    if (red.length) { dec.push(['Redução', red[0][0], red[0][1]]); for (const [f, v] of red.slice(1)) dec.push([f, v]); dec.push(['Total', val]); }
  }
  const totImp = o.totalDecretos != null ? o.totalDecretos : tot;
  dec.push(['Total', totImp, 'Total Acréscimo', totImp]);

  // ---- UC06 Receita
  const Bexc = {};
  for (const d of o.decretos) if (parseInt(d.origem) === 2) for (const [f, v] of Object.entries(d.acr)) Bexc[f] = (Bexc[f] || 0) + v;
  const atuDe = {}; // previsão atualizada distribuída na primeira natureza de cada fonte
  const rec = [...cabecalho(o, 'Comparativo da Receita Prevista com a Realizada'),
    ['Receitas', 'Previsão Inicial (A)', 'Previsão Atualizada', 'Realizada no Período (B)', 'Realizada até o Período (C)', 'Índice Realizado (C/A)', 'Saldo (D=A-C)']];
  let tp = 0, ta = 0, tr = 0;
  for (const r of o.receitas) {
    let atu = r.prev;
    if (!atuDe[r.f]) { atuDe[r.f] = true; if (!o.semAtualizarPrevisao.includes(r.f)) atu += Bexc[r.f] || 0; }
    rec.push([r.nat, r.prev, atu, r.real, r.real, r.prev ? r.real / r.prev : 0, r.prev - r.real]);
    rec.push([nomeF(r.f), r.prev, atu, r.real, r.real, r.prev ? r.real / r.prev : 0, r.prev - r.real]);
    tp += r.prev; ta += atu; tr += r.real;
  }
  rec.push(['Valor Total da Receita Líquida (Total Bruto - Total Deduções) :', tp, ta, tr, tr, tp ? tr / tp : 0, tp - tr]);

  // ---- UC04 Despesa
  const desp = [...cabecalho(o, 'Comparativo da Despesa Fixada com a Executada'),
    ['Classificação da Despesa', 'Valor Fixado (A)', 'Acréscimo (B)', 'Redução (C)', 'da Despesa (D = A + B - C)', 'Valor Empenhado (E)', 'Valor Liquidado (F)', 'Saldo a Empenhar (D - E)']];
  const lin = x => { const D = x.FX + x.AC - x.RD; return [x.FX, x.AC, x.RD, D, x.E, x.LQ, D - x.E]; };
  o.fichas.forEach((x, i) => {
    const v = lin(x);
    desp.push(['Órgao: 02 - PREFEITURA MUNICIPAL', ...v], [`Unid.: 0200${i + 1} - SECRETARIA ${i + 1}`, ...v], ['Função: 04 - Administração', ...v],
      ['Subfunção: 122 - Administração Geral', ...v], ['Programa: 0001 - GESTÃO', ...v], [`Ação: ${x.acao}`, ...v], ['Subação:  - NÃO INFORMADO', ...v],
      [`Nat. Desp.: ${x.nat}`, ...v], [`Fonte Rec.: ${nomeF(x.f)}`, ...v], ['0 - NÃO INFORMADO', '-', '-', '-', '-', x.E, x.LQ, '-'],
      [`Fonte Rec.: ${nomeF(x.f)}`, ...v]); // o SICOM repete a linha da fonte: a página não pode contar duas vezes
  });
  const T = k => soma(o.fichas, k), TD = T('FX') + T('AC') - T('RD');
  desp.push(['Total', T('FX'), T('AC'), T('RD'), TD, T('E'), T('LQ'), TD - T('E')]);

  // ---- UC07 Superávit (exercício anterior)
  const sup = [...cabecalho({ ...o, per: '' }, 'Quadro do Superávit / Déficit', String(+o.ex - 1)).slice(0, 3),
    ['Quadro do Superávit / Déficit', 'Financeiro'], ['Fontes de Recursos', 'Exercício Atual', 'Exercício Anterior'],
    ...o.superavit.map(([f, v]) => [`${f} - ${NOMES['2.' + f] || 'Fonte de teste'}`, v, 0]),
    ['Total', o.superavit.reduce((a, x) => a + x[1], 0), 0]];

  return { dec, rec, desp, sup };
}

module.exports = { municipio, DECRETOS, RECEITAS, FICHAS, SUPERAVIT };
