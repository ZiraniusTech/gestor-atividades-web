// data.js - Gestão de estado e persistência da versão web (localStorage).
import { getDefaultData } from './defaultData.js';

// Chave usada para guardar os dados no navegador.
const STORAGE_KEY = 'gestorAtividadesDados';

// 'appData' guarda todos os dados da aplicação em memória.
let appData = {};

/**
 * Carrega os dados salvos no navegador e junta com os dados padrão.
 * Faz o mesmo que o readData() do antigo main.js:
 * - o que o usuário salvou (configurações, tabela, compromissos) é mantido;
 * - o conteúdo fixo (NLLC e LGPD) vem sempre do código, sempre atualizado.
 */
async function loadData() {
    const padrao = getDefaultData();
    try {
        const salvo = localStorage.getItem(STORAGE_KEY);
        if (salvo) {
            const dadosUsuario = JSON.parse(salvo);
            appData = { ...padrao, ...dadosUsuario, nllc: padrao.nllc, lgpd: padrao.lgpd };
            console.log('Dados carregados do navegador.');
        } else {
            appData = padrao;
            console.log('Primeiro acesso: usando os dados padrão.');
        }
    } catch (error) {
        console.error('Falha ao ler os dados do navegador, usando os dados padrão:', error);
        appData = padrao;
    }
}

/**
 * Salva os dados no navegador.
 * Assim como o writeData() do main.js, não salva a NLLC e a LGPD (conteúdo fixo).
 */
async function saveData() {
    try {
        const { nllc, lgpd, ...dadosParaSalvar } = appData;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(dadosParaSalvar));
        console.log('Dados salvos no navegador.');
    } catch (error) {
        console.error('Falha ao salvar os dados no navegador:', error);
    }
}

/**
 * Fornece acesso ao objeto de dados da aplicação.
 * @returns {object} O objeto completo com os dados.
 */
function getAppData() {
    return appData;
}

export { loadData, saveData, getAppData };
