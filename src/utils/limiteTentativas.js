// Limite de tentativas (contra envio em massa de relatos falsos e contra adivinhar senhas)
//
// Anonimato: nada disso vai para o banco. O contador fica so na memoria do servidor,
// apaga sozinho quando o tempo acaba e nem guarda o IP puro: guarda um "resumo" (hash)
// feito com uma chave sorteada a cada vez que o servidor liga.

const crypto = require('crypto');

// Chave sorteada ao ligar: o mesmo IP gera resumos diferentes depois de reiniciar
const CHAVE_DO_RESUMO = crypto.randomBytes(32);

// IP de quem fez o pedido.
// No ar, o Render fica atras da Cloudflare, que coloca o IP real no cabecalho cf-connecting-ip
// (sem isso, todos os alunos teriam o mesmo IP do servidor intermediario e seriam bloqueados juntos)
function ipDoPedido(req) {
  if (process.env.NODE_ENV === 'production' && req.headers['cf-connecting-ip']) {
    return req.headers['cf-connecting-ip'];
  }
  return req.ip;
}

// Transforma o IP (e o que mais vier, ex.: o e-mail do login) num resumo que nao da para desfazer
function resumo(...partes) {
  return crypto.createHmac('sha256', CHAVE_DO_RESUMO).update(partes.join('|')).digest('hex');
}

// Cria um limite: no maximo "maximo" registros a cada "minutos"
function criarLimite({ maximo, minutos }) {
  const registros = new Map(); // resumo -> { quantidade, expiraEm }
  const duracao = minutos * 60 * 1000;

  // Quantos minutos faltam para liberar (0 = nao esta bloqueado)
  function minutosParaLiberar(chave) {
    const registro = registros.get(chave);
    if (!registro || registro.expiraEm <= Date.now()) return 0;
    if (registro.quantidade < maximo) return 0;
    return Math.ceil((registro.expiraEm - Date.now()) / 60000);
  }

  // Conta mais uma tentativa
  function registrar(chave) {
    const registro = registros.get(chave);
    if (!registro || registro.expiraEm <= Date.now()) {
      registros.set(chave, { quantidade: 1, expiraEm: Date.now() + duracao });
    } else {
      registro.quantidade += 1;
    }
  }

  // Zera (ex.: depois de um login certo)
  function limpar(chave) {
    registros.delete(chave);
  }

  // A cada minuto, apaga o que ja venceu (a memoria nao cresce para sempre)
  setInterval(() => {
    const agora = Date.now();
    registros.forEach((registro, chave) => {
      if (registro.expiraEm <= agora) registros.delete(chave);
    });
  }, 60 * 1000).unref();

  return { minutosParaLiberar, registrar, limpar };
}

// Relatos: ate 10 por hora da mesma rede.
// Nao e 1 ou 2 porque alunos no Wi-Fi da escola saem todos pelo mesmo IP.
const limiteRelatos = criarLimite({ maximo: 10, minutos: 60 });

// Login: 5 senhas erradas para o mesmo e-mail, da mesma rede, bloqueiam por 15 minutos
const limiteLogin = criarLimite({ maximo: 5, minutos: 15 });

module.exports = { ipDoPedido, resumo, limiteRelatos, limiteLogin };
