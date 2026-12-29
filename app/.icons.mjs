import { chromium } from "playwright";
import fs from "node:fs";
const INK="#17221E", CORK="#D4A574", RED="#7B1E2E";
const cork=`<rect x="22" y="10" width="76" height="150" rx="18" fill="${CORK}"/><path d="M34 32h18M68 32h18M34 146h22M70 146h16" stroke="#B98552" stroke-width="5" stroke-linecap="round"/><circle cx="46" cy="70" r="6" fill="${INK}"/><circle cx="76" cy="70" r="6" fill="${INK}"/><path d="M48 84c7 7 17 7 24 0" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M60 116l-20-12v24zM60 116l20-12v24z" fill="${RED}"/><circle cx="60" cy="116" r="6" fill="${RED}"/>`;
const art=(s)=>`<path d="M256 ${256-150*s}a${150*s} ${150*s} 0 0 1 0 ${300*s}" fill="none" stroke="#F6D9D1" stroke-width="${26*s}" stroke-linecap="round"/><path d="M256 ${256+150*s}a${150*s} ${150*s} 0 0 1 0 -${300*s}" fill="none" stroke="#B33A4E" stroke-width="${26*s}" stroke-linecap="round"/><g transform="translate(${256-60*1.25*s} ${256-85*1.25*s}) scale(${1.25*s})">${cork}</g>`;
const svg=(r,s)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${r}" fill="#123C30"/>${art(s)}</svg>`;
const out=process.argv[2];
fs.writeFileSync(out+"/icon.svg", svg(116,1));
const b=await chromium.launch(); const p=await b.newPage();
for (const [f,size,r,s] of [["icon-192.png",192,0,1],["icon-512.png",512,0,1],["icon-maskable-512.png",512,0,.78],["apple-touch-icon.png",180,0,1]]) {
  await p.setViewportSize({width:size,height:size});
  await p.setContent(`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg(r,s)}`);
  await p.screenshot({path:out+"/"+f, omitBackground:false});
}
await b.close();
