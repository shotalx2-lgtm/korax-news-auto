const LEAGUES={"eng.1":"الدوري الإنجليزي الممتاز","esp.1":"الدوري الإسباني","ita.1":"الدوري الإيطالي","ger.1":"الدوري الألماني","fra.1":"الدوري الفرنسي","ksa.1":"الدوري السعودي للمحترفين","uefa.champions":"دوري أبطال أوروبا","bra.1":"الدوري البرازيلي","usa.1":"الدوري الأمريكي"};
const AR={"Arsenal":"أرسنال","Liverpool":"ليفربول","Manchester City":"مانشستر سيتي","Manchester United":"مانشستر يونايتد","Chelsea":"تشيلسي","Tottenham Hotspur":"توتنهام","Newcastle United":"نيوكاسل","Real Madrid":"ريال مدريد","Barcelona":"برشلونة","Atletico Madrid":"أتلتيكو مدريد","Atlético Madrid":"أتلتيكو مدريد","Sevilla":"إشبيلية","Juventus":"يوفنتوس","Inter Milan":"إنتر ميلان","Internazionale":"إنتر ميلان","AC Milan":"ميلان","Napoli":"نابولي","Roma":"روما","Bayern Munich":"بايرن ميونخ","Borussia Dortmund":"بوروسيا دورتموند","Bayer Leverkusen":"باير ليفركوزن","Paris Saint-Germain":"باريس سان جيرمان","PSG":"باريس سان جيرمان","Marseille":"مارسيليا","Al Hilal":"الهلال","Al Nassr":"النصر","Al Ahli":"الأهلي","Al-Ittihad":"الاتحاد","Al Ittihad":"الاتحاد","Al Shabab":"الشباب","Al Ettifaq":"الاتفاق","Al Taawoun":"التعاون","Flamengo":"فلامنغو","Palmeiras":"بالميراس","Inter Miami CF":"إنتر ميامي"};
function stateOf(e){const s=e?.status?.type?.state||"pre";return s==="in"?"in":s==="post"?"post":"pre"}
function nameOf(t){const n=t?.displayName||t?.name||t?.shortDisplayName||"فريق";return AR[n]||n}
async function getLeague(slug,date){
 const endpoint="https://site.api.espn.com/apis/site/v2/sports/soccer/"+encodeURIComponent(slug)+"/scoreboard?dates="+date+"&limit=100";
 const r=await fetch(endpoint,{headers:{"accept":"application/json"},signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw new Error(slug+" HTTP "+r.status);
 const d=await r.json();
 return(d.events||[]).map(e=>{
  const c=(e.competitions||[])[0]||{},teams=c.competitors||[];
  const h=teams.find(x=>x.homeAway==="home")||teams[0]||{},a=teams.find(x=>x.homeAway==="away")||teams[1]||{};
  return{id:e.id||slug+"-"+e.date,league:LEAGUES[slug]||d.leagues?.[0]?.name||slug,leagueSlug:slug,date:e.date||null,state:stateOf(e),home:nameOf(h.team),away:nameOf(a.team),homeLogo:h.team?.logo||null,awayLogo:a.team?.logo||null,homeScore:h.score??null,awayScore:a.score??null,venue:c.venue?.fullName||null};
 });
}
export async function onRequestGet({request}){
 const u=new URL(request.url),raw=(u.searchParams.get("date")||new Date().toISOString().slice(0,10)).replace(/-/g,"");
 if(!/^\d{8}$/.test(raw))return new Response(JSON.stringify({error:"Invalid date"}),{status:400,headers:{"content-type":"application/json; charset=utf-8"}});
 const requested=u.searchParams.get("league")||"all";
 const slugs=requested==="all"?Object.keys(LEAGUES):requested.split(",").filter(x=>Object.prototype.hasOwnProperty.call(LEAGUES,x));
 const results=await Promise.allSettled(slugs.slice(0,9).map(s=>getLeague(s,raw)));
 const all=results.filter(x=>x.status==="fulfilled").flatMap(x=>x.value),seen=new Set();
 const matches=all.filter(m=>{if(seen.has(m.id))return false;seen.add(m.id);return true});
 const order={in:0,pre:1,post:2};
 matches.sort((a,b)=>(order[a.state]-order[b.state])||(Date.parse(a.date||"")-Date.parse(b.date||"")));
 return new Response(JSON.stringify({matches,failedLeagues:results.filter(x=>x.status==="rejected").length,source:"ESPN public scoreboard",updatedAt:new Date().toISOString()}),{headers:{"content-type":"application/json; charset=utf-8","cache-control":"public, max-age=45, s-maxage=60"}});
}