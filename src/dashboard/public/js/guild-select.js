fetch('/api/guilds').then(r=>r.json()).then(d=>{
const m=document.getElementById('managed-guilds');
const o=document.getElementById('other-guilds');
d.managed.forEach(g=>{
let b=document.createElement('button');
b.innerText=g.name;
b.onclick=()=>location='/dashboard/guild/'+g.id;
m.appendChild(b);
});
d.other.forEach(g=>{
let b=document.createElement('button');
b.innerText=g.name;
b.onclick=()=>location='/dashboard/invite/'+g.id;
o.appendChild(b);
});
});