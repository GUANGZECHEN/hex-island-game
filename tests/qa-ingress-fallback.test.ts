import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// Run the actual workflow shell against an inert local process, without allocating a tunnel.
test('temporary ingress startup falls back safely on process failure or an invalid endpoint',()=>{
 const workflow=readFileSync('.github/workflows/qa-pages.yml','utf8');
 const startup=workflow.split('      - name: Start temporary public QA ingress\n')[1].split('      - name: Wait for temporary QA ingress propagation\n')[0];
 const shell=startup.split('        run: |\n')[1].replace(/^          /gm,'');
 const dir=mkdtempSync(join(tmpdir(),'qa-ingress-startup-')),bin=join(dir,'bin');mkdirSync(bin);
 try{
  const setsid=join(bin,'setsid');writeFileSync(setsid,'#!/bin/bash\nexec "$@"\n');chmodSync(setsid,0o700);
  const sleep=join(bin,'sleep');writeFileSync(sleep,'#!/bin/bash\nexec /bin/sleep .01\n');chmodSync(sleep,0o700);
  const cloud=join(dir,'cloudflared');writeFileSync(cloud,'#!/bin/bash\ncase "$MODE" in success) echo https://valid-test.trycloudflare.com; exec /bin/sleep 10;; invalid) echo invalid-endpoint; exec /bin/sleep 10;; failure) echo "HTTP status 429"; exit 1;; esac\n');chmodSync(cloud,0o700);
  for(const mode of ['success','failure','invalid']){
   const envFile=join(dir,'environment');writeFileSync(envFile,'');
   const child=spawnSync('bash',['-c',shell],{env:{...process.env,PATH:`${bin}:${process.env.PATH}`,RUNNER_TEMP:dir,GITHUB_ENV:envFile,MODE:mode},encoding:'utf8',timeout:5000});
   try{
    assert.equal(child.status,0,`${mode}: ${child.stderr}`);
    const output=readFileSync(envFile,'utf8');
    if(mode==='success'){
     assert.match(output,/QA_SIGNALING_URL=https:\/\/valid-test\.trycloudflare\.com/);
     assert.doesNotMatch(output,/QA_INGRESS_VALID=false/);
    }else{
     assert.match(output,/QA_INGRESS_VALID=false/);
     assert.doesNotMatch(output,/QA_SIGNALING_URL=/);
     assert.match(child.stdout,/::warning::/);
    }
   }finally{
    try{process.kill(Number(readFileSync(join(dir,'cloudflared-qa.pid'),'utf8')),'SIGTERM');}catch{}
   }
  }
  assert.match(workflow,/name: Wait for temporary QA ingress propagation\n\s+if: steps\.signaling_mode\.outputs\.mode == 'temporary' && env\.QA_INGRESS_VALID != 'false'/);
  assert.match(workflow,/name: Use existing signaling origin for visual QA fallback\n\s+if: env\.QA_INGRESS_VALID == 'false'/);
  for(const step of ['Verify full relay and checkpoint path','Run real Chromium multiplayer, reconnect, rejoin and saved-game E2E'])assert.ok(workflow.includes(`name: ${step}\n        if: env.QA_INGRESS_VALID != 'false'`));
 }finally{rmSync(dir,{recursive:true,force:true});}
});
