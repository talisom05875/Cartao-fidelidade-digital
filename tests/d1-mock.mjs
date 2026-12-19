// Teste local usando SQLite real; simula apenas a interface de binding D1.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
export function createDb(){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON;');sqlite.exec(readFileSync(new URL('../migrations/0001_initial.sql',import.meta.url),'utf8'));
 class Statement {
   constructor(sql,args=[]){this.sql=sql;this.args=args;}
   bind(...args){return new Statement(this.sql,args);}
   async first(){return sqlite.prepare(this.sql).get(...this.args)||null;}
   async all(){return {results:sqlite.prepare(this.sql).all(...this.args)};}
   async run(){const r=sqlite.prepare(this.sql).run(...this.args);return {meta:{changes:Number(r.changes)}};}
 }
 return {prepare:sql=>new Statement(sql),async batch(ops){sqlite.exec('BEGIN');try{const results=[];for(const op of ops)results.push(await op.run());sqlite.exec('COMMIT');return results}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
}
