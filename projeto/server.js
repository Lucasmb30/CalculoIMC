require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { PrismaClient } = require("@prisma/client");

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 4000;

// CORS
app.use(cors({
  origin: [
    "http://127.0.0.1:5500",
    "http://localhost:5500",
    "http://localhost:3000",
    "http://localhost:4000"
  ],
  credentials: false
}));
app.use(express.json());

/* ---------- Helpers ---------- */
// Normaliza números "1,75" -> 1.75 (string/number -> number)
function toNum(n) {
  if (n === undefined || n === null || n === "") return null;
  return Number(String(n).replace(",", "."));
}

// Categoria IMC padrão OMS
function categoriaIMC(bmi) {
  if (bmi == null) return null;
  if (bmi < 18.5) return "Magreza";
  if (bmi < 25) return "Normal";
  if (bmi < 30) return "Sobrepeso";
  if (bmi < 35) return "Obesidade I";
  if (bmi < 40) return "Obesidade II";
  return "Obesidade III";
}

// Calcula IMC via API pública (math.js)
async function calcularIMCComAPI(peso, altura) {
  // fórmula: peso / (altura^2)
  // IMPORTANTE: usar ponto decimal e URL encode
  const expr = encodeURIComponent(`${peso}/(${altura}^2)`);
  const url = `https://api.mathjs.org/v4/?expr=${expr}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`mathjs falhou: ${r.status}`);
  const text = await r.text();           // ex.: "26.1224489796"
  const val = Number(text);
  if (Number.isNaN(val)) throw new Error("Resposta não numérica da mathjs");
  // arredonda para 1 casa (ajuste como preferir)
  return Math.round(val * 10) / 10;
}

/* ----------------- Rotas locais ----------------- */
app.get("/health", (_req, res) => res.json({ ok: true }));

app.post("/pessoas", async (req, res) => {
  try {
    const nome = String(req.body?.nome || "").trim();
    const idade = toNum(req.body?.idade);
    const peso = toNum(req.body?.peso);
    const altura = toNum(req.body?.altura);

    // ❌ Se o cliente tentar mandar bmi/bmiCategoria, rejeita
    if ("bmi" in req.body || "bmiCategoria" in req.body) {
      return res.status(400).json({ erro: "Não envie IMC do cliente. O cálculo é feito no servidor." });
    }

    if (!nome) return res.status(400).json({ erro: "Nome é obrigatório." });
    if (peso == null || Number.isNaN(peso)) {
      return res.status(400).json({ erro: "Peso é obrigatório e numérico." });
    }
    if (altura == null || Number.isNaN(altura)) {
      return res.status(400).json({ erro: "Altura é obrigatória e numérica (ex.: 1.75)." });
    }

    // ✅ Calcula sempre via API pública
    let bmi;
    try {
      bmi = await calcularIMCComAPI(peso, altura);
    } catch (e) {
      console.error("Falha API IMC:", e.message);
      return res.status(502).json({ erro: "Falha ao calcular IMC na API externa. Tente novamente." });
    }
    const bmiCategoria = categoriaIMC(bmi);

    const novo = await prisma.pessoa.create({
      data: {
        nome,
        idade: idade ?? null,
        peso,
        altura,
        bmi,
        bmiCategoria
      }
    });

    // Indica claramente a origem (só para o momento do POST)
    return res.status(201).json({ ...novo, bmiSource: "external" });
  } catch (err) {
    console.error("Erro POST /pessoas:", err);
    return res.status(500).json({ erro: "Falha ao cadastrar pessoa." });
  }
});


// Listar pessoas
app.get("/pessoas", async (_req, res) => {
  try {
    const lista = await prisma.pessoa.findMany({ orderBy: { id: "desc" } });
    return res.json(lista);
  } catch (err) {
    console.error("Erro GET /pessoas:", err);
    return res.status(500).json({ erro: "Falha ao listar pessoas." });
  }
});

// Média de peso
app.get("/pessoas/media", async (_req, res) => {
  try {
    const agg = await prisma.pessoa.aggregate({ _avg: { peso: true } });
    const media = agg._avg.peso ?? 0;
    return res.json({ media_peso: media });
  } catch (err) {
    console.error("Erro GET /pessoas/media:", err);
    return res.status(500).json({ erro: "Falha ao calcular média." });
  }
});

// Deletar pessoa
app.delete("/pessoas/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    await prisma.pessoa.delete({ where: { id } });
    return res.json({ ok: true });
  } catch (err) {
    console.error("Erro DELETE /pessoas/:id:", err);
    return res.status(500).json({ erro: "Falha ao excluir." });
  }
});

app.listen(PORT, () => {
  console.log(`API ouvindo em http://localhost:${PORT}`);
});
