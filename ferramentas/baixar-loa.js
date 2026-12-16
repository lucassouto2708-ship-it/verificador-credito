/* Puxa do SICOM os dados da LOA de cada município (relatório "Leis dos Instrumentos de Planejamento"):
 * número e data da LOA e percentual autorizado para créditos suplementares.
 *
 * O PDF da lei NÃO vem por esse relatório: o TCE mostra "PDF" sem link, nem na tela nem nas exportações.
 * O PDF da LOA e dos anexos continua sendo baixado no site da prefeitura ou no diário oficial.
 *
 * COMO USAR: abra numa aba a página de qualquer relatório do reportviewer.tce.mg.gov.br,
 * aperte F12 → Console, cole este arquivo e aperte Enter. No fim baixa "Dados LOA <ano>.csv".
 */
(async () => {
  const ANO = 2026;
  const PAUSA_MS = 1500;

  const MUNICIPIOS = {
    'Alpercata': 3101805,
    'Capitao Andrade': 3112653,
    'Chapada do Norte': 3116100,
    'Coroaci': 3119203,
    'Crisolita': 3120151,
    'Fronteira dos Vales': 3127057,
    'Itabirinha': 3131802,
    'Jampruca': 3135076,
    'Mathias Lobato': 3171501,
    'Nova Belem': 3144672,
    'Santa Efigenia de Minas': 3157500,
    'Sardoa': 3165503,
    'Virginopolis': 3171808,
  };

  const CAMINHO = 'Modulo_IP/RelatoriosComuns/UC02-LeisIP-RL';
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const pagina = (ibge, ano) =>
    `/default.aspx?server=relatorios.tce.mg.gov.br&relatorio=${encodeURIComponent('SICOM_Consulta/' + CAMINHO)}` +
    `&municipioSelecionado=${ibge}&exercicioSelecionado=${ano}`;
  const limpa = v => (v || '').trim().replace(/^(\.\.|-)$/, '');

  const linhas = [];
  for (const [mun, ibge] of Object.entries(MUNICIPIOS)) {
    const reg = { municipio: mun, ibge, loa_numero: '', loa_data: '', loa_publicacao: '',
                  loa_alteracao: '', pct_suplementacao: '', pct_op_credito: '', pct_aro: '', resultado: '' };
    try {
      const html = await (await fetch(pagina(ibge, ANO), { credentials: 'include' })).text();
      const m = html.match(/"ExportUrlBase":"([^"]+)"/);
      if (!m) throw new Error('relatório não abriu');
      await espera(PAUSA_MS);
      const xml = await (await fetch(JSON.parse('"' + m[1] + '"') + 'XML', { credentials: 'include' })).text();
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      const todos = [...doc.getElementsByTagName('*')];
      const loa = todos.find(e => /Or[çc]ament[áa]ria Anual/i.test(e.getAttribute('NOM_LEI') || ''));
      const pct = todos.find(e => e.hasAttribute('PCTAUT_SUPLEMENTACAO'));
      if (loa) {
        reg.loa_numero = limpa(loa.getAttribute('NUMLEI'));
        reg.loa_data = limpa(loa.getAttribute('DATLEI'));
        reg.loa_publicacao = limpa(loa.getAttribute('DATPUBLEI'));
        reg.loa_alteracao = [limpa(loa.getAttribute('NUMLEIALT')), limpa(loa.getAttribute('DATLEIALT'))].filter(Boolean).join(' de ');
      }
      if (pct) {
        reg.pct_suplementacao = limpa(pct.getAttribute('PCTAUT_SUPLEMENTACAO'));
        reg.pct_op_credito = limpa(pct.getAttribute('PCTAUT_OPCRED'));
        reg.pct_aro = limpa(pct.getAttribute('PCTAUT_OPCREDANTREC'));
      }
      reg.resultado = loa || pct ? 'ok' : 'LOA não informada no SICOM';
    } catch (e) { reg.resultado = 'ERRO: ' + e.message; }
    linhas.push(reg);
    console.log(`${reg.resultado === 'ok' ? '✔' : '✘'} ${mun} – LOA ${reg.loa_numero || '?'} – ${reg.pct_suplementacao || '?'} – ${reg.resultado}`);
    await espera(PAUSA_MS);
  }
  console.table(linhas);

  const cab = Object.keys(linhas[0]);
  const csv = '﻿' + [cab.join(';'), ...linhas.map(l => cab.map(c => `"${String(l[c]).replace(/"/g, '""')}"`).join(';'))].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `Dados LOA ${ANO}.csv`;
  a.click();
})();
