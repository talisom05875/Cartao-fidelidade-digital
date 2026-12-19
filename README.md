# ⚡ Viralize Fidelidade

Sistema de cartão de fidelidade digital para vender a estabelecimentos.
Cada instalação é independente: um Worker, um banco D1, um endereço e uma conta
administrativa. Não há mensalidade de software adicional imposta pelo código;
consulte os limites e eventuais custos da sua conta Cloudflare.

## O que está incluído

- Página responsiva do cliente com logo, nome da loja e cartão de selos.
- Cadastro de clientes com **nome e WhatsApp**, sem senha.
- Código de acesso privado para recuperar o cartão em outro dispositivo.
- Painel administrativo com login e senha alteráveis, foto e nome do perfil.
- Busca, edição, cadastro manual, adição e remoção de selo, resgate e histórico.
- Arquivados, lixeira, restauração, exclusão definitiva e operações em massa.
- Foto e nome da recompensa gratuita; quantidade de selos configurável.
- Título, descrição, endereço e WhatsApp comercial (botão abre a conversa).
- Paletas de 32 cores, seletores personalizados e 6 estilos de fonte:
  fundo da página, texto, fundo e texto do cartão, botão e texto, selos.
- Prévia visual antes de salvar; ocultação/arquivamento e lixeira das seções
  de recompensa, informações e contato.
- Persistência em Cloudflare D1. Os dados não ficam exclusivamente no navegador.
- Histórico de adição, remoção e resgate no banco e controle de acesso no servidor.

## 1. Como publicar (GitHub + Cloudflare Workers)

**ATENÇÃO:** O projeto é um Worker com banco, não um site estático comum.
Não publique apenas pelo GitHub Pages ou pelo upload de arquivos da Cloudflare Pages.
Não funciona abrindo index.html diretamente sem servidor.

### A. Preparar o GitHub

1. Crie um repositório privado no GitHub, por exemplo `fidelidade-hamburgueria-joao`.
2. Extraia o ZIP no computador.
3. Envie o conteúdo extraído para a raiz do repositório. Na raiz devem aparecer
   `wrangler.jsonc`, `package.json`, `README.md`, `public/`, `src/` e `migrations/`.
4. Não envie `.dev.vars`, senhas privadas, node_modules ou dados reais dos clientes.

### B. Criar o banco de dados

1. No painel da Cloudflare, encontre **D1 SQL Database** (Storage & Databases).
2. Crie um banco exclusivo para o estabelecimento, por exemplo `fidelidade-hamburgueria-joao`.
3. Abra o banco e copie seu **Database ID** (UUID).
4. No GitHub, edite o arquivo `wrangler.jsonc`:

   - `name`: nome exclusivo do Worker, por exemplo `fidelidade-hamburgueria-joao`.
   - `database_name`: nome real criado no D1.
   - `database_id`: substitua `COLE-AQUI-O-ID-DO-BANCO-D1` pelo ID real do banco.
   - Mantenha `binding` como **DB**.

   Salve (commit).

### C. Importar o repositório para o Worker

1. Cloudflare → **Workers & Pages** → **Create application** → GitHub.
2. Escolha o repositório criado.
3. Nome do projeto: exatamente o mesmo `name` do wrangler.jsonc.
4. Branch: `main` (ou a branch que você usa).
5. Root directory: deixe em branco ou use `/` (raiz).
6. Build command: deixe em branco; o frontend não precisa compilar.
7. Deploy command: `npx wrangler deploy`.
8. Clique em **Save and Deploy**. O Worker receberá um endereço `workers.dev`.

### D. Criar as tabelas (uma vez por banco)

O código inclui a migração `migrations/0001_initial.sql`. Sem as tabelas,
o site mostrará erro de conexão até concluir esta etapa.

**Opção recomendada (terminal no seu computador, Node.js 22 ou 24 instalado):**

Abra o terminal dentro da pasta extraída/editada (o arquivo wrangler.jsonc local
deve ter o mesmo ID e nome de banco configurados no GitHub).

```bash
npm install
npx wrangler login
npm run db:remote
```

Confirme a aplicação da migração quando solicitado. Esta é a forma recomendada.
Se preferir usar apenas o GitHub/Cloudflare, configure temporariamente o comando
de deploy para:

```bash
npx wrangler d1 migrations apply DB --remote && npx wrangler deploy
```

O token de build da Cloudflare deve possuir permissão de edição do D1 e de
deploy do Worker; se a migração falhar por permissão, use o método pelo terminal.
Depois que a migração for aplicada, você pode voltar o comando de deploy
para `npx wrangler deploy`.

Alternativamente, no Console do banco D1, execute as instruções do arquivo SQL
de migração. Para futuras migrações, prefira o Wrangler, que registra as versões
aplicadas.

### E. Chave privada de instalação e primeiro login

1. Abra o Worker publicado → **Settings** → **Variables and Secrets**.
2. Adicione uma variável do tipo **Secret**, com o nome:
   `ADMIN_SETUP_KEY`
3. Defina um valor longo, aleatório e privado, diferente da senha padrão.
   Faça isso para **cada estabelecimento**, e nunca coloque esse valor no GitHub.
4. Salve e publique a alteração do segredo.
5. Abra o endereço publicado acrescentando `/admin`.
6. Primeiro login:
   - Login: **admim** (assim como solicitado; pode ser trocado para admin).
   - Senha: **viralize2027**.
   - Chave privada: a que você criou no passo 3.
7. O sistema exige a troca da senha inicial antes de liberar o painel.
   Escolha uma senha nova, com pelo menos 10 caracteres.
8. Depois de trocar a senha, o administrador pode alterar o login, o nome e a foto.

A chave de instalação é solicitada apenas até a troca da senha inicial, impedindo
que terceiros tomem controle da loja usando as credenciais padrão. Ela não fica
visível para clientes. Não compartilhe o endereço com clientes enquanto a primeira
configuração não tiver terminado.

## 2. Como usar

### O responsável pelo estabelecimento

- Acessa `https://SEU-WORKER.workers.dev/admin`.
- Em Personalização, coloca o nome, logo, cores, fonte, recompensa, informações,
  endereço e telefone da loja. Clica em **Salvar personalização**.
- Copia o link público pelo painel e envia aos clientes.
- Em Clientes, localiza o cliente pelo nome ou pelo WhatsApp.
- A cada compra elegível, o funcionário autorizado clica em **+ selo**.
- Se houver erro, usa **− selo**. O histórico registra a alteração.
- Ao completar a quantidade necessária, clica em **Resgatar** quando entregar
  a recompensa. O banco desconta os selos necessários sem perder o histórico.
- O limite de selos novos é a meta do cartão. Se a meta for alterada para um
  número menor, o saldo anterior é preservado e pode ser resgatado em etapas.
- Em Detalhes, pode editar dados, arquivar, gerar um novo código, consultar
  o histórico ou enviar o cadastro à lixeira.
- Lixeira e Arquivados permitem restaurar. A exclusão definitiva é irreversível
  no sistema e exige confirmação digitada. Um número arquivado ou na lixeira
  continua reservado ao cadastro até ser restaurado ou apagado.

### O cliente

- Acessa o endereço principal, sem `/admin`.
- Visualiza a loja e o cartão; cria conta com nome e WhatsApp.
- Ao cadastrar, recebe um código privado. Deve guardar esse código para entrar
  em outro celular; o navegador também mantém o acesso por cookie seguro.
- O cliente não consegue lançar selos nem validar resgates.
- O WhatsApp sozinho não autentica ninguém, evitando que outra pessoa assuma
  o cartão apenas conhecendo um número de telefone.
- Se perder o código, o administrador pode gerar outro após verificar sua
  identidade. Isso invalida o acesso anterior.
- A atualização dos selos acontece ao abrir a página, recarregar ou clicar
  em **Atualizar meu cartão**.

## 3. Uma instalação por empresa

Para cada cliente da Viralize, copie o projeto para um novo repositório e repita
as etapas de criação do banco, Worker de nome exclusivo e chave de instalação.
**Nunca compartilhe o mesmo Database ID entre empresas** se você quer
isolamento de dados. Você pode manter as instalações na sua conta Cloudflare
ou separar por contas; a administração entregue ao estabelecimento é somente
a página /admin, não o painel Cloudflare nem o repositório.

## 4. Teste local (opcional)

Após instalar as dependências e configurar o ID de um D1 para o projeto:

```bash
npm install
cp .dev.vars.example .dev.vars
# Edite .dev.vars e escolha uma chave privada.
npm run db:local
npm run dev
```

Acesse o endereço local que o Wrangler mostrar. O ambiente local usa banco e
segredo próprios; suas alterações locais não aparecem no banco remoto.

Para executar os testes de lógica integrados com SQLite real (Node 22.13+
ou Node 24):

```bash
npm test
```

## 5. Segurança, operação e limitações

- A senha é armazenada como hash PBKDF2 com salt, nunca como texto puro.
- Sessões administrativas expiram após 12 horas; a troca de credenciais
  invalida as demais sessões administrativas. O código de cliente e os tokens
  são aleatórios e têm hash armazenado no banco.
- O Worker controla todas as ações, valida dados, origem das requisições e
  limita tentativas de autenticação e cadastro. As imagens são redimensionadas
  no navegador e salvas no D1. Não são aceitos SVG ou scripts como imagem.
- O histórico de selos é somente de leitura; correções são lançadas via remoção
  de selo ou novo lançamento, preservando a trilha.
- O sistema tem uma conta de administrador por instalação, não usuários separados
  por funcionário. Caso compartilhe as credenciais da loja, não haverá
  identificação individual de quem marcou um selo.
- Não há autenticação por SMS/WhatsApp nem integração com a API Meta; o botão
  comercial apenas abre uma conversa no WhatsApp.
- Para recuperar senha administrativa esquecida, a Viralize precisará de uma
  rotina de recuperação verificada via Cloudflare; não há recuperação automática
  por e-mail/WhatsApp nesta versão. Guarde as credenciais em local seguro.
- O armazenamento persiste enquanto o D1 e o projeto forem mantidos. Faça
  backups periódicos antes de exclusões ou mudanças de infraestrutura.
  A exclusão definitiva remove o registro e o histórico do cliente.
- Para uso comercial, revise a política de privacidade, retenção e atendimento
  às solicitações dos titulares. Publique a loja em HTTPS e mantenha acesso
  restrito ao painel da Cloudflare/GitHub.
- O ZIP contém o código-fonte e a estrutura de publicação. A implantação
  remota depende da sua conta, criação do banco e configuração do segredo.
- Testes automatizados foram executados contra a lógica real do Worker usando
  um adaptador SQLite para D1. O deploy real no Cloudflare deve ser validado
  após configurar cada instalação.

Documentação oficial:
- Workers Builds: https://developers.cloudflare.com/workers/ci-cd/builds/
- D1: https://developers.cloudflare.com/d1/
- Secrets: https://developers.cloudflare.com/workers/configuration/secrets/
