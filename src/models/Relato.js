// Model do Relato

const db = require('../config/db');
const Historico = require('./Historico');
const { HORAS_PARA_RESPOSTA } = require('../utils/prazos');

// Relato atrasado: continua "novo" depois do prazo de resposta prometido ao aluno
const CONDICAO_ATRASADO =
  `r.status = 'novo' AND r.data_envio < NOW() - INTERVAL ${Number(HORAS_PARA_RESPOSTA)} HOUR`;

// Colunas do relato que as telas da escola e da Secretaria usam
const CAMPOS = `r.id, r.codigo_protocolo AS codigo, r.categoria, r.descricao, r.status,
                r.gravidade, r.data_envio AS dataEnvio,
                r.vitima, r.frequencia, r.periodo, r.local_ocorrencia AS localOcorrencia,
                r.houve_ferimento AS houveFerimento, r.risco_imediato AS riscoImediato,
                r.data_apagamento AS dataApagamento,
                (${CONDICAO_ATRASADO}) AS atrasado`;

// O MySQL devolve BOOLEAN como 0/1: transforma em true/false (null continua null)
function ajustarRelato(linha) {
  const paraBooleano = (valor) => (valor === null ? null : Boolean(valor));
  return {
    ...linha,
    houveFerimento: paraBooleano(linha.houveFerimento),
    riscoImediato: paraBooleano(linha.riscoImediato),
    atrasado: Boolean(linha.atrasado),
  };
}

class Relato {

  // Tipos de intimidacao aceitos (iguais ao ENUM do banco)
  static CATEGORIAS = [
    'apelidos_ou_humilhacao',
    'agressao_fisica',
    'cyberbullying',
    'exclusao_do_grupo',
    'discriminacao',
    'ameaca',
    'assedio_sexual',
    'dano_material',
    'outro',
  ];

  // Status aceitos. Precisam ser iguais aos do ENUM no bd.sql
  static STATUS = ['novo', 'em_analise', 'concluido'];

  // Respostas aceitas no questionario (iguais aos ENUM do banco)
  static VITIMAS = ['eu', 'outra_pessoa'];
  static FREQUENCIAS = ['primeira_vez', 'algumas_vezes', 'frequente'];
  static PERIODOS = ['hoje', 'esta_semana', 'este_mes', 'mais_tempo'];
  static LOCAIS = ['sala_de_aula', 'intervalo_patio', 'banheiro', 'entrada_saida',
    'internet', 'transporte', 'outro'];

  // Grava um relato novo (status e data o banco preenche) e devolve o id
  static async criar(dados) {
    const [resultado] = await db.query(
      `INSERT INTO relato (codigo_protocolo, categoria, descricao, id_instituicao,
                           vitima, frequencia, periodo, local_ocorrencia,
                           houve_ferimento, risco_imediato, gravidade)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [dados.codigo, dados.categoria, dados.descricao, dados.idInstituicao,
        dados.vitima, dados.frequencia, dados.periodo, dados.localOcorrencia,
        dados.houveFerimento, dados.riscoImediato, dados.gravidade]
    );
    return resultado.insertId;
  }

  // Busca o relato pelo codigo (para o aluno: sem a descricao e sem a gravidade)
  static async buscarPorCodigo(codigo) {
    // JOIN para pegar o nome da escola
    const [linhas] = await db.query(
      `SELECT r.id, r.codigo_protocolo, r.categoria, r.status, r.data_envio,
              i.nome AS instituicao
         FROM relato r
         JOIN instituicao i ON i.id = r.id_instituicao
        WHERE r.codigo_protocolo = ?`,
      [codigo]
    );

    const relato = linhas[0];
    if (!relato) return null;

    // Providencias que a escola ja registrou (sem dizer quem registrou)
    const [providencias] = await db.query(
      `SELECT descricao, data_registro AS dataRegistro
         FROM providencia
        WHERE id_relato = ?
        ORDER BY data_registro`,
      [relato.id]
    );

    // Resposta para o aluno (sem o id interno)
    return {
      codigo: relato.codigo_protocolo,
      categoria: relato.categoria,
      status: relato.status,
      dataEnvio: relato.data_envio,
      instituicao: relato.instituicao,
      providencias,
    };
  }

  // Conta os relatos de uma escola (cartoes do painel)
  static async resumoDaInstituicao(idInstituicao, dias) {
    const [linhas] = await db.query(
      `SELECT COUNT(*) AS total,
              COUNT(CASE WHEN data_envio >= NOW() - INTERVAL ? DAY THEN 1 END) AS recentes,
              COUNT(CASE WHEN status = 'novo' THEN 1 END) AS novos,
              COUNT(CASE WHEN status = 'em_analise' THEN 1 END) AS emAnalise,
              COUNT(CASE WHEN gravidade = 'alta' AND status <> 'concluido' THEN 1 END) AS gravesAbertos,
              COUNT(CASE WHEN ${CONDICAO_ATRASADO} THEN 1 END) AS atrasados
         FROM relato r
        WHERE id_instituicao = ?`,
      [dias, idInstituicao]
    );
    return linhas[0];
  }

  // Lista relatos com filtros opcionais.
  // A escola sempre manda o proprio idInstituicao; a Secretaria pode deixar vazio (todas).
  // Os valores ja chegam validados pelo utils/filtros.js e sempre vao pelo "?"
  static async listar(filtros = {}) {
    const condicoes = [];
    const valores = [];

    if (filtros.idInstituicao) {
      condicoes.push('r.id_instituicao = ?');
      valores.push(filtros.idInstituicao);
    }
    if (filtros.status) {
      condicoes.push('r.status = ?');
      valores.push(filtros.status);
    }
    if (filtros.categoria) {
      condicoes.push('r.categoria = ?');
      valores.push(filtros.categoria);
    }
    if (filtros.gravidade) {
      condicoes.push('r.gravidade = ?');
      valores.push(filtros.gravidade);
    }
    if (filtros.dataInicio) {
      condicoes.push('r.data_envio >= ?');
      valores.push(filtros.dataInicio);
    }
    if (filtros.dataFim) {
      // ate o fim do dia escolhido
      condicoes.push('r.data_envio < DATE_ADD(?, INTERVAL 1 DAY)');
      valores.push(filtros.dataFim);
    }
    if (filtros.codigo) {
      condicoes.push('r.codigo_protocolo = ?');
      valores.push(filtros.codigo);
    }
    if (filtros.prazo === 'atrasado') {
      condicoes.push(`(${CONDICAO_ATRASADO})`);
    }
    const where = condicoes.length ? `WHERE ${condicoes.join(' AND ')}` : '';

    // Mais graves primeiro (padrao) ou mais recentes primeiro
    const ordem = filtros.ordem === 'recentes'
      ? 'r.data_envio DESC, r.id DESC'
      : "FIELD(r.gravidade, 'alta', 'media', 'baixa'), r.data_envio DESC, r.id DESC";

    const [linhas] = await db.query(
      `SELECT ${CAMPOS}, i.id AS idInstituicao, i.nome AS instituicao, i.cidade
         FROM relato r
         JOIN instituicao i ON i.id = r.id_instituicao
         ${where}
        ORDER BY ${ordem}`,
      valores
    );
    return linhas.map(ajustarRelato);
  }

  // Busca um relato completo: dados, providencias e historico (null se nao achar).
  // Com idInstituicao, so acha se o relato for daquela escola.
  static async buscarCompleto(id, idInstituicao = null) {
    const condicao = idInstituicao ? 'AND r.id_instituicao = ?' : '';
    const valores = idInstituicao ? [id, idInstituicao] : [id];

    const [linhas] = await db.query(
      `SELECT ${CAMPOS}, i.nome AS instituicao, i.cidade
         FROM relato r
         JOIN instituicao i ON i.id = r.id_instituicao
        WHERE r.id = ? ${condicao}`,
      valores
    );

    const relato = linhas[0];
    if (!relato) return null;

    const providencias = await Relato.listarProvidencias(id);
    const historico = await Historico.listarDoRelato(id);
    return { ...ajustarRelato(relato), providencias, historico };
  }

  // Providencias de um relato, com o e-mail de quem registrou
  static async listarProvidencias(idRelato) {
    const [providencias] = await db.query(
      `SELECT p.id, p.descricao, p.data_registro AS dataRegistro, a.login AS autor
         FROM providencia p
         JOIN administrador a ON a.id = p.id_administrador
        WHERE p.id_relato = ?
        ORDER BY p.data_registro, p.id`,
      [idRelato]
    );
    return providencias;
  }

  // Muda o status, so se o relato for da escola informada.
  // Guarda quando foi concluido (o prazo de guarda conta a partir dai); reaberto, a data sai.
  static async alterarStatus(id, idInstituicao, status) {
    const [resultado] = await db.query(
      `UPDATE relato
          SET status = ?,
              data_conclusao = CASE WHEN ? = 'concluido' THEN NOW() ELSE NULL END
        WHERE id = ? AND id_instituicao = ?`,
      [status, status, id, idInstituicao]
    );
    return resultado.affectedRows > 0;
  }

  // Ids dos relatos concluidos ha mais de "dias" que ainda tem o texto (prazo de guarda)
  static async listarVencidosNaGuarda(dias) {
    const [linhas] = await db.query(
      `SELECT id FROM relato
        WHERE status = 'concluido'
          AND data_apagamento IS NULL
          AND data_conclusao < NOW() - INTERVAL ? DAY`,
      [dias]
    );
    return linhas.map((linha) => linha.id);
  }

  // Apaga o texto do relato e das providencias, mantendo os numeros para estatistica
  static async apagarTextos(id) {
    await db.query(
      `UPDATE relato
          SET descricao = '[Texto apagado: prazo de guarda encerrado]', data_apagamento = NOW()
        WHERE id = ?`,
      [id]
    );
    await db.query(
      "UPDATE providencia SET descricao = '[Texto apagado: prazo de guarda encerrado]' WHERE id_relato = ?",
      [id]
    );
  }

  // Muda a gravidade (reclassificacao feita pela escola)
  static async alterarGravidade(id, idInstituicao, gravidade) {
    const [resultado] = await db.query(
      'UPDATE relato SET gravidade = ? WHERE id = ? AND id_instituicao = ?',
      [gravidade, id, idInstituicao]
    );
    return resultado.affectedRows > 0;
  }
}

module.exports = Relato;
