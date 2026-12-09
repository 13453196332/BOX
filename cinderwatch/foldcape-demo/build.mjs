import {readFile, writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join, dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const here = dirname(fileURLToPath(import.meta.url));
const modules = process.env.FOLDCAPE_NODE_MODULES;
const require = modules ? createRequire(join(resolve(modules), 'foldcape.cjs')) : createRequire(import.meta.url);
const {build} = require('esbuild');
const skill = process.env.PAPERCRAFT_DIR || join(homedir(), '.dsh/skills/papercraft/assets');
const js = (await build({entryPoints:[join(here,'scene.js')],bundle:true,minify:true,write:false,format:'iife',
  alias:{papercraft:skill},nodePaths:modules?[resolve(modules)]:[],legalComments:'inline',target:'es2022'})).outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const [paperLicense,threeLicense] = await Promise.all([
  readFile(join(skill,'..','LICENSE'),'utf8'),
  readFile(join(dirname(require.resolve('three')),'..','LICENSE'),'utf8'),
]);
const notices = `Papercraft\n${paperLicense}\nThree.js\n${threeLicense}`.replaceAll('<!--','').replaceAll('-->','');
const scene = `<!doctype html><!-- ${notices} --><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden}canvas{display:block;width:100%;height:100%}</style><body><script>${js}</script></body></html>`;
if (process.argv[2]==='--scene') {
  await writeFile(resolve(process.argv[3]),scene);
} else {
  const template = await readFile(join(here,'site.template.html'),'utf8');
  const marker = '<!-- CAPE_SCENE_BOOT -->';
  if (template.split(marker).length!==2) throw Error('Expected a single scene mount marker');
  const poster=process.env.FOLDCAPE_POSTER ? `data:image/jpeg;base64,${(await readFile(process.env.FOLDCAPE_POSTER)).toString('base64')}` : 'data:,';
  const sceneLiteral=JSON.stringify(scene).replace(/</g,'\\u003c');
  const output=template.replaceAll('CAPE_POSTER_URL',()=>poster).replace(marker,()=>`<script>document.getElementById('cape-scene').srcdoc=${sceneLiteral};</script>`);
  await writeFile(join(here,'foldcape.html'),output);
  console.log(`Standalone HTML: ${Buffer.byteLength(output)} bytes`);
}
