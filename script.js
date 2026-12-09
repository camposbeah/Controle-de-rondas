const CHAVE_RONDA = "ronda_impressoras";
const CHAVE_CADASTRO = "cadastro_impressoras";

const formCadastro = document.getElementById("form-cadastro");
const listaCadastro = document.getElementById("lista-cadastro");
const formRonda = document.getElementById("form-ronda");
const selectImpressora = document.getElementById("impressora");
const lista = document.getElementById("lista");
const resumo = document.getElementById("resumo");
const btnExportar = document.getElementById("exportar");
const btnLimpar = document.getElementById("limpar");

let impressoras = carregar(CHAVE_CADASTRO);
let registros = carregar(CHAVE_RONDA);
let indiceEditando = null;

function carregar(chave) {
  try {
    return JSON.parse(localStorage.getItem(chave)) || [];
  } catch {
    return [];
  }
}

function salvar(chave, dados) {
  localStorage.setItem(chave, JSON.stringify(dados));
}

function escapar(texto) {
  const div = document.createElement("div");
  div.textContent = texto ?? "";
  return div.innerHTML;
}

function arredondarToner(valor) {
  if (valor === "" || valor === null) return "";
  const numero = Number(valor);
  const arredondado = Math.round(numero / 10) * 10;
  return Math.min(100, Math.max(0, arredondado));
}

function classeStatus(status) {
  return "status-" + status.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/* ---------- CADASTRO ---------- */

function renderizarCadastro() {
  listaCadastro.innerHTML = "";

  if (impressoras.length === 0) {
    listaCadastro.innerHTML = "<li>Nenhuma impressora cadastrada.</li>";
  }

  impressoras.forEach((p) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <span>${escapar(p.nome)} · ${escapar(p.modelo) || "sem modelo"} · IP ${escapar(p.ip) || "-"} · ${escapar(p.setor)}</span>
      <button class="remover" data-id="${p.id}">✕</button>
    `;
    listaCadastro.appendChild(li);
  });

  selectImpressora.innerHTML = '<option value="">Selecione uma impressora</option>';
  impressoras.forEach((p) => {
    const opcao = document.createElement("option");
    opcao.value = p.id;
    opcao.textContent = `${p.nome} (${p.setor})`;
    selectImpressora.appendChild(opcao);
  });
}

formCadastro.addEventListener("submit", (e) => {
  e.preventDefault();

  impressoras.push({
    id: String(Date.now()),
    nome: document.getElementById("cad-nome").value.trim(),
    modelo: document.getElementById("cad-modelo").value.trim(),
    ip: document.getElementById("cad-ip").value.trim(),
    setor: document.getElementById("cad-setor").value.trim(),
    codigo: document.getElementById("cad-codigo").value.trim(),
  });

  salvar(CHAVE_CADASTRO, impressoras);
  renderizarCadastro();
  formCadastro.reset();
});

listaCadastro.addEventListener("click", (e) => {
  if (!e.target.classList.contains("remover")) return;

  if (confirm("Remover esta impressora do cadastro? Os registros de rondas anteriores não serão apagados.")) {
    const id = e.target.dataset.id;
    impressoras = impressoras.filter(p => p.id !== id);
    salvar(CHAVE_CADASTRO, impressoras);
    renderizarCadastro();
  }
});

/* ---------- RONDA ---------- */

function atualizarResumo() {
  const total = registros.length;
  const problemas = registros.filter(r => r.status === "Problema" || r.status === "Offline").length;
  resumo.textContent = `${total} registro(s) nesta ronda, ${problemas} com problema ou offline`;
}

function renderizarRonda() {
  lista.innerHTML = "";

  registros.forEach((r, i) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapar(r.hora)}</td>
      <td>${escapar(r.nome)}</td>
      <td>${escapar(r.setor)}</td>
      <td class="${classeStatus(r.status)}">${escapar(r.status)}</td>
      <td>${r.toner !== "" ? escapar(r.toner) + "%" : "-"}</td>
      <td>${escapar(r.papel)}</td>
      <td>${escapar(r.contador) || "-"}</td>
      <td class="obs">${escapar(r.obs)}</td>
      <td>
        <button class="editar" data-indice="${i}">✎</button>
        <button class="remover" data-indice="${i}">✕</button>
      </td>
    `;
    lista.appendChild(tr);
  });

  atualizarResumo();
}

const botaoSalvarRonda = document.querySelector("#form-ronda button[type='submit']");

formRonda.addEventListener("submit", (e) => {
  e.preventDefault();

  const impressora = impressoras.find(p => p.id === selectImpressora.value);
  if (!impressora) {
    alert("Escolha uma impressora cadastrada.");
    return;
  }

  const dados = {
    impressoraId: impressora.id,
    nome: impressora.nome,
    setor: impressora.setor,
    status: document.getElementById("status").value,
    toner: arredondarToner(document.getElementById("toner").value),
    papel: document.getElementById("papel").value,
    obs: document.getElementById("obs").value.trim(),
  };

  if (indiceEditando !== null) {
    // Mantém a hora original do registro
    registros[indiceEditando] = { ...registros[indiceEditando], ...dados };
    indiceEditando = null;
    botaoSalvarRonda.textContent = "Salvar registro";
  } else {
    dados.hora = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    registros.push(dados);
  }

  salvar(CHAVE_RONDA, registros);
  renderizarRonda();
  formRonda.reset();
  selectImpressora.focus();
});

lista.addEventListener("click", (e) => {
  if (e.target.classList.contains("editar")) {
    const r = registros[Number(e.target.dataset.indice)];
    const impressora = impressoras.find(p => p.id === r.impressoraId)
      || impressoras.find(p => p.nome === r.nome);

    selectImpressora.value = impressora ? impressora.id : "";
    document.getElementById("status").value = r.status;
    document.getElementById("toner").value = r.toner;
    document.getElementById("papel").value = r.papel;
    document.getElementById("contador").value = r.contador;
    document.getElementById("obs").value = r.obs;

    indiceEditando = Number(e.target.dataset.indice);
    botaoSalvarRonda.textContent = "Atualizar registro";
    formRonda.scrollIntoView({ behavior: "smooth" });
    return;
  }
});

btnLimpar.addEventListener("click", () => {
  if (confirm("Apagar todos os registros desta ronda?")) {
    registros = [];
    salvar(CHAVE_RONDA, registros);
    renderizarRonda();
  }
});

btnExportar.addEventListener("click", () => {
  if (registros.length === 0) {
    alert("Nenhum registro para exportar.");
    return;
  }

  const cabecalho = ["Hora", "Impressora", "Setor", "Status", "Toner (%)", "Papel", "Contador", "Observações"];
  const linhas = registros.map(r => [
    r.hora, r.nome, r.setor, r.status, r.toner, r.papel, r.contador, r.obs
  ]);

  const csv = [cabecalho, ...linhas]
    .map(linha => linha.map(campo => `"${String(campo ?? "").replace(/"/g, '""')}"`).join(";"))
    .join("\n");

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ronda_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});
/* ---------- LEITOR DE QR ---------- */

const btnQr = document.getElementById("btn-qr");
const areaLeitor = document.getElementById("leitor");
let leitorQr = null;

async function pararLeitor() {
  if (leitorQr) {
    try {
      await leitorQr.stop();
    } catch {
      // a câmera já estava parada
    }
    leitorQr = null;
  }
  areaLeitor.style.display = "none";
  btnQr.textContent = "📷 Ler QR da impressora";
}

btnQr.addEventListener("click", async () => {
  // Se já estiver lendo, o botão cancela a leitura
  if (leitorQr) {
    await pararLeitor();
    return;
  }

  if (typeof Html5Qrcode === "undefined") {
    alert("Não foi possível carregar o leitor de QR. Verifique a conexão com a internet.");
    return;
  }

  areaLeitor.style.display = "block";
  btnQr.textContent = "Cancelar leitura";
  leitorQr = new Html5Qrcode("leitor");

  try {
    await leitorQr.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: 220 },
      async (texto) => {
        const valor = texto.trim();
        const impressora = impressoras.find(
          p => p.codigo === valor || p.nome === valor || p.ip === valor
        );

        await pararLeitor();

        if (impressora) {
          selectImpressora.value = impressora.id;
        } else {
          alert(`QR lido (${valor}), mas nenhuma impressora cadastrada tem esse código.`);
        }
      },
      () => {} // erros de leitura enquanto a câmera procura o QR: ignorar
    );
  } catch (err) {
    alert("Não foi possível acessar a câmera. Verifique a permissão do navegador e se o site está em HTTPS.");
    await pararLeitor();
  }
});
/* ---------- INÍCIO ---------- */

renderizarCadastro();
renderizarRonda();