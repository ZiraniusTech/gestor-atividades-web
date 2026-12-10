// api.js - Funções que substituem o window.electronAPI na versão web.
// Antes, o Electron lia os arquivos do disco; agora o navegador os busca com fetch().

/**
 * Busca o HTML de uma tela da pasta views/ (ex.: 'dashboard' -> views/dashboard.html).
 * @param {string} viewId - Nome da tela.
 * @returns {Promise<string>} O HTML da tela.
 */
export async function getViewHtml(viewId) {
    const resposta = await fetch(`views/${viewId}.html`);
    if (!resposta.ok) throw new Error(`Tela não encontrada: ${viewId}.html`);
    return resposta.text();
}

/**
 * Busca o HTML de um capítulo da NLLC ou da LGPD (ex.: 'nllc/titulo1_secao1_1.html').
 * @param {string} filePath - Caminho relativo à pasta views/.
 * @returns {Promise<string>} O HTML do conteúdo.
 */
export async function getContent(filePath) {
    // Segurança: só aceita caminhos dentro de views/ (sem "..").
    if (!filePath || filePath.includes('..')) throw new Error(`Caminho inválido: ${filePath}`);
    const resposta = await fetch(`views/${filePath}`);
    if (!resposta.ok) throw new Error(`Conteúdo não encontrado: ${filePath}`);
    return resposta.text();
}

/**
 * Abre a janela de impressão do navegador.
 * O conteúdo já deve estar dentro de #print-section; as regras @media print
 * do CSS escondem o resto da página. Para gerar PDF, escolha "Salvar como PDF".
 */
export function printPage() {
    window.print();
}
