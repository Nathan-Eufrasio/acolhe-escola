// Model do Historico do relato (cadeia de custodia)
// So tem INSERT e SELECT: o historico nunca e editado nem apagado

const db = require('../config/db');

// Uma visualizacao da mesma pessoa so e registrada de novo depois deste tempo
// (evita encher o historico quando a tela e recarregada)
const MINUTOS_ENTRE_VISUALIZACOES = 30;

// Quem fez a acao: o e-mail que esta no token
// (tokens antigos, de antes desta versao, so tem o id)
function nomeDoAutor(usuario) {
  return usuario.login || `${usuario.tipo} #${usuario.id}`;
}

class Historico {

  // Registra uma acao. usuario = req.usuario (ou null quando e o sistema)
  static async registrar({ idRelato, acao, detalhe = null, usuario = null }) {
    const tipoAutor = usuario ? usuario.tipo : 'sistema';
    const autor = usuario ? nomeDoAutor(usuario) : null;

    await db.query(
      `INSERT INTO historico_relato (id_relato, acao, detalhe, tipo_autor, autor)
       VALUES (?, ?, ?, ?, ?)`,
      [idRelato, acao, detalhe, tipoAutor, autor]
    );
  }

  // Registra que alguem abriu o relato (no maximo uma vez a cada 30 minutos por pessoa)
  static async registrarVisualizacao(idRelato, usuario) {
    const [linhas] = await db.query(
      `SELECT id FROM historico_relato
        WHERE id_relato = ? AND acao = 'visualizado'
          AND tipo_autor = ? AND autor = ?
          AND data_registro >= NOW() - INTERVAL ? MINUTE
        LIMIT 1`,
      [idRelato, usuario.tipo, nomeDoAutor(usuario), MINUTOS_ENTRE_VISUALIZACOES]
    );
    if (linhas.length) return;

    await Historico.registrar({ idRelato, acao: 'visualizado', usuario });
  }

  // Lista o historico de um relato, do mais antigo para o mais novo
  static async listarDoRelato(idRelato) {
    const [linhas] = await db.query(
      `SELECT acao, detalhe, tipo_autor AS tipoAutor, autor, data_registro AS dataRegistro
         FROM historico_relato
        WHERE id_relato = ?
        ORDER BY data_registro, id`,
      [idRelato]
    );
    return linhas;
  }
}

module.exports = Historico;
