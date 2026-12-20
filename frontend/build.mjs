import {build} from 'esbuild';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

await mkdir('dist/assets', {recursive:true});
await build({entryPoints:['src.tsx'],bundle:true,format:'esm',outfile:'dist/assets/app.js',jsx:'automatic',minify:true,define:{'import.meta.env.VITE_API_URL':JSON.stringify(process.env.VITE_API_URL||'')}});
const styles = await readFile('style.css','utf8');
const css = await postcss([tailwindcss({content:['./index.html','./src.tsx']}),autoprefixer]).process(styles,{from:'style.css'});
await writeFile('dist/assets/app.css',css.css);
await writeFile('dist/index.html','<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Flight Desk · Aircraft Inspection</title><link rel="stylesheet" href="/assets/app.css"></head><body><div id="root"></div><script type="module" src="/assets/app.js"></script></body></html>');
console.log('Built dist/index.html');
