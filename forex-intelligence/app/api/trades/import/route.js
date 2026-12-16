import { NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { z } from 'zod';
const rowSchema=z.object({date:z.string().min(8),symbol:z.string().min(2).max(20),direction:z.enum(['Buy','Sell']),volume:z.number().nonnegative(),price:z.number().optional().nullable(),pnl:z.number(),strategy:z.string().optional(),notes:z.string().optional(),broker_account_id:z.string().uuid().optional().nullable()});
export async function POST(request){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return NextResponse.json({error:'Unauthorized'},{status:401});
 const body=await request.json().catch(()=>null);if(!Array.isArray(body?.trades)||body.trades.length===0||body.trades.length>5000)return NextResponse.json({error:'Upload between 1 and 5,000 valid rows.'},{status:400});
 const valid=[];for(const raw of body.trades){const p=rowSchema.safeParse(raw);if(!p.success)continue;valid.push({...p.data,user_id:user.id,date:new Date(p.data.date).toISOString(),symbol:p.data.symbol.toUpperCase(),source:'manual',strategy:p.data.strategy||'',notes:p.data.notes||''});}
 if(!valid.length)return NextResponse.json({error:'No rows contained the required date, symbol, direction, volume and P&L fields.'},{status:400});
 const accountIds=[...new Set(valid.map(t=>t.broker_account_id).filter(Boolean))];if(accountIds.length){const {data:owned,error}=await supabase.from('broker_accounts').select('id').in('id',accountIds);if(error||owned.length!==accountIds.length)return NextResponse.json({error:'One or more selected accounts are unavailable.'},{status:400});}
 const {data,error}=await supabase.from('trades').insert(valid).select('id');if(error)return NextResponse.json({error:error.message},{status:500});
 return NextResponse.json({imported:data.length,skipped:body.trades.length-valid.length});
}
