// === Estado e Config ===
let tarefas = JSON.parse(localStorage.getItem('tarefas-v2')) || [];
let filtroAtual = 'todas';

const ordemPrioridade = { 'urgente': 1, 'importante': 2, 'necessaria': 3, 'pode-esperar': 4 };

// === Elementos DOM ===
const form = document.getElementById('addForm');
const input = document.getElementById('novaTarefa');
const categoriaSelect = document.getElementById('categoriaSelect');
const listaTarefas = document.getElementById('listaTarefas');
const contador = document.getElementById('contador-principal');
const mensagemVazia = document.getElementById('mensagemVazia');
const btnLimpar = document.getElementById('btnLimparConcluidas');
const porcentagemEl = document.getElementById('porcentagem');
const barraPreenchida = document.getElementById('barraPreenchida');
const botoesFiltro = document.querySelectorAll('.filtro');

// === Inicialização ===
renderizarTarefas();

// === Eventos ===
form.addEventListener('submit', e => {
    e.preventDefault();
    const texto = input.value.trim();
    if (texto) {
        adicionarTarefa(texto);
        input.value = '';
        input.focus();
    }
});

listaTarefas.addEventListener('click', e => {
    const item = e.target.closest('.tarefa-item');
    if (!item) return;
    const id = Number(item.dataset.id);

    if (e.target.matches('.btn-excluir')) excluirTarefa(id);
    if (e.target.matches('.btn-toggle-sub')) {
        item.querySelector('.subtasks-container').classList.toggle('mostrando');
        e.target.classList.toggle('rotacionado');
    }
    if (e.target.matches('.tarefa-texto')) iniciarEdicao(item, id);
});

listaTarefas.addEventListener('change', e => {
    const item = e.target.closest('.tarefa-item');
    if (!item) return;
    const id = Number(item.dataset.id);

    if (e.target.matches('.checkbox-principal')) toggleConcluida(id);
    if (e.target.matches('.checkbox-sub')) {
        const subId = Number(e.target.dataset.subid);
        toggleSubtarefa(id, subId);
    }
});

listaTarefas.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('.input-subtarefa')) {
        const tarefaId = Number(e.target.closest('.tarefa-item').dataset.id);
        const texto = e.target.value.trim();
        if (texto) {
            adicionarSubtarefa(tarefaId, texto);
            e.target.value = '';
        }
    }
    if (e.key === 'Enter') finalizarEdicao(e.target.closest('.tarefa-item'));
    if (e.key === 'Escape') cancelarEdicao(e.target.closest('.tarefa-item'));
});

botoesFiltro.forEach(btn => btn.addEventListener('click', () => {
    filtroAtual = btn.dataset.filtro;
    atualizarBotaoAtivo();
    renderizarTarefas();
}));

btnLimpar.addEventListener('click', () => {
    if (confirm('Remover todas as tarefas concluídas?')) {
        tarefas = tarefas.filter(t => !t.concluida);
        salvar();
        renderizarTarefas();
    }
});

// === Funções Principais ===
function adicionarTarefa(texto) {
    tarefas.push({
        id: Date.now(),
        texto,
        concluida: false,
        categoria: categoriaSelect.value,
        subtarefas: []
    });
    salvar();
    renderizarTarefas();
}

function toggleConcluida(id) {
    tarefas = tarefas.map(t => t.id === id ? { ...t, concluida: !t.concluida } : t);
    salvar();
    renderizarTarefas();
}

function excluirTarefa(id) {
    const item = listaTarefas.querySelector(`[data-id="${id}"]`);
    item.classList.add('removendo');
    setTimeout(() => {
        tarefas = tarefas.filter(t => t.id !== id);
        salvar();
        renderizarTarefas();
    }, 500);
}

function adicionarSubtarefa(tarefaId, texto) {
    tarefas = tarefas.map(t => t.id === tarefaId ? {
        ...t,
        subtarefas: [...t.subtarefas, { id: Date.now(), texto, concluida: false }]
    } : t);
    salvar();
    renderizarTarefas();
}

function toggleSubtarefa(tarefaId, subId) {
    tarefas = tarefas.map(t => t.id === tarefaId ? {
        ...t,
        subtarefas: t.subtarefas.map(s => s.id === subId ? { ...s, concluida: !s.concluida } : s)
    } : t);
    salvar();
    renderizarTarefas();
}

function iniciarEdicao(item, id) {
    const span = item.querySelector('.tarefa-texto');
    const textoAtual = span.firstChild.textContent.trim();
    item.classList.add('editando');
    const input = document.createElement('input');
    input.type = 'text';
    input.value = textoAtual;
    input.className = 'edit-input';
    input.style.cssText = 'flex:1; padding:8px; border:2px solid #667eea; border-radius:8px; font-size:1.1rem;';
    span.before(input);
    input.focus();
    input.select();
    input.addEventListener('blur', () => finalizarEdicao(item));
}

function finalizarEdicao(item) {
    if (!item.classList.contains('editando')) return;
    const input = item.querySelector('.edit-input');
    const novoTexto = input.value.trim();
    if (novoTexto) {
        const id = Number(item.dataset.id);
        tarefas = tarefas.map(t => t.id === id ? { ...t, texto: novoTexto } : t);
        salvar();
    }
    item.classList.remove('editando');
    input.remove();
    renderizarTarefas();
}

function cancelarEdicao(item) {
    item.classList.remove('editando');
    item.querySelector('.edit-input')?.remove();
}

// === Renderização ===
function renderizarTarefas() {
    let filtradas = filtrarTarefas();

    // ORDENAÇÃO POR PRIORIDADE SEMPRE!
    filtradas.sort((a, b) => (ordemPrioridade[a.categoria] || 5) - (ordemPrioridade[b.categoria] || 5));

    listaTarefas.innerHTML = '';
    if (filtradas.length === 0) {
        mostrarMensagemVazia(true);
    } else {
        mostrarMensagemVazia(false);
        filtradas.forEach(criarItemTarefa);
    }
    atualizarContador();
    atualizarBotaoAtivo();
    atualizarBotaoLimpar();
}

function criarItemTarefa(tarefa) {
    const li = document.createElement('li');
    li.className = `tarefa-item ${tarefa.concluida ? 'concluida' : ''} ${tarefa.categoria}`;
    li.dataset.id = tarefa.id;

    const totalSub = tarefa.subtarefas.length;
    const concluidasSub = tarefa.subtarefas.filter(s => s.concluida).length;
    const contadorSub = totalSub > 0 ? ` <span class="subtask-counter">(${concluidasSub}/${totalSub})</span>` : '';

    li.innerHTML = `
        <button class="btn-toggle-sub ${totalSub > 0 ? '' : 'hidden'}">▶</button>
        <input type="checkbox" class="checkbox checkbox-principal" ${tarefa.concluida ? 'checked' : ''}>
        <span class="tarefa-texto">${escaparHTML(tarefa.texto)}${contadorSub}</span>
        <button class="btn-excluir" aria-label="Excluir">Excluir</button>

        <div class="subtasks-container">
            ${tarefa.subtarefas.map(sub => `
                <div class="subtask-item ${sub.concluida ? 'concluida' : ''}">
                    <input type="checkbox" class="checkbox-sub" data-subid="${sub.id}" ${sub.concluida ? 'checked' : ''}>
                    <span>${escaparHTML(sub.texto)}</span>
                </div>
            `).join('')}
            <div class="subtask-item adicionar-sub">
                <input type="text" class="input-subtarefa" placeholder="+ Adicionar subtarefa (Enter)">
            </div>
        </div>
    `;
    listaTarefas.appendChild(li);
}

function filtrarTarefas() {
    switch (filtroAtual) {
        case 'pendentes': return tarefas.filter(t => !t.concluida);
        case 'concluidas': return tarefas.filter(t => t.concluida);
        case 'urgente': return tarefas.filter(t => t.categoria === 'urgente');
        case 'importante': return tarefas.filter(t => t.categoria === 'importante');
        case 'necessaria': return tarefas.filter(t => t.categoria === 'necessaria');
        case 'pode-esperar': return tarefas.filter(t => t.categoria === 'pode-esperar');
        default: return tarefas;
    }
}

function atualizarBotaoAtivo() {
    botoesFiltro.forEach(b => {
        const ativo = b.dataset.filtro === filtroAtual;
        b.classList.toggle('ativo', ativo);
        b.setAttribute('aria-selected', ativo);
    });
}

function atualizarBotaoLimpar() {
    btnLimpar.disabled = !tarefas.some(t => t.concluida);
}

function atualizarContador() {
    const total = tarefas.length;
    const concluidas = tarefas.filter(t => t.concluida).length;
    const pendentes = total - concluidas;
    const porcentagem = total === 0 ? 0 : Math.round((concluidas / total) * 100);

    if (total === 0) {
        contador.innerHTML = '<p class="contador-linha"><strong>0</strong> tarefas no total</p>';
    } else {
        const t = total === 1 ? 'tarefa' : 'tarefas';
        const p = pendentes === 1 ? 'pendente' : 'pendentes';
        contador.innerHTML = `<p class="contador-linha"><strong>${total}</strong> ${t} (${pendentes} ${p})</p>`;
    }

    // Contadores por categoria
    const c = {
        urgente: tarefas.filter(t => t.categoria === 'urgente').length,
        importante: tarefas.filter(t => t.categoria === 'importante').length,
        necessaria: tarefas.filter(t => t.categoria === 'necessaria').length,
        'pode-esperar': tarefas.filter(t => t.categoria === 'pode-esperar').length
    };
    document.querySelector('.cat.urgentes strong').textContent = c.urgente;
    document.querySelector('.cat.importantes strong').textContent = c.importante;
    document.querySelector('.cat.necessarias strong').textContent = c.necessaria;
    document.querySelector('.cat.pode-esperar strong').textContent = c['pode-esperar'];

    // Barra de progresso
    porcentagemEl.textContent = porcentagem === 100 && total > 0 ? '100% PARABÉNS!' : `${porcentagem}%`;
    barraPreenchida.style.width = `${porcentagem}%`;
}

function mostrarMensagemVazia(mostrar) {
    mensagemVazia.style.display = mostrar ? 'block' : 'none';
    mensagemVazia.setAttribute('aria-hidden', !mostrar);
}

function salvar() {
    localStorage.setItem('tarefas-v2', JSON.stringify(tarefas));
}

function escaparHTML(texto) {
    const div = document.createElement('div');
    div.textContent = texto;
    return div.innerHTML;
}