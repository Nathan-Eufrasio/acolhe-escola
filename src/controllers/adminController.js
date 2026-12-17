// Controller do painel da escola (administrador)
// A escola sempre vem do token (req.usuario), nunca do pedido

const Relato = require('../models/Relato');
const Providencia = require('../models/Providencia');
const Instituicao = require('../models/Instituicao');
const Historico = require('../models/Historico');
const recorrencia = require('../utils/recorrencia');
const { NIVEIS } = require('../utils/gravidade');
const { lerFiltros } = require('../utils/filtros');

// Tamanho do texto da providencia
const PROVIDENCIA_MINIMO = 5;
const PROVIDENCIA_MAXIMO = 2000;

// Le o id do relato que vem no endereco (null se for invalido)
function lerIdRelato(req) {
  const id = Number(req.params.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// GET /api/admin/resumo - numeros da escola de quem esta logado
async function resumo(req, res) {
  const idInstituicao = req.usuario.idInstituicao;

  try {
    const instituicao = await Instituicao.buscarPorId(idInstituicao);
    const numeros = await Relato.resumoDaInstituicao(idInstituicao, recorrencia.DIAS);

    res.json({
      instituicao: { nome: instituicao.nome, cidade: instituicao.cidade },
      ...numeros,
      situacao: recorrencia.situacao(numeros.recentes),
    });
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: 'Erro ao buscar o resumo da escola.' });
  }
}

// GET /api/admin/relatos - relatos da escola de quem esta logado
// Filtros opcionais: ?status=&categoria=&gravidade=&dataInicio=&dataFim=&codigo=&ordem=
async function listarRelatos(req, res) {
  const { filtros, erro } = lerFiltros(req.query);
  if (erro) {
    return res.status(400).json({ erro });
  }

  try {
    // A escola vem do token: o admin nunca ve relatos de outra escola
    filtros.idInstituicao = req.usuario.idInstituicao;
    const relatos = await Relato.listar(filtros);
    res.json(relatos);
  } catch (erroBanco) {
    console.error(erroBanco);
    res.status(500).json({ erro: 'Erro ao buscar os relatos.' });
  }
}

// GET /api/admin/relatos/:id - abre um relato da escola, com providencias e historico
async function abrirRelato(req, res) {
  const id = lerIdRelato(req);
  if (!id) {
    return res.status(400).json({ erro: 'Relato invalido.' });
  }

  try {
    const existe = await Relato.buscarCompleto(id, req.usuario.idInstituicao);
    if (!existe) {
      return res.status(404).json({ erro: 'Relato nao encontrado.' });
    }

    // Cadeia de custodia: registra quem abriu e busca de novo para ja mostrar
    await Historico.registrarVisualizacao(id, req.usuario);
    const relato = await Relato.buscarCompleto(id, req.usuario.idInstituicao);
    res.json(relato);
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: 'Erro ao abrir o relato.' });
  }
}

// PATCH /api/admin/relatos/:id/status - muda o status do relato
async function alterarStatus(req, res) {
  const id = lerIdRelato(req);
  const { status } = req.body || {};

  if (!id) {
    return res.status(400).json({ erro: 'Relato invalido.' });
  }
  if (!Relato.STATUS.includes(status)) {
    return res.status(400).json({ erro: 'Escolha um status valido.' });
  }

  try {
    const relato = await Relato.buscarCompleto(id, req.usuario.idInstituicao);
    if (!relato) {
      return res.status(404).json({ erro: 'Relato nao encontrado.' });
    }
    if (relato.status === status) {
      return res.json({ id, status });
    }

    await Relato.alterarStatus(id, req.usuario.idInstituicao, status);
    await Historico.registrar({
      idRelato: id,
      acao: 'status_alterado',
      detalhe: `${relato.status} -> ${status}`,
      usuario: req.usuario,
    });
    res.json({ id, status });
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: 'Erro ao alterar o status.' });
  }
}

// PATCH /api/admin/relatos/:id/gravidade - a escola reclassifica a gravidade depois de analisar
async function alterarGravidade(req, res) {
  const id = lerIdRelato(req);
  const { gravidade } = req.body || {};

  if (!id) {
    return res.status(400).json({ erro: 'Relato invalido.' });
  }
  if (!NIVEIS.includes(gravidade)) {
    return res.status(400).json({ erro: 'Escolha uma gravidade valida.' });
  }

  try {
    const relato = await Relato.buscarCompleto(id, req.usuario.idInstituicao);
    if (!relato) {
      return res.status(404).json({ erro: 'Relato nao encontrado.' });
    }
    if (relato.gravidade === gravidade) {
      return res.json({ id, gravidade });
    }

    await Relato.alterarGravidade(id, req.usuario.idInstituicao, gravidade);
    await Historico.registrar({
      idRelato: id,
      acao: 'gravidade_alterada',
      detalhe: `${relato.gravidade} -> ${gravidade}`,
      usuario: req.usuario,
    });
    res.json({ id, gravidade });
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: 'Erro ao alterar a gravidade.' });
  }
}

// POST /api/admin/relatos/:id/providencias - registra o que a escola fez
async function registrarProvidencia(req, res) {
  const id = lerIdRelato(req);
  const { descricao } = req.body || {};
  const texto = typeof descricao === 'string' ? descricao.trim() : '';

  if (!id) {
    return res.status(400).json({ erro: 'Relato invalido.' });
  }
  if (texto.length < PROVIDENCIA_MINIMO || texto.length > PROVIDENCIA_MAXIMO) {
    return res.status(400).json({
      erro: `Descreva a providencia com ${PROVIDENCIA_MINIMO} a ${PROVIDENCIA_MAXIMO} caracteres.`,
    });
  }

  try {
    // O relato e desta escola?
    const relato = await Relato.buscarCompleto(id, req.usuario.idInstituicao);
    if (!relato) {
      return res.status(404).json({ erro: 'Relato nao encontrado.' });
    }

    // Quem registrou vem do token
    const novoId = await Providencia.criar({
      descricao: texto,
      idRelato: id,
      idAdministrador: req.usuario.id,
    });
    await Historico.registrar({
      idRelato: id,
      acao: 'providencia_registrada',
      detalhe: 'Providencia registrada',
      usuario: req.usuario,
    });
    res.status(201).json({ id: novoId, descricao: texto });
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: 'Erro ao registrar a providencia.' });
  }
}

module.exports = {
  resumo,
  listarRelatos,
  abrirRelato,
  alterarStatus,
  alterarGravidade,
  registrarProvidencia,
};
