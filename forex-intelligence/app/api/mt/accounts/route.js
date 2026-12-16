import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '../../../../lib/supabase/server';
import { metaApiRequest } from '../../../../lib/metaapi';
const schema = z.object({ name:z.string().trim().min(2).max(60), platform:z.enum(['mt4','mt5']), server:z.string().trim().min(2).max(120) });
export async function GET() {
  const supabase = await createClient(); const { data:{user} } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({error:'Unauthorized'},{status:401});
  const { data, error } = await supabase.from('broker_accounts').select('id,name,platform,server,metaapi_account_id,state,created_at,account_currency,configuration_url').order('created_at',{ascending:false});
  if (error) return NextResponse.json({error:error.message},{status:500});
  const accounts = await Promise.all((data||[]).map(async (account) => { try { const remote = await metaApiRequest('/users/current/accounts/'+account.metaapi_account_id); const updated = { ...account, state: remote.state || account.state, connection_status: remote.connectionStatus || 'UNKNOWN' }; if (updated.state !== account.state) await supabase.from('broker_accounts').update({state:updated.state}).eq('id',account.id); return updated; } catch { return account; } }));
  return NextResponse.json({accounts});
}
export async function POST(request) {
  const supabase = await createClient(); const { data:{user} } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({error:'Unauthorized'},{status:401});
  const parsed = schema.safeParse(await request.json().catch(()=>null));
  if (!parsed.success) return NextResponse.json({error:'Enter a valid account name, platform and broker server.'},{status:400});
  let remote;
  try {
    remote = await metaApiRequest('/users/current/accounts',{method:'POST',headers:{'transaction-id':crypto.randomUUID().replaceAll('-','')},body:JSON.stringify({name:parsed.data.name,server:parsed.data.server,platform:parsed.data.platform,magic:0,manualTrades:true,type:'cloud-g2',reliability:'high'})});
    const link = await metaApiRequest('/users/current/accounts/'+remote.id+'/configuration-link?ttlInDays=2',{method:'PUT'});
    const { data, error } = await supabase.from('broker_accounts').insert({user_id:user.id,name:parsed.data.name,platform:parsed.data.platform,server:parsed.data.server,metaapi_account_id:remote.id,state:remote.state||'DRAFT',configuration_url:link.configurationLink,account_currency:'USD'}).select('id,name,platform,server,state,configuration_url,metaapi_account_id').single();
    if (error) { await metaApiRequest('/users/current/accounts/'+remote.id,{method:'DELETE'}).catch(()=>{}); throw new Error(error.message); }
    return NextResponse.json({account:data,configurationUrl:link.configurationLink});
  } catch (error) { return NextResponse.json({error:error.message||'Could not create MetaApi connection.'},{status:502}); }
}
