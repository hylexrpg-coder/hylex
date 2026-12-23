# Atualização — v0.17.4

1. Use os arquivos desta versão/branch como continuação da base atual do projeto.
2. Não execute migrations: esta versão não altera o banco de dados.
3. Não faça deploy agora. A implementação técnica da Etapa 2 está concluída na branch de trabalho; integração à `main` e publicação devem ocorrer somente quando autorizadas.
4. A validação visual do Hylex Maps foi adiada para a revisão global, depois de todas as etapas.

Correção principal: uma solicitação assíncrona antiga de inicialização do globo 3D não pode mais sobrescrever uma escolha mais recente do usuário para permanecer no mapa 2D. O Canvas 2D também permanece visível até a ativação efetiva do modo 3D.
