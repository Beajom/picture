/*
 * Add a non-conflicting stable hostname to the EXISTING Worker.
 * Independent of regular deployments: failures here never change inventory/D1/KV
 * or interrupt the existing workers.dev URL.
 */
const apiToken=process.env.CLOUDFLARE_API_TOKEN||"";
const accountHint=process.env.CLOUDFLARE_ACCOUNT_ID||"";
const zoneName="luomira.com";
const hostname="supply.luomira.com";
const service="amazon-supply-workbench-free";
const apiRoot="https://api.cloudflare.com/client/v4";

if(!apiToken){
  console.log("CUSTOM_DOMAIN_STATUS=NOT_CONFIGURED; reason=missing-token");
  process.exit(0);
}
async function cf(path,opts={}){
  const response=await fetch(apiRoot+path,{
    ...opts,
    headers:{"Authorization":"Bearer "+apiToken,"Content-Type":"application/json",...(opts.headers||{})}
  });
  const body=await response.json().catch(()=>({}));
  return {status:response.status,ok:response.ok&&body.success,result:body.result,errors:(body.errors||[]).map(e=>({code:e.code,message:e.message}))};
}
function safeInfo(label,data){
  console.log(label+": "+JSON.stringify(data));
}
async function discoverAccount(){
  if(accountHint)return accountHint;
  const accounts=await cf("/accounts?per_page=50");
  if(!accounts.ok||!Array.isArray(accounts.result))return null;
  for(const account of accounts.result){
    const worker=await cf("/accounts/"+account.id+"/workers/scripts/"+service+"/settings");
    if(worker.ok)return account.id;
  }
  return null;
}
try{
  const accountId=await discoverAccount();
  if(!accountId){
    console.log("CUSTOM_DOMAIN_STATUS=NOT_CONFIGURED; reason=worker-account-not-readable");
    process.exit(0);
  }
  const zoneResponse=await cf("/zones?name="+encodeURIComponent(zoneName)+"&status=active&per_page=50");
  const zone=zoneResponse.ok&&Array.isArray(zoneResponse.result)?
    zoneResponse.result.find(z=>z.name===zoneName&&z.status==="active"&&z.account?.id===accountId):null;
  if(!zone){
    console.log("CUSTOM_DOMAIN_STATUS=NOT_CONFIGURED; reason=active-zone-not-verified-with-worker-account");
    process.exit(0);
  }

  const current=await cf("/accounts/"+accountId+"/workers/domains?per_page=100");
  if(!current.ok||!Array.isArray(current.result)){
    console.log("CUSTOM_DOMAIN_STATUS=NOT_CONFIGURED; reason=cannot-check-current-worker-domains");
    process.exit(0);
  }
  const existing=current.result.find(x=>x.hostname===hostname);
  if(existing){
    if(existing.service!==service||existing.zone_id!==zone.id){
      console.log("CUSTOM_DOMAIN_STATUS=NOT_CONFIGURED; reason=domain-already-belongs-to-another-service");
      process.exit(0);
    }
    console.log("CUSTOM_DOMAIN_STATUS=ALREADY_ATTACHED; hostname="+hostname);
  }else{
    const records=await cf("/zones/"+zone.id+"/dns_records?name="+encodeURIComponent(hostname)+"&per_page=100");
    if(records.ok&&Array.isArray(records.result)&&records.result.length){
      console.log("CUSTOM_DOMAIN_STATUS=NOT_CONFIGURED; reason=hostname-has-existing-dns-records");
      process.exit(0);
    }
    if(!records.ok||!Array.isArray(records.result)){
      // Some deployment tokens can edit Workers but lack Zone DNS Read.
      // Only proceed after *two independent* public resolvers both return NXDOMAIN.
      // A NOERROR with no A record is not enough: other record types may exist.
      let noPublicDns=false;
      try{
        const endpoints=[
          "https://cloudflare-dns.com/dns-query?name="+encodeURIComponent(hostname)+"&type=A",
          "https://dns.google/resolve?name="+encodeURIComponent(hostname)+"&type=A"
        ];
        const result=await Promise.all(endpoints.map(async url=>{
          const response=await fetch(url,{headers:{"accept":"application/dns-json"},signal:AbortSignal.timeout(8000)});
          if(!response.ok)return null;
          const data=await response.json();
          return data.Status;
        }));
        noPublicDns=result.length===2&&result.every(x=>x===3);
      }catch(_){}
      if(!noPublicDns){
        console.log("CUSTOM_DOMAIN_STATUS=NOT_CONFIGURED; reason=dns-permission-missing-and-two-public-resolvers-not-confirmed");
        process.exit(0);
      }
      console.log("Custom hostname has NXDOMAIN from two public DNS resolvers; safe to request new Worker domain.");
    }
    const route=await cf("/accounts/"+accountId+"/workers/domains",{
      method:"PUT",body:JSON.stringify({hostname,service,enabled:true,zone_id:zone.id,zone_name:zoneName})
    });
    if(!route.ok){
      safeInfo("CUSTOM_DOMAIN_STATUS=NOT_CONFIGURED; reason=cloudflare-rejected-attach",route.errors);
      process.exit(0);
    }
    console.log("CUSTOM_DOMAIN_STATUS=ATTACHED; hostname="+hostname);
  }

  // A newly issued certificate may need time to propagate; report correctly.
  let reachable=false;
  for(let attempt=0;attempt<6;attempt++){
    try{
      const response=await fetch("https://"+hostname+"/health?domain_check="+Date.now(),{
        signal:AbortSignal.timeout(10000),cache:"no-store"
      });
      const data=await response.json().catch(()=>({}));
      if(response.ok&&data.ok===true&&data.service==="amazon-supply-workbench"){
        reachable=true;break;
      }
    }catch(_){}
    if(attempt<5)await new Promise(r=>setTimeout(r,5000));
  }
  console.log("CUSTOM_DOMAIN_HEALTH="+(reachable?"VERIFIED":"PENDING"));
  if(reachable)console.log("STABLE_SUPPLY_URL=https://"+hostname+"/#dashboard");
}catch(e){
  // Never cause an inventory deployment rollback because a custom domain was unavailable.
  console.log("CUSTOM_DOMAIN_STATUS=NOT_CONFIGURED; reason="+String(e?.message||e).slice(0,200));
}
