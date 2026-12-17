-- Acolhe Escola - atualizacao do banco que JA ESTA NO AR (versao 3)
-- Precisa da versao 2 ja aplicada. Nao apaga nenhum relato.
-- Rode UMA vez, antes de publicar o codigo novo (TiDB: SQL Editor; Docker: phpMyAdmin > SQL).
-- Banco novo (criado do zero com o bd.sql atual) NAO precisa deste arquivo.

USE AcolheEscola;

-- Prazo de guarda (LGPD): datas de conclusao e de apagamento do texto
ALTER TABLE relato ADD COLUMN data_conclusao DATETIME NULL;
ALTER TABLE relato ADD COLUMN data_apagamento DATETIME NULL;

-- Relatos ja concluidos: o prazo comeca a contar agora (nao se sabe quando foram concluidos)
UPDATE relato SET data_conclusao = NOW() WHERE status = 'concluido';

-- Nova acao no historico: texto apagado pelo prazo de guarda
ALTER TABLE historico_relato MODIFY acao
  ENUM('recebido', 'visualizado', 'status_alterado',
       'gravidade_alterada', 'providencia_registrada', 'dados_apagados') NOT NULL;
