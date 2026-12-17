// Controller dos relatos (parte do aluno)

const Relato = require('../models/Relato');
const Instituicao = require('../models/Instituicao');
const Historico = require('../models/Historico');
const { calcularGravidade } = require('../utils/gravidade');
const gerarCodigo = require('../utils/gerarCodigo');
const { avisarNovoRelato } = require('../utils/avisos');
const { ipDoPedido, resumo, limiteRelatos } = require('../utils/limiteTentativas');

// Tamanho minimo e maximo da descricao
const MINIMO = 20;
const MAXIMO = 5000;

// Confere as respostas do questionario. Devolve a mensagem de erro ou null
function conferirQuestionario(corpo) {
  if (!Relato.VITIMAS.includes(corpo.vitima)) return 'Diga com quem aconteceu.';
  if (!Relato.CATEGORIAS.includes(corpo.categoria)) return 'Escolha o que aconteceu.';
  if (!Relato.FREQUENCIAS.includes(corpo.frequencia)) return 'Diga quantas vezes aconteceu.';
  if (!Relato.PERIODOS.includes(corpo.periodo)) return 'Diga quando aconteceu.';
  if (!Relato.LOCAIS.includes(corpo.localOcorrencia)) return 'Diga onde aconteceu.';
  if (typeof corpo.houveFerimento !== 'boolean') return 'Responda se alguem se machucou.';
  if (typeof corpo.riscoImediato !== 'boolean') return 'Responda se alguem esta em perigo.';
  return null;
}

// POST /api/relatos - envia um relato e devolve o codigo
async function enviar(req, res) {
  const corpo = req.body || {};

  // Muitos relatos da mesma rede em pouco tempo: segura (protege contra relatos falsos em massa)
  const quemEnvia = resumo(ipDoPedido(req));
  const espera = limiteRelatos.minutosParaLiberar(quemEnvia);
  if (espera) {
    return res.status(429).json({
      erro: `Muitos relatos foram enviados desta rede agora. Tente de novo em ${espera} minuto(s) ` +
        'ou use outra conexão (ex.: os dados móveis do celular).',
    });
  }

  // Validacao no servidor (nao confiar so na tela)
  const erroQuestionario = conferirQuestionario(corpo);
  if (erroQuestionario) {
    return res.status(400).json({ erro: erroQuestionario });
  }

  const texto = typeof corpo.descricao === 'string' ? corpo.descricao.trim() : '';
  if (texto.length < MINIMO) {
    return res.status(400).json({ erro: `Descreva o que aconteceu com pelo menos ${MINIMO} caracteres.` });
  }
  if (texto.length > MAXIMO) {
    return res.status(400).json({ erro: `A descricao pode ter no maximo ${MAXIMO} caracteres.` });
  }

  const id = Number(corpo.idInstituicao);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ erro: 'Escolha a instituicao.' });
  }

  // So os campos conhecidos vao para o banco (nada de dados extras de quem relatou)
  const dados = {
    categoria: corpo.categoria,
    descricao: texto,
    idInstituicao: id,
    vitima: corpo.vitima,
    frequencia: corpo.frequencia,
    periodo: corpo.periodo,
    localOcorrencia: corpo.localOcorrencia,
    houveFerimento: corpo.houveFerimento,
    riscoImediato: corpo.riscoImediato,
  };
  dados.gravidade = calcularGravidade(dados);

  try {
    // Confere se a escola existe
    const instituicao = await Instituicao.buscarPorId(id);
    if (!instituicao) {
      return res.status(400).json({ erro: 'Instituicao nao encontrada.' });
    }

    // Se o codigo sorteado ja existir, tenta de novo (ate 5 vezes)
    for (let tentativa = 1; tentativa <= 5; tentativa++) {
      const codigo = gerarCodigo();
      try {
        const idRelato = await Relato.criar({ ...dados, codigo });
        limiteRelatos.registrar(quemEnvia);

        // Primeiro registro da cadeia de custodia
        await Historico.registrar({
          idRelato,
          acao: 'recebido',
          detalhe: 'Relato registrado pelo canal anonimo',
        });

        // Avisos por e-mail (sem await: o aluno nao espera o e-mail sair)
        avisarNovoRelato(instituicao, dados.categoria, dados.gravidade);

        return res.status(201).json({ codigo });
      } catch (erro) {
        if (erro.code !== 'ER_DUP_ENTRY') throw erro;
      }
    }
    throw new Error('Nao foi possivel gerar um codigo unico.');

  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: 'Nao foi possivel enviar o relato. Tente novamente.' });
  }
}

// GET /api/relatos/:codigo - consulta o andamento pelo codigo
async function consultar(req, res) {
  const codigo = String(req.params.codigo).trim().toUpperCase();

  // So letras e numeros, de 6 a 12 caracteres
  if (!/^[A-Z0-9]{6,12}$/.test(codigo)) {
    return res.status(400).json({ erro: 'Codigo invalido.' });
  }

  try {
    const relato = await Relato.buscarPorCodigo(codigo);
    if (!relato) {
      return res.status(404).json({ erro: 'Nenhum relato encontrado com este codigo.' });
    }
    res.json(relato);
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: 'Erro ao consultar o relato.' });
  }
}

module.exports = { enviar, consultar };
