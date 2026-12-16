// Original AI-generated food illustrations. No third-party image URLs.
export const COVER_CATALOG=Object.freeze({"tofu":"家常豆腐","tomato":"番茄炒蛋","potato":"酸辣土豆丝","greens":"蒜蓉青菜","mapo":"麻婆豆腐","pork-pepper":"青椒炒肉丝","chicken":"宫保鸡丁","wings":"可乐鸡翅","pork":"红烧肉","soup":"番茄蛋花汤"});
export const COVER_IDS=Object.freeze(Object.keys(COVER_CATALOG));
export function builtinCover(r){
 if(!r||r.data?.hideBuiltinCover||r.kind&&r.kind!=='recipe')return '';
 const id=r.data?.templateId||(!r.kind?r.id:'');
 return Object.hasOwn(COVER_CATALOG,id)?'/recipe-covers/'+id+'.webp':'';
}
export function recipeCover(r){const path=r?.data?.images?.[0];return path?{kind:'private',path}:builtinCover(r)?{kind:'builtin',path:builtinCover(r)}:null}
