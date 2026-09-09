import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js';
import {
  getFirestore,
  collection,
  addDoc,
  onSnapshot,
  doc,
  deleteDoc,
  updateDoc,
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

const firebaseConfig = {
  projectId: 'minhas-finan-7e212',
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// --- ESTADO DOS DADOS ---
let lancamentos = [];
let contasFixas = [];
let valoresSeparados = [];
let categorias = [];
let entradasFuturas = [];
let cartoes = [];

// --- FORMATAÇÕES ---
const formatarMoeda = (valor) => {
  return (valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
};

const formatarDataCabecalho = (dataISO) => {
  if (!dataISO) return '';
  const partes = dataISO.split('-');
  const dataObj = new Date(partes[0], partes[1] - 1, partes[2]);

  const opcoes = {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  };
  let formatada = dataObj.toLocaleDateString('pt-BR', opcoes);
  return formatada.charAt(0).toUpperCase() + formatada.slice(1);
};

// --- NAVEGAÇÃO DE ABAS ---
function trocarAba(abaId, btn) {
  document
    .querySelectorAll('.aba-conteudo')
    .forEach((aba) => aba.classList.remove('active'));
  document
    .querySelectorAll('.tab-btn')
    .forEach((b) => b.classList.remove('active'));

  const abaAlvo = document.getElementById(`aba-${abaId}`);
  if (abaAlvo) abaAlvo.classList.add('active');
  if (btn) btn.classList.add('active');
}

document
  .getElementById('btn-resumo')
  .addEventListener('click', (e) => trocarAba('resumo', e.target));
document
  .getElementById('btn-extrato')
  .addEventListener('click', (e) => trocarAba('extrato', e.target));
document
  .getElementById('btn-novo')
  .addEventListener('click', (e) => trocarAba('novo', e.target));
document
  .getElementById('btn-cartao')
  .addEventListener('click', (e) => trocarAba('cartao', e.target));
document
  .getElementById('btn-fixas')
  .addEventListener('click', (e) => trocarAba('fixas', e.target));
document
  .getElementById('btn-futuros')
  .addEventListener('click', (e) => trocarAba('futuros', e.target));
document
  .getElementById('btn-separados')
  .addEventListener('click', (e) => trocarAba('separados', e.target));
document
  .getElementById('btn-calculadora')
  .addEventListener('click', (e) => trocarAba('calculadora', e.target));

// --- LISTENERS FIRESTORE (TEMPO REAL) ---
onSnapshot(collection(db, 'lancamentos'), (snapshot) => {
  lancamentos = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  atualizarResumo();
  renderizarExtrato();
  renderizarCartoes(); // Atualiza a fatura dos cartões quando entra novo lançamento
});

onSnapshot(collection(db, 'contasFixas'), (snapshot) => {
  contasFixas = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  atualizarResumo();
  renderizarFixas();
});

onSnapshot(collection(db, 'valoresSeparados'), (snapshot) => {
  valoresSeparados = snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));
  atualizarResumo();
  renderizarSeparados();
});

onSnapshot(collection(db, 'categorias'), (snapshot) => {
  categorias = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  renderizarDropdownCategorias();
  renderizarGerenciadorCategorias();
  atualizarResumo();
});

onSnapshot(collection(db, 'entradasFuturas'), (snapshot) => {
  entradasFuturas = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  renderizarFuturos();
  atualizarResumo();
});

onSnapshot(collection(db, 'cartoes'), (snapshot) => {
  cartoes = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  renderizarCartoes();
  atualizarSelectPagamento();
});

// --- RESUMO & QUANTO POSSO GASTAR ---
function atualizarResumo() {
  const entradas = lancamentos
    .filter((l) => l.tipo === 'receita')
    .reduce((acc, l) => acc + (parseFloat(l.valor) || 0), 0);

  // Apenas saídas da Conta Principal afetam o saldo direto em conta
  const saidas = lancamentos
    .filter(
      (l) =>
        l.tipo === 'despesa' &&
        (l.formaPagamento === 'conta' || !l.formaPagamento)
    )
    .reduce((acc, l) => acc + (parseFloat(l.valor) || 0), 0);

  const separado = valoresSeparados.reduce(
    (acc, s) => acc + (parseFloat(s.valor) || 0),
    0
  );
  const fixasPendentes = contasFixas
    .filter((f) => !f.paga)
    .reduce((acc, f) => acc + (parseFloat(f.valor) || 0), 0);
  const totalFuturos = entradasFuturas.reduce(
    (acc, f) => acc + (parseFloat(f.valor) || 0),
    0
  );

  const saldo = entradas - saidas;
  const quantoPossoGastar = saldo + totalFuturos - separado - fixasPendentes;

  const elemQuantoGastar = document.getElementById('quanto-posso-gastar');
  if (elemQuantoGastar)
    elemQuantoGastar.innerText = formatarMoeda(quantoPossoGastar);

  const elemSaldo = document.getElementById('saldo-total');
  if (elemSaldo) elemSaldo.innerText = formatarMoeda(saldo);

  const elemTotalFuturos = document.getElementById('total-futuros-card');
  if (elemTotalFuturos)
    elemTotalFuturos.innerText = formatarMoeda(totalFuturos);

  const elemEntradas = document.getElementById('total-entradas');
  if (elemEntradas) elemEntradas.innerText = formatarMoeda(entradas);

  const elemSaidas = document.getElementById('total-saidas');
  if (elemSaidas) elemSaidas.innerText = formatarMoeda(saidas);

  const elemSeparado = document.getElementById('total-separado');
  if (elemSeparado) elemSeparado.innerText = formatarMoeda(separado);

  renderizarResumoCategorias();
}

function renderizarResumoCategorias() {
  const container = document.getElementById('lista-categorias-resumo');
  if (!container) return;
  container.innerHTML = '';

  const gastosPorCat = {};

  lancamentos
    .filter((l) => l.tipo === 'despesa')
    .forEach((item) => {
      gastosPorCat[item.categoria] =
        (gastosPorCat[item.categoria] || 0) + (parseFloat(item.valor) || 0);
    });

  const chaves = Object.keys(gastosPorCat);
  if (chaves.length === 0) {
    container.innerHTML = '<small>Nenhuma despesa registrada.</small>';
    return;
  }

  chaves.forEach((cat) => {
    const div = document.createElement('div');
    div.className = 'item-lista';
    div.innerHTML = `
      <span><strong>${cat}</strong></span>
      <span class="valor-despesa">${formatarMoeda(gastosPorCat[cat])}</span>
    `;
    container.appendChild(div);
  });
}

// --- CATEGORIAS & FORMAS DE PAGAMENTO ---
function renderizarDropdownCategorias() {
  const select = document.getElementById('categoria-select');
  if (!select) return;
  select.innerHTML = '';

  if (categorias.length === 0) {
    select.innerHTML = `<option value="Geral">Geral</option>`;
    return;
  }

  categorias.forEach((c) => {
    const opt = document.createElement('option');
    opt.value = c.nome;
    opt.innerText = c.nome;
    select.appendChild(opt);
  });
}

function atualizarSelectPagamento() {
  const select = document.getElementById('pagamento-select');
  if (!select) return;

  select.innerHTML = `<option value="conta">Conta Principal / Pix / Dinheiro</option>`;

  cartoes.forEach((cartao) => {
    const opt = document.createElement('option');
    opt.value = cartao.id;
    opt.innerText = `💳 Cartão: ${cartao.nome}`;
    select.appendChild(opt);
  });
}

document
  .getElementById('form-categoria')
  .addEventListener('submit', async (e) => {
    e.preventDefault();
    const nome = document.getElementById('categoria-nome').value.trim();
    if (nome) {
      await addDoc(collection(db, 'categorias'), { nome });
      document.getElementById('form-categoria').reset();
    }
  });

function renderizarGerenciadorCategorias() {
  const container = document.getElementById('lista-categorias-gerenciador');
  if (!container) return;
  container.innerHTML = '';

  categorias.forEach((item) => {
    const div = document.createElement('div');
    div.className = 'item-lista';
    div.innerHTML = `
      <span>${item.nome}</span>
      <button class="btn-excluir">❌</button>
    `;
    div.querySelector('.btn-excluir').onclick = () =>
      deleteDoc(doc(db, 'categorias', item.id));
    container.appendChild(div);
  });
}

// --- EXTRATO ---
function renderizarExtrato() {
  const container = document.getElementById('lista-extrato');
  if (!container) return;
  container.innerHTML = '';

  if (lancamentos.length === 0) {
    container.innerHTML = '<small>Nenhum lançamento registrado.</small>';
    return;
  }

  const ordenados = [...lancamentos].sort((a, b) => {
    const dataA = `${a.data}T${a.hora || '00:00'}`;
    const dataB = `${b.data}T${b.hora || '00:00'}`;
    return new Date(dataB) - new Date(dataA);
  });

  const gruposPorData = {};
  ordenados.forEach((item) => {
    if (!gruposPorData[item.data]) {
      gruposPorData[item.data] = [];
    }
    gruposPorData[item.data].push(item);
  });

  Object.keys(gruposPorData).forEach((dataChave) => {
    const grupoDiv = document.createElement('div');
    grupoDiv.className = 'grupo-data-container';

    const headerDiv = document.createElement('div');
    headerDiv.className = 'grupo-data-header';
    headerDiv.innerText = formatarDataCabecalho(dataChave);
    grupoDiv.appendChild(headerDiv);

    gruposPorData[dataChave].forEach((item) => {
      const div = document.createElement('div');
      div.className = `item-lista ${item.tipo}`;

      const info = document.createElement('div');
      info.className = 'item-info';

      let nomePagamento = 'Conta';
      if (item.formaPagamento && item.formaPagamento !== 'conta') {
        const cartaoEncontrado = cartoes.find(
          (c) => c.id === item.formaPagamento
        );
        nomePagamento = cartaoEncontrado
          ? `💳 ${cartaoEncontrado.nome}`
          : '💳 Cartão';
      }

      const horaTexto = item.hora
        ? ` — <small style="color: #aaa;">${item.hora}</small>`
        : '';
      info.innerHTML = `<strong>${item.desc}</strong> (${item.categoria})<br><small style="color: #2d75e8;">${nomePagamento}</small>${horaTexto}`;

      const acoes = document.createElement('div');
      acoes.className = 'item-acoes';

      const classeValor =
        item.tipo === 'receita' ? 'valor-receita' : 'valor-despesa';
      acoes.innerHTML = `<strong class="${classeValor}">${
        item.tipo === 'receita' ? '+' : '-'
      } ${formatarMoeda(item.valor)}</strong>`;

      const btnEdit = document.createElement('button');
      btnEdit.className = 'btn-editar';
      btnEdit.innerText = '✏️';
      btnEdit.title = 'Editar';
      btnEdit.onclick = () => prepararEdicaoLancamento(item);

      const btnDel = document.createElement('button');
      btnDel.className = 'btn-excluir';
      btnDel.innerText = '❌';
      btnDel.title = 'Excluir';
      btnDel.onclick = () => deleteDoc(doc(db, 'lancamentos', item.id));

      acoes.appendChild(btnEdit);
      acoes.appendChild(btnDel);
      div.appendChild(info);
      div.appendChild(acoes);
      grupoDiv.appendChild(div);
    });

    container.appendChild(grupoDiv);
  });
}

function prepararEdicaoLancamento(item) {
  document.getElementById('edit-lancamento-id').value = item.id;
  document.getElementById('desc').value =
    item.desc === 'Sem descrição' ? '' : item.desc;
  document.getElementById('valor').value = item.valor;
  document.getElementById('tipo').value = item.tipo;
  document.getElementById('categoria-select').value = item.categoria;
  document.getElementById('pagamento-select').value =
    item.formaPagamento || 'conta';
  document.getElementById('data').value = item.data;

  document.getElementById('titulo-form-lancamento').innerText =
    'Editar Lançamento';
  document.getElementById('btn-salvar-lancamento').innerText =
    'Atualizar Lançamento';
  document.getElementById('btn-cancelar-edicao').style.display = 'inline-block';

  trocarAba('novo', document.getElementById('btn-novo'));
}

document
  .getElementById('btn-cancelar-edicao')
  .addEventListener('click', resetarFormLancamento);

function resetarFormLancamento() {
  document.getElementById('edit-lancamento-id').value = '';
  document.getElementById('form-lancamento').reset();
  document.getElementById('titulo-form-lancamento').innerText =
    'Novo Lançamento';
  document.getElementById('btn-salvar-lancamento').innerText =
    'Salvar Lançamento';
  document.getElementById('btn-cancelar-edicao').style.display = 'none';
}

// FORMULÁRIO DE NOVO LANÇAMENTO
document
  .getElementById('form-lancamento')
  .addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('edit-lancamento-id').value;

    const descInput = document.getElementById('desc').value.trim();
    const desc = descInput !== '' ? descInput : 'Sem descrição';

    const valor = parseFloat(document.getElementById('valor').value);
    const tipo = document.getElementById('tipo').value;
    const categoria = document.getElementById('categoria-select').value;
    const formaPagamento = document.getElementById('pagamento-select').value;

    let data = document.getElementById('data').value;
    const agora = new Date();

    if (!data) {
      data = agora.toISOString().split('T')[0];
    }

    const hora = agora.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });

    if (id) {
      await updateDoc(doc(db, 'lancamentos', id), {
        desc,
        valor,
        tipo,
        categoria,
        formaPagamento,
        data,
      });
    } else {
      await addDoc(collection(db, 'lancamentos'), {
        desc,
        valor,
        tipo,
        categoria,
        formaPagamento,
        data,
        hora,
      });
    }

    resetarFormLancamento();
    trocarAba('extrato', document.getElementById('btn-extrato'));
  });

// --- CARTÕES DE CRÉDITO ---
document.getElementById('form-cartao').addEventListener('submit', async (e) => {
  e.preventDefault();
  const nome = document.getElementById('cartao-nome').value.trim();
  const limite = parseFloat(document.getElementById('cartao-limite').value);
  const fechamento = parseInt(
    document.getElementById('cartao-fechamento').value
  );
  const vencimento = parseInt(
    document.getElementById('cartao-vencimento').value
  );

  if (nome && !isNaN(limite)) {
    await addDoc(collection(db, 'cartoes'), {
      nome,
      limite,
      fechamento,
      vencimento,
    });
    document.getElementById('form-cartao').reset();
  }
});

function renderizarCartoes() {
  const container = document.getElementById('lista-cartoes');
  if (!container) return;
  container.innerHTML = '';

  if (cartoes.length === 0) {
    container.innerHTML =
      "<small style='color: #aaa;'>Nenhum cartão cadastrado.</small>";
    return;
  }

  cartoes.forEach((item) => {
    // Somar apenas lançamentos de despesa associados a este cartão específico
    const totalGasto = lancamentos
      .filter((l) => l.formaPagamento === item.id && l.tipo === 'despesa')
      .reduce((acc, l) => acc + (parseFloat(l.valor) || 0), 0);

    const limiteDisponivel = item.limite - totalGasto;

    const div = document.createElement('div');
    div.className = 'item-lista';

    const info = document.createElement('div');
    info.className = 'item-info';
    info.innerHTML = `
      <strong>💳 ${item.nome}</strong><br>
      <small style="color: #aaa;">Fecha dia ${item.fechamento} | Vence dia ${
      item.vencimento
    }</small><br>
      <span class="valor-despesa">Fatura Atual: ${formatarMoeda(
        totalGasto
      )}</span><br>
      <small style="color: #4caf50;">Limite Disponível: ${formatarMoeda(
        limiteDisponivel
      )}</small>
    `;

    const acoes = document.createElement('div');
    acoes.className = 'item-acoes';

    const btnDel = document.createElement('button');
    btnDel.className = 'btn-excluir';
    btnDel.innerText = '❌';
    btnDel.onclick = () => deleteDoc(doc(db, 'cartoes', item.id));

    acoes.appendChild(btnDel);
    div.appendChild(info);
    div.appendChild(acoes);
    container.appendChild(div);
  });
}

// --- ENTRADAS FUTURAS ---
document.getElementById('form-futuro').addEventListener('submit', async (e) => {
  e.preventDefault();
  const desc = document.getElementById('futuro-desc').value;
  const valor = parseFloat(document.getElementById('futuro-valor').value);
  const data = document.getElementById('futuro-data').value;

  await addDoc(collection(db, 'entradasFuturas'), { desc, valor, data });
  document.getElementById('form-futuro').reset();
});

function renderizarFuturos() {
  const container = document.getElementById('lista-futuros');
  if (!container) return;
  container.innerHTML = '';

  const ordenados = [...entradasFuturas].sort(
    (a, b) => new Date(a.data) - new Date(b.data)
  );

  ordenados.forEach((item) => {
    const div = document.createElement('div');
    div.className = 'item-lista receita';

    const info = document.createElement('div');
    info.className = 'item-info';
    info.innerHTML = `<strong>${item.desc}</strong><br><small>Previsto: ${
      item.data
    }</small><br><span class="valor-receita">${formatarMoeda(
      item.valor
    )}</span>`;

    const acoes = document.createElement('div');
    acoes.className = 'item-acoes';

    const btnReceber = document.createElement('button');
    btnReceber.className = 'btn-primary';
    btnReceber.innerText = '✅ Receber';
    btnReceber.onclick = async () => {
      const agora = new Date();
      const hora = agora.toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      });
      await addDoc(collection(db, 'lancamentos'), {
        desc: `[Depósito] ${item.desc}`,
        valor: parseFloat(item.valor),
        tipo: 'receita',
        categoria: 'Receita',
        formaPagamento: 'conta',
        data: item.data,
        hora: hora,
      });
      await deleteDoc(doc(db, 'entradasFuturas', item.id));
    };

    const btnDel = document.createElement('button');
    btnDel.className = 'btn-excluir';
    btnDel.innerText = '❌';
    btnDel.onclick = () => deleteDoc(doc(db, 'entradasFuturas', item.id));

    acoes.appendChild(btnReceber);
    acoes.appendChild(btnDel);
    div.appendChild(info);
    div.appendChild(acoes);
    container.appendChild(div);
  });
}

// --- CONTAS FIXAS ---
document.getElementById('form-fixa').addEventListener('submit', async (e) => {
  e.preventDefault();
  const nome = document.getElementById('fixa-nome').value;
  const valor = parseFloat(document.getElementById('fixa-valor').value);
  const vencimento = parseInt(document.getElementById('fixa-vencimento').value);

  await addDoc(collection(db, 'contasFixas'), {
    nome,
    valor,
    vencimento,
    paga: false,
  });
  document.getElementById('form-fixa').reset();
});

function renderizarFixas() {
  const container = document.getElementById('lista-fixas');
  if (!container) return;
  container.innerHTML = '';

  const totalGeral = contasFixas.reduce(
    (acc, f) => acc + (parseFloat(f.valor) || 0),
    0
  );
  const pendentesArr = contasFixas.filter((f) => !f.paga);
  const totalPendente = pendentesArr.reduce(
    (acc, f) => acc + (parseFloat(f.valor) || 0),
    0
  );
  const pagasArr = contasFixas.filter((f) => f.paga);
  const totalPago = pagasArr.reduce(
    (acc, f) => acc + (parseFloat(f.valor) || 0),
    0
  );

  const qtdTotal = contasFixas.length;
  const qtdPendentes = pendentesArr.length;
  const qtdPagas = pagasArr.length;

  const elemValor = document.getElementById('total-fixas-valor');
  const elemQtd = document.getElementById('total-fixas-qtd');
  const elemPendente = document.getElementById('total-fixas-pendente');
  const elemQtdPendente = document.getElementById('qtd-fixas-pendente');
  const elemPago = document.getElementById('total-fixas-pago');
  const elemQtdPago = document.getElementById('qtd-fixas-pago');

  if (elemValor) elemValor.innerText = formatarMoeda(totalGeral);
  if (elemQtd)
    elemQtd.innerText = `${qtdTotal} ${qtdTotal === 1 ? 'conta' : 'contas'}`;
  if (elemPendente) elemPendente.innerText = formatarMoeda(totalPendente);
  if (elemQtdPendente)
    elemQtdPendente.innerText = `${qtdPendentes} ${
      qtdPendentes === 1 ? 'pendente' : 'pendentes'
    }`;
  if (elemPago) elemPago.innerText = formatarMoeda(totalPago);
  if (elemQtdPago)
    elemQtdPago.innerText = `${qtdPagas} ${qtdPagas === 1 ? 'pagas' : 'pagas'}`;

  contasFixas
    .sort((a, b) => a.vencimento - b.vencimento)
    .forEach((item) => {
      const div = document.createElement('div');
      div.className = `item-lista ${item.paga ? 'item-pago' : ''}`;

      const info = document.createElement('div');
      info.className = 'item-info';
      info.innerHTML = `<strong>${item.nome}</strong> - Vence dia ${
        item.vencimento
      }<br><span class="valor-despesa">${formatarMoeda(item.valor)}</span>`;

      const acoes = document.createElement('div');
      acoes.className = 'item-acoes';

      const btnPagar = document.createElement('button');
      btnPagar.className = 'btn-primary';
      btnPagar.innerText = item.paga ? 'Desmarcar' : 'Pagar';
      btnPagar.onclick = async () => {
        const novoStatus = !item.paga;
        await updateDoc(doc(db, 'contasFixas', item.id), { paga: novoStatus });

        if (novoStatus) {
          const agora = new Date();
          const hoje = agora.toISOString().split('T')[0];
          const hora = agora.toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
          });

          await addDoc(collection(db, 'lancamentos'), {
            desc: `[Conta Fixa] ${item.nome}`,
            valor: parseFloat(item.valor),
            tipo: 'despesa',
            categoria: 'Contas Fixas',
            formaPagamento: 'conta',
            data: hoje,
            hora: hora,
          });
        }
      };

      const btnDel = document.createElement('button');
      btnDel.className = 'btn-excluir';
      btnDel.innerText = '❌';
      btnDel.onclick = () => deleteDoc(doc(db, 'contasFixas', item.id));

      acoes.appendChild(btnPagar);
      acoes.appendChild(btnDel);
      div.appendChild(info);
      div.appendChild(acoes);
      container.appendChild(div);
    });
}

// --- VALORES SEPARADOS ---
document
  .getElementById('form-separado')
  .addEventListener('submit', async (e) => {
    e.preventDefault();
    const nome = document.getElementById('separado-nome').value;
    const valor = parseFloat(document.getElementById('separado-valor').value);

    await addDoc(collection(db, 'valoresSeparados'), { nome, valor });
    document.getElementById('form-separado').reset();
  });

function renderizarSeparados() {
  const container = document.getElementById('lista-separados');
  if (!container) return;
  container.innerHTML = '';

  valoresSeparados.forEach((item) => {
    const divItem = document.createElement('div');
    divItem.className = 'item-lista';

    const info = document.createElement('div');
    info.className = 'item-info';
    info.innerHTML = `<strong>${
      item.nome
    }</strong><br><span class="valor-alerta">${formatarMoeda(
      item.valor
    )}</span>`;

    const acoes = document.createElement('div');
    acoes.className = 'item-acoes';

    const btnEdit = document.createElement('button');
    btnEdit.className = 'btn-primary';
    btnEdit.innerText = '✏️ Editar';
    btnEdit.onclick = async () => {
      const novoNome = prompt('Novo nome do objetivo:', item.nome);
      const novoValorStr = prompt('Novo valor reservado (R$):', item.valor);

      if (novoNome !== null && novoValorStr !== null) {
        const novoValor = parseFloat(novoValorStr);
        if (!isNaN(novoValor)) {
          await updateDoc(doc(db, 'valoresSeparados', item.id), {
            nome: novoNome,
            valor: novoValor,
          });
        }
      }
    };

    const btnDel = document.createElement('button');
    btnDel.className = 'btn-excluir';
    btnDel.innerText = '❌';
    btnDel.onclick = () => deleteDoc(doc(db, 'valoresSeparados', item.id));

    acoes.appendChild(btnEdit);
    acoes.appendChild(btnDel);
    divItem.appendChild(info);
    divItem.appendChild(acoes);
    container.appendChild(divItem);
  });
}

// --- CALCULADORA ---
let calcExpressao = '';
const display = document.getElementById('calc-display');

document.querySelectorAll('.calc-num').forEach((btn) => {
  btn.addEventListener('click', () => {
    const val = btn.getAttribute('data-val');
    if (display.value === '0' && val !== '.') {
      calcExpressao = val;
    } else {
      calcExpressao += val;
    }
    display.value = calcExpressao;
  });
});

const btnCalcC = document.getElementById('calc-c');
if (btnCalcC) {
  btnCalcC.addEventListener('click', () => {
    calcExpressao = '';
    display.value = '0';
  });
}

const btnCalcBack = document.getElementById('calc-back');
if (btnCalcBack) {
  btnCalcBack.addEventListener('click', () => {
    calcExpressao = calcExpressao.slice(0, -1);
    display.value = calcExpressao || '0';
  });
}

const btnCalcEq = document.getElementById('calc-eq');
if (btnCalcEq) {
  btnCalcEq.addEventListener('click', () => {
    try {
      const res = eval(calcExpressao);
      display.value = res;
      calcExpressao = res.toString();
    } catch {
      display.value = 'Erro';
      calcExpressao = '';
    }
  });
}
