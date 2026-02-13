const express = require('express');
const axios = require('axios');
const db = require('./database');

const app = express();
app.use(express.json());

const CONFIG = {
    INSTANCE_ID: "3EE36516579021C98F1A729E45D16ABA",
    INSTANCE_TOKEN: "1C41D9E6DB1E3772B7A690D7",
    CLIENT_TOKEN: "Fc5acea8045bd435593dcca4707322fe3S",
    GRUPO_ID: "120363423972154350@g.us"
};

async function enviarZapi(target, message) {
    const headers = { 'client-token': CONFIG.CLIENT_TOKEN };
    const url = `https://api.z-api.io/instances/${CONFIG.INSTANCE_ID}/token/${CONFIG.INSTANCE_TOKEN}/send-text`;
    try {
        await axios.post(url, { phone: target, message: message }, { headers });
    } catch (e) {
        console.error(`❌ Erro Z-API:`, e.message);
    }
}

const estados = {};

app.post('/webhook', async (req, res) => {
   console.log(JSON.stringify(req.body) );
    const { phone, text, isGroup, fromMe } = req.body;

    if (isGroup || !phone) return res.sendStatus(200);

    if (fromMe) {
        if (!estados[phone]) {
            estados[phone] = { pausado: true };
        } else {
            estados[phone].pausado = true;
        }
        console.log(`🚫 Bot desativado para ${phone} por interação humana.`);
        return res.sendStatus(200);
    }

    if (estados[phone]?.pausado) {
        return res.sendStatus(200);
    }

    const msgLimpa = typeof text === 'string' ? text : (text?.text || "");
    if (!msgLimpa) return res.sendStatus(200);

    try {
        if (!estados[phone]) {
            const jaExiste = await db.checkCliente(phone);
            estados[phone] = { etapa: 1, repetido: jaExiste, pausado: false };
            await enviarZapi(phone, `Olá, sou *She-Ra* assistente virtual! 😊\n\nQual o seu *nome completo*?`);
            return res.sendStatus(200);
        }

        const estado = estados[phone];

        switch (estado.etapa) {
            case 1:
                estado.nome = msgLimpa;
                estado.etapa = 2;
                await enviarZapi(phone, `Prazer, *${estado.nome}*!\n\nVocê deseja *comprar*, *alugar*, *vender* ou *locar*?`);
                break;
            case 2:
                estado.intencao = msgLimpa;
                estado.etapa = 3;
                await enviarZapi(phone, `Certo! Me dê uma breve descrição do imóvel que busca ou deseja anunciar:`);
                break;
            case 3:
                estado.descricao = msgLimpa;
                const corretor = await db.getProximoCorretor();
                let link = phone.replace(/\D/g, '');
                if (!link.startsWith('55')) link = '55' + link;

                await db.salvarCliente({
                    whatsapp: phone,
                    nome: estado.nome,
                    pedido: `[${estado.intencao}] ${estado.descricao}`,
                    repetido: estado.repetido,
                    responsavel: corretor
                });

                await enviarZapi(phone, `Perfeito! Um de nossos corretores entrará em contato em instantes.`);
                
                const resumo = `🚨 *NOVO LEAD* 🚨\n👤 ${estado.nome}\n💬 ${estado.intencao}\n🔗 wa.me/${link}\n\n✅ *Corretor:* ${corretor}`;
                await enviarZapi(CONFIG.GRUPO_ID, resumo);
                
                delete estados[phone];
                break;
        }
    } catch (err) {
        console.error("Erro Fluxo:", err.message);
    }
    res.sendStatus(200);
});

app.listen(3000, () => console.log(`🐯 SHE-RA ONLINE`));