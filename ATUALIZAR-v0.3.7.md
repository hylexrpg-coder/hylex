# Hylex Verse v0.3.7 — Fase 2: Hylex World

## O que mudou
- A criação de mundo agora é feita pelo assistente automático em **Mundo e Mapas**.
- Configure nome, escala, extensão física representada e unidade (km, milhões de km, UA ou anos-luz), distribuição geográfica, densidade e semente.
- Clique em **Gerar prévia** para conferir o desenho antes de salvar.
- Clique em **Gerar mundo completo** para persistir o mapa vetorial, as grandes regiões e as divisões territoriais iniciais.
- A mesma semente e as mesmas configurações reproduzem a mesma geometria.
- O atlas apresenta mapas vetoriais SVG com controles de zoom e submapas hierárquicos.
- O cadastro manual de regiões gera automaticamente uma forma dentro dos limites do mapa; não exige coordenadas ou polígonos.
- Para posicionar um ponto de interesse, o Mestre clica em **Escolher posição no mapa** e depois clica no local desejado.
- Mapas ilustrados antigos e suas imagens de fundo continuam compatíveis.

## Banco de dados
**Nenhuma migration necessária.** A geração utiliza `world_maps`, `world_map_regions` e a coluna `world_maps.region_data_json`, já presentes na migration 0013.

## Atualização
1. Baixe e extraia `hylex-verse-rpg-manager-v0.3.7.zip`.
2. Envie o conteúdo do projeto ao GitHub substituindo a versão anterior.
3. Publique o Worker e os assets na Cloudflare conforme o fluxo habitual do projeto.
4. Não execute SQL para esta versão.

## Limites desta fase
Esta entrega gera a estrutura cartográfica inicial: massas de terra, divisões territoriais e submapas navegáveis. O campo de extensão registra a escala física representada; a geração de cidades detalhadas, biomas extraordinários, populações, civilizações ocultas, criaturas, chefes, segredos, eventos e simulação política/econômica pertence às fases seguintes. O zoom desta etapa é básico; a geração de detalhes por aproximação será desenvolvida junto da hierarquia de conteúdo.
