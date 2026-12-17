// Classifica a gravidade de um relato pelas respostas do questionario
// Regra de pontos simples, para a equipe entender e conferir

// Peso de cada tipo de intimidacao (Lei 13.185/2015)
const PESO_CATEGORIA = {
  assedio_sexual: 4,
  agressao_fisica: 3,
  ameaca: 3,
  discriminacao: 2,
  cyberbullying: 2,
  apelidos_ou_humilhacao: 1,
  exclusao_do_grupo: 1,
  dano_material: 1,
  outro: 1,
};

// Repeticao e o que caracteriza o bullying: quanto mais vezes, mais grave
const PESO_FREQUENCIA = {
  primeira_vez: 0,
  algumas_vezes: 1,
  frequente: 2,
};

// Valores aceitos (iguais ao ENUM do banco)
const NIVEIS = ['baixa', 'media', 'alta'];

// Devolve 'baixa', 'media' ou 'alta'
function calcularGravidade({ categoria, frequencia, houveFerimento, riscoImediato }) {
  // Ferimento, perigo ou violencia sexual: sempre alta, sem precisar somar
  if (houveFerimento || riscoImediato || categoria === 'assedio_sexual') {
    return 'alta';
  }

  const pontos = (PESO_CATEGORIA[categoria] || 1) + (PESO_FREQUENCIA[frequencia] || 0);

  if (pontos >= 4) return 'alta';
  if (pontos >= 2) return 'media';
  return 'baixa';
}

module.exports = { NIVEIS, calcularGravidade };
