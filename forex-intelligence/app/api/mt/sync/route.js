import { NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { metaApiRequest } from '../../../../lib/metaapi';
export const maxDuration = 60;
export async function POST(request) {
  const supabase = await createClient(); const { data:{user} } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({error:'Unauthorized'},{status:401});
  const body = await request.json().catch(()=>({}));
  const { data:account, error:accountError } = await supabase.from('broker_accounts').select('*').eq('id',body.accountId).single();
  if (accountError || !account) return NextResponse.json({error:'Account not found.'},{status:404});
  try {
    const remote = await metaApiRequest('/users/current/accounts/'+account.metaapi_account_id);
    if (remote.state !== 'DEPLOYED' || remote.connectionStatus !== 'CONNECTED') return NextResponse.json({error:'MetaTrader account is not connected yet. Complete the secure MetaApi setup link and wait for the broker connection.',state:remote.state,connectionStatus:remote.connectionStatus},{status:409});
    const region = remote.region || 'new-york'; const base = 'https://mt-client-api-v1.'+region+'.agiliumtrade.ai';
    const end = new Date(), start = new Date(); start.setFullYear(start.getFullYear()-2);
    let offset=0, imported=0, pages=0;
    while (pages < 10) {
      const url = base+'/users/current/accounts/'+account.metaapi_account_id+'/history-deals/time/'+encodeURIComponent(start.toISOString())+'/'+encodeURIComponent(end.toISOString())+'?offset='+offset+'&limit=1000';
      const response = await fetch(url,{headers:{'auth-token':process.env.METAAPI_API_TOKEN,Accept:'application/json'},cache:'no-store'});
      const raw = await response.text(); let deals; try{deals=JSON.parse(raw)}catch{throw new Error('MetaApi returned an unreadable history response.');}
      if(!response.ok) throw new Error(deals?.message||'Could not read trading history from MetaApi.');
      if(!Array.isArray(deals)) throw new Error('Unexpected history response from MetaApi.');
      const closed = deals.filter(d=>['DEAL_ENTRY_OUT','DEAL_ENTRY_OUT_BY','DEAL_ENTRY_INOUT'].includes(d.entryType));
      if(closed.length){
        const rows=closed.map(d=>({user_id:user.id,broker_account_id:account.id,metaapi_deal_id:String(d.id),position_id:String(d.positionId||''),date:d.time,symbol:d.symbol,direction:String(d.type||'').includes('SELL')?'Buy':'Sell',volume:Number(d.volume)||0,price:Number(d.price)||0,pnl:(Number(d.profit)||0)+(Number(d.commission)||0)+(Number(d.swap)||0),commission:Number(d.commission)||0,swap:Number(d.swap)||0,entry_type:d.entryType,source:'mt4_mt5',raw_data:d}));
        const {error}=await supabase.from('trades').upsert(rows,{onConflict:'broker_account_id,metaapi_deal_id'}); if(error) throw new Error(error.message); imported+=rows.length;
      }
      pages++; if(deals.length<1000) break; offset+=1000;
    }
    await supabase.from('broker_accounts').update({state:remote.state,account_currency:remote.accountCurrency||account.account_currency,last_synced_at:new Date().toISOString()}).eq('id',account.id);
    return NextResponse.json({ok:true,imported,pages,lastSyncedAt:new Date().toISOString(),accountCurrency:remote.accountCurrency||account.account_currency});
  } catch(error){return NextResponse.json({error:error.message||'Sync failed.'},{status:502});}
}
