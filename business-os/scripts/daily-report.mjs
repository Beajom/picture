import {readFile} from 'node:fs/promises';
import {buildReport} from './report-core.mjs';
try {if(process.argv.length!==3)throw Error('usage: node daily-report.mjs snapshot.json');console.log(JSON.stringify(buildReport(JSON.parse(await readFile(process.argv[2],'utf8'))),null,2));}catch(e){console.error(e.message);process.exitCode=1;}
