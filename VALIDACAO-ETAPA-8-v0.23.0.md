# Validação — Etapa 8 (parte climática)

## Inspeções realizadas
- [x] Sintaxe do servidor, aplicativo, Worker e teste de contrato.
- [x] Paridade literal do helper de métricas entre servidor e Worker.
- [x] Amostragem determinística em polígono de teste.
- [x] Classe tropical úmida e classe desértica exercitadas isoladamente.
- [x] Seleção de preset tropical e desértico exercitada isoladamente.
- [x] SQL de biomas: 33 colunas, 33 placeholders e 33 argumentos de bind.
- [x] Lookup dos rasters sobe pela hierarquia de mapas.
- [x] Métricas novas incluídas na migration 0030.
- [x] Teste de contrato incluído em `npm run test:static`.

## Não executado
- [ ] `npm run test:static` completo em Node.
- [ ] Aplicação da migration em D1.
- [ ] Persistência/recarga de biomas em D1.
- [ ] Testes API integrados e validação visual.
- [ ] BioMend (ainda pendente nesta etapa).

A classificação climática usa índices normalizados do mundo fictício; não deve ser interpretada como meteorologia científica em unidades físicas.
