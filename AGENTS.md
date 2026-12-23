# EvoluGym — instruções de desenvolvimento

## Base e objetivo
- Base oficial: openGym v1.4.7, commit 30ae44c570373143a8c774d5ed0b056cc6c71c7b.
- Branch de trabalho: dev/evolugym-0.1. Não integrar à main nem publicar sem autorização.
- PWA em português brasileiro, simples, responsiva, offline e com identidade própria (grafite, verde-lima, navegação mínima).
- Reaproveitar o motor original; consultar seletivamente o EvoluTrainer no commit 14405d779ce09087e2539cf46d2048e3088db025. Não reintroduzir seu HTML monolítico nem suas camadas de CSS.

## Economia de tokens e qualidade
- Antes de implementar, localizar funções, componentes e testes existentes. Reutilizar antes de criar.
- Alterar por diff pequeno; não reescrever módulos, traduzir arquivos inteiros ou refatorar sem necessidade.
- Código limpo, funções pequenas, nomes claros e comentários em PT-BR nas funções novas ou alteradas, explicando finalidade, regras de negócio e decisões não óbvias. Preservar documentação original.
- Reutilizar testes, executar os afetados e registrar comandos, resultados e bloqueios. Nunca declarar teste não executado como aprovado.
- Resumo de entrega: revisão, concluído, em andamento, pendências, testes e próximo passo. Evitar relatórios longos.

## Escopo 0.1
1. R01: fixar base e verificar build/testes.
2. R02: identidade visual própria e navegação enxuta.
3. R03: modo Personal local, cadastro/edição e identificação imutável dos alunos; isolamento de dados, sem misturar históricos.
4. R04: reutilizar prescrição e execução — cargas, repetições, descanso, drop-set, back-off set; preservar modo individual.
5. R05: estatística por aluno, PDF de evolução (período, aluno, profissional/CREF, parecer), backup e homologação.
Não implementar cobrança, IA, agenda ou sincronização remota na primeira versão. Priorizar uso presencial.

## Licenças
Preservar LICENSE, NOTICE e créditos AGPL. As mídias GymVisual têm licença separada: não distribuir em produto independente/comercial sem direitos próprios. Não copiar mídias de outros projetos sem licença verificada; usar catálogo textual e placeholders próprios até resolução. 

## Checkpoint inicial — 2026-12-23
- Fork criado; versão de desenvolvimento fixada na release 1.4.7.
- R01 em andamento: build e testes ainda não executados; acesso Git direto indisponível (erro de certificado TLS no executor).
- Nenhuma funcionalidade modificada. Próximo passo: obter checkout verificável, executar build/testes existentes e iniciar R02.

## Checkpoint R02/R03 — 2026-12-23
- R02 parcial: identidade web, wordmark, ícone PWA, paleta grafite e tela Personal; caminho de acesso a partir de Início. Identidade nativa e revisão visual completa pendentes.
- R03 parcial: cadastro, edição, arquivamento, UUID, banco IndexedDB independente e snapshots com controle de revisão. A UI não conecta o motor de treino ao aluno; impedir mistura com o perfil individual antes de prosseguir.
- Verificações: Node validou sintaxe do módulo local e 13 casos de entrada/erro. Build/Vitest não executados (Git direto falhou TLS); teste de IndexedDB real bloqueado (executável Chromium ausente). Nenhum teste de integração ou offline homologado.
- Próximo: obter checkout e browser funcional; testar IndexedDB real, integrar modo Personal ao motor existente somente com identificação e persistência comprovadas.
