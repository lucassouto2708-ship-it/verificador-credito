/* Baixa do SICOM a LOA e os Anexos da LOA (relatório "Leis dos Instrumentos de Planejamento").
 *
 * COMO USAR: mesmo jeito do baixar-sicom.js. Abra numa aba a página de qualquer relatório
 * do reportviewer.tce.mg.gov.br, aperte F12 → Console, cole este arquivo e aperte Enter.
 *
 * Na tela do relatório o "PDF" não é clicável, mas o link para o documento existe por dentro.
 * O script exporta o relatório em MHTML, que mantém os links, acha as linhas "Lei Orçamentária
 * Anual - LOA" e "Anexos da LOA" e baixa os PDFs.
 */
(async () => {
  const ANO = 2026;          // exercício da LOA que será analisada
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
  const LINHAS = [
    { nome: 'LOA',        re: /Or[çc]ament[áa]ria Anual/i },
    { nome: 'Anexos LOA', re: /Anexos da LOA/i },
  ];

  const espera = ms => new Promise(r => setTimeout(r, ms));
  const pagina = (ibge, ano) =>
    `/default.aspx?server=relatorios.tce.mg.gov.br&relatorio=${encodeURIComponent('SICOM_Consulta/' + CAMINHO)}` +
    `&municipioSelecionado=${ibge}&exercicioSelecionado=${ano}`;

  // MHTML vem em quoted-printable: desfaz as quebras "=\r\n" e os "=3D".
  function decodificaQP(txt) {
    const semQuebra = txt.replace(/=\r?\n/g, '');
    const bytes = [];
    for (let i = 0; i < semQuebra.length; i++) {
      const c = semQuebra[i];
      if (c === '=' && /^[0-9A-F]{2}$/i.test(semQuebra.substr(i + 1, 2))) {
        bytes.push(parseInt(semQuebra.substr(i + 1, 2), 16)); i += 2;
      } else bytes.push(semQuebra.charCodeAt(i) & 0xff);
    }
    return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
  }

  function achaLinks(htmlRel) {
    const doc = new DOMParser().parseFromString(htmlRel, 'text/html');
    const achados = {};
    for (const tr of doc.querySelectorAll('tr')) {
      if (tr.querySelector('table')) continue;   // só linhas de dados, não as tabelas de layout
      const celulas = tr.querySelectorAll(':scope > td');
      if (!celulas.length) continue;
      const rotulo = celulas[0].textContent.trim();
      const l = LINHAS.find(x => x.re.test(rotulo));
      if (!l || achados[l.nome]) continue;
      const a = [...tr.querySelectorAll('a[href]')].find(a => !/^javascript:/i.test(a.getAttribute('href')));
      if (a) achados[l.nome] = a.getAttribute('href');
    }
    return achados;
  }

  function salvar(blob, nomeArq) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nomeArq;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }

  const resumo = [];
  for (const [mun, ibge] of Object.entries(MUNICIPIOS)) {
    let links = {};
    try {
      const html = await (await fetch(pagina(ibge, ANO), { credentials: 'include' })).text();
      const m = html.match(/"ExportUrlBase":"([^"]+)"/);
      if (!m) throw new Error('relatório não abriu');
      await espera(PAUSA_MS);
      const mht = await (await fetch(JSON.parse('"' + m[1] + '"') + 'MHTML', { credentials: 'include' })).text();
      links = achaLinks(decodificaQP(mht));
    } catch (e) {
      for (const l of LINHAS) resumo.push({ municipio: mun, documento: l.nome, resultado: 'ERRO: ' + e.message, link: '' });
      console.log(`✘ ${mun} – ${e.message}`);
      continue;
    }
    for (const l of LINHAS) {
      const url = links[l.nome];
      let resultado = 'sem link no relatório';
      if (url) {
        try {
          const r = await fetch(url);
          const blob = await r.blob();
          if (r.ok && blob.size > 1000) { salvar(blob, `${mun} - ${l.nome} ${ANO}.pdf`); resultado = 'baixado'; }
          else resultado = `ERRO: HTTP ${r.status}, ${blob.size} bytes`;
        } catch (e) {
          // Link em outro site que não deixa o script ler: o endereço fica na tabela para abrir na mão.
          resultado = 'ERRO: o site do link bloqueou (abra o link da tabela)';
        }
        await espera(PAUSA_MS);
      }
      resumo.push({ municipio: mun, documento: l.nome, resultado, link: url || '' });
      console.log(`${resultado === 'baixado' ? '✔' : '✘'} ${mun} – ${l.nome} – ${resultado}`);
    }
    await espera(PAUSA_MS);
  }
  console.table(resumo);
  const falhas = resumo.filter(x => x.resultado !== 'baixado').length;
  console.log(falhas ? `%c${falhas} documento(s) com erro — veja a tabela acima.` : '%cTudo baixado.',
              falhas ? 'color:#c00;font-weight:bold' : 'color:#0a0;font-weight:bold');
})();
