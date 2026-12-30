// Gera exemplos/tabela-v3.html com todas as linhas, usando as mesmas regras do app.
import { stripTypeScriptTypes } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const regras = ['calendario', 'tabela', 'busca'].map((n) => stripTypeScriptTypes(readFileSync(`src/regras/${n}.ts`, 'utf8'))
  .replace(/^import .*$/gm, '').replace(/^export (?=function|const)/gm, '')).join('\n');
const html = readFileSync('scripts/tabela.modelo.html', 'utf8')
  .replace('/*PACOTE*/', () => readFileSync('dados/pacote.json', 'utf8').replace(/</g, '\\u003c')).replace('/*REGRAS*/', () => regras);
writeFileSync('exemplos/tabela-v3.html', html);
console.log('exemplos/tabela-v3.html', (html.length / 1024).toFixed(0), 'KB');
