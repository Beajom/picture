import {readFile,writeFile} from 'node:fs/promises';
import {integrate,appendAdsReview} from './integration-core.mjs';
// Private local files only. Explicit output path; never writes to a business system.
try{
 if(process.argv.length!==4)throw Error('usage: node daily-integration.mjs private-config.json private-output.json');
 const cfg=JSON.parse(await readFile(process.argv[2],'utf8'));
 const json=async p=>p?JSON.parse(await readFile(p,'utf8')):null;
 const [biz,supply,finance,ads,mapping]=await Promise.all([json(cfg.businessFile),json(cfg.supplyFile),json(cfg.financeFile),json(cfg.adsFile),readFile(cfg.mappingFile,'utf8')]);
 let p=integrate(biz,supply,finance,mapping,{...cfg.scope,asOf:new Date().toISOString()});
 if(ads)p=appendAdsReview(p,ads,biz);
 await writeFile(process.argv[3],JSON.stringify(p,null,2),{flag:'wx',mode:0o600});
 console.log('Local report generated; '+p.tasks.length+' pending review items. No external changes.');
}catch(e){console.error(e.message);process.exitCode=1;}
