const SOURCES = [
  {name:"كووورة",url:"https://feeds.footballco.com/kooora/feed/6p5bsxot7te8yick"},
  {name:"beIN SPORTS",url:"https://news.google.com/rss/search?q=site%3Abeinsports.com%2Far-mena%20(%D9%83%D8%B1%D8%A9%20%D8%A7%D9%84%D9%82%D8%AF%D9%85%20OR%20%D8%A7%D9%84%D8%AF%D9%88%D8%B1%D9%8A%20OR%20%D8%A7%D9%86%D8%AA%D9%82%D8%A7%D9%84%D8%A7%D8%AA%20OR%20%D9%85%D9%86%D8%AA%D8%AE%D8%A8)&hl=ar&gl=EG&ceid=EG:ar"},
  {name:"365Scores",url:"https://news.google.com/rss/search?q=site%3A365scores.com%20(%D9%83%D8%B1%D8%A9%20%D8%A7%D9%84%D9%82%D8%AF%D9%85%20OR%20%D8%A7%D9%84%D8%AF%D9%88%D8%B1%D9%8A%20OR%20%D8%A7%D9%86%D8%AA%D9%82%D8%A7%D9%84%D8%A7%D8%AA%20OR%20%D9%85%D9%86%D8%AA%D8%AE%D8%A8)&hl=ar&gl=EG&ceid=EG:ar"},
  {name:"GOAL",url:"https://news.google.com/rss/search?q=site%3Agoal.com%2Far%20(%D9%83%D8%B1%D8%A9%20%D8%A7%D9%84%D9%82%D8%AF%D9%85%20OR%20%D8%A7%D9%84%D8%AF%D9%88%D8%B1%D9%8A%20OR%20%D8%A7%D9%86%D8%AA%D9%82%D8%A7%D9%84%D8%A7%D8%AA%20OR%20%D9%85%D9%86%D8%AA%D8%AE%D8%A8)&hl=ar&gl=EG&ceid=EG:ar"}
];
const HEADERS={"content-type":"application/json; charset=utf-8","cache-control":"public, max-age=90, s-maxage=120"};
function clean(v){return String(v||"").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1").replace(/<[^>]+>/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)||32)).replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)||32)).replace(/\s+/g," ").trim()}
function tag(block,name){const re=new RegExp("<"+name+"(?:\\s[^>]*)?>([\\s\\S]*?)<\\/"+name+"\\s*>","i");const m=block.match(re);return m?clean(m[1]):""}
function attr(block,name){const re=new RegExp("\\b"+name+"\\s*=\\s*['\"]([^'\"]+)['\"]","i");const m=block.match(re);return m?m[1].replace(/&amp;/g,"&"):""}
function category(t){if(/انتقال|ميركاتو|صفقة|تعاقد|يرحل|ينتقل/i.test(t))return"انتقالات";if(/منتخب|كأس العالم|أمم أفريقيا|أمم أوروبا|تصفيات/i.test(t))return"منتخبات";if(/دوري|بطولة|قمة|كلاسيكو|نهائي/i.test(t))return"الدوريات";return"أندية"}
function parse(xml,source){
 const blocks=[...xml.matchAll(/<item\b[\s\S]*?<\/item>/gi),...xml.matchAll(/<entry\b[\s\S]*?<\/entry>/gi)].map(m=>m[0]);
 return blocks.map(b=>{
  const title=tag(b,"title"),lt=b.match(/<link\b[^>]*>/i),link=tag(b,"link")||(lt?attr(lt[0],"href"):"");
  const desc=tag(b,"description")||tag(b,"summary")||tag(b,"content:encoded")||tag(b,"content");
  const pub=tag(b,"pubDate")||tag(b,"published")||tag(b,"updated")||tag(b,"dc:date");
  const media=b.match(/<(?:media:thumbnail|media:content|enclosure)\b[^>]*>/i),image=media?attr(media[0],"url"):"";
  const src=tag(b,"source")||source.name;
  const publishedAt=pub&&Number.isFinite(Date.parse(pub))?new Date(pub).toISOString():null;
  if(!title||!/^https?:\/\//i.test(link))return null;
  return{title:title.replace(/\s+[-|–]\s+[^-|–]{2,50}$/,"").trim(),url:link,summary:desc.slice(0,320),publishedAt,source:src,image:image||null,category:category(title+" "+desc)};
 }).filter(Boolean);
}
export async function onRequestGet(){
 const results=await Promise.allSettled(SOURCES.map(async s=>{
  const r=await fetch(s.url,{headers:{"user-agent":"KORAX-NEWS/1.0","accept":"application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8"},signal:AbortSignal.timeout(9000)});
  if(!r.ok)throw new Error(s.name+" HTTP "+r.status);
  const xml=await r.text();if(!xml.includes("<rss")&&!xml.includes("<feed")&&!xml.includes("<channel"))throw new Error("Invalid RSS: "+s.name);
  return parse(xml,s);
 }));
 const items=[],seen=new Set();
 for(const x of results)if(x.status==="fulfilled")for(const n of x.value){
  const key=n.title.toLocaleLowerCase("ar").replace(/[^\p{L}\p{N}]+/gu,"").slice(0,100);
  if(!key||seen.has(key))continue;seen.add(key);items.push(n);
 }
 items.sort((a,b)=>(Date.parse(b.publishedAt||"")||0)-(Date.parse(a.publishedAt||"")||0));
 return new Response(JSON.stringify({items:items.slice(0,60),sources:SOURCES.length,failedSources:results.filter(x=>x.status==="rejected").length,updatedAt:new Date().toISOString()}),{headers:HEADERS});
}