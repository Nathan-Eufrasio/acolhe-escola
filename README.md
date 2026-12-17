# Acolhe Escola

Sistema de relatos anonimos de bullying escolar.

- **Front-end:** HTML, CSS e JavaScript (pasta `public/`)
- **Backend:** Node.js + Express, em arquitetura MVC (pasta `src/`)
- **Banco:** MySQL 8.4 rodando no Docker (script em `database/bd.sql`)

## Pre-requisitos

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (no Windows, com WSL2)
- [Node.js](https://nodejs.org/) versao LTS

## Como rodar

```
copy .env.example .env      (no Linux/Mac: cp .env.example .env)
docker compose up -d        (liga o MySQL e o phpMyAdmin)
npm install                 (baixa as bibliotecas, so na primeira vez)
npm start                   (liga o backend)
```

- Sistema: http://localhost:3000
- phpMyAdmin: http://localhost:8080 (usuario `acolhe`, senha do `DB_PASSWORD` no `.env`)

Na primeira vez, o MySQL roda o `database/bd.sql` sozinho e cria as tabelas.
Para recriar o banco do zero (APAGA os dados): `docker compose down -v` e depois `docker compose up -d`.

## Publicar uma demonstracao gratuita

Esta configuracao usa o Render para o app e o TiDB Cloud Starter como banco compativel com MySQL. Os [planos gratuitos do Render](https://render.com/docs/free) podem dormir, ter limites de uso e sofrer interrupcoes; o Render tambem nao preserva arquivos locais. Use somente dados ficticios, nunca relatos reais de estudantes.

1. Crie um cluster **MySQL-compatible** no [TiDB Cloud](https://tidbcloud.com/). O plano Starter tem cotas gratuitas mensais e pode bloquear novas conexoes ao atingir os limites; confira as [cotas atuais](https://docs.pingcap.com/tidbcloud/select-cluster-tier/).
2. No SQL Editor do TiDB, execute o conteudo de `database/bd.sql` para criar o banco e as tabelas.
3. Envie este repositorio ao GitHub e, no [Render](https://dashboard.render.com/), escolha **New > Blueprint** e conecte o repositorio. O Render le `render.yaml` e prepara o servico gratuito.
4. Nos detalhes da conexao do TiDB, obtenha o host, usuario e senha. Configure `DB_HOST`, `DB_USER` e `DB_PASSWORD` nas variaveis de ambiente do servico Render. O Blueprint define `DB_PORT=4000`, `DB_NAME=AcolheEscola` e `DB_SSL=true`.
5. Gere uma chave exclusiva para `JWT_SECRET` localmente com `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` e cadastre o resultado no Render. Nunca coloque essa chave, senha do banco ou credenciais no GitHub.
6. Depois do deploy, crie a conta inicial da Secretaria executando `node scripts/criarSecretaria.js "Nome" email senha` em uma copia local do projeto configurada para apontar ao banco remoto, com `DB_SSL=true` no `.env`. Nao compartilhe os dados de conexao nem use uma senha real de outros servicos.

O Render so considera o servico pronto quando `/health` confirma a conexao e as seis tabelas essenciais do banco. O endereco publico aparece no painel do Render quando o deploy terminar. Se o servico ficar inativo, o primeiro acesso pode demorar enquanto ele inicia. Para uso real, migre para hospedagem com persistencia, backups e controles de acesso apropriados antes de inserir qualquer dado pessoal.

## Atualizar um banco que ja esta no ar (versao 2)

A versao 2 trouxe o questionario, a gravidade, os filtros e o historico (cadeia de custodia).
Quem criou o banco antes dela precisa rodar `database/atualizacao-v2.sql` **uma vez**, **antes** de publicar o codigo novo
(no TiDB: SQL Editor > colar o arquivo > Run; no Docker: phpMyAdmin > aba SQL). Nenhum relato e apagado.
Se o codigo subir antes, o `/health` acusa a tabela que falta e o Render continua com a versao anterior no ar.

## Atualizar um banco que ja esta no ar (versao 3)

Depois da versao 2, rode tambem `database/atualizacao-v3.sql` **uma vez**, antes de publicar o codigo da versao 3
(prazo de guarda). Nenhum relato e apagado.

## Gravidade dos relatos

Calculada no envio pelo `src/utils/gravidade.js`, a partir das respostas do questionario:

- **Alta direto:** alguem se machucou, alguem esta em perigo/com medo de ir a escola, ou assedio/violencia sexual.
- **Pontos:** peso do tipo (assedio 4; agressao fisica e ameaca 3; discriminacao e cyberbullying 2; demais 1)
  + repeticao (primeira vez 0; algumas vezes 1; frequente 2). **4 ou mais = alta, 2 ou 3 = media, 1 = baixa.**

A escola pode reclassificar depois de analisar; a mudanca fica no historico. O aluno nao ve a gravidade.

## Historico do relato (cadeia de custodia)

A tabela `historico_relato` registra, com data e autor: recebimento, cada visualizacao (escola ou Secretaria,
no maximo uma por pessoa a cada 30 minutos), mudanca de status, mudanca de gravidade e providencia registrada.
Nao existe rota para editar nem apagar o historico. Ele guarda so acoes da equipe e do sistema, nunca dados do estudante (RF10).

## Limite de tentativas

Em `src/utils/limiteTentativas.js`, sem biblioteca nova e sem gravar nada no banco:

- **Relatos:** ate 10 por hora da mesma rede (alunos no Wi-Fi da escola saem pelo mesmo IP, por isso nao e menos).
- **Login:** 5 senhas erradas para o mesmo e-mail, da mesma rede, bloqueiam por 15 minutos.

O contador fica so na memoria e guarda um resumo (HMAC) do IP com uma chave sorteada quando o servidor liga, nunca o IP puro.
No Render o IP real vem do cabecalho `cf-connecting-ip` da Cloudflare (so com `NODE_ENV=production`).

## Prazos (src/utils/prazos.js)

- **48 horas para resposta:** relato que continua "novo" depois disso aparece como atrasado para a escola
  (faixa de aviso) e para a Secretaria (cartao, coluna por escola e filtro "Sem resposta ha +48h").
- **Prazo de guarda de 1 ano (LGPD):** `src/utils/retencao.js` roda quando o servidor liga e uma vez por dia.
  O texto dos relatos concluidos ha mais de 1 ano e das suas providencias e apagado; ficam categoria, gravidade e datas.
  O apagamento entra no historico do relato.

## Transparencia

`public/privacidade.html` explica ao estudante, em linguagem simples, o que e guardado, o que nao e,
quem le, o que acontece em casos graves e por quanto tempo os dados ficam.

## Avisos por e-mail

Quando um relato chega, a escola recebe um e-mail (sem o texto do relato e sem dados de quem relatou). Se a gravidade for alta, o assunto avisa que e prioritario. Quando uma escola chega a 5 relatos em 30 dias, a Secretaria recebe um alerta de recorrencia.

- **Para testar:** deixe `SMTP_HOST` vazio no `.env`. O e-mail aparece no terminal do `npm start`.
- **Para enviar de verdade (Gmail):** ative a verificacao em duas etapas na conta, crie uma *senha de app* e preencha no `.env`: `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER` (o e-mail) e `SMTP_PASS` (a senha de app).

## Estrutura (MVC)

```
public/          VIEW: telas (index.html, admin.html, secretaria.html, css, js, assets)
src/config/      conexao com o MySQL (db.js)
src/models/      MODEL: unica camada que escreve SQL (um arquivo por classe do diagrama)
src/controllers/ CONTROLLER: recebe o pedido, valida, chama o model, responde
src/routes/      liga cada URL a uma funcao do controller
src/utils/       funcoes de apoio (codigo, gravidade, filtros, e-mail, recorrencia)
database/        bd.sql (banco novo) e atualizacao-v2.sql (banco que ja existia)
server.js        ponto de partida: liga tudo
```

## Rotas prontas

| Metodo | Rota | O que faz |
|---|---|---|
| GET | `/api/cidades` | Lista as cidades com instituicoes cadastradas |
| GET | `/api/instituicoes?cidade=Palmas` | Lista as instituicoes de uma cidade |
| POST | `/api/relatos` | Envia um relato. Corpo: `{ idInstituicao, vitima, categoria, frequencia, periodo, localOcorrencia, houveFerimento, riscoImediato, descricao }`. Responde `{ codigo }` |
| GET | `/api/relatos/:codigo` | Consulta um relato (sem a descricao) com status e providencias |
| GET | `/api/admin/relatos` | Relatos da escola logada. Filtros: `status`, `gravidade`, `categoria`, `dataInicio`, `dataFim` (AAAA-MM-DD), `codigo`, `ordem` (`gravidade` ou `recentes`) |
| GET | `/api/admin/relatos/:id` | Abre um relato com providencias e historico (registra a visualizacao) |
| PATCH | `/api/admin/relatos/:id/status` | Muda o status (fica no historico) |
| PATCH | `/api/admin/relatos/:id/gravidade` | Reclassifica a gravidade (fica no historico) |
| POST | `/api/admin/relatos/:id/providencias` | Registra uma providencia (fica no historico) |
| GET | `/api/secretaria/relatos` | Relatos de todas as escolas, mesmos filtros + `idInstituicao` (so leitura) |

## Problemas comuns no Windows

- **`npm` bloqueado no PowerShell** ("execucao de scripts foi desabilitada"): rode uma vez
  `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`
- **`ECONNREFUSED`** ao conectar no banco: Docker Desktop fechado, ou `DB_HOST` diferente de `127.0.0.1` no `.env`.
- **Tabelas nao aparecem**: o `bd.sql` nao estava em `database/` no primeiro `up`. Rode `docker compose down -v` e `docker compose up -d`.
