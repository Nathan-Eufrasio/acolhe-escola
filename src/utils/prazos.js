// Prazos do sistema (um lugar so para mudar)

// A tela do aluno promete avaliar o caso em ate 48 horas.
// Relato que continua "novo" depois disso aparece como atrasado para a escola e a Secretaria.
const HORAS_PARA_RESPOSTA = 48;

// Prazo de guarda (LGPD): 1 ano depois de concluido, o texto do relato e das providencias
// e apagado. Ficam so os numeros (categoria, gravidade, datas) para as estatisticas.
const DIAS_DE_GUARDA = 365;

module.exports = { HORAS_PARA_RESPOSTA, DIAS_DE_GUARDA };
