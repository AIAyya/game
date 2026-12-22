const paths={
  ship:'M3 16l2 3h13l3-4H3v1z M11 13V3L4 13z M14 13V6l5 7z',
  people:'M16 21v-2a6 5 0 0 0-6-5H8a6 5 0 0 0-6 5v2 M15 4a4 4 0 0 1 0 8 M18 14q4 1 4 6 M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  help:'M8 8a4 4 0 1 1 6 3.4q-2 1-2 3M12 19h.01',
  full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  sound:'M3 9v6h4l5 4V5L7 9z M16 9q3 3 0 6m3-9q6 6 0 12',
  mute:'M3 9v6h4l5 4V5L7 9z M16 9l6 6m0-6-6 6',
  helm:'M12 2v20M2 12h20M5 5l14 14m0-14L5 19M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M14 12a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
  add:'M16 21v-2a6 5 0 0 0-6-5H8a6 5 0 0 0-6 5v2M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M19 7v8m-4-4h8',
  book:'M12 6Q8 3 2 5v15q5-2 10 0 5-2 10 0V5q-5-2-10 1v14',
  leave:'M10 4H4v16h6m-1-8h13l-6-6m6 6-6 6',
  back:'M20 12H4l7-7m-7 7 7 7',close:'M5 5l14 14M5 19 19 5',
  check:'M4 12l5 5L20 6', forward:'M4 12h16l-7-7m7 7-7 7',
  anchor:'M12 8v14M6 11h12M3 14q0 6 9 8 9-2 9-8M2 16l1-2 2 1m14 0 2-1 1 2M15 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
}
export function icon(name){
  return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'
}
export const esc=s=>String(s??'').replace(/[<>&"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
