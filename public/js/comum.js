// Funcoes e nomes usados pelas tres telas (index, admin e secretaria)
// Carregado antes do JavaScript de cada tela

// Nomes para mostrar na tela (o banco guarda o valor tecnico)
// Tipos de intimidacao da Lei 13.185/2015
const NOMES_CATEGORIA = {
  apelidos_ou_humilhacao: 'Apelidos ou humilhação',
  agressao_fisica: 'Agressão física',
  ameaca: 'Ameaça ou intimidação',
  cyberbullying: 'Cyberbullying',
  exclusao_do_grupo: 'Exclusão do grupo',
  discriminacao: 'Discriminação',
  assedio_sexual: 'Assédio ou violência sexual',
  dano_material: 'Dano ou furto de objetos',
  outro: 'Outro',
};

// Respostas do questionario
const NOMES_VITIMA = {
  eu: 'A própria pessoa que relatou',
  outra_pessoa: 'Outra pessoa (quem relatou é testemunha)',
};

const NOMES_FREQUENCIA = {
  primeira_vez: 'Primeira vez',
  algumas_vezes: 'Algumas vezes',
  frequente: 'Com frequência (toda semana ou mais)',
};

const NOMES_PERIODO = {
  hoje: 'Hoje',
  esta_semana: 'Nesta semana',
  este_mes: 'Neste mês',
  mais_tempo: 'Há mais de um mês',
};

const NOMES_LOCAL = {
  sala_de_aula: 'Sala de aula',
  intervalo_patio: 'Intervalo / pátio / quadra',
  banheiro: 'Banheiro',
  entrada_saida: 'Entrada ou saída da escola',
  internet: 'Internet / redes sociais',
  transporte: 'Transporte escolar',
  outro: 'Outro lugar',
};

// Gravidade (paineis da escola e da Secretaria)
const NOMES_GRAVIDADE = {
  alta: { texto: 'Alta', classe: 'status-alta' },
  media: { texto: 'Média', classe: 'status-em-analise' },
  baixa: { texto: 'Baixa', classe: 'status-arquivada' },
};

// Acoes do historico (cadeia de custodia)
const NOMES_ACAO = {
  recebido: 'Relato recebido',
  visualizado: 'Relato visualizado',
  status_alterado: 'Status alterado',
  gravidade_alterada: 'Gravidade reclassificada',
  providencia_registrada: 'Providência registrada',
  dados_apagados: 'Texto apagado (prazo de guarda)',
};

// Valores que aparecem no detalhe do historico (ex.: "novo -> em_analise")
const NOMES_VALOR = {
  novo: 'Novo',
  em_analise: 'Em análise',
  concluido: 'Concluído',
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
};

const NOMES_AUTOR = {
  sistema: 'Sistema',
  admin: 'Escola',
  secretaria: 'Secretaria',
};

// Troca caracteres especiais antes de colocar texto no HTML (protege contra XSS)
function escaparHtml(texto) {
  return String(texto)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Mostra a data do banco (UTC) no formato brasileiro
function formatarData(dataIso) {
  return new Date(dataIso).toLocaleDateString('pt-BR');
}

// Mostra a data e a hora no formato brasileiro
function formatarDataHora(dataIso) {
  return new Date(dataIso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

// Procura o nome de um valor; relatos antigos (sem questionario) mostram "Não informado"
function nomeOuNaoInformado(nomes, valor) {
  if (valor === null || valor === undefined) return 'Não informado';
  return nomes[valor] || valor;
}

// true -> "Sim", false -> "Não", null -> "Não informado"
function simOuNao(valor) {
  if (valor === null || valor === undefined) return 'Não informado';
  return valor ? 'Sim' : 'Não';
}

// Etiqueta colorida da gravidade (HTML)
function etiquetaGravidade(gravidade) {
  const info = NOMES_GRAVIDADE[gravidade] || { texto: gravidade, classe: '' };
  return `<span class="status-pill-table ${info.classe}">${escaparHtml(info.texto)}</span>`;
}

// Etiqueta de status; relato "novo" ha mais de 48 horas ganha o aviso de atrasado
function etiquetaStatus(relato, nomesStatus) {
  const status = nomesStatus[relato.status] || { texto: relato.status, classe: '' };
  const atraso = relato.atrasado
    ? ' <span class="status-pill-table status-alta" title="Sem resposta há mais de 48 horas">Atrasado</span>'
    : '';
  return `<span class="status-pill-table ${status.classe}">${escaparHtml(status.texto)}</span>${atraso}`;
}

// Preenche os dados do questionario numa lista <dl> (textContent nao interpreta HTML)
function preencherQuestionario(relato, prefixo) {
  const campos = {
    vitima: nomeOuNaoInformado(NOMES_VITIMA, relato.vitima),
    frequencia: nomeOuNaoInformado(NOMES_FREQUENCIA, relato.frequencia),
    periodo: nomeOuNaoInformado(NOMES_PERIODO, relato.periodo),
    local: nomeOuNaoInformado(NOMES_LOCAL, relato.localOcorrencia),
    ferimento: simOuNao(relato.houveFerimento),
    risco: simOuNao(relato.riscoImediato),
  };
  Object.entries(campos).forEach(([campo, texto]) => {
    document.getElementById(`${prefixo}-${campo}`).textContent = texto;
  });
}

// Monta a linha do tempo do historico (cadeia de custodia)
function montarHistorico(historico) {
  if (!historico.length) {
    return '<li>Nenhum registro no histórico.</li>';
  }
  return historico.map((item) => {
    const acao = NOMES_ACAO[item.acao] || item.acao;
    const quem = item.autor
      ? `${NOMES_AUTOR[item.tipoAutor] || item.tipoAutor}: ${item.autor}`
      : NOMES_AUTOR[item.tipoAutor] || item.tipoAutor;
    // Mudanca de status ou gravidade: mostra "de -> para" com os nomes da tela
    const mudanca = item.acao === 'status_alterado' || item.acao === 'gravidade_alterada';
    const detalhe = mudanca && item.detalhe
      ? ` (${item.detalhe.split(' -> ').map((valor) => NOMES_VALOR[valor] || valor).join(' → ')})`
      : '';
    return `
      <li>
        <strong>${escaparHtml(acao)}</strong>${escaparHtml(detalhe)}<br />
        <small>${formatarDataHora(item.dataRegistro)} · ${escaparHtml(quem)}</small>
      </li>`;
  }).join('');
}

// Coloca as opcoes de um objeto de nomes num <select> de filtro
function adicionarOpcoes(select, nomes) {
  Object.entries(nomes).forEach(([valor, info]) => {
    select.add(new Option(typeof info === 'string' ? info : info.texto, valor));
  });
}

// Monta o "?status=novo&gravidade=alta..." so com os campos preenchidos de um formulario de filtros
function lerFormularioFiltros(form) {
  const filtros = new URLSearchParams();
  new FormData(form).forEach((valor, campo) => {
    const texto = String(valor).trim();
    if (texto) filtros.set(campo, texto);
  });
  return filtros;
}
