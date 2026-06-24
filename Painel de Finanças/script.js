// 1. Capturar os elementos do HTML
const inputDescricao = document.getElementById('desc-input');
const inputValor = document.getElementById('value-input');
const inputData = document.getElementById('date-input'); 
const inputCategoria = document.getElementById('category-input');
const botaoEntrada = document.getElementById('income-btn');
const botaoSaida = document.getElementById('expense-btn');
const listaTransacoes = document.getElementById('transaction-list');
const textoSaldo = document.getElementById('total-balance');
const filtroMes = document.getElementById('month-filter');
const textoTotalPendente = document.getElementById('total-bill-pending');

// Elementos das Contas Fixas
const inputBillDesc = document.getElementById('bill-desc');
const inputBillValue = document.getElementById('bill-value');
const btnAddBill = document.getElementById('add-bill-btn');
const listaContasFixas = document.getElementById('fixed-bills-list');

// Elementos do resumo de categorias
const txtTotalTrabalho = document.getElementById('total-trabalho');
const txtTotalCarro = document.getElementById('total-carro');
const txtTotalAlimentacao = document.getElementById('total-alimentacao');
const txtTotalMoradia = document.getElementById('total-moradia');
const txtTotalOutros = document.getElementById('total-outros');

// 2. Definir o filtro de mês e a data padrão para HOJE
const hoje = new Date();
const anoAtual = hoje.getFullYear();
const mesAtual = String(hoje.getMonth() + 1).padStart(2, '0'); 
const diaAtual = String(hoje.getDate()).padStart(2, '0');

if (filtroMes) filtroMes.value = `${anoAtual}-${mesAtual}`;
if (inputData) inputData.value = `${anoAtual}-${mesAtual}-${diaAtual}`;

// 3. Carregar dados do LocalStorage (Movimentações e Contas Fixas)
let transacoesSalvas = JSON.parse(localStorage.getItem('minhasFinancas')) || [];
let contasFixasSalvas = JSON.parse(localStorage.getItem('minhasContasFixas')) || [];

// 4. INICIALIZAR O GRÁFICO (Chart.js)
const ctx = document.getElementById('finance-chart').getContext('2d');
let meuGrafico = new Chart(ctx, {
    type: 'pie',
    data: {
        labels: ['💼 Ganhos', '⛽ Transporte', '🛒 Alimentação', '🏠 Moradia/Contas', '🎲 Outros'],
        datasets: [{
            data: [0, 0, 0, 0, 0],
            backgroundColor: ['#2ece72', '#e74c3c', '#ff9f43', '#3498db', '#9b59b6']
        }]
    },
    options: {
        responsive: true,
        plugins: { legend: { position: 'bottom' } }
    }
});

function atualizarGrafico(trabalho, carro, alimentacao, moradia, outros) {
    meuGrafico.data.datasets[0].data = [trabalho, carro, alimentacao, moradia, outros];
    meuGrafico.update();
}

// 5. Função que atualiza o histórico e os saldos
function atualizarTela() {
    listaTransacoes.innerHTML = "";
    
    let saldoGeral = 0.0;
    let catTrabalho = 0.0;
    let catCarro = 0.0;
    let catAlimentacao = 0.0;
    let catMoradia = 0.0;
    let catOutros = 0.0;

    const mesFiltroSelecionado = filtroMes.value;

    transacoesSalvas.forEach(function(transacao, index) {
        const dataTransacao = transacao.data || `${anoAtual}-${mesAtual}-01`;
        const anoMesTransacao = dataTransacao.substring(0, 7);

        if (anoMesTransacao !== mesFiltroSelecionado) {
            return;
        }

        const cat = transacao.categoria;

        if (cat === "Trabalho" || cat === "Sorteio" || cat === "Lotofácil") {
            catTrabalho += transacao.valor;
        } else if (cat === "Gasolina" || cat === "Uber" || cat === "Ônibus" || cat === "Estacionamento") {
            catCarro += transacao.valor;
        } else if (cat === "Supermercado" || cat === "Alimentação" || cat === "Lanche" || cat === "Delivery" || cat === "Carne") {
            catAlimentacao += transacao.valor;
        } else if (cat === "Contas" || cat === "Gás" || cat === "Moradia" || cat === "Assinatura") {
            catMoradia += transacao.valor;
        } else {
            catOutros += transacao.valor;
        }

        if (transacao.tipo === 'entrada') {
            saldoGeral += transacao.valor;
        } else {
            saldoGeral -= transacao.valor;
        }

        const partesData = dataTransacao.split("-");
        const dataFormatada = `${partesData[2]}/${partesData[1]}`;

        const classeCor = transacao.tipo === 'entrada' ? 'txt-green' : 'txt-red';
        const sinal = transacao.tipo === 'entrada' ? '+' : '-';

        const novaLinha = document.createElement('li');
        novaLinha.innerHTML = `
            <div>
                <strong>${transacao.descricao}</strong> <br>
                <span class="meta-info">${transacao.categoria} • ${dataFormatada}</span>
            </div>
            <div style="display: flex; align-items: center; gap: 10px;">
                <span class="${classeCor}">${sinal} R$ ${transacao.valor.toFixed(2)}</span>
                <button class="delete-btn" onclick="deletarTransacao(${index})">X</button>
            </div>
        `;
        listaTransacoes.appendChild(novaLinha);
    });

    textoSaldo.innerText = `R$ ${saldoGeral.toFixed(2)}`;
    txtTotalTrabalho.innerText = `R$ ${catTrabalho.toFixed(2)}`;
    txtTotalCarro.innerText = `R$ ${catCarro.toFixed(2)}`;
    txtTotalAlimentacao.innerText = `R$ ${catAlimentacao.toFixed(2)}`;
    txtTotalMoradia.innerText = `R$ ${catMoradia.toFixed(2)}`;
    txtTotalOutros.innerText = `R$ ${catOutros.toFixed(2)}`;

    atualizarGrafico(catTrabalho, catCarro, catAlimentacao, catMoradia, catOutros);
}

// 5.1 Renderizar a lista de Contas Fixas Pendentes e somar o total
function atualizarContasFixasTela() {
    listaContasFixas.innerHTML = "";
    
    let somaPendente = 0.0; // Variável para acumular a soma

    contasFixasSalvas.forEach(function(conta, index) {
        somaPendente += conta.valor; // Soma o valor de cada conta da lista

        const itemLista = document.createElement('li');
        itemLista.innerHTML = `
            <div>
                <strong>${conta.descricao}</strong> - <span class="txt-red">R$ ${conta.valor.toFixed(2)}</span>
            </div>
            <div class="bill-actions">
                <button class="pay-btn" onclick="pagarContaFixa(${index})">Pagar ✅</button>
                <button class="remove-bill-btn" onclick="removerContaFixa(${index})">❌</button>
            </div>
        `;
        listaContasFixas.appendChild(itemLista);
    });

    // Atualiza o texto do HTML com o valor total somado
    if (textoTotalPendente) {
        textoTotalPendente.innerText = `R$ ${somaPendente.toFixed(2)}`;
    }
}

// 6. Função para criar uma nova movimentação manual
function salvarTransacao(tipoMovimentacao) {
    const descricao = inputDescricao.value.trim();
    const valor = parseFloat(inputValor.value);
    const categoria = inputCategoria.value;
    const dataSelecionada = inputData.value; 

    if (descricao === "" || isNaN(valor) || valor <= 0 || dataSelecionada === "") {
        alert("Por favor, preencha todos os campos corretamente!");
        return;
    }

    const novaTransacao = {
        descricao: descricao,
        valor: valor,
        categoria: categoria,
        tipo: tipoMovimentacao,
        data: dataSelecionada 
    };

    transacoesSalvas.push(novaTransacao);
    localStorage.setItem('minhasFinancas', JSON.stringify(transacoesSalvas));
    atualizarTela();

    inputDescricao.value = "";
    inputValor.value = "";
    inputDescricao.focus();
}

// 6.1 Adicionar Conta Fixa na lista de lembretes
btnAddBill.addEventListener('click', function() {
    const desc = inputBillDesc.value.trim();
    const val = parseFloat(inputBillValue.value);

    if (desc === "" || isNaN(val) || val <= 0) {
        alert("Preencha o nome e o valor da conta fixa!");
        return;
    }

    contasFixasSalvas.push({ descricao: desc, valor: val });
    localStorage.setItem('minhasContasFixas', JSON.stringify(contasFixasSalvas));
    
    atualizarContasFixasTela();

    inputBillDesc.value = "";
    inputBillValue.value = "";
    inputBillDesc.focus();
});

// 6.2 Ação de clicar no botão "Pagar" da conta fixa
window.pagarContaFixa = function(index) {
    const conta = contasFixasSalvas[index];
    
    // Captura o dia de hoje formatado
    const hojeData = new Date();
    const dataString = `${hojeData.getFullYear()}-${String(hojeData.getMonth() + 1).padStart(2, '0')}-${String(hojeData.getDate()).padStart(2, '0')}`;

    // Lança automaticamente no histórico como uma saída do grupo Contas
    const novaTransacao = {
        descricao: `Fixo: ${conta.descricao}`,
        valor: conta.valor,
        categoria: "Contas",
        tipo: "saida",
        data: dataString
    };

    transacoesSalvas.push(novaTransacao);
    localStorage.setItem('minhasFinancas', JSON.stringify(transacoesSalvas));

    // Opcional: Se quiser que a conta saia da lista ao pagar, descomente a linha abaixo:
    // contasFixasSalvas.splice(index, 1);
    // localStorage.setItem('minhasContasFixas', JSON.stringify(contasFixasSalvas));

    atualizarTela();
    atualizarContasFixasTela();
};

// 6.3 Remover conta fixa da lista sem pagar
window.removerContaFixa = function(index) {
    contasFixasSalvas.splice(index, 1);
    localStorage.setItem('minhasContasFixas', JSON.stringify(contasFixasSalvas));
    atualizarContasFixasTela();
};

// 7. Função para apagar uma transação específica do histórico
window.deletarTransacao = function(index) {
    transacoesSalvas.splice(index, 1);
    localStorage.setItem('minhasFinancas', JSON.stringify(transacoesSalvas));
    atualizarTela();
};

// 8. Configurar os cliques dos botões e filtros
botaoEntrada.addEventListener('click', function() { salvarTransacao('entrada'); });
botaoSaida.addEventListener('click', function() { salvarTransacao('saida'); });
filtroMes.addEventListener('change', atualizarTela);

// 9. Executar automaticamente ao abrir
atualizarTela();
atualizarContasFixasTela();