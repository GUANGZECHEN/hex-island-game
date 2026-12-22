import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {buildSync} from 'esbuild'
const read=name=>readFileSync('src/'+name,'utf8')
const script=buildSync({entryPoints:['src/island-client.js'],platform:'browser',bundle:true,format:'iife',write:false,minify:true,legalComments:'inline'}).outputFiles[0].text
const notice=readFileSync('THIRD-PARTY-NOTICES.txt','utf8')
const page=read('island.html').replace('</body>',()=>`<!--\n${notice}\n--></body>`).replace('/*STYLE*/',()=>read('island.css')).replace('/*SCRIPT*/',()=>script)
mkdirSync('public',{recursive:true})
writeFileSync('public/index.html',page)
console.log('已生成 public/index.html')
