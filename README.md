# ⚡ Viralize Fidelidade V1.4 — versão acumulada

Esta versão contém todos os recursos anteriores, inclusive a V1.3 (aplicativo
instalável, aviso de instalação e Instagram da Viralize), mais o QR Code
individual de cada cliente e o leitor no painel administrativo.

## ATUALIZAR O SISTEMA JÁ PUBLICADO

1. Extraia o ZIP.
2. Abra o repositório existente do GitHub e faça upload dos arquivos extraídos
   para a raiz, mantendo suas pastas (public, src, migrations e tests).
3. **Preserve o seu wrangler.jsonc atual.** Esta versão contém apenas um
   wrangler.exemplo.jsonc opcional, que não substitui o arquivo configurado.
4. No Cloudflare, mantenha o Deploy command como:

   `npm run deploy`

   O comando prepara as bibliotecas do leitor e dos conversores de imagem,
   antes de publicar o Worker. Se o seu comando já está correto, não mude nada.
5. Aguarde Deployment successful. Atualize a página (Command + Shift + R no Mac).
6. Em Personalização, clique em Salvar personalização novamente para gerar
   os ícones do aplicativo com a marca do estabelecimento.
7. Teste com um cartão de cliente e a câmera do administrador.

**Não apague o D1, não execute novamente as migrações, não altere o segredo
ADMIN_SETUP_KEY e não redefina o login.** Os cadastros, imagens, configurações
e históricos já existentes continuam no banco.

## Novo QR Code individual

### Cliente
- Acessa o cartão com nome e WhatsApp no cadastro ou com seu código de acesso
  existente. O QR individual está disponível logo após o cadastro e para os
  clientes anteriores, sem precisar recadastrar.
- Toca em **Mostrar meu QR Code** e apresenta a imagem ao atendente.
- O QR identifica o registro por um ID aleatório, não contém nome, telefone
  nem o código secreto de recuperação.
- Se a câmera do atendente não funcionar, o cliente mostra o código de oito
  caracteres exibido abaixo do QR.

### Estabelecimento
- Entre em /admin e abra Clientes.
- Toque em **Ler QR Code** e permita acesso à câmera.
- Aponte a câmera ao cartão do cliente; é possível também selecionar uma foto
  do QR ou digitar seu código curto.
- O servidor identifica o cadastro e mostra nome e saldo de selos.
- Confira e toque em **Confirmar e adicionar +1 selo**.
- A tela exibe o novo saldo e disponibiliza Ler próximo cliente.
- Os botões manuais + selo, − selo, Resgatar, busca por WhatsApp e histórico
  permanecem disponíveis. Clientes arquivados ou na lixeira precisam ser
  restaurados antes de receber selos.
- Leitura de QR por si só não altera o saldo. Somente um administrador
  autenticado pode confirmar a compra. O lançamento verifica o saldo lido para
  impedir repetição da mesma confirmação e alterações concorrentes.

## Recursos acumulados

- Cartão digital, cadastro de nome e WhatsApp e recuperação por código privado.
- Painel único, senha mínima de seis caracteres, perfil com foto, edição de
  login/senha, clientes ativos, arquivados e lixeira, buscas e histórico.
- Personalização de nome, logo, recompensa, quantidade de selos, informação,
  endereço, WhatsApp, cores e fontes.
- Imagens inteiras, sem cortes, com conversão local dos formatos comuns, HEIC
  e TIFF quando o navegador/conversores suportarem. Limite de 30 MB por foto.
- QR Code público do estabelecimento gerado localmente e gratuito.
- QR individual e leitor de compras com confirmação.
- Aplicativo web instalável (PWA) e guia automático por visita no celular,
  com botão para consultar instruções e instalação direta quando disponível.
- Nome do app e ícones personalizados ao salvar a configuração.
- Rodapé fixo Viralize Fidelidade com o link para
  https://www.instagram.com/souviralize/

## Publicação de uma nova empresa

1. Crie um repositório separado para cada empresa e envie os arquivos extraídos.
2. No Cloudflare, crie um D1 exclusivo em Storage & Databases.
3. Renomeie/copie wrangler.exemplo.jsonc para wrangler.jsonc. Troque:
   - name: nome exclusivo do Worker;
   - database_name: nome do banco D1;
   - database_id: UUID que o Cloudflare mostra para o banco;
   - mantenha a binding DB.
4. Cloudflare Workers & Pages → Create application → GitHub.
   Conecte o repositório, nome igual ao wrangler.jsonc, root directory /,
   build command vazio, deploy command `npm run deploy`.
5. Aplique a migração inicial em D1 uma única vez: copie o SQL em
   migrations/0001_initial.sql e execute no Console do D1. Alternativamente,
   após configurar o arquivo e autenticar o Wrangler, use
   `npm run db:remote`.
6. Em Settings → Variables and Secrets, crie um segredo com nome
   ADMIN_SETUP_KEY e um valor privado e exclusivo.
7. Abra a URL publicada + /admin. Login inicial: admim. Senha inicial:
   viralize2027. Chave de instalação: seu segredo privado.
8. Altere o login/senha imediatamente. A chave inicial não é solicitada
   após a configuração. Utilize uma senha longa e exclusiva, embora o
   sistema permita no mínimo seis caracteres.
9. Personalize e salve. Compartilhe apenas o link público da loja com os
   clientes.

Cada loja precisa de Worker e Database ID próprios; nunca reutilize o ID
de um banco de outra empresa se deseja isolamento.

## Notas técnicas e testes

- Node 22.13+ ou Node 24 para testes: `npm test`. O adaptador de D1 usa
  SQLite real para verificar regras do Worker.
- O decodificador QR utiliza a API nativa quando disponível e jsQR 1.4.0
  (Apache-2.0) como alternativa. A biblioteca é preparada como asset local
  pelo comando de deploy; a câmera e as fotos de QR são processadas no
  dispositivo, não enviadas a um serviço externo.
- Dependências de conversão: heic-to 1.6.7, utif 3.1.0 e pako 1.0.11.
- O servidor mantém dados e sessões no D1. O service worker não grava
  informações de clientes nem o painel em cache. O app precisa de internet.
- Se uma instalação PWA usar sessão separada do navegador, o cliente pode
  recuperar o cartão pelo código privado.
- A câmera depende de HTTPS, do dispositivo, das permissões do navegador e
  da biblioteca preparada no build. A alternativa por código continua
  funcionando mesmo sem câmera.
- Testes automatizados: login, registro, selos manuais, histórico, recuperação,
  arquivamento, manifesto PWA, consulta por QR, bloqueio de repetição,
  autorização de administrador e simulação do fluxo de leitura/confirmar.
- Ainda é preciso validar a câmera real em um Android/iPhone e o build real
  na conta Cloudflare.
