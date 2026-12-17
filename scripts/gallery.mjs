import { writeFileSync } from "node:fs"
import { join } from "node:path"
const folder = process.argv[2] ?? "samples"
writeFileSync(
  join(folder, "index.html"),
  `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>focusify · listening room</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
body{margin:0;color:#f9f6ff;background:radial-gradient(ellipse at 0 0,#302647,#12111e 70%);min-height:100vh;font:16px/1.5 system-ui}
main{max-width:780px;margin:auto;padding:56px 24px}h1{letter-spacing:-.05em;font-size:44px;margin:0}p{color:#c1bbd6}section{display:flex;gap:6px;align-items:center;padding:14px 0;border-top:1px solid #ffffff18;flex-wrap:wrap}
b{flex:1;min-width:180px}button{cursor:pointer;border:none;padding:12px;background:#ffffff10;color:#fff;border-radius:10px;width:84px}
button:hover{background:#ffffff23}button.on{background:#d9caff;color:#19152b}audio{display:block;width:100%;margin:15px 0 26px}
span{color:#cbb9ff}
</style></head><body><main><h1>focusify</h1><p>Pick a style and intensity to listen. Switching intensity keeps your place in the same composition. Off removes the added pulse.</p>
<span id="title">Choose a recording</span><audio controls preload="none"></audio><div id="rows"></div>
<script>
const player=document.querySelector("audio")
let previous=""
for(const style of ["Ambient electronic","Deep atmospheric","Cinematic","Minimal electronic","Piano","Lo-fi","Classical","Nature"]){
 const row=document.createElement("section")
 const label=document.createElement("b")
 label.textContent=style
 row.append(label)
 for(const level of ["Off","Low","Medium","High"]){
 const button=document.createElement("button")
 button.textContent=level
 button.setAttribute("aria-label",style+" "+level)
 button.onclick=()=>{
 document.querySelector(".on")?.classList.remove("on")
 button.classList.add("on")
 const t=previous===style&&!player.ended?player.currentTime:0
 player.src=encodeURI(style+" - "+level+".wav")
 player.currentTime=t
 player.play()
 previous=style
 document.getElementById("title").textContent=style+" · "+level
 }
 row.append(button)
 }
 document.getElementById("rows").append(row)
}
</script></main></body></html>`,
)
