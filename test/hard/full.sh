#!/bin/sh
# as root: a disk with no space left. The program has to say so, keep what was saved and go on when there is space again.
set -e; d=$(mktemp -d); mount -t tmpfs -o size=2m tmpfs "$d"; trap 'umount "$d"; rmdir "$d"' EXIT
node -e '
const {Session}=require("./src/session"),fs=require("fs"),PW="yellow tractor 58 minaret",cost={N:1024,r:8,p:1},out={clip:{read:()=>"",write(){}},idle:()=>0,changed(){},notify(){},loader:()=>({close(){}}),alerts:{}};
(async()=>{const h=process.argv[1]+"/h";fs.mkdirSync(h);const s=new Session(h,{cost,outside:out});await s.gate().create({name:"S",password:PW});const id=s.accounts.need().id;await s.set("lists/tasks/a",{t:"first"});
fs.writeFileSync(process.argv[1]+"/fill",Buffer.alloc(1));const q=fs.openSync(process.argv[1]+"/fill","w");try{for(;;)fs.writeSync(q,Buffer.alloc(4096))}catch{}fs.closeSync(q);
let code="";try{await s.set("lists/notes/b",{t:"b",b:"y".repeat(300000)})}catch(e){code=e.code}if(code!=="ENOSPC")throw Error("no error: "+code);let f="";try{await s.noteActions().filePut(Buffer.alloc(500000,1))}catch(e){f=e.code}if(f!=="ENOSPC")throw Error("file: "+f);
fs.rmSync(process.argv[1]+"/fill");await s.set("lists/tasks/c",{t:"later"});await s.end();const y=new Session(h,{cost,outside:out});await y.gate().signIn(id,PW);const i=y.items();if(i["lists/tasks/a"].t!=="first"||i["lists/tasks/c"].t!=="later"||i["lists/notes/b"].b.length!==300000)throw Error("lost");console.log("full disk: said, nothing lost, went on");})().catch(e=>{console.error(e);process.exit(1)})' "$d"
