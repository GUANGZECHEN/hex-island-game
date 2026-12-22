// 物件图标与棋子共用主题色。
function portrait(n){
 const c=colors[n]
 const shapes=[
  '<path d="M6 24 18 10H46L58 24 32 55Z" fill="currentColor"/><path d="M6 24H58L46 10H18Z" fill="#7cafff"/><path d="M32 55 21 24 32 10 43 24Z" fill="currentColor"/><path d="M21 24H43M16 18l8-2m-5-3 2 8" stroke="white"/>',
  '<path d="M32 54C-17 20 20 -4 32 19 44 -4 81 20 32 54Z" fill="currentColor"/><path d="M15 24q0-6 6-6" fill="none" stroke="white" stroke-width="4" stroke-linecap="round"/>',
  '<ellipse cx="32" cy="45" rx="26" ry="8" fill="currentColor"/><path d="M13 14H51L47 44Q32 50 17 44Z" fill="currentColor"/><ellipse cx="32" cy="14" rx="19" ry="6" fill="#43445c"/><path d="M16 34q16 5 32 0l-1 9q-15 6-30 0Z" fill="#bbcce7"/><rect x="28" y="37" width="9" height="9" fill="#fff"/>',
  '<path d="M23 20l4-8h13l4 8" fill="currentColor"/><rect x="7" y="19" width="50" height="33" rx="6" fill="currentColor"/><path d="M9 26h46" stroke="#fff2d2" stroke-width="5"/><circle cx="32" cy="36" r="14" fill="ivory"/><circle cx="32" cy="36" r="10" fill="#263956"/><circle cx="29" cy="32" r="3" fill="#8edcfb"/>',
  '<path d="M11 42V30a21 21 0 0 1 42 0v12" stroke="currentColor" stroke-width="8" fill="none"/><g fill="currentColor"><rect x="6" y="29" width="15" height="25" rx="7"/><rect x="43" y="29" width="15" height="25" rx="7"/></g><path d="M21 33v17m22-17v17" stroke-width="7" stroke-linecap="round"/>',
  '<path d="M34 6H52L36 26H52L19 59 26 36H11Z" fill="currentColor" stroke-width="3"/>'
 ]
 return '<circle cx="32" cy="32" r="30" fill="'+c+'" fill-opacity=".14" stroke="'+c+'" stroke-width="2"/><g color="'+c+'" stroke="#17152b" stroke-width="1.9" stroke-linejoin="round">'+shapes[n]+'</g>'
}
const art=[
 '<rect x="12" y="11" width="40" height="42" rx="8" fill="#fff8d7"/><g fill="#c94c37"><circle cx="22" cy="21" r="4"/><circle cx="42" cy="21" r="4"/><circle cx="32" cy="32" r="4"/><circle cx="22" cy="43" r="4"/><circle cx="42" cy="43" r="4"/></g>',
 '<path d="M17 24l-5 29m36-29 5 29" stroke-width="6"/><path d="M6 16H58V37H6Z" fill="#fc6d34"/><path d="M10 35l11-17m4 17 11-17m4 17 11-17" stroke="white" stroke-width="6"/>',
 '<path d="M39 11Q55 5 54 21L43 18l-2 7 10 6q-4 8-15 5L18 53Q8 56 8 45l20-18Q25 14 39 11Z" fill="#b0ccdc"/><circle cx="16" cy="46" r="2"/>',
 '<path d="M12 31h40v23H12Z" fill="#ffe8a1"/><path d="M5 32l27-23 27 23Z" fill="#e77447"/><path d="M32 34v16m-8-8h16" stroke="#2a8173" stroke-width="5"/>',
 '<path d="M22 43L6 58l7-18Z" fill="#f5a335"/><path d="M17 31Q31 6 56 7Q54 31 32 46Z" fill="#faf7d8"/><path d="M40 10l13 13 3-16ZM16 31l-7-3 18-9m6 26 3 9 8-20" fill="#d24b3b"/><circle cx="35" cy="27" r="5" fill="#54b6d1"/>',
 '<path d="M8 16h32V8l16 14-16 13v-8H8Z" fill="#f1a33d"/><path d="M56 38H24v-8L8 43l16 13v-8h32Z" fill="#56b9ad"/>'
]
function icon(body){return '<svg class="icon" viewBox="0 0 64 64" aria-hidden="true">'+body+'</svg>'}
function face(n){return icon(portrait(n))}
function cardArt(n){return icon('<g stroke="#503927" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">'+art[n]+'</g>')}
