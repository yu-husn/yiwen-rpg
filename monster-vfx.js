(function(root){
  'use strict';
  function debris(count,color){return Array.from({length:count},(_,i)=>`<path class="fx-debris" d="M${690+i%3*20} 405 l${8+i%3*4} -4 l5 9 l-10 5 Z" fill="${color}" style="--fx-x:${-80-i*42}px;--fx-y:${-18-i%3*17}px;--fx-delay:${.72+i*.014}s"/>`).join('');}
  function projectile(x,y,inside,index,fall=35){return `<g transform="translate(${x} ${y})"><g class="fx-projectile" style="--fx-delay:${.62+index*.035}s;--fx-y:${fall}px;--fx-spin:${index%2?-36:28}deg">${inside}</g></g>`;}
  const ingot='<path d="M-22 -8 L-11 -4 Q0 5 11 -4 L22 -8 L17 8 Q0 20 -17 8 Z" fill="#c5d2d5" stroke="#4c6570" stroke-width="1"/><path d="M-22 -8 Q0 4 22 -8 L12 -13 Q0 -5 -12 -13 Z" fill="#f1f5ed" stroke="#83979e" stroke-width=".7"/><path d="M-13 2 Q0 10 13 2" fill="none" stroke="#f6faef" stroke-width="1"/>';
  const flame='<path d="M0 -33 C-3 -13 -24 -8 -16 13 C-11 29 11 29 17 11 C24 -7 9 -12 10 -24 C4 -20 5 -9 1 -7 C-5 -15 1 -24 0 -33 Z" fill="#aeb4db" stroke="#4d5b83" stroke-width="1"/><path d="M0 -9 C-1 1 -10 6 -7 15 C-3 23 8 19 8 10 C8 2 1 0 0 -9 Z" fill="#e2e9ec"/>';
  const feather='<path d="M0 -43 C-29 -24 -23 13 -2 44 C16 24 28 -20 0 -43 Z" fill="#e9e4cf" stroke="#687c7a" stroke-width="1"/><path d="M0 -40 L-2 51 M-1 -26 L-15 -18 M-1 -13 L-18 -4 M-1 2 L-16 11 M-1 16 L-11 24 M0 -25 L13 -15 M0 -10 L17 0 M-1 6 L13 14 M-1 20 L8 28" fill="none" stroke="#9aa998" stroke-width=".8"/>';
  const attacks={
    qilin:()=>`<g class="fx-ground-ripples"><ellipse cx="730" cy="412" rx="42" ry="9"/><ellipse cx="730" cy="412" rx="65" ry="13"/></g><path class="fx-ground-wave fx-draw" pathLength="1" d="M731 413 Q600 376 475 416 T245 421"/>${debris(8,'#b8ac83')}`,
    ape:()=>`<path class="fx-earth-crack fx-draw" pathLength="1" d="M749 411 L692 422 L659 411 L601 430 L565 415 L507 435 L456 418 L402 437 L349 421 L270 430 M605 429 L583 454 M456 418 L423 397"/><g class="fx-ground-ripples"><ellipse cx="739" cy="415" rx="45" ry="10"/></g>${debris(11,'#9b8c71')}`,
    mouse:()=>`<path class="fx-red-dash" d="M724 260 Q563 284 388 280 Q541 306 721 290 Z"/><g class="fx-claws"><path d="M234 226 C228 252 247 280 262 298 C242 280 221 250 234 226 Z"/><path d="M253 217 C247 248 268 278 282 294 C261 278 240 246 253 217 Z"/><path d="M273 212 C265 244 286 270 300 287 C282 272 253 243 273 212 Z"/></g>`,
    daoMaster:()=>[0,1,2].map(i=>projectile(706+i*23,230+i*17,ingot,i,23+i*12)).join(''),
    snake:()=>`<g transform="translate(255 273)"><g class="fx-bite-upper"><path d="M-38 -39 Q-23 -54 -11 -36 L-17 3 Q-26 -9 -29 -25 Z M12 -38 Q28 -49 38 -34 L29 -21 Q26 -7 17 3 Z" fill="#f3ecd4" stroke="#64754c" stroke-width="1.2"/></g><g class="fx-bite-lower"><path d="M-36 39 Q-21 50 -11 34 L-17 -1 Q-26 11 -29 24 Z M12 36 Q28 48 37 33 L28 22 Q25 9 17 -2 Z" fill="#ded7b7" stroke="#64754c" stroke-width="1.2"/></g></g>`,
    ghostKing:()=>`<path class="fx-ghost-mist" d="M714 252 C552 176 445 316 269 264 C377 326 541 285 718 290 Z"/>${[0,1,2].map(i=>projectile(700+i*20,237+i*29,flame,i,27-i*13)).join('')}`,
    bird:()=>[0,1].map(i=>projectile(725+i*25,282+i*29,'<g transform="rotate(-68)">'+feather+'</g>',i,-3+i*25)).join('')+`<path class="fx-wind fx-draw" pathLength="1" d="M759 300 Q536 243 278 280 M748 332 Q514 296 265 316"/>`,
    weaver:()=>`<path class="fx-silk-travel fx-draw" pathLength="1" d="M710 246 Q490 158 259 224 M704 270 Q455 369 259 338"/><g class="fx-silk-net" transform="translate(263 280)">${[-48,-16,16,48].map(n=>`<path class="fx-draw" pathLength="1" d="M${n-42} -60 L${n+42} 60 M${n-42} 60 L${n+42} -60"/>`).join('')}<circle cx="-16" cy="0" r="2"/><circle cx="16" cy="0" r="2"/><circle cx="0" cy="23" r="2"/><circle cx="0" cy="-23" r="2"/></g>`
  };
  function render(cfg){const draw=attacks[cfg.key];return draw?`<svg class="battle-monster-effect monster-${cfg.key}" data-monster-attack="${cfg.key}" viewBox="0 0 1000 500" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${draw()}</svg>`:'';}
  root.GameMonsterVFX={render,keys:Object.keys(attacks)};
  if(typeof module!=='undefined'&&module.exports)module.exports=root.GameMonsterVFX;
})(globalThis);
