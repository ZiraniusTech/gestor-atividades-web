// calculator.js - Lógica para a view da Calculadora de Diárias.

import { getAppData } from './data.js';
import { showToast } from './ui.js';
import { printPage } from './api.js';

// Guarda o resultado do último cálculo, usado pelo relatório de impressão.
let ultimoCalculo = null;

// Ordem dos campos para o avanço automático (Partida e Retorno, depois Destino e Cargo).
const ORDEM_CAMPOS = ['departureDate', 'departureTime', 'returnDate', 'returnTime', 'selectDestino', 'selectCargo'];

/**
 * Inicializa os componentes e listeners da Calculadora.
 */
export function initCalculator() {
    populateCalculatorDropdowns();
    configurarAvancoAutomatico();
    document.getElementById('calculateButton').addEventListener('click', calculateAndDisplayDiarias);
    document.getElementById('newCalculationButton').addEventListener('click', resetCalculatorForm);
    document.getElementById('printButton').addEventListener('click', handlePrint);
    document.getElementById('departureDate').focus();
}

// ---------- Formatação ----------

/** Formata um número como moeda brasileira (ex.: R$ 1.100,03). */
function formatarReais(valor) {
    return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Formata data e hora no padrão brasileiro (ex.: 10/12/2026 às 20:22). */
function formatarDataHora(data) {
    const dia = data.toLocaleDateString('pt-BR');
    const hora = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return `${dia} às ${hora}`;
}

/** Converte horas em texto (ex.: 217,63 h -> "9 dias, 1 h e 38 min"). */
function formatarDuracao(totalHoras) {
    const totalMinutos = Math.round(totalHoras * 60);
    const dias = Math.floor(totalMinutos / 1440);
    const horas = Math.floor((totalMinutos % 1440) / 60);
    const minutos = totalMinutos % 60;
    const partes = [];
    if (dias) partes.push(`${dias} ${dias === 1 ? 'dia' : 'dias'}`);
    partes.push(`${horas} h e ${minutos} min`);
    return partes.join(', ');
}

/** Protege textos vindos das configurações antes de colocá-los no HTML. */
function escaparHtml(texto) {
    const div = document.createElement('div');
    div.textContent = texto;
    return div.innerHTML;
}

// ---------- Avanço automático entre os campos ----------

/** Coloca o cursor no próximo campo da lista. */
function focarProximo(idAtual) {
    const indice = ORDEM_CAMPOS.indexOf(idAtual);
    const proximo = document.getElementById(ORDEM_CAMPOS[indice + 1]);
    if (proximo) proximo.focus();
}

/**
 * Faz o cursor pular sozinho para o próximo campo:
 * - Data: quando o ano tiver 4 dígitos (ex.: 10122026).
 * - Hora: quando forem digitados 4 números (ex.: 0830).
 * - Enter em qualquer campo também avança; no último (Cargo), calcula.
 */
function configurarAvancoAutomatico() {
    ORDEM_CAMPOS.forEach(id => {
        const campo = document.getElementById(id);
        if (!campo) return;
        let digitosDigitados = 0;

        campo.addEventListener('focus', () => { digitosDigitados = 0; });

        campo.addEventListener('keydown', (evento) => {
            if (/^\d$/.test(evento.key)) digitosDigitados++;
            if (evento.key === 'Enter') {
                evento.preventDefault();
                if (id === 'selectCargo') calculateAndDisplayDiarias();
                else focarProximo(id);
            }
        });

        if (campo.type === 'date') {
            campo.addEventListener('input', () => {
                const ano = Number(campo.value.slice(0, 4));
                if (campo.value && ano >= 1900) focarProximo(id);
            });
        }

        if (campo.type === 'time') {
            // Usa 'keyup' (e não 'input'): em horas como 14:00 o último "0"
            // não muda o valor do campo, então o evento 'input' não dispararia.
            campo.addEventListener('keyup', (evento) => {
                if (/^\d$/.test(evento.key) && campo.value && digitosDigitados >= 4) focarProximo(id);
            });
        }
    });
}

// ---------- Cálculo ----------

function populateCalculatorDropdowns() {
    const { dadosDiarias } = getAppData();
    const selectDestino = document.getElementById('selectDestino');
    const selectCargo = document.getElementById('selectCargo');
    if (!selectDestino || !selectCargo) return;

    selectDestino.innerHTML = '';
    selectCargo.innerHTML = '';

    const destinos = Object.keys(dadosDiarias);
    destinos.forEach(destino => selectDestino.add(new Option(destino, destino)));

    if (destinos.length > 0) {
        Object.keys(dadosDiarias[destinos[0]]).forEach(cargo => selectCargo.add(new Option(cargo, cargo)));
    }
}

function calculateAndDisplayDiarias() {
    const { dadosDiarias, settings } = getAppData();
    const depDateStr = document.getElementById('departureDate').value;
    const depTimeStr = document.getElementById('departureTime').value;
    const retDateStr = document.getElementById('returnDate').value;
    const retTimeStr = document.getElementById('returnTime').value;
    const destino = document.getElementById('selectDestino').value;
    const cargo = document.getElementById('selectCargo').value;

    if (!depDateStr || !depTimeStr || !retDateStr || !retTimeStr || !destino || !cargo) {
        showToast('Por favor, preencha todos os campos.', 'error');
        return;
    }

    const valorDiaria = dadosDiarias[destino]?.[cargo];
    if (typeof valorDiaria === 'undefined') {
        showToast('Valor não encontrado para o Destino/Cargo.', 'error');
        return;
    }

    const partida = new Date(`${depDateStr}T${depTimeStr}`);
    const retorno = new Date(`${retDateStr}T${retTimeStr}`);

    if (isNaN(partida.getTime()) || isNaN(retorno.getTime()) || retorno <= partida) {
        showToast('Datas ou horas inválidas. O retorno deve ser depois da partida.', 'error');
        return;
    }

    // Regra (inalterada): diárias inteiras a cada 24 h; meia diária se o restante
    // atingir o mínimo de horas definido nas Configurações.
    const duracaoHoras = (retorno - partida) / 3600000;
    const minHoras = settings.horasMinimasMeiaDiaria;
    let diariasInteiras = 0, meiasDiarias = 0;

    if (duracaoHoras >= minHoras) {
        diariasInteiras = Math.floor(duracaoHoras / 24);
        if (duracaoHoras % 24 >= minHoras) meiasDiarias = 1;
    }

    // Valores calculados em centavos para evitar erros de arredondamento.
    const centavosDiaria = Math.round(valorDiaria * 100);
    const centavosMeia = Math.round(centavosDiaria / 2);
    const subtotalInteiras = (diariasInteiras * centavosDiaria) / 100;
    const subtotalMeias = (meiasDiarias * centavosMeia) / 100;

    ultimoCalculo = {
        destino, cargo, partida, retorno, duracaoHoras,
        diariasInteiras, meiasDiarias,
        valorDiaria: centavosDiaria / 100,
        valorMeia: centavosMeia / 100,
        subtotalInteiras, subtotalMeias,
        total: subtotalInteiras + subtotalMeias,
    };

    const c = ultimoCalculo;
    document.getElementById('departureInfo').textContent = formatarDataHora(c.partida);
    document.getElementById('returnInfo').textContent = formatarDataHora(c.retorno);
    document.getElementById('totalDuration').textContent = formatarDuracao(c.duracaoHoras);
    document.getElementById('destinoInfo').textContent = c.destino;
    document.getElementById('cargoInfo').textContent = c.cargo;
    document.getElementById('fullDays').textContent = `${c.diariasInteiras} × ${formatarReais(c.valorDiaria)} = ${formatarReais(c.subtotalInteiras)}`;
    document.getElementById('halfDays').textContent = `${c.meiasDiarias} × ${formatarReais(c.valorMeia)} = ${formatarReais(c.subtotalMeias)}`;
    document.getElementById('totalAllowance').textContent = formatarReais(c.total);

    document.getElementById('results').classList.remove('hidden');
}

function resetCalculatorForm() {
    ['departureDate', 'departureTime', 'returnDate', 'returnTime'].forEach(id => {
        document.getElementById(id).value = '';
    });
    document.getElementById('results').classList.add('hidden');
    ultimoCalculo = null;
    document.getElementById('departureDate').focus();
}

// ---------- Relatório ----------

function handlePrint() {
    if (!ultimoCalculo) {
        showToast('Calcule as diárias para poder imprimir.', 'error');
        return;
    }
    const c = ultimoCalculo;

    document.getElementById('print-section').innerHTML = `
        <div class="rel">
            <h1 class="rel-titulo">Relatório de Cálculo de Diárias</h1>

            <h2 class="rel-secao">Dados da viagem</h2>
            <table class="rel-tabela">
                <tbody>
                    <tr><th>Destino</th><td>${escaparHtml(c.destino)}</td></tr>
                    <tr><th>Cargo / Função</th><td>${escaparHtml(c.cargo)}</td></tr>
                    <tr><th>Partida</th><td>${formatarDataHora(c.partida)}</td></tr>
                    <tr><th>Retorno</th><td>${formatarDataHora(c.retorno)}</td></tr>
                    <tr><th>Duração</th><td>${formatarDuracao(c.duracaoHoras)}</td></tr>
                </tbody>
            </table>

            <h2 class="rel-secao">Cálculo</h2>
            <table class="rel-tabela rel-calculo">
                <thead>
                    <tr><th>Descrição</th><th>Quantidade</th><th>Valor unitário</th><th>Subtotal</th></tr>
                </thead>
                <tbody>
                    <tr><td>Diárias inteiras</td><td>${c.diariasInteiras}</td><td>${formatarReais(c.valorDiaria)}</td><td>${formatarReais(c.subtotalInteiras)}</td></tr>
                    <tr><td>Meias diárias</td><td>${c.meiasDiarias}</td><td>${formatarReais(c.valorMeia)}</td><td>${formatarReais(c.subtotalMeias)}</td></tr>
                </tbody>
                <tfoot>
                    <tr><td colspan="3">Valor total</td><td>${formatarReais(c.total)}</td></tr>
                </tfoot>
            </table>

            <p class="rel-rodape">Gerado em ${formatarDataHora(new Date())} · Gestor de Atividades</p>
        </div>
    `;

    printPage();
}
