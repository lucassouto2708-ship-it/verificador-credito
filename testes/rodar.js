// Testes automáticos do verificador. Uso: node testes/rodar.js
// Abre a página real no Chromium (Playwright), carrega as planilhas fictícias de fixtures.js
// e confere cada resultado contra valores calculados à mão.
const path = require('path');
const { chromium } = require('playwright');
const { municipio, DECRETOS, FICHAS } = require('./fixtures');

const PAGINA = 'file://' + path.resolve(__dirname, '..', 'index.html');
let ok = 0, falhas = 0;
const erros = [];
function igual(real, esperado, oque) {
  const bate = typeof esperado === 'number' ? Math.abs(real - esperado) < 0.005 : JSON.stringify(real) === JSON.stringify(esperado);
  if (!bate) throw new Error(`${oque}: esperado ${JSON.stringify(esperado)}, veio ${JSON.stringify(real)}`);
}
function contem(txt, trecho, oque) { if (!String(txt).includes(trecho)) throw new Error(`${oque}: não contém "${trecho}"`); }
function naoContem(txt, trecho, oque) { if (String(txt).includes(trecho)) throw new Error(`${oque}: não deveria conter "${trecho}"`); }

async function teste(nome, fn) {
  try { await fn(); ok++; console.log('  ✔ ' + nome); }
  catch (e) { falhas++; console.log('  ✖ ' + nome + '\n      ' + e.message.split('\n')[0]); }
}

(async () => {
  const navegador = await chromium.launch();
  const contexto = await navegador.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const p = await contexto.newPage();
  p.on('pageerror', e => erros.push(e.message));
  p.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await p.goto(PAGINA);
  await p.waitForFunction(() => window.XLSX);

  // Monta os .xlsx no próprio navegador (SheetJS da página) e entrega à página como se fossem arrastados.
  const carregar = (planilhas, nomes = ['dec', 'rec', 'desp', 'sup']) => p.evaluate(async ({ pl, nomes }) => {
    limparTudo();
    const arquivos = nomes.map(n => {
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(pl[n]), 'Relatorio');
      return new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], `${n}.xlsx`);
    });
    await handle(arquivos);
    await new Promise(r => setTimeout(r, 300)); // salvamento no IndexedDB e painel de mudanças
  }, { pl: planilhas, nomes });
  const texto = sel => p.$eval(sel, e => e.innerText.replace(/\s+/g, ' '));
  const RES = () => p.evaluate(() => { const X = window.RES; return { G: X.G, C: X.C, Gsup: X.Gsup, usoLoa: X.usoLoa, baseLoa: X.baseLoa, totEsp: X.totEsp, nEsp: X.nEsp, semLei: X.semLei, exc: X.excF, inc: X.incNums, nDec: X.nDec, somaDec: X.somaDec, testes: X.testes.map(t => ({ c: t.c, b: t.b[1] })) }; });

  console.log('\nLeitura das planilhas');
  await carregar(municipio());
  await teste('Conferência da leitura passa em todas as verificações', async () => contem(await texto('#meta'), 'Leitura conferida: 12 de 12', 'meta'));
  await teste('Decretos: números curtos (1, 8, 12), duas origens e ato administrativo', async () => {
    const r = await RES();
    igual(r.nDec, 7, 'decretos distintos'); igual(r.somaDec, 219000, 'soma dos decretos');
  });
  await teste('Despesa: linha de fonte repetida pelo SICOM não é contada duas vezes', async () => {
    const t = await p.evaluate(() => { const P = PR('desp'); return { D: Object.values(P.D).reduce((a, x) => a + x, 0), E: Object.values(P.E).reduce((a, x) => a + x, 0), n: Object.values(P.fic).flat().length }; });
    igual(t.D, 1355000, 'dotação atualizada'); igual(t.E, 998000, 'empenhado'); igual(t.n, FICHAS.length, 'dotações');
  });

  console.log('\n2.1 · Limite da LOA');
  await teste('Créditos pela LOA = R$ 150.000 (decretos 1, 007003 e 8) = 12,61% da despesa fixada', async () => {
    const r = await RES(); igual(r.usoLoa, 150000, 'uso da LOA'); igual(r.baseLoa, 1190000, 'despesa fixada');
    contem(await texto('#s21'), '12,61%', '2.1');
  });
  await teste('Limite de 10% → acima em R$ 31.000,00; limite de 15% → dentro', async () => {
    await p.fill('#pct', '10'); contem(await texto('#s21'), 'ACIMA do limite de 10% (R$ 119.000,00) em R$ 31.000,00', '2.1 com 10%');
    await p.fill('#pct', '15'); contem(await texto('#s21'), 'dentro do limite de 15%', '2.1 com 15%');
    await p.fill('#pct', '');
  });
  await teste('Lista dos decretos contados no limite', async () => contem(await texto('#s21'), 'Ver os 3 decretos contados no limite', '2.1'));
  await teste('Leitura da LOA: "créditos adicionais suplementares", "estima a receita e fixa a despesa", letras soltas e acento separado', async () => {
    // Texto fictício no formato que o pdf.js devolve para algumas leis: letras separadas ("D E"),
    // cabeçalho de página no meio da frase e "é" gravado como e + acento.
    const r = await p.evaluate(() => extrairLoa(
      'PREFEITURA MUNICIPAL DE CIDADE TESTE Estado de Minas Gerais LEI ORDINÁRIA N .º 77 , D E 5 D E DEZEMBRO DE 2025 . ' +
      'Art. 1º - O Orçamento geral do município de Cidade Teste, para o exercício de 2026, estima a receita e fixa a despesa em R$ 1.190.000,00 (um milhão). ' +
      'Art. 4º - Fica o Poder Executivo autorizado a proceder à abertura de créditos adicionais suplementares até o valor correspondente ' +
      '5 PREFEITURA MUNICIPAL DE CIDADE TESTE Estado de Minas Gerais a 25% (vinte e cinco por cento) do total do Orçamento. ' +
      'Art. 5º - Fica autorizado a abrir cre\u0301dito suplementar por excesso de arrecadação na fonte. Parágrafo único - Os Decretos de ' +
      'Transposições não integrarão o limite estabelecido no artigo 4º. Art. 6º - Revogam-se as disposições em contrário.'));
    igual(r.lei, '77', 'número da lei'); igual(r.dataLei, '5 DE DEZEMBRO DE 2025', 'data da lei');
    igual(r.receita, 1190000, 'receita'); igual(r.despesa, 1190000, 'despesa'); igual(r.pct, 25, 'percentual');
    igual(r.mun, 'CIDADE TESTE', 'município');
    contem(r.regras.map(x => x.tipo).join('|'), 'Créditos que não integram o limite', 'regras');
  });

  console.log('\n2.2 · Créditos especiais');
  await teste('R$ 15.000 em 2 decretos; 1 sem lei específica (007006, aberto pela LOA)', async () => {
    const r = await RES(); igual(r.totEsp, 15000, 'total'); igual(r.nEsp, 2, 'decretos'); igual(r.semLei, 1, 'sem lei');
    contem(await texto('#s22'), 'decreto sem lei específica', '2.2');
  });

  console.log('\n2.3.1 · Excesso de arrecadação');
  // 1.600.000: A = 130.000 − 100.000 = 30.000; B = 80.000; C = 50.000; F = 180.000 − 170.000 = 10.000; G = 40.000
  // 1.700.000: A = 0; B = 20.000; C = 20.000; F = 20.000; G = 0 (sem lastro, ainda não empenhado)
  // 1.540.000: A = 40.000; B = 30.000; C = 0
  await teste('C e G por fonte calculados como o TCE', async () => {
    const l = await p.evaluate(() => Object.fromEntries(last231.map(r => [r.f, { A: r.A, B: r.B, C: r.C, F: r.F, G: r.G }])));
    igual(l['1.600.000'], { A: 30000, B: 80000, C: 50000, F: 10000, G: 40000 }, '1.600.000');
    igual(l['1.700.000'], { A: 0, B: 20000, C: 20000, F: 20000, G: 0 }, '1.700.000');
    igual(l['1.540.000'].C, 0, '1.540.000 C');
    const r = await RES(); igual(r.G, 40000, 'G total'); igual(r.C, 70000, 'C total');
    igual(r.testes.find(t => t.c === '2.3.1').b, '1 fonte(s) irregular(es)', 'selo do resumo');
  });
  await teste('O que fazer: anular ≥ 40.000 (só 20.000 não liquidados) ou arrecadar mais 40.000', async () => {
    const t = await texto('#acoes231');
    contem(t, 'pelo menos R$ 40.000,00', 'anular'); contem(t, 'insuficiente: faltam R$ 20.000,00', 'não liquidado');
    contem(t, 'Arrecadar mais R$ 40.000,00', 'arrecadar'); contem(t, 'Ainda dá para empenhar até R$ 0,00', '1.700.000');
  });
  await teste('Excesso arrecadado ainda não usado: 1.540.000 com R$ 10.000,00', async () => contem(await texto('#acoes231'), '1.540.000', 'tabela de excesso disponível'));
  await teste('Projeção até dezembro (6 meses → ×2): 1.600.000 deixa de ter crédito sem recurso', async () => {
    await p.check('#proj'); const r = await RES(); await p.uncheck('#proj');
    igual(r.G, 0, 'G projetado'); igual(r.C, 20000, 'C projetado');
  });
  await teste('Detalhe da fonte: decretos, receita e dotações somam o mesmo que a linha', async () => {
    const d = await p.evaluate(() => { const R = PR('rec'), P = PR('desp'), s = (l, k) => l.reduce((a, x) => a + x[k], 0);
      return last231.map(r => ({ f: r.f, ok: Math.abs(s(P.fic[r.f] || [], 'D') - r.D) < .005 && Math.abs(s(P.fic[r.f] || [], 'E') - r.E) < .005 && Math.abs(s(R.lin[r.f] || [], 'prev') - r.prev) < .005 })); });
    igual(d.filter(x => !x.ok).map(x => x.f), [], 'fontes com detalhe divergente');
    await p.click('.exp[data-exp="231-1.600.000"]');
    const t = await texto('#det-231-1\\.600\\.000');
    contem(t, 'Total (2 lançamentos) 80.000,00', 'decretos da fonte'); contem(t, 'Total (2 dotações) 180.000,00 170.000,00 150.000,00', 'dotações da fonte');
  });
  await teste('CSV do 2.3.1', async () => {
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#csv')]);
    const csv = require('fs').readFileSync(await dl.path(), 'utf8');
    contem(csv, '"1.600.000"', 'fonte'); contem(csv, '40000,00', 'G');
  });

  console.log('\n2.3.2 · Superávit financeiro');
  // 2.600.000: superávit 5.000; B = 15.000; C = 10.000; F = 0; G = 10.000.  2.500.000: superávit 30.000 ≥ B 20.000
  await teste('2.600.000 com R$ 10.000,00 irregular; 2.500.000 regular', async () => {
    const r = await RES(); igual(r.Gsup, 10000, 'G do superávit');
    contem(await texto('#t232'), '2.540.000', 'fonte do quadro sem crédito aparece');
  });

  console.log('\n2.4 · Empenho além da dotação');
  await teste('1.501.000 empenhou R$ 3.000 acima da dotação; aviso da dotação de 1.500.000', async () => {
    const r = await RES(); igual(r.exc, ['1.501.000'], 'fontes');
    const t = await texto('#s24'); contem(t, '3.000,00', 'excedente'); contem(t, '1 dotação com empenho acima da própria dotação', 'aviso por dotação');
  });

  console.log('\n2.5 · Fontes incompatíveis');
  await teste('Decreto 8 reduz 1.501.000 e suplementa 1.500.000', async () => {
    const r = await RES(); igual(r.inc, ['8'], 'decretos');
    const t = await texto('#s25'); contem(t, '1.500.000: + 25.000,00', 'acréscimo'); contem(t, '1.501.000: − 25.000,00', 'redução');
  });

  console.log('\nConfiança no resultado');
  await teste('Total de decretos diferente do lido: testes que dependem dos decretos ficam "não confiável"', async () => {
    await carregar(municipio({ totalDecretos: 219001 }));
    const r = await RES();
    const nc = r.testes.filter(t => t.b.startsWith('não confiável')).map(t => t.c);
    igual(nc, ['2.1', '2.2', '2.3.1', '2.3.2', '2.5'], 'testes marcados');
    contem(await texto('#nc231'), 'Resultado não confiável', 'aviso no 2.3.1'); contem(await p.$eval('#nc231', e => e.textContent), '-1,00', 'diferença');
    igual(await texto('#nc24'), '', '2.4 não depende dos decretos');
  });
  await teste('Previsão não atualizada pelo crédito por excesso: só aviso, sem bloquear', async () => {
    await carregar(municipio({ semAtualizarPrevisao: ['1.600.000'] }));
    contem(await texto('#meta'), 'Leitura conferida: 12 de 12', 'meta');
    const t = await texto('#nc231'); contem(t, 'Dados do município', 'aviso'); naoContem(t, 'não confiável', 'bloqueio');
    igual((await RES()).G, 40000, 'resultado mantido');
  });
  await teste('Superávit de outro exercício gera aviso', async () => {
    const pl = municipio(); pl.sup[0][1] = 'Exercício: 2024';
    await carregar(pl); contem(await texto('#meta'), 'O quadro do superávit é de 2024', 'aviso');
  });
  await teste('Arquivo de formato desconhecido é apontado, sem quebrar a página', async () => {
    await p.evaluate(async () => { limparTudo(); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['qualquer coisa']]), 'x');
      await handle([new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], 'outro.xlsx')]); });
    contem(await texto('#files'), 'formato não reconhecido', 'lista de arquivos');
  });

  console.log('\nMunicípios salvos e comparação entre remessas');
  await p.evaluate(async () => { for (const x of await DB.todos()) await DB.apagar(x.chave); });
  await teste('Município fica salvo e reabre com o mesmo resultado', async () => {
    await carregar(municipio());
    await p.evaluate(async () => { limparTudo(); render(); await abrirSalvo((await DB.todos())[0].chave); });
    igual((await RES()).G, 40000, 'G após reabrir');
  });
  await teste('Remessa seguinte: painel "O que mudou" com decreto novo, excluído e fonte piorando', async () => {
    // Julho: decreto 9 novo (excesso 5.000 em 1.540.000), decreto 007006 excluído, 1.600.000 empenhou mais 30.000 (G 40.000 → 70.000)
    const decretos = [...DECRETOS.filter(d => d.num !== '007006'),
      { num: '9', data: '01/07/2026', tipo: '1 - Decreto de Crédito Suplementar', lei: 'LOA', leinum: '0099 - 20/12/2025', origem: '2-Excesso de Arrecadação', acr: { '1.540.000': 5000 } }];
    const fichas = FICHAS.map(x => x.acao.startsWith('2001') ? { ...x, AC: 47000, RD: 22000 } : x.acao.startsWith('2004') ? { ...x, AC: 35000 } : x.acao.startsWith('2005') ? { ...x, E: 170000 } : x);
    await carregar(municipio({ per: 'Janeiro à Julho', hist: '10/08/2026', decretos, fichas }));
    contem(await texto('#meta'), 'Leitura conferida', 'leitura da remessa nova');
    igual(await p.$eval('#mudou', e => e.classList.contains('hide')), false, 'painel visível');
    const t = await texto('#mudou');
    contem(t, '1 decreto(s) novo(s)', 'decreto novo'); contem(t, 'não aparece mais', 'decreto excluído');
    contem(t, 'irregular aumentou', 'fonte piorou'); contem(t, 'piorou', 'teste 2.3.1');
  });

  console.log('\nRelatório em PDF');
  await teste('Relatório monta todas as seções, com o detalhe da fonte irregular', async () => {
    const t = await p.evaluate(() => { montarRelatorio(); return document.getElementById('print-root').innerText; });
    for (const s of ['Resumo', '2.1', '2.2', '2.3.1', '2.3.2', '2.4', '2.5', 'Metodologia', 'Decretos que formam o crédito', 'O que mudou']) contem(t, s, 'PDF');
  });

  await teste('Nenhum erro de JavaScript na página', async () => igual(erros, [], 'erros'));
  await navegador.close();
  console.log(`\n${ok} passaram, ${falhas} falharam\n`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
