/* Baixa do SICOM (Fiscalizando com o TCE) os relatórios usados pelo Verificador de Créditos.
 *
 * COMO USAR
 * 1. No Chrome, abra numa aba própria (cole na barra de endereço):
 *    https://reportviewer.tce.mg.gov.br/default.aspx?server=relatorios.tce.mg.gov.br&relatorio=SICOM_Consulta%2fModulo_AM%2fRelatoriosComuns%2fUC08-ConsultarDecretos-RL&municipioSelecionado=3119203&exercicioSelecionado=2026
 *    (se pedir o captcha, resolva no portal antes e repita).
 * 2. Aperte F12 → aba "Console". Se o Chrome pedir, digite: permitir colar
 * 3. Cole este arquivo inteiro e aperte Enter.
 * 4. Quando o Chrome perguntar "Fazer download de vários arquivos?", clique em Permitir.
 *
 * Ajuste ANO e MUNICIPIOS abaixo a cada rodada.
 */
(async () => {
  const ANO = 2026;                 // decretos, receita e despesa
  const ANO_SUP = ANO - 1;          // quadro do superávit é do ano anterior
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
    { nome: 'Decretos',  ano: ANO,     caminhos: ['Modulo_AM/RelatoriosComuns/UC08-ConsultarDecretos-RL'] },
    { nome: 'Receita',   ano: ANO,     caminhos: ['Modulo_AM/RelatoriosComuns/UC06-CompReceita_Arvore-RL'] },
    { nome: 'Despesa',   ano: ANO,     caminhos: ['Modulo_AM/RelatoriosComuns/UC04-Despesas-RL'] },
    // O módulo do superávit não apareceu na captura; testamos os prováveis e guardamos o que funcionar.
    { nome: 'Superavit', ano: ANO_SUP, caminhos: [
        'DCASP', 'Modulo_DCASP', 'Modulo_BL', 'Modulo_BALANCO', 'Modulo_BP', 'Modulo_DC', 'Modulo_CI',
        'Modulo_PCA', 'Modulo_AM', 'Modulo_IP', 'Modulo_LRF', 'Modulo_DCA', 'Modulo_BALANCETE', 'Modulo_CONTABIL',
      ].map(m => m + '/RelatoriosComuns/UC07-ConsultarBalancoPatrimonialSupDefFin') },
  ];

  const espera = ms => new Promise(r => setTimeout(r, ms));
  const pagina = (cam, ibge, ano) =>
    `/default.aspx?server=relatorios.tce.mg.gov.br&relatorio=${encodeURIComponent('SICOM_Consulta/' + cam)}` +
    `&municipioSelecionado=${ibge}&exercicioSelecionado=${ano}`;

  // Abre o relatório e devolve a URL de exportação (ou null se o relatório não existir nesse caminho).
  async function urlExport(cam, ibge, ano) {
    const r = await fetch(pagina(cam, ibge, ano), { credentials: 'include' });
    if (!r.ok) return null;
    const html = await r.text();
    const m = html.match(/"ExportUrlBase":"([^"]+)"/);
    if (!m) return null;
    return JSON.parse('"' + m[1] + '"') + 'EXCELOPENXML';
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
    for (const rel of RELATORIOS) {
      let ok = false, erro = 'relatório não encontrado';
      for (const cam of rel.caminhos) {
        try {
          const exp = await urlExport(cam, ibge, rel.ano);
          await espera(PAUSA_MS);
          if (!exp) continue;
          const r = await fetch(exp, { credentials: 'include' });
          const blob = await r.blob();
          if (!r.ok || blob.size < 2000) { erro = `exportação falhou (HTTP ${r.status}, ${blob.size} bytes)`; continue; }
          salvar(blob, `${mun} - ${rel.nome} ${rel.ano}.xlsx`);
          if (rel.caminhos.length > 1) { console.log(`%cSuperávit encontrado em: ${cam}`, 'color:#0a0'); rel.caminhos = [cam]; }
          ok = true; break;
        } catch (e) { erro = String(e); }
      }
      if (!ok && rel.caminhos.length > 1) {
        // Nenhum candidato funcionou: não insiste nos outros municípios.
        rel.caminhos = [];
        console.log('%cNão achei o caminho do superávit. Abra-o no portal e me mande o endereço do relatório (veja o passo a passo).', 'color:#c60');
      }
      resumo.push({ municipio: mun, relatorio: `${rel.nome} ${rel.ano}`, resultado: ok ? 'baixado' : 'ERRO: ' + erro });
      console.log(`${ok ? '✔' : '✘'} ${mun} – ${rel.nome} ${rel.ano}${ok ? '' : ' – ' + erro}`);
      await espera(PAUSA_MS);
    }
  }
  console.table(resumo);
  const falhas = resumo.filter(x => x.resultado !== 'baixado').length;
  console.log(falhas ? `%c${falhas} arquivo(s) com erro — veja a tabela acima.` : '%cTudo baixado.',
              falhas ? 'color:#c00;font-weight:bold' : 'color:#0a0;font-weight:bold');
})();
