// Envia os formulários do site para contato@soucentral.com.br via SMTP (KingHost).
// Variável obrigatória na Vercel: SMTP_PASSWORD (senha da caixa de e-mail).
const nodemailer = require('nodemailer');

const DESTINO = 'contato@soucentral.com.br';
const FALHA = 'Não conseguimos enviar agora. Fale conosco pelo WhatsApp (19) 3834-4525 ou escreva para ' + DESTINO + '.';

// shortcut: sem limite de envios por IP (só honeypot); se houver spam, ativar regra de rate limit no firewall da Vercel.
module.exports = async (req, res) => {
  const reply = (status, success, message) => res.status(status).json({ success, message });
  if (req.method !== 'POST') return reply(405, false, 'Método não permitido');

  let body = {};
  try { body = req.body || {}; } catch { return reply(400, false, 'Dados inválidos'); }
  if (body.b_website) return reply(200, true, 'Mensagem processada com sucesso');

  const campo = (nome, max = 200) => String(body[nome] || '').trim().slice(0, max);
  const linha = (nome) => campo(nome).replace(/[\r\n]+/g, ' ');
  const nome = linha('nome');
  const email = linha('email');
  const telefone = linha('telefone');
  const servico = linha('servico') || 'Proposta Geral';

  if (!nome) return reply(400, false, 'Por favor, informe seu nome completo');
  if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email)) return reply(400, false, 'Por favor, informe um endereço de e-mail válido');
  if (!telefone) return reply(400, false, 'Por favor, informe um telefone de contato');

  if (!process.env.SMTP_PASSWORD) {
    console.error('SMTP_PASSWORD não configurada');
    return reply(503, false, FALHA);
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtpi.kinghost.net',
    port,
    secure: port === 465,
    requireTLS: true,
    auth: { user: process.env.SMTP_USER || DESTINO, pass: process.env.SMTP_PASSWORD },
    connectionTimeout: 8000,
    socketTimeout: 8000
  });

  try {
    await transport.sendMail({
      from: { name: 'Site Central', address: process.env.SMTP_USER || DESTINO },
      to: DESTINO,
      replyTo: { name: nome, address: email },
      subject: `[Novo Contato Site] ${nome} - ${servico}`,
      text: [
        `Nome: ${nome}`,
        `Empresa: ${linha('empresa') || 'Não informado'}`,
        `E-mail: ${email}`,
        `Telefone/WhatsApp: ${telefone}`,
        `Serviço de interesse: ${servico}`,
        `Origem: ${linha('origem')}`,
        `Aceita receber novidades: ${body.novidades === true ? 'Sim' : 'Não'}`,
        '',
        'Mensagem:',
        campo('mensagem', 5000) || 'Nenhuma observação adicional enviada.'
      ].join('\n')
    });
  } catch (err) {
    console.error('Falha no SMTP:', err.code, err.responseCode);
    // code: só o tipo do erro (ex.: EAUTH-535), para diagnosticar sem abrir os logs
    return res.status(502).json({ success: false, message: FALHA, code: `${err.code}-${err.responseCode || ''}` });
  }
  return reply(200, true, 'Sua mensagem foi enviada com sucesso! Nossa equipe entrará em contato em breve.');
};
