// ./js/projeto.js (versão unificada)
document.addEventListener("DOMContentLoaded", () => {
  const API = "http://127.0.0.1:4000";
  const API_IMC_BASE = "https://bmicalculatorapi.vercel.app/api/bmi";

  const form = document.getElementById("formUsuario");
  const tbody = document.querySelector("#tabelaUsuarios tbody");
  const mediaPesoEl = document.getElementById("mediaPeso");
  const msgEl = document.getElementById("msg");

  const setMsg = (t, ok = false) => {
    if (!msgEl) return;
    msgEl.className = ok ? "ok" : "erro";
    msgEl.textContent = t;
  };

  // Normalizadores/formatadores
  const normNum = (v) => String(v ?? "").replace(",", ".").trim();
  const fmt = (v, casas = 2) => (v == null || v === "" ? "" : Number(v).toFixed(casas));

  // --- API local (backend) ---
  async function carregarLista() {
    const r = await fetch(`${API}/pessoas`);
    if (!r.ok) throw new Error("Falha ao listar");
    return r.json();
  }
  async function carregarMedia() {
    const r = await fetch(`${API}/pessoas/media`);
    if (!r.ok) throw new Error("Falha ao buscar média");
    return r.json();
  }
  async function cadastrar() {
    const payload = {
      nome: nome.value,
      idade: idade.value,
      peso: peso.value,     // "72.5" ok; o backend normaliza
      altura: altura.value, // "1.75" ok
    };

    const r = await fetch(`${API}/pessoas`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await r.json();

    if (!r.ok) {
      setMsg(data.erro || "Erro no cadastro");
      return;
    }

    // Sempre virá "external"
    setMsg("Cadastro realizado! (IMC calculado pela API)", true);
    await atualizarUI();
  }


  // --- IMC público + fallback ---
  function calcImcLocal(pesoKg, alturaM) {
    const p = Number(pesoKg), a = Number(alturaM);
    if (!p || !a || a <= 0) return { bmi: null, category: null };
    const bmi = +(p / (a * a)).toFixed(2);
    const category =
      bmi < 18.5 ? "Baixo peso" :
        bmi < 25 ? "Adequado" :
          bmi < 30 ? "Sobrepeso" : "Obesidade";
    return { bmi, category };
  }

  async function calcularImc(peso, altura) {
    const p = normNum(peso);
    const a = normNum(altura);

    try {
      const r = await fetch(`${API_IMC_BASE}/${encodeURIComponent(p)}/${encodeURIComponent(a)}`);
      if (!r.ok) throw new Error("Falha na API de IMC");
      const j = await r.json();
      if (j && typeof j.bmi !== "undefined" && j.category) {
        return { bmi: Number(j.bmi), category: j.category, fonte: "API" };
      }
      throw new Error("Resposta inesperada da API");
    } catch {
      const { bmi, category } = calcImcLocal(p, a);
      return { bmi, category, fonte: "programa" };
    }
  }

  // --- UI ---
  async function atualizarUI() {
    const lista = await carregarLista();
    tbody.innerHTML = "";
    for (const p of lista) {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${p.nome ?? ""}</td>
        <td>${p.idade ?? ""}</td>
        <td>${fmt(p.peso)}</td>
        <td>${fmt(p.altura)}</td>
        <td>${fmt(p.bmi)}</td>
        <td>${p.bmiCategoria ?? ""}</td>
      `;
      tbody.appendChild(tr);
    }
    const { media_peso } = await carregarMedia();
    mediaPesoEl.textContent = `Média de peso: ${Number(media_peso || 0).toFixed(2)}`;
  }

  // --- Submit único ---
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nome = document.getElementById("nome").value.trim();
    const idade = document.getElementById("idade").value.trim();
    const peso = normNum(document.getElementById("peso").value);
    const altura = normNum(document.getElementById("altura").value);

    // Validações
    if (!nome) return setMsg("Nome é obrigatório.");
    if (!peso || isNaN(Number(peso))) return setMsg("Peso inválido. Ex: 72.5");
    if (altura && isNaN(Number(altura))) return setMsg("Altura inválida. Ex: 1.75");

    try {
      setMsg("Calculando IMC...", true);
      const { bmi, category } = await calcularImc(peso, altura || "0");
      if (bmi == null) throw new Error("Não foi possível calcular IMC.");

      // Envia UMA vez para o backend, já com IMC calculado
      await cadastrar({
        nome,
        idade: idade || null,
        peso: Number(peso),
        altura: altura ? Number(altura) : null,
        bmi: Number(bmi),
        bmiCategoria: category
      });

      setMsg("Cadastro realizado com sucesso!", true);
      form.reset();
      await atualizarUI();
    } catch (err) {
      setMsg(err.message || "Erro ao cadastrar.");
    }
  });

  // Start
  atualizarUI().catch(e => setMsg(e.message || "Falha ao inicializar."));
});
