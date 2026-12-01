/* CardCove wallet playground: visualizes the existing walletRewards result; no duplicate reward formula. */
(function playground(){
  "use strict";
  const cc=window.CC, $=id=>document.getElementById(id);
  if(!cc||!$("route-interactive"))return;
  const cats=Object.keys(cc.CATEGORIES);
  const defaults=["amex-blue-cash-everyday","chase-freedom-unlimited","citi-double-cash"];
  const available=cc.CARDS.filter(c=>!c.business).sort((a,b)=>cc.fullName(a).localeCompare(cc.fullName(b)));
  let selected="groceries", spend={...cc.DEFAULT_SPEND}, ids=defaults.filter(id=>cc.byId(id));
  while(ids.length<3)ids.push("");
  const money=n=>cc.usd(Math.round(n)), perMonth=n=>money(n/12)+"/mo", signed=n=>n<0?"−"+money(-n):money(n);
  const svg=$("route-svg"), ns="http://www.w3.org/2000/svg", paths=[], categoryEls=[], cardEls=[];
  const profile=$("route-profile"), range=$("route-range"), toggle=$("route-credit-toggle");
  const colors=["var(--series)","var(--sky)","var(--violet)"];
  const create=(tag,cls,parent)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(parent)parent.append(node);return node};
  function set(node,value){node.textContent=value}
  function updateSelection(){
    categoryEls.forEach((e,i)=>{const active=cats[i]===selected;e.row.classList.toggle("active",active);e.btn.setAttribute("aria-pressed",String(active))});
    $("route-detail-title").textContent=cc.CATEGORIES[selected].label;
    range.max=String(Math.max(1500,Math.ceil(spend[selected]/500)*500));
    range.value=String(spend[selected]);$("route-range-out").textContent=money(spend[selected])+"/mo";
  }
  function choose(k){selected=k;render(true)}
  function build(){
    for(const name of Object.keys(cc.PROFILES))profile.add(new Option(name,name));
    profile.value="Typical";
    cats.forEach((k,i)=>{
      const row=create("div","route-category",$("route-categories"));
      const btn=create("button","route-cat-button",row);btn.type="button";
      btn.innerHTML=cc.icon(cc.CATEGORIES[k].icon);const label=create("span","",btn);set(label,cc.CATEGORIES[k].label);
      const input=create("input","route-number",row);input.type="number";input.min="0";input.max="10000";input.step="1";input.value=String(spend[k]);input.setAttribute("aria-label",cc.CATEGORIES[k].label+" monthly dollars");
      const mini=create("small","route-cat-summary",row);
      btn.addEventListener("click",()=>choose(k));
      input.addEventListener("focus",()=>{selected=k;render(false)});
      input.addEventListener("input",()=>{selected=k;spend[k]=Math.min(10000,Math.max(0,Math.round(Number(input.value)||0)));profile.value="";render(false)});
      input.addEventListener("change",()=>{input.value=String(spend[k]);render(true)});
      categoryEls.push({row,btn,input,mini});
      paths[i]=[];
      for(let j=0;j<3;j++){
        const path=document.createElementNS(ns,"path");
        const y=(i+.5)*60, dest=(j+.5)*140;
        path.setAttribute("d","M0 "+y+" C100 "+y+" 140 "+dest+" 240 "+dest);
        path.setAttribute("fill","none");path.setAttribute("stroke",colors[j]);path.setAttribute("stroke-linecap","round");path.setAttribute("stroke-width","0");
        path.classList.add("route-path");svg.append(path);paths[i].push(path);
      }
    });
    for(let i=0;i<3;i++){
      const node=create("div","route-card-slot",$("route-cards"));node.style.setProperty("--route-slot",colors[i]);
      const label=create("label","route-card-label",node);set(label,"Card "+(i+1));
      const select=create("select","route-card-select",label);select.add(new Option("No card",""));
      for(const c of available)select.add(new Option(cc.fullName(c),c.id));
      select.value=ids[i]||"";
      const art=create("div","route-card-art",node), info=create("div","route-card-info",node);
      select.addEventListener("change",()=>{ids[i]=select.value;render(true)});
      cardEls.push({node,select,art,info,last:null});
    }
  }
  function render(announce){
    updateSelection();
    const group=ids.map(cc.byId).filter(Boolean);
    const wr=cc.walletRewards(group,spend);
    const fees=cc.groupFees(group);
    const credits=toggle.checked?cc.groupCredits(group,spend):0;
    const total=cc.monthlyTotal(spend);
    const maxAnnual=Math.max(1,...cats.map(k=>spend[k]*12));
    let routed=0;
    const monthlyByCard=new Map(group.map(c=>[c.id,0]));
    cats.forEach((k,i)=>{
      const rows=wr.cats[k]||[];
      const allocated=rows.reduce((n,u)=>n+u.spend,0);
      routed+=allocated;
      for(const u of rows)monthlyByCard.set(u.card.id,(monthlyByCard.get(u.card.id)||0)+u.spend/12);
      set(categoryEls[i].mini,spend[k]===0?"No spending":rows.length?rows.map(u=>u.card.name).join(" / "):"Not allocated");
      for(let j=0;j<3;j++){
        const u=rows.find(u=>u.card.id===ids[j]);
        const path=paths[i][j];
        path.setAttribute("stroke-width",u?String(Math.max(1.5,34*u.spend/maxAnnual)):"0");
        path.style.opacity=u?(k===selected?".85":".19"):"0";
      }
    });
    // The highlighted route is painted last, but DOM controls remain stable.
    paths[cats.indexOf(selected)].forEach(p=>svg.append(p));
    cardEls.forEach((e,i)=>{
      const c=cc.byId(ids[i]);e.select.value=ids[i]||"";
      for(const opt of e.select.options)opt.disabled=!!opt.value&&ids.some((id,j)=>j!==i&&id===opt.value);
      if(e.last!==ids[i]){e.art.innerHTML=c?cc.cardArt(c,"md"):"";e.last=ids[i]}
      e.node.classList.toggle("empty",!c);
      if(!c){set(e.info,"Choose a card to route spending.");return}
      set(e.info,money(monthlyByCard.get(c.id)||0)+"/mo routed · "+money(wr.byCard.get(c)||0)+"/yr rewards");
    });
    set($("route-monthly"),money(total)+"/mo total");
    const allocations=$("route-allocations");allocations.replaceChildren();
    const rows=wr.cats[selected]||[];
    for(const u of rows){
      const line=create("div","route-allocation",allocations);
      const name=create("span","",line);set(name,u.card.name);
      const amount=create("b","",line);set(amount,perMonth(u.spend));
      const earned=create("small","",line);set(earned,money(u.dollars)+"/yr rewards · "+(100*u.dollars/u.spend).toFixed(2)+"% estimated value");
    }
    if(!rows.length){const p=create("p","",allocations);set(p,spend[selected]?"No positive-reward allocation in the selected wallet.":"No spending in this category.")}
    const unallocated=Math.max(0,spend[selected]*12-rows.reduce((a,u)=>a+u.spend,0));
    set($("route-detail-note"),unallocated>.01?perMonth(unallocated)+" not allocated by the model.":rows.length>1?"Spending is split across cards by modeled earn rates and available caps.":"Amounts assume steady spending through the year; actual caps and eligibility may vary.");
    const net=wr.total+credits-fees;set($("route-net"),signed(net)+"/yr");$("route-net").classList.toggle("negative",net<0);
    set($("route-rewards"),money(wr.total));set($("route-credits"),money(credits));set($("route-fees"),"−"+money(fees));
    const hash=new URLSearchParams({s:cats.map(k=>spend[k]).join("."),w:ids.filter(Boolean).join(","),pv:"typical",cm:toggle.checked?"realistic":"none",g:"0",n:"0",k:"1",o:"ongoing",mf:"-1",wb:"0"});
    $("route-next").href="/wallet/#"+hash.toString();
    if(announce)set($("route-status"),cc.CATEGORIES[selected].label+" "+money(spend[selected])+" per month. "+money(routed/12)+" per month allocated. Estimated annual net value "+signed(net)+".");
  }
  function syncInputs(){categoryEls.forEach((e,i)=>{e.input.value=String(spend[cats[i]]||0)})}
  build();
  profile.addEventListener("change",()=>{if(cc.PROFILES[profile.value]){spend={...cc.PROFILES[profile.value]};syncInputs();render(true)}});
  range.addEventListener("input",()=>{spend[selected]=Number(range.value);profile.value="";syncInputs();render(false)});
  range.addEventListener("change",()=>render(true));
  toggle.addEventListener("change",()=>render(true));
  $("route-reset").addEventListener("click",()=>{spend={...cc.DEFAULT_SPEND};ids=defaults.map(id=>cc.byId(id)?id:"");selected="groceries";profile.value="Typical";toggle.checked=false;syncInputs();render(true)});
  render(false);$("route-fallback").hidden=true;$("route-interactive").hidden=false;
})();
