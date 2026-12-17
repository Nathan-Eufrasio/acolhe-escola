// Prazo de guarda (LGPD): apaga o texto dos relatos concluidos ha mais de 1 ano
// Ficam os numeros (categoria, gravidade, datas) para as estatisticas e o historico.

const Relato = require('../models/Relato');
const Historico = require('../models/Historico');
const { DIAS_DE_GUARDA } = require('./prazos');

// Roda uma vez quando o servidor liga e depois uma vez por dia
const UM_DIA = 24 * 60 * 60 * 1000;

async function aplicarPrazoDeGuarda() {
  try {
    const vencidos = await Relato.listarVencidosNaGuarda(DIAS_DE_GUARDA);

    for (const idRelato of vencidos) {
      await Relato.apagarTextos(idRelato);
      // Fica registrado na cadeia de custodia que o texto foi apagado e por que
      await Historico.registrar({
        idRelato,
        acao: 'dados_apagados',
        detalhe: `Prazo de guarda de ${DIAS_DE_GUARDA} dias apos a conclusao`,
      });
    }

    if (vencidos.length) {
      console.log(`Prazo de guarda: texto de ${vencidos.length} relato(s) apagado.`);
    }
  } catch (erro) {
    console.error('Falha ao aplicar o prazo de guarda:', erro.message);
  }
}

function iniciarPrazoDeGuarda() {
  aplicarPrazoDeGuarda();
  setInterval(aplicarPrazoDeGuarda, UM_DIA);
}

module.exports = { iniciarPrazoDeGuarda };
