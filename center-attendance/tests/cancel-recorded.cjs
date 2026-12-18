const fs=require('fs'),assert=require('node:assert/strict'),{PGlite}=require('@electric-sql/pglite');
(async()=>{const db=new PGlite();try{await db.exec(fs.readFileSync(__dirname+'/fixture-schema.sql','utf8'));for(const f of fs.readdirSync(__dirname+'/../migrations').filter(f=>/^0(0[1-9]|1[0-5])_/.test(f)).sort())await db.exec(fs.readFileSync(__dirname+'/../migrations/'+f,'utf8'));
await db.exec("INSERT INTO staff_accounts(login_id,name,role) VALUES('admin','admin','admin'),('teacher','teacher','employee'),('other','other','employee');INSERT INTO children(child_name) VALUES('a');");
for(const [i,status] of ['attended','absent','makeup','same_day_absent'].entries()){
const id=(await db.query("INSERT INTO schedule_entries(date,time_slot,teacher_id,child_id,voucher_type) VALUES($1,'09:00',2,1,'일반') RETURNING id",['2035-11-'+(20+i)])).rows[0].id;
await db.query('SELECT record_attendance_v2(ARRAY[$1]::uuid[],$2,2)',[id,status]);
await assert.rejects(()=>db.query('SELECT cancel_occurrences_v2(ARRAY[$1]::uuid[],3)',[id]),/본인/);
await db.query('SELECT cancel_occurrences_v2(ARRAY[$1]::uuid[],1)',[id]);assert.equal((await db.query('SELECT is_active FROM schedule_entries WHERE id=$1',[id])).rows[0].is_active,false);assert.equal((await db.query('SELECT status FROM class_logs WHERE schedule_entry_id=$1',[id])).rows[0].status,status);
assert.equal((await db.query('SELECT cancel_occurrences_v2(ARRAY[$1]::uuid[],1) n',[id])).rows[0].n,0);
}
assert.equal((await db.query("SELECT count(*)::int n FROM audit_logs WHERE action_type='cancel_recorded_occurrence'")).rows[0].n,4);
console.log('PASS: all attendance statuses can be cancelled; attendance preserved; audit recorded; teacher scope and retry safety preserved.');
}finally{await db.close()}})().catch(e=>{console.error(e.message);process.exit(1)});
