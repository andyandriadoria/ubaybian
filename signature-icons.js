/* Signature Studio 02 — original illustrations and coherent UI glyphs. */
const ns='http://www.w3.org/2000/svg';
const illustrations={
  "bahasa-indonesia": "<g stroke=\"#9e5b43\" stroke-width=\".9\" stroke-linejoin=\"round\"><path d=\"m5 12 10-3 2 29-10 3z\" fill=\"#bd6b4d\"/><path d=\"m7 12 7-2 2 27-7 2z\" fill=\"#eb9a73\"/><path d=\"m18 6 11 1v34l-11-1z\" fill=\"#dda54f\"/><path d=\"m20 7 8 1v29l-8-1z\" fill=\"#ffd58c\"/><path d=\"m31 12 9-3 9 27-9 3z\" fill=\"#728fc0\"/></g><path d=\"m9 15 4-1m8-2 5 1m8 3 5-2M10 34l4-1m7 0 5 1\" stroke=\"#fff4dd\" stroke-width=\"1.8\" stroke-linecap=\"round\"/>",
  "pai": "<path d=\"M4 12q11-6 20 1 9-7 20-1v27q-11-4-20 2-9-6-20-2z\" fill=\"#397a68\" stroke=\"#285d50\"/><path d=\"M7 9q9-3 17 3 8-6 17-3v26q-9-2-17 4-8-6-17-4z\" fill=\"#fff9e8\" stroke=\"#72aa91\"/><path d=\"M24 12v27M11 16l8 3m-8 4 8 3m10-7 8-3m-8 10 8-3\" fill=\"none\" stroke=\"#65a48e\" stroke-width=\"1.6\"/><path d=\"M29 10v11l4-3 4 3V9\" fill=\"#e0a646\"/>",
  "english": "<path d=\"M13 13h24q7 0 7 7v9q0 7-7 7h-3l-6 6v-6H13q-7 0-7-7v-9q0-7 7-7z\" fill=\"#6e56b1\"/><path d=\"M11 7h25q7 0 7 7v9q0 7-7 7H20l-8 7v-7h-1q-7 0-7-7v-9q0-7 7-7z\" fill=\"#a58bdf\" stroke=\"#7e65c0\"/><path d=\"M9 14q0-3 4-3h19\" fill=\"none\" stroke=\"#d8caff\" stroke-width=\"2\" stroke-linecap=\"round\"/><path d=\"m13 24 4-9 4 9m-6-3h4m6-6h10m-5 0v9\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2\" stroke-linecap=\"round\"/>",
  "science": "<path d=\"M28 17q17 2 15 15-1 11-20 11\" stroke=\"#2d6c96\" stroke-width=\"7\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M28 16q15 2 14 13\" stroke=\"#83cde3\" stroke-width=\"2.5\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M19 4h9v6h-9z\" fill=\"#254f73\"/><rect x=\"16\" y=\"10\" width=\"15\" height=\"12\" rx=\"2\" fill=\"#6cbcd6\" stroke=\"#387eaa\"/><path d=\"M20 22h7v8h-7z\" fill=\"#255b80\"/><rect x=\"9\" y=\"29\" width=\"24\" height=\"4\" rx=\"2\" fill=\"#8fd2e6\"/><rect x=\"7\" y=\"39\" width=\"36\" height=\"6\" rx=\"2\" fill=\"#2e6589\"/><path d=\"M9 40h30\" stroke=\"#8fd2e6\" stroke-width=\"1.5\"/><circle cx=\"29\" cy=\"24\" r=\"3\" fill=\"#f4c75b\"/>",
  "math": "<rect x=\"10\" y=\"4\" width=\"30\" height=\"41\" rx=\"6\" fill=\"#b37927\"/><rect x=\"8\" y=\"3\" width=\"29\" height=\"39\" rx=\"6\" fill=\"#ecc06a\" stroke=\"#b37927\"/><rect x=\"12\" y=\"7\" width=\"21\" height=\"11\" rx=\"3\" fill=\"#294b63\"/><path d=\"M16 12h13\" stroke=\"#bde8ec\" stroke-width=\"2\"/><g fill=\"#fff5dd\" stroke=\"#d9aa57\" stroke-width=\".8\"><rect x=\"12\" y=\"22\" width=\"8\" height=\"7\" rx=\"1.5\"/><rect x=\"24\" y=\"22\" width=\"8\" height=\"7\" rx=\"1.5\"/><rect x=\"12\" y=\"32\" width=\"8\" height=\"7\" rx=\"1.5\"/></g><rect x=\"24\" y=\"32\" width=\"8\" height=\"7\" rx=\"1.5\" fill=\"#cf6a53\"/><path d=\"M14 25.5h4m-2-2v4m10-2h4m-16 10h4\" stroke=\"#8e692e\" stroke-width=\"1.1\"/>",
  "pancasila": "<path d=\"M10 42V6\" stroke=\"#304b63\" stroke-width=\"4\" stroke-linecap=\"round\"/><path d=\"M14 9q7-4 15 0t15 0v14q-7 4-15 0t-15 0z\" fill=\"#d7535c\" stroke=\"#bd4350\" stroke-width=\".8\"/><path d=\"M14 23q7-4 15 0t15 0v13q-7 4-15 0t-15 0z\" fill=\"#fffdf9\" stroke=\"#c7cbd3\" stroke-width=\".8\"/><path d=\"M16 10q6-2 13 1t13 0\" fill=\"none\" stroke=\"#ff9ba0\" stroke-width=\"1.7\"/><circle cx=\"10\" cy=\"5\" r=\"3\" fill=\"#e8b54e\"/>",
  "informatika": "<rect x=\"4\" y=\"7\" width=\"42\" height=\"29\" rx=\"5\" fill=\"#3e5c93\"/><rect x=\"3\" y=\"5\" width=\"41\" height=\"29\" rx=\"5\" fill=\"#88a6d4\" stroke=\"#5275ac\"/><rect x=\"7\" y=\"9\" width=\"33\" height=\"20\" rx=\"3\" fill=\"#203e5c\"/><path d=\"m18 14-5 5 5 5m11-10 5 5-5 5m-3-12-4 14\" stroke=\"#c2f4f9\" stroke-width=\"1.8\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M20 34h8v7h9v4H11v-4h9z\" fill=\"#7094c3\"/><path d=\"M12 42h24\" stroke=\"#b8cfee\" stroke-width=\"1.5\"/>",
  "global-citizenship": "<path d=\"M36 8q15 13 3 29-8 9-20 5\" stroke=\"#397e86\" stroke-width=\"3\" fill=\"none\"/><circle cx=\"23\" cy=\"21\" r=\"17\" fill=\"#68b8c3\" stroke=\"#398b96\"/><path d=\"m12 9 7 5-4 7-7 1-1-4m22-13-3 7 4 4 8-1 3 7-4 5-6-2-4 7 2 5-7 1-3-7 3-6-6-5 2-5\" fill=\"#b9dfa3\"/><ellipse cx=\"23\" cy=\"21\" rx=\"9\" ry=\"17\" fill=\"none\" stroke=\"#d7f2e9\"/><path d=\"M6 21h34M9 13h28M9 29h28\" stroke=\"#d7f2e9\" opacity=\".75\"/><path d=\"M23 39v5m-9 1h19\" stroke=\"#397e86\" stroke-width=\"3\" stroke-linecap=\"round\"/>"
};
const glyphs={
 gamepad:'<path d="M7 7h10c3 0 4 2 5 6l1 3c1 4-3 5-5 2l-2-3H8l-2 3c-2 3-6 2-5-2l1-3c1-4 2-6 5-6zM6 10v5m-2-2.5h4m8 0h.01m3-2h.01m0 5h.01"/>',
 book:'<path d="M12 6v15M3 4c4-1 7 0 9 2 2-2 5-3 9-2v15c-4-1-7 0-9 2-2-2-5-3-9-2z"/>',
 flag:'<path d="M5 21V4m0 1c5-4 9 4 14 0v11c-5 4-9-4-14 0"/>',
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
 trophy:'<path d="M8 3h8v6a4 4 0 0 1-8 0V3ZM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v5m-4 3h8m-6-3h4"/>',
 award:'<circle cx="12" cy="9" r="6"/><path d="m8 14-2 7 6-3 6 3-2-7"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
 chevron:'<path d="m9 6 6 6-6 6"/>',
 'chevron-left':'<path d="m15 6-6 6 6 6"/>',
 'chevron-down':'<path d="m6 9 6 6 6-6"/>',
 play:'<path d="M8 5.8q-1-.6-1 .6v11.2q0 1.2 1 .6l10-5.6q1-.6 0-1.2Z" fill="currentColor" stroke="none"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 tick:'<path d="m5 12 4 4 10-10"/>',
 skip:'<path d="m5 5 11 7-11 7zM19 5v14"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
 gem:'<path d="m3 8 4-5h10l4 5-9 13zM3 8h18M7 3l5 18 5-18"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 alphabet:'<path d="M3 11 6 3l3 8M4 8h4M3 14h6l-6 7h6M17 4v16m-4-4 4 4 4-4"/>',
 sort:'<path d="M4 5h16M4 10h12M4 15h8M4 20h4"/>',
 logout:'<path d="M10 4H4v16h6m-1-8h12m-4-4 4 4-4 4"/>'
};
function svg(viewBox,markup,outline=false){
 const node=document.createElementNS(ns,'svg');
 node.setAttribute('viewBox',viewBox);node.setAttribute('aria-hidden','true');node.setAttribute('focusable','false');
 if(outline){node.setAttribute('fill','none');node.setAttribute('stroke','currentColor');node.setAttribute('stroke-width','1.8');node.setAttribute('stroke-linecap','round');node.setAttribute('stroke-linejoin','round');}
 node.innerHTML=markup;return node;
}
export function subjectIllustration(id){return svg('0 0 52 52','<ellipse cx="26" cy="47" rx="17" ry="2.6" fill="#18304a" opacity=".10"/><g transform="translate(2 1) scale(.94)">'+(illustrations[id==='paibp'?'pai':id]||illustrations['bahasa-indonesia'])+'</g>');}
export function signatureIcon(name){return svg('0 0 24 24',glyphs[name]||glyphs.star,true);}
export function orbitArt(){return svg('0 0 300 200','<g fill="none" stroke="#88b9db" opacity=".45"><ellipse cx="150" cy="100" rx="130" ry="52" transform="rotate(-22 150 100)"/><ellipse cx="150" cy="100" rx="111" ry="73" transform="rotate(24 150 100)"/><circle cx="150" cy="100" r="78" stroke-dasharray="3 7"/></g><circle cx="48" cy="63" r="4" fill="#F6CA65"/><circle cx="253" cy="125" r="4" fill="#80D6CE"/><path d="M237 38v10m-5-5h10M62 147v8m-4-4h8" stroke="#D2E9FA" stroke-width="1.5"/>');}
