// Only user-uploaded photos are displayed. No automatic or built-in covers.
export function recipeCover(r){
 const path=r?.data?.images?.[0];
 return typeof path==='string'&&path.trim()?{kind:'private',path}:null;
}
