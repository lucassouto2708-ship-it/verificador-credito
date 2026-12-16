/* Baixa do SICOM (Fiscalizando com o TCE) tudo o que o Verificador de Créditos usa, município por município:
 *   • Decretos, Receita e Despesa do ANO e o Quadro do Superávit do ano anterior (Excel);
 *   • dados da LOA (número, data, % de suplementação) → um arquivo "Dados LOA <ano>.csv" no fim;
 *   • PDF da LOA e dos Anexos da LOA, quando o TCE disponibilizar o link (hoje ele não disponibiliza;
 *     o script tenta e, se não houver link, avisa e segue).
 *
 * COMO USAR
 * 1. No Chrome, abra numa aba própria (cole na barra de endereço):
 *    https://reportviewer.tce.mg.gov.br/default.aspx?server=relatorios.tce.mg.gov.br&relatorio=SICOM_Consulta%2fModulo_AM%2fRelatoriosComuns%2fUC08-ConsultarDecretos-RL&municipioSelecionado=3119203&exercicioSelecionado=2026
 * 2. Aperte F12 → aba "Console". Se o Chrome pedir, digite: permitir colar
 * 3. Cole este arquivo inteiro e aperte Enter.
 * 4. Quando o Chrome perguntar "Fazer download de vários arquivos?", clique em Permitir.
 *
 * Ajuste ANO e MUNICIPIOS abaixo a cada rodada. Os nomes viram o começo do nome dos arquivos.
 */
(async () => {
  const ANO = 2026;                 // decretos, receita, despesa e LOA
  const ANO_SUP = ANO - 1;          // quadro do superávit é do ano anterior
  const BAIXAR_EXCEL = true;
  const BAIXAR_LOA = true;          // CSV com os dados da LOA + tentativa dos PDFs
  const PAUSA_MS = 1500;            // intervalo entre pedidos, para não sobrecarregar o servidor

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

  const RELATORIOS = [
    { nome: 'Decretos',  ano: ANO,     caminho: 'Modulo_AM/RelatoriosComuns/UC08-ConsultarDecretos-RL' },
    { nome: 'Receita',   ano: ANO,     caminho: 'Modulo_AM/RelatoriosComuns/UC06-CompReceita_Arvore-RL' },
    { nome: 'Despesa',   ano: ANO,     caminho: 'Modulo_AM/RelatoriosComuns/UC04-Despesas-RL' },
    { nome: 'Superavit', ano: ANO_SUP, caminho: 'Modulo_DCASP/RelatoriosComuns/UC07-ConsultarBalancoPatrimonialSupDefFin' },
  ];
  const LEIS_IP = 'Modulo_IP/RelatoriosComuns/UC02-LeisIP-RL';
  const PDFS = [
    { nome: 'LOA',        re: /Or[çc]ament[áa]ria Anual/i },
    { nome: 'Anexos LOA', re: /Anexos da LOA/i },
  ];

  const espera = ms => new Promise(r => setTimeout(r, ms));
  const pagina = (cam, ibge, ano) =>
    `/default.aspx?server=relatorios.tce.mg.gov.br&relatorio=${encodeURIComponent('SICOM_Consulta/' + cam)}` +
    `&municipioSelecionado=${ibge}&exercicioSelecionado=${ano}`;
  const limpa = v => (v || '').trim().replace(/^(\.\.|-)$/, '');

  // Abre o relatório e devolve a base da URL de exportação (acrescentar o formato no fim).
  async function baseExport(cam, ibge, ano) {
    const r = await fetch(pagina(cam, ibge, ano), { credentials: 'include' });
    if (!r.ok) throw new Error(`relatório não abriu (HTTP ${r.status})`);
    const m = (await r.text()).match(/"ExportUrlBase":"([^"]+)"/);
    if (!m) throw new Error('relatório não abriu');
    await espera(PAUSA_MS);
    return JSON.parse('"' + m[1] + '"');
  }

  function salvar(blob, nomeArq) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nomeArq;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }

  // MHTML vem em quoted-printable: desfaz as quebras "=\r\n" e os "=3D".
  function decodificaQP(txt) {
    const s = txt.replace(/=\r?\n/g, ''), bytes = [];
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '=' && /^[0-9A-F]{2}$/i.test(s.substr(i + 1, 2))) { bytes.push(parseInt(s.substr(i + 1, 2), 16)); i += 2; }
      else bytes.push(s.charCodeAt(i) & 0xff);
    }
    return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
  }

  // Procura, nas linhas da tabela de leis, o link do PDF da LOA e dos anexos.
  function linksPdf(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html'), achados = {};
    for (const tr of doc.querySelectorAll('tr')) {
      if (tr.querySelector('table')) continue;   // só linhas de dados, não as tabelas de layout
      const td = tr.querySelector(':scope > td');
      const l = td && PDFS.find(x => x.re.test(td.textContent.trim()));
      if (!l || achados[l.nome]) continue;
      const a = [...tr.querySelectorAll('a[href]')].find(a => !/^(javascript:|#)/i.test(a.getAttribute('href')));
      if (a) achados[l.nome] = a.getAttribute('href');
    }
    return achados;
  }

  const resumo = [], dadosLoa = [];
  const marca = (mun, item, resultado) => {
    resumo.push({ municipio: mun, item, resultado });
    console.log(`${resultado === 'baixado' || resultado === 'ok' ? '✔' : '✘'} ${mun} – ${item} – ${resultado}`);
  };

  for (const [mun, ibge] of Object.entries(MUNICIPIOS)) {
    if (BAIXAR_EXCEL) for (const rel of RELATORIOS) {
      const item = `${rel.nome} ${rel.ano}`;
      try {
        const r = await fetch(await baseExport(rel.caminho, ibge, rel.ano) + 'EXCELOPENXML', { credentials: 'include' });
        const blob = await r.blob();
        if (!r.ok || blob.size < 2000) throw new Error(`exportação falhou (HTTP ${r.status}, ${blob.size} bytes)`);
        salvar(blob, `${mun} - ${item}.xlsx`);
        marca(mun, item, 'baixado');
      } catch (e) { marca(mun, item, 'ERRO: ' + e.message); }
      await espera(PAUSA_MS);
    }

    if (BAIXAR_LOA) {
      const reg = { municipio: mun, ibge, loa_numero: '', loa_data: '', loa_publicacao: '', loa_alteracao: '',
                    pct_suplementacao: '', pct_op_credito: '', pct_aro: '', resultado: '' };
      let base = null;
      try {
        base = await baseExport(LEIS_IP, ibge, ANO);
        const xml = await (await fetch(base + 'XML', { credentials: 'include' })).text();
        const todos = [...new DOMParser().parseFromString(xml, 'application/xml').getElementsByTagName('*')];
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
      dadosLoa.push(reg);
      marca(mun, `Dados LOA ${ANO} (${reg.loa_numero || '?'} · ${reg.pct_suplementacao || '?'})`, reg.resultado);

      if (base) {
        let links = {};
        try {
          await espera(PAUSA_MS);
          links = linksPdf(decodificaQP(await (await fetch(base + 'MHTML', { credentials: 'include' })).text()));
        } catch (e) { /* sem links: tratado abaixo */ }
        for (const p of PDFS) {
          const item = `${p.nome} ${ANO} (PDF)`, url = links[p.nome];
          if (!url) { marca(mun, item, 'TCE não disponibiliza o link (baixe na prefeitura/diário oficial)'); continue; }
          try {
            const r = await fetch(url);
            const blob = await r.blob();
            if (!r.ok || blob.size < 1000) throw new Error(`HTTP ${r.status}, ${blob.size} bytes`);
            salvar(blob, `${mun} - ${p.nome} ${ANO}.pdf`);
            marca(mun, item, 'baixado');
          } catch (e) { marca(mun, item, 'ERRO: não consegui baixar ' + url); }
          await espera(PAUSA_MS);
        }
      }
    }
    await espera(PAUSA_MS);
  }

  if (dadosLoa.length) {
    const cab = Object.keys(dadosLoa[0]);
    const csv = '﻿' + [cab.join(';'), ...dadosLoa.map(l => cab.map(c => `"${String(l[c]).replace(/"/g, '""')}"`).join(';'))].join('\r\n');
    salvar(new Blob([csv], { type: 'text/csv' }), `Dados LOA ${ANO}.csv`);
  }

  console.table(resumo);
  const falhas = resumo.filter(x => x.resultado.startsWith('ERRO')).length;
  const semPdf = resumo.filter(x => x.resultado.startsWith('TCE não')).length;
  console.log(falhas ? `%c${falhas} item(ns) com erro — veja a tabela acima.` : '%cExcel e dados da LOA: tudo baixado.',
              falhas ? 'color:#c00;font-weight:bold' : 'color:#0a0;font-weight:bold');
  if (semPdf) console.log(`%c${semPdf} PDF(s) de LOA/anexos sem link no TCE — esses continuam manuais.`, 'color:#c60');
})();
