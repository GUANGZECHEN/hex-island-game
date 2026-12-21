// 六枚原创头像与六张道具插画，棋盘和选角页共用。
function portrait(n){
  const base=['#92dbed','#ffe1ac','#bfe099','#f6bdd0','#adc7da','#ffd899'][n]
  const cap=[
    '<path d="M10 41h44L43 51H20Z" fill="#21506b"/><path d="M30 8v33L11 38Z" fill="ivory"/><path d="M35 14l16 23H35Z" fill="#e96239"/>',
    '<path d="M32 6l8 17 18 3-13 12 3 18-16-9-17 9 4-18L6 26l18-3Z" fill="#fc8863"/><circle cx="25" cy="32" r="2"/><circle cx="38" cy="32" r="2"/><path d="M29 38q4 4 6 0" fill="none"/>',
    '<circle cx="32" cy="36" r="20" fill="#ffa422"/><path d="M31 17Q32 3 49 8Q42 21 31 17" fill="#559a42"/><circle cx="25" cy="35" r="2"/><circle cx="39" cy="35" r="2"/><path d="M28 41q4 4 8 0M17 30l5-6" stroke="#fff7ac"/>'
  ]
  if(n<3)return '<circle cx="32" cy="32" r="31" fill="'+base+'"/><g stroke="#523e36" stroke-width="2.3" stroke-linejoin="round">'+cap[n]+'</g>'
  const hat=[
    '<circle cx="33" cy="12" r="10" fill="#503140"/><path d="M10 33Q6 12 32 13Q56 12 54 32Q41 32 29 22Q16 34 10 33" fill="#503140"/><circle cx="45" cy="17" r="6" fill="#f6bf3c"/>',
    '<path d="M8 30Q6 7 34 8Q57 7 56 30Z" fill="#336178"/><g fill="#90e5f4" stroke-width="4"><circle cx="22" cy="21" r="8"/><circle cx="42" cy="21" r="8"/></g>',
    '<path d="M10 29Q5 6 31 8Q56 6 54 29Z" fill="#267872"/><path d="M7 27q24-9 50 0Q34 37 7 27" fill="#24555b"/><path d="M26 14h12v8H26Z" fill="#ffedaf"/>'
  ][n-3]
  return '<circle cx="32" cy="32" r="31" fill="'+base+'"/><g stroke="#55392f" stroke-width="2" stroke-linejoin="round"><path d="M11 59q20-25 42 0" fill="'+['#aa4067','#377291','#348d81'][n-3]+'"/><circle cx="32" cy="33" r="21" fill="#633a2b"/><rect x="13" y="19" width="38" height="34" rx="16" fill="#ffcf9e"/>'+hat+'<g fill="#dc7463" stroke="none"><ellipse cx="20" cy="42" rx="4" ry="2"/><ellipse cx="44" cy="42" rx="4" ry="2"/></g><path d="M24 34v4m16-4v4m-12 5q4 5 8 0" fill="none" stroke-linecap="round" stroke-width="3"/></g>'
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
