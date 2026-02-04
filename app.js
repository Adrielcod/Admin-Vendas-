let clienteAtualId = null;

function abrirModal(id) { document.getElementById(id).style.display = 'flex'; }
function fecharModal(id) { document.getElementById(id).style.display = 'none'; }

// CLIENTES
function salvarCliente() {
    const nome = document.getElementById('nomeCliente').value;
    const endereco = document.getElementById('endCliente').value;
    if (!nome) return alert("Nome é obrigatório!");
    const trans = db.transaction(["clientes"], "readwrite");
    trans.objectStore("clientes").add({ nome, endereco, divida: 0 });
    trans.oncomplete = () => { fecharModal('modalCliente'); carregarClientes(); };
}

function carregarClientes() {
    const lista = document.getElementById('listaClientes');
    const busca = document.getElementById('searchClient').value.toLowerCase();
    lista.innerHTML = '';
    db.transaction("clientes").objectStore("clientes").openCursor().onsuccess = (e) => {
        const cursor = e.target.result;
        if (cursor) {
            const c = cursor.value;
            if (c.nome.toLowerCase().includes(busca)) {
                lista.innerHTML += `
                <div class="client-card" onclick="verDetalhes(${c.id})">
                    <h3>${c.nome}</h3>
                    <p>${c.endereco}</p>
                    ${c.divida > 0 ? `<b style="color:red">Deve: R$ ${c.divida.toFixed(2)}</b>` : '<b style="color:green">Em dia</b>'}
                </div>`;
            }
            cursor.continue();
        }
    };
}

function verDetalhes(id) {
    clienteAtualId = id;
    db.transaction("clientes").objectStore("clientes").get(id).onsuccess = (e) => {
        const c = e.target.result;
        document.getElementById('detalheNome').innerText = c.nome;
        document.getElementById('detalheEnd').innerText = c.endereco || 'Sem endereço';
        document.getElementById('detalheDivida').innerText = `R$ ${c.divida.toFixed(2)}`;
        carregarHistoricoCliente(id);
        abrirModal('modalDetalhes');
    };
}

// VENDAS E PAGAMENTOS
function gerarParcelas() {
    const valor = parseFloat(document.getElementById('vendaValor').value) || 0;
    const select = document.getElementById('vendaParcelas');
    select.innerHTML = '';
    for (let i = 1; i <= 12; i++) {
        select.innerHTML += `<option value="${i}">${i}x de R$ ${(valor/i).toFixed(2)}</option>`;
    }
}

function salvarVenda() {
    const valorBase = parseFloat(document.getElementById('vendaValor').value);
    const juros = parseFloat(document.getElementById('vendaJuros').value) || 0;
    const total = valorBase + (valorBase * (juros/100));
    
    const venda = {
        clienteId: clienteAtualId,
        produto: document.getElementById('vendaProduto').value,
        valor: total,
        pago: 0,
        data: new Date().toLocaleDateString(),
        status: 'Pendente'
    };

    const trans = db.transaction(["vendas", "clientes"], "readwrite");
    trans.objectStore("vendas").add(venda);
    const cStore = trans.objectStore("clientes");
    cStore.get(clienteAtualId).onsuccess = (e) => {
        const c = e.target.result;
        c.divida += total;
        cStore.put(c);
    };
    trans.oncomplete = () => { fecharModal('modalVenda'); verDetalhes(clienteAtualId); atualizarFinanceiro(); };
}

function carregarHistoricoCliente(id) {
    const lista = document.getElementById('historicoCliente');
    lista.innerHTML = '';
    db.transaction("vendas").objectStore("vendas").openCursor().onsuccess = (e) => {
        const cursor = e.target.result;
        if (cursor) {
            const v = cursor.value;
            if (v.clienteId === id) {
                lista.innerHTML += `
                <div class="venda-item ${v.status.toLowerCase()}">
                    <p><b>${v.produto}</b> - ${v.data}</p>
                    <p>Total: R$ ${v.valor.toFixed(2)} | Pago: R$ ${v.pago.toFixed(2)}</p>
                    ${v.status === 'Pendente' ? `<button class="btn-pagar" onclick="registrarPagamento(${v.id}, ${v.valor - v.pago})">Confirmar Pagamento</button>` : '<b>PAGO</b>'}
                </div>`;
            }
            cursor.continue();
        }
    };
}

function registrarPagamento(vendaId, saldo) {
    const valor = parseFloat(prompt(`Valor pago? (Pendente: R$ ${saldo.toFixed(2)})`));
    if (!valor || valor <= 0) return;
    const trans = db.transaction(["vendas", "clientes"], "readwrite");
    const vStore = trans.objectStore("vendas");
    vStore.get(vendaId).onsuccess = (e) => {
        const v = e.target.result;
        v.pago += valor;
        if (v.pago >= v.valor) v.status = 'Pago';
        vStore.put(v);
        const cStore = trans.objectStore("clientes");
        cStore.get(v.clienteId).onsuccess = (ev) => {
            const c = ev.target.result;
            c.divida = Math.max(0, c.divida - valor);
            cStore.put(c);
        };
    };
    trans.oncomplete = () => { verDetalhes(clienteAtualId); atualizarFinanceiro(); };
}

function atualizarFinanceiro() {
    let pendente = 0, recebido = 0;
    db.transaction("vendas").objectStore("vendas").openCursor().onsuccess = (e) => {
        const cursor = e.target.result;
        if (cursor) {
            recebido += cursor.value.pago;
            if (cursor.value.status === 'Pendente') pendente += (cursor.value.valor - cursor.value.pago);
            cursor.continue();
        }
        document.getElementById('totalPendente').innerText = `R$ ${pendente.toFixed(2)}`;
        document.getElementById('totalRecebido').innerText = `R$ ${recebido.toFixed(2)}`;
    };
}

function deletarClienteAtual() {
    if(confirm("Excluir cliente e todo histórico?")) {
        const trans = db.transaction(["clientes"], "readwrite");
        trans.objectStore("clientes").delete(clienteAtualId);
        trans.oncomplete = () => { fecharModal('modalDetalhes'); carregarClientes(); };
    }
}

// CALCULADORA
let calcValue = "";
function calcInput(v) { calcValue += v; document.getElementById('calcDisplay').innerText = calcValue; }
function clearCalc() { calcValue = ""; document.getElementById('calcDisplay').innerText = "0"; }
function resCalc() { try { calcValue = eval(calcValue).toString(); document.getElementById('calcDisplay').innerText = calcValue; } catch { clearCalc(); } }
