-- Acolhe Escola - banco de dados (MySQL)
-- Versao corrigida a partir do bd.sql original.
-- Com Docker: e executado sozinho na primeira vez que o MySQL sobe (docker compose up).
-- Sem Docker: phpMyAdmin > aba Importar > escolher este arquivo > Importar.

CREATE DATABASE IF NOT EXISTS AcolheEscola
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;   -- aceita acentos e emojis nos relatos

USE AcolheEscola;

-- Instituicao: cadastrada pela Secretaria de Educacao
CREATE TABLE instituicao (
  id      INT AUTO_INCREMENT PRIMARY KEY,
  nome    VARCHAR(255) NOT NULL,
  email   VARCHAR(255) NOT NULL UNIQUE,   -- recebe o aviso automatico de novo relato
  cidade  VARCHAR(150) NOT NULL
);

-- Administrador: equipe escolar, ligada a uma instituicao
CREATE TABLE administrador (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  login           VARCHAR(255) NOT NULL UNIQUE,
  senha_hash      VARCHAR(255) NOT NULL,  -- guardar o hash (bcrypt), nunca a senha pura
  ativo           BOOLEAN NOT NULL DEFAULT TRUE,  -- FALSE = acesso desativado, sem apagar o historico
  id_instituicao  INT NOT NULL,
  FOREIGN KEY (id_instituicao) REFERENCES instituicao(id)
);

-- Secretaria de Educacao: monitora todas as instituicoes
CREATE TABLE secretaria_educacao (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  nome        VARCHAR(255) NOT NULL,
  email       VARCHAR(255) NOT NULL UNIQUE,
  senha_hash  VARCHAR(255) NOT NULL
);

-- Relato: enviado anonimamente pelo estudante
-- As perguntas do questionario nao pedem nome, turma nem nada que identifique quem relatou (RF10)
CREATE TABLE relato (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  codigo_protocolo  VARCHAR(12) NOT NULL UNIQUE,   -- ex.: TKRMXY, o codigo que o estudante guarda
  -- Tipos de intimidacao da Lei 13.185/2015 (os 3 ultimos foram incluidos no fim da lista)
  categoria         ENUM('apelidos_ou_humilhacao', 'agressao_fisica', 'cyberbullying',
                         'exclusao_do_grupo', 'discriminacao', 'outro',
                         'ameaca', 'assedio_sexual', 'dano_material') NOT NULL,
  descricao         TEXT NOT NULL,                 -- TEXT: 255 caracteres e pouco para um relato
  status            ENUM('novo', 'em_analise', 'concluido') NOT NULL DEFAULT 'novo',
  data_envio        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  -- Questionario (NULL so nos relatos enviados antes do questionario existir)
  vitima            ENUM('eu', 'outra_pessoa') NULL,
  frequencia        ENUM('primeira_vez', 'algumas_vezes', 'frequente') NULL,
  periodo           ENUM('hoje', 'esta_semana', 'este_mes', 'mais_tempo') NULL,
  local_ocorrencia  ENUM('sala_de_aula', 'intervalo_patio', 'banheiro', 'entrada_saida',
                         'internet', 'transporte', 'outro') NULL,
  houve_ferimento   BOOLEAN NULL,
  risco_imediato    BOOLEAN NULL,                  -- a vitima tem medo de ir a escola / corre perigo

  -- Gravidade calculada pelo sistema (src/utils/gravidade.js); a escola pode reclassificar
  gravidade         ENUM('baixa', 'media', 'alta') NOT NULL DEFAULT 'media',

  -- Prazo de guarda (LGPD): 1 ano depois de concluido, o texto e apagado (src/utils/retencao.js)
  data_conclusao    DATETIME NULL,                 -- quando a escola marcou como concluido
  data_apagamento   DATETIME NULL,                 -- quando o texto foi apagado pelo prazo de guarda

  id_instituicao    INT NOT NULL,
  FOREIGN KEY (id_instituicao) REFERENCES instituicao(id)
);

-- Providencia: classe "Protocolo" do diagrama.
-- Cada registro e uma acao que a escola tomou sobre um relato.
CREATE TABLE providencia (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  descricao         TEXT NOT NULL,
  data_registro     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  id_relato         INT NOT NULL,
  id_administrador  INT NOT NULL,
  FOREIGN KEY (id_relato) REFERENCES relato(id),
  FOREIGN KEY (id_administrador) REFERENCES administrador(id)
);

-- Historico do relato (cadeia de custodia): quem fez o que e quando.
-- So recebe INSERT: o sistema nao tem rota para editar nem apagar o historico.
-- Guarda apenas acoes da equipe escolar, da Secretaria e do sistema; nunca dados do estudante.
CREATE TABLE historico_relato (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  id_relato      INT NOT NULL,
  acao           ENUM('recebido', 'visualizado', 'status_alterado',
                      'gravidade_alterada', 'providencia_registrada',
                      'dados_apagados') NOT NULL,
  detalhe        VARCHAR(255) NULL,                -- ex.: "novo -> em_analise"
  tipo_autor     ENUM('sistema', 'admin', 'secretaria') NOT NULL,
  autor          VARCHAR(255) NULL,                -- e-mail de quem fez (NULL quando e o sistema)
  data_registro  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (id_relato) REFERENCES relato(id)
);
