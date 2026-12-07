const pad=n=>String(n).padStart(2,'0');
export function formatTime(value,format='12'){
  if(!value)return 'No free slot';
  const [h,m]=value.split(':').map(Number);
  return format==='24'?`${pad(h)}:${pad(m)}`:`${h%12||12}:${pad(m)} ${h<12?'AM':'PM'}`;
}

// Restrict preferred breakfast and dinner to their respective half-days.
export function normalizeMealTime(value,period){
  if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value||''))return null;
  const [h,m]=value.split(':').map(Number);
  return `${pad(period==='AM'?h%12:period==='PM'?h%12+12:h)}:${pad(m)}`;
}
