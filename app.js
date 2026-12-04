/* D3 v7 · all statistics derived from the merged CAROL dataset. */
'use strict';
if (!window.d3 || !window.CAROL_DATA) {
  document.getElementById('load-error').hidden = false;
} else {
  const first = value => (value || '').split(';')[0].trim();
  function normalizePurpose(value) {
    const purpose = first(value);
    if (!purpose || purpose === 'Unknown') return 'Unknown / missing';
    if (['Public aircraft - federal','Public aircraft - local','Public aircraft - state','Public aircraft'].includes(purpose)) return 'Public aircraft';
    return purpose;
  }
  const data = CAROL_DATA.rows.map(values => {
    const r = Object.fromEntries(CAROL_DATA.columns.map((key, i) => [key, values[i]]));
    return {id:r.NtsbNo, date:r.EventDate, month:+r.EventDate.slice(5,7)-1, city:r.City,
      state:r.State, far:first(r.FAR), purpose:normalizePurpose(r.PurposeOfFlight),
      weather:first(r.WeatherCondition), fatal:+r.FatalInjuryCount>0, deaths:+r.FatalInjuryCount,
      lon:r.Longitude.trim() ? +r.Longitude : NaN, lat:r.Latitude.trim() ? +r.Latitude : NaN};
  });
  const months = d3.range(12), names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const fullNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const primaryPurposes = ['Personal','Instructional','Aerial application'];
  const purposeCounts = d3.rollup(data, rows => rows.length, d => d.purpose);
  const purposes = [...primaryPurposes, ...Array.from(purposeCounts.keys())
    .filter(p => !primaryPurposes.includes(p) && p !== 'Unknown / missing')
    .sort((a,b) => d3.descending(purposeCounts.get(a),purposeCounts.get(b))), 'Unknown / missing'];
  const purposePalette = ['#328aeb','#ec6820','#00aa8b','#b38be8','#f2c14e','#e879a8',
    '#69cbd5','#a5b85b','#b78b67','#c9a7ed','#e5995b','#6c9e88','#d96d7a',
    '#a9b9d7','#d6c486','#79aad2','#d2a8a0','#c2d99a','#8d8d8d'];
  const colors = d3.scaleOrdinal(purposes,purposePalette);
  const blue='#328aeb', red='#ef6063', orange='#ec6820';
  const count = d3.format(','), pct = d3.format('.1%');
  const rate = rows => rows.length ? d3.mean(rows,d=>+d.fatal) : 0;
  const monthly = months.map(month => {
    const rows=data.filter(d=>d.month===month), imc=rows.filter(d=>d.weather==='Instrument (IMC)'), vmc=rows.filter(d=>d.weather==='Visual (VMC)');
    return {month, rows, total:rows.length, fatal:rate(rows), imc:imc.length/rows.length,
      imcRate:imc.length ? rate(imc) : null, vmcRate:vmc.length ? rate(vmc) : null};
  });
  let selectedMonth=null, selectedPurpose=null, fatalOnly=false;
  let mapPoints=[], spatialIndex;
  const tooltip=d3.select('#tooltip');
  function showTip(event,text) {
    tooltip.text(text).property('hidden',false);
    const bounds=tooltip.node().getBoundingClientRect();
    tooltip.style('left',`${Math.max(8,Math.min(event.clientX+14,innerWidth-bounds.width-12))}px`)
      .style('top',`${Math.max(8,Math.min(event.clientY+14,innerHeight-bounds.height-12))}px`);
  }
  function hideTip(){tooltip.property('hidden',true);}
  function selectMonth(month){selectedMonth=selectedMonth===month?null:month; hideTip(); renderLinked();}
  function interactive(selection,text,click) {
    selection.attr('class','interactive').attr('tabindex',0).attr('role',click?'button':'img')
      .attr('aria-label',text).on('pointermove',(event,d)=>showTip(event,text(d)))
      .on('pointerleave',hideTip).on('blur',hideTip);
    if(click) selection.on('click',(event,d)=>click(d)).on('keydown',(event,d)=>{
      if(event.key==='Enter'||event.key===' '){event.preventDefault();click(d);}
    });
    return selection;
  }
  function svgFor(id,height,label,width=1120) {
    const host=d3.select(id);host.selectAll('*').remove();
    const svg=host.append('svg').attr('viewBox',`0 0 ${width} ${height}`).attr('role','img').attr('aria-label',label);
    svg.append('title').text(label);return svg;
  }
  function title(svg,text,x,y){svg.append('text').attr('class','chart-title').attr('x',x).attr('y',y).text(text);}
  function yAxis(svg,y,left,right,format,ticks=4){
    const axis=svg.append('g').attr('transform',`translate(${left},0)`).call(d3.axisLeft(y).ticks(ticks).tickFormat(format).tickSize(-(right-left)).tickPadding(10));
    axis.select('.domain').remove();return axis;
  }
  function xAxis(svg,x,bottom){
    const axis=svg.append('g').attr('transform',`translate(0,${bottom})`).call(d3.axisBottom(x).tickFormat(d=>names[d]).tickSize(0).tickPadding(12));
    axis.selectAll('.tick text').attr('fill',d=>d===selectedMonth?'#fff':null).attr('font-weight',d=>d===selectedMonth?700:400)
      .style('cursor','pointer').attr('tabindex',0).attr('role','button').attr('aria-label',d=>`Select ${fullNames[d]}`)
      .on('click',(event,d)=>selectMonth(d)).on('keydown',(event,d)=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();selectMonth(d);}});
  }
  const band=()=>d3.scaleBand(months,[72,1045]).padding(.3);
  const active=month=>selectedMonth===null||selectedMonth===month;
  document.getElementById('total').textContent=count(data.length);

  function renderScope(){
    const groups=[['091','Part 91 · general aviation (private, training)'],['135','Part 135 · commuter / air taxi'],['137','Part 137 · agricultural'],['121','Part 121 · scheduled airlines'],['other','Other / unknown']].map(([key,label])=>{
      const rows=data.filter(d=>key==='other'?!['091','135','137','121'].includes(d.far):d.far===key);
      return {key,label,total:rows.length,fatal:rows.filter(d=>d.fatal).length,rate:rate(rows)};
    });
    const svg=svgFor('#scope',340,'Share of all incidents and fatal share by FAR part');
    const y=d3.scaleBand(groups.map(d=>d.key),[83,330]).padding(.35);
    const x=d3.scaleLinear([0,1],[325,585]), xr=d3.scaleLinear([0,.22],[765,1040]);
    title(svg,'Share of all incidents',325,27);title(svg,'Share of each group that were fatal',765,27);
    [{label:'non-fatal',color:blue,x:325},{label:'fatal (≥1 death)',color:red,x:425}].forEach(d=>{
      svg.append('rect').attr('x',d.x).attr('y',39).attr('width',12).attr('height',12).attr('rx',2).attr('fill',d.color);
      svg.append('text').attr('x',d.x+19).attr('y',50).text(d.label);
    });
    [325,765].forEach(x=>svg.append('line').attr('x1',x).attr('x2',x).attr('y1',75).attr('y2',330).attr('stroke','#555'));
    groups.forEach(d=>{
      const yy=y(d.key),h=y.bandwidth();
      svg.append('text').attr('x',312).attr('y',yy+h/2+5).attr('text-anchor','end').attr('font-weight',d.key==='121'?700:400).text(d.label);
      const tip=()=>`${d.label}\n${count(d.total)} incidents (${pct(d.total/data.length)} of all)\n${count(d.fatal)} fatal incidents · ${pct(d.rate)} fatal share`;
      interactive(svg.append('rect').datum(d).attr('x',325).attr('y',yy).attr('width',x(d.total/data.length)-325).attr('height',h).attr('rx',3).attr('fill',blue),tip);
      interactive(svg.append('rect').datum(d).attr('x',325).attr('y',yy).attr('width',x(d.fatal/data.length)-325).attr('height',h).attr('rx',3).attr('fill',red),tip);
      svg.append('text').attr('class','value').attr('x',x(d.total/data.length)+8).attr('y',yy+h/2+5).text(`${pct(d.total/data.length)} · ${count(d.total)}`);
      interactive(svg.append('rect').datum(d).attr('x',765).attr('y',yy).attr('width',xr(d.rate)-765).attr('height',h).attr('rx',3).attr('fill',red),tip);
      svg.append('text').attr('class','value').attr('x',xr(d.rate)+8).attr('y',yy+h/2+5).text(pct(d.rate));
    });
  }
  function renderSeason(){
    const svg=svgFor('#season',510,'Monthly incident totals and share with at least one death'),x=band();
    const yt=d3.scaleLinear([0,3400],[215,50]),yb=d3.scaleLinear([0,.25],[457,285]);
    title(svg,'Incidents per month',72,27);yAxis(svg,yt,72,1045,count,3);
    interactive(svg.selectAll('.month-bar').data(monthly).enter().append('rect')
      .attr('x',d=>x(d.month)).attr('y',d=>yt(d.total)).attr('width',x.bandwidth()).attr('height',d=>215-yt(d.total)).attr('rx',3)
      .attr('fill',blue).attr('opacity',d=>active(d.month)?1:.34),d=>`${fullNames[d.month]}\n${count(d.total)} incidents\n${pct(d.fatal)} fatal`,d=>selectMonth(d.month));
    title(svg,'Share of incidents with at least one death',72,270);yAxis(svg,yb,72,1045,pct,5);xAxis(svg,x,457);
    const avg=rate(data);
    svg.append('line').attr('x1',72).attr('x2',1045).attr('y1',yb(avg)).attr('y2',yb(avg)).attr('stroke','#999').attr('stroke-dasharray','5 5');
    svg.append('text').attr('x',1053).attr('y',yb(avg)+5).attr('font-size',13).text(`avg ${pct(avg)}`);
    svg.append('path').datum(monthly).attr('d',d3.line().x(d=>x(d.month)+x.bandwidth()/2).y(d=>yb(d.fatal))).attr('fill','none').attr('stroke',red).attr('stroke-width',2.5);
    interactive(svg.selectAll('.fatal-point').data(monthly).enter().append('circle').attr('cx',d=>x(d.month)+x.bandwidth()/2).attr('cy',d=>yb(d.fatal))
      .attr('r',d=>d.month===selectedMonth?7:4.5).attr('fill',red).attr('opacity',d=>active(d.month)?1:.4),
      d=>`${fullNames[d.month]}\n${count(d.rows.filter(r=>r.fatal).length)} fatal / ${count(d.total)} incidents\nFatal share: ${pct(d.fatal)}`,d=>selectMonth(d.month));
    monthly.filter(d=>[0,10,11].includes(d.month)||d.month===selectedMonth).forEach(d=>svg.append('text').attr('class','value').attr('x',x(d.month)+x.bandwidth()/2).attr('y',yb(d.fatal)-13).attr('text-anchor','middle').text(pct(d.fatal)));
  }
  function renderVolume(){
    const svg=svgFor('#volume',335,'Monthly incidents stacked by purpose of flight'),x=band();
    const values=monthly.map(d=>Object.assign({month:d.month},Object.fromEntries(purposes.map(p=>[p,d.rows.filter(r=>r.purpose===p).length]))));
    const keys=selectedPurpose?[selectedPurpose]:purposes;
    const y=d3.scaleLinear([0,3400],[290,25]);yAxis(svg,y,72,1045,count,3);xAxis(svg,x,290);
    d3.stack().keys(keys)(values).forEach(layer=>{
      interactive(svg.append('g').attr('fill',colors(layer.key)).selectAll('rect').data(layer).enter().append('rect')
        .attr('x',d=>x(d.data.month)).attr('y',d=>y(d[1])).attr('width',x.bandwidth()).attr('height',d=>y(d[0])-y(d[1]))
        .attr('stroke','#191919').attr('stroke-width',1).attr('opacity',d=>active(d.data.month)?1:.35),
        d=>`${fullNames[d.data.month]} · ${layer.key}\n${count(d[1]-d[0])} incidents`,d=>selectMonth(d.data.month));
    });
    values.filter(d=>[0,6].includes(d.month)||d.month===selectedMonth).forEach(d=>{
      const total=d3.sum(keys,k=>d[k]);svg.append('text').attr('class','value').attr('x',x(d.month)+x.bandwidth()/2).attr('y',y(total)-9).attr('text-anchor','middle').text(count(total));
    });
    d3.select('#purpose-legend').selectAll('button').attr('aria-pressed',d=>selectedPurpose===d).style('opacity',d=>selectedPurpose&&selectedPurpose!==d?.5:1);
  }
  function renderWeather(){
    const svg=svgFor('#weather',515,'Monthly instrument weather share and fatal shares under IMC and VMC'),x=band();
    const yt=d3.scaleLinear([0,.15],[215,45]),yb=d3.scaleLinear([0,1],[465,290]);
    title(svg,'Share of incidents flown in instrument conditions (IMC)',72,25);yAxis(svg,yt,72,1045,d3.format('.0%'),3);
    interactive(svg.selectAll('.imc-bar').data(monthly).enter().append('rect').attr('x',d=>x(d.month)).attr('y',d=>yt(d.imc))
      .attr('width',x.bandwidth()).attr('height',d=>215-yt(d.imc)).attr('rx',3).attr('fill',orange).attr('opacity',d=>active(d.month)?1:.35),
      d=>`${fullNames[d.month]}\n${pct(d.imc)} of incidents in IMC`,d=>selectMonth(d.month));
    monthly.filter(d=>[0,6,11].includes(d.month)||d.month===selectedMonth).forEach(d=>svg.append('text').attr('class','value').attr('x',x(d.month)+x.bandwidth()/2).attr('y',yt(d.imc)-8).attr('text-anchor','middle').text(pct(d.imc)));
    title(svg,'Share of incidents that were fatal, by weather condition',72,270);yAxis(svg,yb,72,1045,d3.format('.0%'),4);xAxis(svg,x,465);
    monthly.forEach(d=>{
      const cx=x(d.month)+x.bandwidth()/2;
      if(d.imcRate!==null&&d.vmcRate!==null)svg.append('line').attr('x1',cx).attr('x2',cx).attr('y1',yb(d.imcRate)).attr('y2',yb(d.vmcRate)).attr('stroke',active(d.month)?'#666':'#333').attr('stroke-width',2);
      [['imcRate',orange,'IMC'],['vmcRate',blue,'VMC']].forEach(([key,color,label])=>{
        if(d[key]===null)return;
        interactive(svg.append('circle').datum(d).attr('cx',cx).attr('cy',yb(d[key])).attr('r',5.5).attr('fill',color).attr('opacity',active(d.month)?1:.35),
          d=>`${fullNames[d.month]} · ${label}\n${pct(d[key])} of incidents were fatal`,d=>selectMonth(d.month));
      });
    });
    ['imcRate','vmcRate'].forEach((key,i)=>svg.append('text').attr('class','value').attr('x',1055).attr('y',yb(monthly[11][key])+5).text(i?'VMC':'IMC'));
  }
  function renderMap(){
    const canvas=document.getElementById('map'), box=canvas.getBoundingClientRect();
    const width=box.width,height=box.height,ratio=window.devicePixelRatio||1;
    canvas.width=width*ratio;canvas.height=height*ratio;
    const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);ctx.clearRect(0,0,width,height);
    const projection=d3.geoAlbersUsa().translate([width*.5,height*.45]).scale(Math.min(width/1.3,height/.82));
    const filtered=data.filter(d=>(selectedMonth===null||d.month===selectedMonth)&&(!selectedPurpose||d.purpose===selectedPurpose)&&(!fatalOnly||d.fatal));
    mapPoints=[];
    filtered.forEach(d=>{
      if(!Number.isFinite(d.lon)||!Number.isFinite(d.lat)||Math.abs(d.lon)>180||Math.abs(d.lat)>90)return;
      const p=projection([d.lon,d.lat]);if(p&&p[0]>=0&&p[0]<=width&&p[1]>=0&&p[1]<=height)mapPoints.push({...d,x:p[0],y:p[1]});
    });
    // Draw fatal incidents last to preserve their white outlines in dense areas.
    mapPoints.sort((a,b)=>+a.fatal-+b.fatal);
    for(const d of mapPoints){ctx.beginPath();ctx.arc(d.x,d.y,width<600?1.7:2.2,0,2*Math.PI);ctx.fillStyle=colors(d.purpose);ctx.globalAlpha=d.fatal?.8:.45;ctx.fill();if(d.fatal){ctx.globalAlpha=.85;ctx.strokeStyle='#f0f0f0';ctx.lineWidth=.7;ctx.stroke();}}
    ctx.globalAlpha=1;
    spatialIndex=d3.quadtree(mapPoints,d=>d.x,d=>d.y);
    const alaska=mapPoints.filter(d=>d.state==='AK').length, missing=filtered.length-mapPoints.length;
    document.getElementById('map-status').textContent=`${selectedMonth===null?'All months':fullNames[selectedMonth]} · ${selectedPurpose||'all purposes'} · ${count(mapPoints.length)} mapped incidents (${count(alaska)} in Alaska; ${count(missing)} not drawn)`;
    canvas.setAttribute('aria-label',document.getElementById('map-status').textContent+'. Hover points for details; white outlines mark fatal incidents.');
  }
  function renderLinked(){
    document.getElementById('month-status').textContent=selectedMonth===null?'All months selected':`${fullNames[selectedMonth]} selected across charts C, B, and D`;
    renderSeason();renderVolume();renderWeather();renderMap();
  }
  d3.select('#purpose-legend').selectAll('button').data(purposes).enter().append('button').attr('type','button').attr('aria-pressed','false')
    .each(function(d){d3.select(this).append('i').style('background',colors(d));d3.select(this).append('span').text(d==='Aerial application'?'Aerial application (ag)':d);})
    .on('click',(event,d)=>{selectedPurpose=selectedPurpose===d?null:d;hideTip();renderVolume();renderMap();});
  document.getElementById('clear-month').onclick=()=>{selectedMonth=null;hideTip();renderLinked();};
  document.getElementById('reset').onclick=()=>{selectedMonth=null;selectedPurpose=null;hideTip();renderLinked();};
  document.getElementById('fatal-only').onchange=event=>{fatalOnly=event.target.checked;hideTip();renderMap();};
  document.getElementById('map').addEventListener('pointermove',event=>{
    const box=event.currentTarget.getBoundingClientRect(),point=spatialIndex?.find(event.clientX-box.left,event.clientY-box.top,9);
    if(point)showTip(event,`${point.id} · ${point.date}\n${point.city||'Unknown city'}, ${point.state||'unknown state'}\n${point.purpose}\n${point.fatal?`Fatal incident · ${count(point.deaths)} death${point.deaths===1?'':'s'}`:'Non-fatal incident'}`);else hideTip();
  });
  document.getElementById('map').addEventListener('pointerleave',hideTip);
  const imcRows=data.filter(d=>d.weather==='Instrument (IMC)'),vmcRows=data.filter(d=>d.weather==='Visual (VMC)');
  document.getElementById('weather-summary').textContent=`Top: share of incidents flown in instrument conditions (IMC) by month. ${pct(rate(imcRows))} of IMC incidents were fatal, compared with ${pct(rate(vmcRows))} in visual conditions. Bottom: compare the fatal share for the two weather conditions in each month.`;
  const winter=data.filter(d=>[9,10,11,0].includes(d.month)),rest=data.filter(d=>![9,10,11,0].includes(d.month));
  const gap=rate(winter)-rate(rest);
  const imcShare=rows=>rows.filter(d=>d.weather==='Instrument (IMC)').length/rows.length;
  const weatherComponent=(imcShare(winter)-imcShare(rest))*(rate(imcRows)-rate(vmcRows));
  const points=d3.format('.1f');
  document.getElementById('decomposition').textContent=`October–January: ${pct(rate(winter))} fatal, versus ${pct(rate(rest))} in February–September—a ${points(gap*100)} percentage-point gap. A simple two-weather mix calculation associates ${points(weatherComponent*100)} points (${d3.format('.0%')(weatherComponent/gap)}) with the greater share of IMC incidents, leaving ${points((gap-weatherComponent)*100)} points. This is a descriptive comparison, not a causal explanation; flight exposure and other factors are not measured here.`;
  renderScope();renderLinked();
  let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(renderMap,120);});
}
