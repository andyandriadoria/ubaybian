/* Signature Studio 02 — original illustrations and coherent UI glyphs. */
const ns='http://www.w3.org/2000/svg';
const illustrations={
 'bahasa-indonesia':'<rect x="6" y="8" width="10" height="32" rx="2" fill="#DB7953"/><rect x="17" y="5" width="10" height="35" rx="2" fill="#F1BD6B"/><path d="M29 10l8-3 10 30-8 3z" fill="#7088BC"/><path d="M9 14h4M20 12h4M9 34h4M20 34h4" stroke="#FFF5DC" stroke-width="2"/>',
 'pai':'<path d="M24 12C18 7 9 6 5 9v28c7-2 13-1 19 3 6-4 12-5 19-3V9c-5-3-13-2-19 3z" fill="#5BB79A"/><path d="M24 13C18 8 12 8 8 10v24c6-1 11 0 16 4 5-4 10-5 16-4V10c-4-2-10-2-16 3z" fill="#FFFAF0"/><path d="M24 13v25M12 17l7 2M12 23l7 2M29 19l7-2M29 25l7-2" stroke="#4A927C" stroke-width="2"/><path d="M29 10v9l3-2 3 2V9" fill="#E6AE51"/>',
 'english':'<path d="M13 9h22a8 8 0 0 1 8 8v9a8 8 0 0 1-8 8h-5l-8 7v-7h-9a8 8 0 0 1-8-8v-9a8 8 0 0 1 8-8z" fill="#8D76CE"/><rect x="7" y="13" width="31" height="18" rx="6" fill="#B8A7ED"/><path d="M16 24l3-7 3 7m-5-3h4m5-4h8m-4 0v7" stroke="white" stroke-width="2" fill="none"/>',
 'science':'<path d="M20 5h8v5h-8z" fill="#265A80"/><path d="M18 10h12v6H18zM21 16h6v10h-6z" fill="#53A9CE"/><path d="M28 20c10 0 15 9 10 15-3 4-8 5-15 5" stroke="#347DAA" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M13 28h18v4H13z" fill="#7AC8DF"/><path d="M9 39h31v5H9z" fill="#265A80"/><circle cx="29" cy="26" r="3" fill="#F5C35A"/>',
 'math':'<rect x="10" y="4" width="28" height="40" rx="6" fill="#E3A348"/><rect x="13" y="8" width="22" height="11" rx="3" fill="#344D67"/><path d="M18 13h11" stroke="#D3EFEF" stroke-width="2"/><g fill="#FFF3D7"><rect x="14" y="23" width="8" height="7" rx="2"/><rect x="26" y="23" width="8" height="7" rx="2"/><rect x="14" y="33" width="8" height="7" rx="2"/></g><rect x="26" y="33" width="8" height="7" rx="2" fill="#D56F56"/>',
 'pancasila':'<path d="M11 43V6" stroke="#314B61" stroke-width="4" stroke-linecap="round"/><path d="M14 8c10-6 18 6 29 0v13c-11 6-19-6-29 0z" fill="#D95257"/><path d="M14 21c10-6 18 6 29 0v13c-11 6-19-6-29 0z" fill="#FFFFFF"/><circle cx="11" cy="5" r="3" fill="#E9B45A"/>',
 'informatika':'<rect x="4" y="7" width="40" height="28" rx="5" fill="#5777B6"/><rect x="8" y="11" width="32" height="19" rx="2" fill="#234665"/><path d="m18 16-5 5 5 5m12-10 5 5-5 5m-4-12-4 14" stroke="#B2E8F2" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M21 35h6v6h8v3H13v-3h8z" fill="#87A5D2"/>',
 'global-citizenship':'<circle cx="24" cy="23" r="18" fill="#65B5BC"/><path d="M13 9l6 5-4 7-7 1-1-4m21-13-3 7 4 4 8-1 4 7-5 5-5-2-4 7 2 6-7 2-3-8 3-6-6-5 2-5" fill="#B9DF9D"/><ellipse cx="24" cy="23" rx="10" ry="18" fill="none" stroke="#D4F0E8"/><path d="M6 23h36M10 14h28M10 32h28" stroke="#D4F0E8" opacity=".65"/><path d="M16 44h16" stroke="#3F7F85" stroke-width="3"/>'
};
const glyphs={
 home:'<path d="m3 10 9-7 9 7v10H3zM9 20v-7h6v7"/>',
 report:'<path d="M4 20V4m0 16h16M8 16v-4m5 4V7m5 9V4"/>',
 robot:'<rect x="4" y="7" width="16" height="13" rx="4"/><path d="M12 7V3M2 12v4m20-4v4M8 13h.01M16 13h.01M9 17h6"/>',
 review:'<path d="M4 10a8 8 0 0 1 14-5l2 2m0-4v4h-4M20 14a8 8 0 0 1-14 5l-2-2m0 4v-4h4"/>',
 brain:'<path d="M12 6a4 4 0 0 0-7-1 4 4 0 0 0-2 6 4 4 0 0 0 2 6 4 4 0 0 0 7 1m0-12a4 4 0 0 1 7-1 4 4 0 0 1 2 6 4 4 0 0 1-2 6 4 4 0 0 1-7 1V6M6 10l3 2m9-2-3 2"/>',
 memory:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 gift:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8C5 8 5 2 9 3c2 0 3 5 3 5Zm0 0c7 0 7-6 3-5-2 0-3 5-3 5Z"/>',
 flame:'<path d="M12 3c3 4 0 6 3 8 2-1 2-3 2-3 4 5 5 13-5 13S3 12 7 8c0 3 2 4 2 4 3-3 1-6 3-9Z"/>',
 check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
 star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>',
 coin:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 9v6"/>',
 award:'<circle cx="12" cy="9" r="6"/><path d="m8 14-2 7 6-3 6 3-2-7"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
 chevron:'<path d="m9 6 6 6-6 6"/>'
};
function svg(viewBox,markup,outline=false){
 const node=document.createElementNS(ns,'svg');
 node.setAttribute('viewBox',viewBox);node.setAttribute('aria-hidden','true');node.setAttribute('focusable','false');
 if(outline){node.setAttribute('fill','none');node.setAttribute('stroke','currentColor');node.setAttribute('stroke-width','1.8');node.setAttribute('stroke-linecap','round');node.setAttribute('stroke-linejoin','round');}
 node.innerHTML=markup;return node;
}
export function subjectIllustration(id){return svg('0 0 48 48',illustrations[id==='paibp'?'pai':id]||illustrations['bahasa-indonesia']);}
export function signatureIcon(name){return svg('0 0 24 24',glyphs[name]||glyphs.star,true);}
export function orbitArt(){return svg('0 0 300 200','<g fill="none" stroke="#88b9db" opacity=".45"><ellipse cx="150" cy="100" rx="130" ry="52" transform="rotate(-22 150 100)"/><ellipse cx="150" cy="100" rx="111" ry="73" transform="rotate(24 150 100)"/><circle cx="150" cy="100" r="78" stroke-dasharray="3 7"/></g><circle cx="48" cy="63" r="4" fill="#F6CA65"/><circle cx="253" cy="125" r="4" fill="#80D6CE"/><path d="M237 38v10m-5-5h10M62 147v8m-4-4h8" stroke="#D2E9FA" stroke-width="1.5"/>');}
