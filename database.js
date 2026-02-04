const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'chatbot',
    password: '142536',
    port: 5432,
});

const db = {
    checkCliente: async (whatsapp) => {
        const res = await pool.query("SELECT * FROM clientes WHERE whatsapp = $1", [whatsapp]);
        return res.rows.length > 0;
    },
    salvarCliente: async (dados) => {
        const { whatsapp, nome, pedido, repetido, responsavel } = dados;
        await pool.query(
            `INSERT INTO clientes (whatsapp, nome, pedido, repetido, responsavel_nome) 
             VALUES ($1, $2, $3, $4, $5) 
             ON CONFLICT (whatsapp) DO UPDATE SET pedido = $3, repetido = TRUE, responsavel_nome = $5`,
            [whatsapp, nome, pedido, repetido, responsavel]
        );
    },
    getProximoCorretor: async () => {
        const resCorretores = await pool.query("SELECT * FROM corretores WHERE ativo = TRUE ORDER BY id");
        if (resCorretores.rows.length === 0) return "Equipe Alpha";
        const resConfig = await pool.query("SELECT valor FROM sistema_config WHERE chave = 'ultimo_corretor_id'");
        let idx = parseInt(resConfig.rows[0]?.valor || "0");
        if (idx >= resCorretores.rows.length) idx = 0;
        const corretor = resCorretores.rows[idx].nome;
        const proximoIdx = (idx + 1) % resCorretores.rows.length;
        await pool.query("UPDATE sistema_config SET valor = $1 WHERE chave = 'ultimo_corretor_id'", [proximoIdx.toString()]);
        return corretor;
    }
};

module.exports = db;