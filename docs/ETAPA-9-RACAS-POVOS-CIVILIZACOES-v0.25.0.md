# Etapa 9 — Raças, Povos e Civilizações v0.25.0

## Objetivo
Aprofundar a camada de povos sem confundir identidade populacional, cultura, civilização, assentamento ou soberania territorial.

## Implementado nesta execução
- Módulo de seed `peoples`, separado de `civilizations`, com dependências em territórios e biomas no servidor e Worker.
- Módulo de seed `cultures`, separado da geração civilizatória, para variar áreas culturais, idiomas, crenças e tradições sem deslocar populações ou civilizações.
- Seleção ambiental usa o conjunto de biomas e métricas climáticas/topográficas persistidas, não somente o bioma primário.
- Distribuição com povos originários, maiorias, minorias, diásporas, grupos nômades, presenças sazonais e comunidades isoladas.
- Grupos móveis e isolados têm estimativas próprias, sem consumir a participação da população residente.
- Regiões populacionais não exigem cidades, assentamentos ou civilização formal.
- Nome próprio das regiões passa a aparecer nos rótulos do mapa 2D e do globo.
- Cadastro e edição de distribuições populacionais permitem vincular ou desvincular uma civilização, validando que ela pertence ao mesmo mapa.
- Áreas culturais recebem tradições variadas e alcance local, regional ou transregional, sempre como rascunhos revisáveis pelo Mestre.
- Cartões de civilização mostram os grupos populacionais associados.
- Compatibilidade: catálogo ativo `race_subraces` e catálogo fallback.

## Limites
- Compatibilidade ambiental é heurística narrativa, não regra biológica ou restrição absoluta.
- Estimativas demográficas são aproximações procedurais.
- Nenhuma migration foi criada; as tabelas necessárias já existem.
- Nenhum dado existente é reescrito automaticamente; geração continua restrita a territórios sem conteúdo.

## Validação
- Teste de contrato estático adicionado a `npm run test:static`.
- Suíte Node, D1, migrations, API real, navegador e inspeção visual ficam reservados à Etapa 10.
