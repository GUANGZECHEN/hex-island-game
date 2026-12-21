import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {buildSync} from 'esbuild'
const read=name=>readFileSync('src/'+name,'utf8')
const source=['game.mjs','art.js','map.js','scene.js','client.js'].map(read).join('\n').replace(/^export /gm,'')
const script=buildSync({stdin:{contents:source,resolveDir:process.cwd()},platform:'browser',bundle:true,format:'iife',write:false,minify:true,legalComments:'inline'}).outputFiles[0].text
const notice=readFileSync('THIRD-PARTY-NOTICES.txt','utf8')
const page=read('index.html').replace('</body>',()=>`<!--\n${notice}\n--></body>`).replace('/*STYLE*/',()=>read('game.css')).replace('<!--MAP-->',()=>read('board.svg')).replace('/*SCRIPT*/',()=>script)
mkdirSync('public',{recursive:true})
writeFileSync('public/index.html',page)
console.log('已生成 public/index.html')
