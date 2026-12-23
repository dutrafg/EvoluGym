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

## Checkpoint R04/R05 — 2026-12-23
- R04 implementada (MVP): fichas múltiplas por aluno, catálogo bilateral, prescrição de séries/cargas/repetições/aquecimento/descanso, drop-set e back-off em percentual. Cronômetro com prazo persistido, intervalo registrado e correção de séries; conclusão reutiliza construtores, PRs e volume do openGym sem escrever no store individual.
- R05 implementada (MVP): histórico e indicadores por período, impressão/PDF do motor original com identificação do aluno, profissional/CREF, estabelecimento e parecer; backup JSON individual sem criptografia e restauração como novo cadastro, sem sobrescrita. Limite: musculação bilateral por repetições; não cobre cardio, unilateral, métodos adicionais nem sincronização. Exportação apenas com sessão encerrada.
- Testes executados: `node --check` nos módulos JS novos/modificados e `node --test frontend/src/lib/personal-session.node-test.js` (19/19 regras puras, em cópia local). R01/R02/R03 ainda com pendências de homologação.
- Bloqueios: sem build Vite/Vitest integral, teste real de IndexedDB, impressão PDF, PWA offline ou validação visual em dispositivo. Código candidato, não homologado. Nenhuma publicação/merge na main.
- Próximo: executar build/testes em checkout integral, ensaiar cadastro/treino/troca de aluno/reabertura offline/backup restaurado e conferir PDF no Android; congelar funcionalidades até validar.

## Checkpoint R06–R08 — 2026-12-23
- R06: registro local limitado a 250 eventos com categorias/estados fixos, duração e instante; não registra mensagens, stack, URL, nome, ID do aluno ou cargas. Eventos capturados em transações, treino, backup, impressão e erros JS/React.
- R07: tela Diagnóstico via Personal e Configurações > Sobre; testes sintéticos de IndexedDB em banco exclusivo descartado no final, cronômetro, métodos, evolução, HTML do PDF e backup. JSON técnico exportável, com indicação explícita de verificações manuais; solicitar impressão não equivale a salvar PDF.
- R08 candidata: VITE_EVOLUGYM_LOCAL=1 usa caminho estático original sem dados de exemplo nem servidor, com build `cd frontend && npm ci && VITE_EVOLUGYM_LOCAL=1 npm run build`. Não executar stage-media. Testes locais: `node --test frontend/src/lib/personal-session.node-test.js frontend/src/lib/evolugym-log.node-test.js` 28/28; verificação sintática dos módulos JS. Checkout completo bloqueado por erro TLS; lançador Chromium existente, binário ausente. Build integral e diagnóstico em navegador ainda não homologados.
- Validação manual: abrir Personal, cadastrar dois alunos de teste, prescrever ficha com ambos os métodos, registrar séries e descanso, alternar aluno e reabrir, gerar PDF, backup/restaurar, instalar PWA e reabrir sem internet. Exportar JSON da Central; nenhum dado real até homologação. Utilizar somente preview Vercel de homologação, sem merge na main.

## Checkpoint R09–R13 — 2026-12-23
- R09: catálogo editorial com 500 IDs estáveis, 15 grupos e nomes PT-BR, selecionado do catálogo textual já existente, normalizado com nomenclatura brasileira e revisão de exemplos comuns. Sem mídias e sem copiar os dados de origem Hevy do EvoluTrainer. Seleção preliminar por filtros e prioridades; revisão profissional de todos os nomes e classificações ainda necessária. IDs fora dos 500 seguem reconhecidos no motor para leitura/edição e restauração de treino legado.
- R10/R11: entrada local independente do OpenGym (PersonalShell, rotas próprias, CSS separado, sem tutorial, menus/áreas legadas ou rotas externas); preserva código original no fork para evitar regressão e manter atribuição. Modo individual oculto no build de homologação; os dados persistidos não são apagados. Reaproveita os mesmos motores e dependências, não remove fisicamente biblioteca técnica legada.
- R12: busca normalizada por grupo/equipamento/nome, índice criado uma vez, paginação 40; interface de treino usa apenas catálogo escolhido. Relatórios recebem os nomes brasileiros, mantendo tradução de exercícios antigos. Diagnóstico agora verifica catálogo e compatibilidade de IDs.
- R13: candidato, 36/36 testes Node (19 sessão, 9 log, 8 catálogo); build e navegador a verificar pela Vercel. Testar instalação, reabertura offline e PDF final no aparelho, mais classificação dos 500 nomes. Não usar dados reais antes da homologação. Nenhuma integração na main.

## R14–R20
- Rotas independentes: cadastro, fichas, evolução e perfil com UUID; painéis usam snapshots em uma leitura consistente.
- Reutilização de fichas existentes como modelos (cópia editável, não histórico); sem migração de banco.
- Resumo da sessão, progresso, descanso automático, gráficos por exercício e frequência de 30 dias.
- Modo aluno local simplificado: não é autenticação, segregação de segurança nem compartilhamento remoto.
- Homologação de instalação, impressão física/PDF e reabertura offline no dispositivo real permanece manual.

## R21–R25
- Logs versionados por evento, categoria fixa de rota e erro, sem dados pessoais. Registros antigos ficam como legacy, não atribuídos retroativamente à versão atual.
- Bloqueio de conclusão sem séries; verificação no formulário e no motor.
- Atualização manual sem recarga automática; SW local exige código válido ao pré-cachear, conserva cache anterior e prefere cache atual na navegação offline.
- Homologação real de instalação, reabertura offline, PDF salvo e atualização no Android ainda depende do aparelho.

## R26–R35 — congelamento de escopo
- Corrigir conclusão de sessões, validações de métodos, cronômetro, volume e dados importados, PDF, isolamento de dados corrompidos, navegação, busca, catálogo e logs.
- Única ampliação autorizada: Ajustes (dados profissionais para PDF e padrões para novas fichas). Não alterar fichas antigas.
- Atualização PWA sob confirmação; shell/bundle inválido impede instalação. Ícones próprios de instalação.
- Validação automática local: node --test frontend/src/lib/*.node-test.js (65/65); git diff --check. Build e diagnóstico no navegador são verificações separadas.
- Pendências manuais: instalação/atualização e uso offline real em Android, salvar PDF, revisão biomecânica completa dos 500 exercícios. Não usar dados reais antes da homologação, pois o modo local não possui autenticação nem backup criptografado. Não integrar na main.
