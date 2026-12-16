# Verificador de Créditos Adicionais

Página estática que reproduz os testes do item 2 (Créditos Orçamentários e Adicionais) do relatório de análise das contas de governo do TCE-MG, a partir das planilhas exportadas do SICOM.

## Como usar

1. No SICOM, exporte em Excel, para o mesmo município e período:
   - Decretos de Alterações Orçamentárias (UC08)
   - Comparativo da Receita Prevista com a Realizada (UC06 CompReceita)
   - Comparativo da Despesa Fixada com a Executada (UC04)
   - Opcional: Quadro do Superávit/Déficit Financeiro do exercício anterior (Balanços, Demonstrativos → Demonstrações Contábeis Informadas → Balanço Patrimonial → Quadro do Superávit/Déficit Financeiro), para o teste 2.3.2
2. Abra a página e arraste as três planilhas.
3. (Opcional) Na aba **LOA (PDF)**, envie o PDF da Lei Orçamentária Anual. A página extrai o número da lei, o exercício, a receita estimada, a despesa fixada e o percentual de suplementação (aplicado no teste 2.1), e confere com o SICOM. Também aponta regras da lei que podem tirar créditos do limite (créditos que não oneram o limite, autorizações com valor próprio, remissão à LDO). PDFs digitalizados são lidos por OCR no navegador.
4. (Opcional) Na mesma aba, envie o PDF dos **anexos da LOA** gerado pelo sistema contábil. A página confere o Anexo 2 (receita por categoria e origem) e o Anexo 9 (despesa por função) com o que foi informado ao SICOM.

## Conferindo os resultados

- **De onde vem cada número:** nos testes 2.3.1, 2.3.2 e 2.4, clique no código da fonte para ver os decretos que formam o crédito, a receita da fonte por natureza e as dotações com empenhado, liquidado e saldo. As somas do detalhe batem com a linha da tabela. No 2.1 há a lista dos decretos contados no limite; no 2.5, a diferença por fonte de cada decreto.
- **Conferência da leitura:** a página compara o que leu com os totais impressos nos relatórios e cruza os relatórios entre si. Se uma verificação falha, os testes que dependem dela ficam marcados como **não confiáveis**, com a diferença encontrada e onde conferir no SICOM.

Os arquivos são lidos no próprio navegador; nada é enviado a servidor.

Ao carregar uma remessa mais nova de um município já salvo, aparece o painel **"O que mudou desde a análise anterior"**: situação de cada teste antes e agora, fontes que entraram ou saíram da irregularidade, decretos novos e decretos que mudaram de valor ou sumiram (possível retificação). As últimas 12 análises de cada município ficam guardadas para comparação.

O município carregado fica salvo neste navegador (planilhas, LOA e anexos) e pode ser reaberto com um clique na lista "Salvos neste navegador". Para apagar, use o × ao lado do município.

## Testes automáticos

A pasta `testes/` tem um município fictício ("Cidade Teste") no mesmo layout das planilhas do SICOM, com os casos difíceis já vistos em municípios reais (decretos de número curto, decreto com duas origens, atos administrativos, linha de fonte repetida, anulação entre fontes etc.). O teste carrega essas planilhas na página e confere cada resultado contra valores calculados à mão. Roda sozinho no GitHub a cada envio (aba **Actions**); para rodar no computador:

```
npm install
npx playwright install chromium
npm test
```

**Não faça commit de planilhas de clientes neste repositório.**
