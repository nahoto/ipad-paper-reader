const $=s=>document.querySelector(s), view=$("article"), menu=$("select");
const request=r=>new Promise((ok,no)=>{
  r.onsuccess=()=>ok(r.result);
  r.onerror=()=>no(r.error);
});
const open=indexedDB.open("paper-reader",1);
open.onupgradeneeded=()=>open.result.createObjectStore("books");
const database=request(open);
async function store(mode="readonly"){
  return (await database).transaction("books",mode).objectStore("books");
}
function error(){ $("b").textContent="読み込めません。ファイルと端末の空き容量を確認してください。"; }
async function show(id){
  const book=await request((await store()).get(id));
  const lines=new Map(book.lines.map(row=>[row[0],row]));
  menu.value=id;
  localStorage.book=id;
  $("b").textContent="英文をタップしてください";
  $("h2").textContent=$("p").textContent="";
  view.replaceChildren();
  const images=[];
  for(const page of book.pages){
    const sheet=document.createElement("section"),img=new Image();
    img.src=page.image;
    images.push(img.decode());
    sheet.append(img);
    view.append(sheet);
    sheet.onclick=e=>{
      const r=sheet.getBoundingClientRect();
      const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
      const hit=page.boxes.find(([,l,t,w,h])=>x>=l&&x<=l+w&&y>=t&&y<=t+h);
      if(!hit)return;
      const [key,en,ja]=lines.get(hit[0]);
      document.querySelectorAll("mark").forEach(m=>m.remove());
      book.pages.forEach((p,i)=>{
        for(const [k,l,t,w,h] of p.boxes)if(k===key){
          const m=document.createElement("mark");
          m.style.cssText="left:"+100*l+"%;top:"+100*t+"%;width:"+100*w+"%;height:"+100*h+"%";
          view.children[i].append(m);
        }
      });
      $("b").textContent="和訳";
      $("h2").textContent=ja;
      $("p").textContent=en;
      $("aside").scrollTop=0;
    };
  }
  const pos=Number(localStorage["pos"+id]||0);
  view.onscroll=null;
  await Promise.all(images);
  view.scrollTop=pos*view.scrollHeight;
  view.onscroll=()=>{localStorage["pos"+id]=view.scrollTop/view.scrollHeight};
}
async function library(preferred){
  const keys=await request((await store()).getAllKeys());
  if(!keys.length)return;
  menu.replaceChildren();
  for(const key of keys){
    const book=await request((await store()).get(key));
    menu.add(new Option(key+"　"+book.title,key));
  }
  await show(keys.includes(preferred)?preferred:keys[0]);
}
menu.onchange=()=>show(menu.value).catch(error);
$("input").onchange=async e=>{
  const file=e.target.files[0];
  if(!file)return;
  try{
    const b=JSON.parse(await file.text());
    if(b.version!==1||!/^\d{2}$/.test(b.id)||typeof b.id!=="string"||!b.title||!b.pages.length||!b.lines.length)throw Error();
    const ids=new Set(b.lines.map(([id,en,ja])=>{
      if(!id||!en||!ja)throw Error();
      return id;
    }));
    for(const page of b.pages){
      if(!page.image.startsWith("data:image/png;base64,")||!Array.isArray(page.boxes))throw Error();
      for(const [id,...rect] of page.boxes)if(!ids.has(id)||rect.length!==4||!rect.every(Number.isFinite))throw Error();
      const img=new Image();
      img.src=page.image;
      await img.decode();
    }
    const s=await store("readwrite");
    await new Promise((ok,no)=>{
      s.transaction.oncomplete=ok;
      s.transaction.onabort=no;
      s.put(b,b.id);
    });
    await library(b.id);
  }catch{error()}finally{e.target.value=""}
};
library(localStorage.book).catch(error);
(async()=>{
  try{
    await navigator.serviceWorker.register("./sw.js");
    await navigator.serviceWorker.ready;
    $("small").textContent="オフライン対応";
  }catch{$("small").textContent="オフライン未設定"}
})();
