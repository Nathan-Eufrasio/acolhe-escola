// Le e confere os filtros da lista de relatos (painel da escola e da Secretaria)
// Ex.: ?prazo=atrasado&status=novo&gravidade=alta&dataInicio=2026-11-01&dataFim=2026-11-30&ordem=recentes

const Relato = require('../models/Relato');
const { NIVEIS } = require('./gravidade');

// Data no formato AAAA-MM-DD (o mesmo do <input type="date">)
const FORMATO_DATA = /^\d{4}-\d{2}-\d{2}$/;
const FORMATO_CODIGO = /^[A-Z0-9]{6,12}$/;

// Devolve { filtros } se estiver tudo certo, ou { erro } com a mensagem
function lerFiltros(query) {
  const filtros = {};

  // Cada filtro e opcional, mas se vier precisa ser valido
  if (query.idInstituicao) {
    const id = Number(query.idInstituicao);
    if (!Number.isInteger(id) || id <= 0) return { erro: 'Escola invalida.' };
    filtros.idInstituicao = id;
  }
  if (query.status) {
    if (!Relato.STATUS.includes(query.status)) return { erro: 'Status invalido.' };
    filtros.status = query.status;
  }
  if (query.categoria) {
    if (!Relato.CATEGORIAS.includes(query.categoria)) return { erro: 'Categoria invalida.' };
    filtros.categoria = query.categoria;
  }
  if (query.gravidade) {
    if (!NIVEIS.includes(query.gravidade)) return { erro: 'Gravidade invalida.' };
    filtros.gravidade = query.gravidade;
  }
  if (query.dataInicio) {
    if (!FORMATO_DATA.test(query.dataInicio)) return { erro: 'Data inicial invalida.' };
    filtros.dataInicio = query.dataInicio;
  }
  if (query.dataFim) {
    if (!FORMATO_DATA.test(query.dataFim)) return { erro: 'Data final invalida.' };
    filtros.dataFim = query.dataFim;
  }
  if (filtros.dataInicio && filtros.dataFim && filtros.dataInicio > filtros.dataFim) {
    return { erro: 'A data inicial precisa ser antes da data final.' };
  }
  if (query.codigo) {
    const codigo = String(query.codigo).trim().toUpperCase();
    if (!FORMATO_CODIGO.test(codigo)) return { erro: 'Codigo invalido.' };
    filtros.codigo = codigo;
  }
  if (query.prazo) {
    if (query.prazo !== 'atrasado') return { erro: 'Prazo invalido.' };
    filtros.prazo = query.prazo;
  }
  if (query.ordem) {
    if (!['gravidade', 'recentes'].includes(query.ordem)) return { erro: 'Ordem invalida.' };
    filtros.ordem = query.ordem;
  }

  return { filtros };
}

module.exports = { lerFiltros };
