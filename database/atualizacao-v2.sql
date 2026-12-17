-- Acolhe Escola - atualizacao do banco que JA ESTA NO AR (versao 2)
-- Nao apaga nenhum relato. Rode UMA vez, antes de publicar o codigo novo:
--   TiDB Cloud: SQL Editor > cole este arquivo > Run
--   Docker local: phpMyAdmin > aba SQL > cole este arquivo > Executar
-- Banco novo (criado do zero com o bd.sql atual) NAO precisa deste arquivo.

USE AcolheEscola;

-- 1) Novas categorias (Lei 13.185/2015). Entram no fim da lista para nao mexer nas antigas.
ALTER TABLE relato MODIFY categoria
  ENUM('apelidos_ou_humilhacao', 'agressao_fisica', 'cyberbullying',
       'exclusao_do_grupo', 'discriminacao', 'outro',
       'ameaca', 'assedio_sexual', 'dano_material') NOT NULL;

-- 2) Respostas do questionario (NULL nos relatos antigos)
ALTER TABLE relato ADD COLUMN vitima ENUM('eu', 'outra_pessoa') NULL;
ALTER TABLE relato ADD COLUMN frequencia ENUM('primeira_vez', 'algumas_vezes', 'frequente') NULL;
ALTER TABLE relato ADD COLUMN periodo ENUM('hoje', 'esta_semana', 'este_mes', 'mais_tempo') NULL;
ALTER TABLE relato ADD COLUMN local_ocorrencia
  ENUM('sala_de_aula', 'intervalo_patio', 'banheiro', 'entrada_saida',
       'internet', 'transporte', 'outro') NULL;
ALTER TABLE relato ADD COLUMN houve_ferimento BOOLEAN NULL;
ALTER TABLE relato ADD COLUMN risco_imediato BOOLEAN NULL;

-- 3) Gravidade
ALTER TABLE relato ADD COLUMN gravidade ENUM('baixa', 'media', 'alta') NOT NULL DEFAULT 'media';

-- Relatos antigos nao tem questionario: classifica so pela categoria
-- (mesmos pesos do src/utils/gravidade.js, com frequencia desconhecida)
UPDATE relato SET gravidade = CASE
  WHEN categoria IN ('agressao_fisica', 'discriminacao', 'cyberbullying') THEN 'media'
  ELSE 'baixa'
END;

-- 4) Coluna de anexo: o upload nunca foi ligado e nao faz parte dos requisitos
ALTER TABLE relato DROP COLUMN anexo;

-- 5) Historico do relato (cadeia de custodia)
CREATE TABLE IF NOT EXISTS historico_relato (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  id_relato      INT NOT NULL,
  acao           ENUM('recebido', 'visualizado', 'status_alterado',
                      'gravidade_alterada', 'providencia_registrada') NOT NULL,
  detalhe        VARCHAR(255) NULL,
  tipo_autor     ENUM('sistema', 'admin', 'secretaria') NOT NULL,
  autor          VARCHAR(255) NULL,
  data_registro  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (id_relato) REFERENCES relato(id)
);

-- Monta o historico dos relatos que ja existiam:
-- o recebimento (data de envio) e as providencias ja registradas
INSERT INTO historico_relato (id_relato, acao, detalhe, tipo_autor, autor, data_registro)
SELECT id, 'recebido', 'Relato registrado pelo canal anonimo', 'sistema', NULL, data_envio
  FROM relato;

INSERT INTO historico_relato (id_relato, acao, detalhe, tipo_autor, autor, data_registro)
SELECT p.id_relato, 'providencia_registrada', 'Providencia registrada', 'admin', a.login, p.data_registro
  FROM providencia p
  JOIN administrador a ON a.id = p.id_administrador;
