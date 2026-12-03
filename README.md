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

Os arquivos são lidos no próprio navegador; nada é enviado a servidor.

O município carregado fica salvo neste navegador (planilhas, LOA e anexos) e pode ser reaberto com um clique na lista "Salvos neste navegador". Para apagar, use o × ao lado do município.

**Não faça commit de planilhas de clientes neste repositório.**
